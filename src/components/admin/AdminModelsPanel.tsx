'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type { AdminModel, AdminModelsResponse } from '@/lib/admin/types';
import { formatDate } from '@/lib/zylara/format';
import { ConsoleNotice } from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

function modelStateKey(model: AdminModel): { status: string; labelKey: string } {
  if (model.effectiveEnabled) return { status: 'effective', labelKey: 'models.state.effective' };
  if (!model.catalogEnabled) return { status: 'disabled', labelKey: 'models.state.catalogOff' };
  if (!model.adminEnabled) return { status: 'disabled-admin', labelKey: 'models.state.adminOff' };
  if (!model.priced) return { status: 'disabled', labelKey: 'models.state.unpriced' };
  return { status: 'disabled-provider', labelKey: 'models.state.providerOff' };
}

export function AdminModelsPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, run, onUnauthorized, canWrite } = useAdminConsole();
  const [data, setData] = useState<AdminModelsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');
  const [pendingProvider, setPendingProvider] = useState<{
    upstream: string;
    enabled: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorKey(null);
    try {
      setData(await adminApi.models(apiUrl));
    } catch (error) {
      if (isAdminUnauthorized(error)) {
        onUnauthorized();
        return;
      }
      setErrorKey(adminErrorKey(error));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleModel = async (model: AdminModel) => {
    setBusy(`model:${model.publicId}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.updateModelAvailability(apiUrl, csrf, {
          publicId: model.publicId,
          enabled: !model.adminEnabled,
        }),
      );
      setNotice(model.adminEnabled ? 'notices.modelDisabled' : 'notices.modelEnabled');
      await load();
    } catch (error) {
      const key = adminErrorKey(error);
      if (key === 'errors.unauthorized') onUnauthorized();
      else if (key !== 'errors.reauth_cancelled') setActionError(key);
    } finally {
      setBusy(null);
    }
  };

  const confirmProvider = async () => {
    if (!pendingProvider) return;
    setBusy(`provider:${pendingProvider.upstream}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.updateProviderAvailability(apiUrl, csrf, pendingProvider),
      );
      setNotice(
        pendingProvider.enabled ? 'notices.providerEnabled' : 'notices.providerDisabled',
      );
      setPendingProvider(null);
      await load();
    } catch (error) {
      const key = adminErrorKey(error);
      if (key === 'errors.unauthorized') onUnauthorized();
      else if (key !== 'errors.reauth_cancelled') setActionError(key);
    } finally {
      setBusy(null);
    }
  };

  const filteredModels = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    return data.models.filter((model) => {
      if (providerFilter !== 'all' && model.upstream !== providerFilter) return false;
      if (!needle) return true;
      return (
        model.publicId.toLowerCase().includes(needle) ||
        model.name.toLowerCase().includes(needle) ||
        model.upstream.toLowerCase().includes(needle)
      );
    });
  }, [data, query, providerFilter]);

  const pendingProviderView = pendingProvider
    ? data?.providers.find((provider) => provider.id === pendingProvider.upstream)
    : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {t('models.title')}
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-foreground-muted">
            {t('models.subtitle')}
          </p>
        </div>
        <Button variant="ghost" size="sm" disabled={loading} onClick={() => void load()}>
          {loading ? <Spinner /> : null}
          {t('shell.refresh')}
        </Button>
      </div>

      {notice ? (
        <ConsoleNotice tone="success" role="status">
          {t(notice)}
        </ConsoleNotice>
      ) : null}
      {actionError ? (
        <ConsoleNotice tone="danger" role="alert">
          {t(actionError)}
        </ConsoleNotice>
      ) : null}
      {errorKey ? (
        <ConsoleNotice
          tone="danger"
          role="alert"
          title={t('models.errorTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              {t('shell.retry')}
            </Button>
          }
        >
          {t(errorKey)}
        </ConsoleNotice>
      ) : null}

      {!data && loading ? (
        <AdminSection title={t('models.title')}>
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('models.loading')}
          </p>
        </AdminSection>
      ) : data ? (
        <>
          <AdminSection
            title={t('models.providersTitle')}
            description={t('models.providersDescription')}
          >
            {pendingProvider ? (
              <div className="mb-3 rounded-2xl bg-surface px-4 py-3 text-xs ring-1 ring-inset ring-border">
                <p className="font-medium text-foreground">
                  {pendingProvider.enabled
                    ? t('models.confirmEnableProvider', { provider: pendingProvider.upstream })
                    : t('models.confirmDisableProvider', { provider: pendingProvider.upstream })}
                </p>
                <p className="mt-1 leading-relaxed text-foreground-muted">
                  {t('models.providerImpact', {
                    count: pendingProviderView?.modelsEnabled ?? 0,
                  })}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant={pendingProvider.enabled ? 'primary' : 'danger'}
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void confirmProvider()}
                  >
                    {busy?.startsWith('provider:') ? <Spinner /> : null}
                    {t('models.confirm')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => setPendingProvider(null)}
                  >
                    {t('models.cancel')}
                  </Button>
                </div>
              </div>
            ) : null}

            <AdminTableWrap>
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="text-2xs text-foreground-muted">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">{t('models.providers.columns.provider')}</th>
                    <th className="py-2 pr-3 font-medium">{t('models.providers.columns.config')}</th>
                    <th className="py-2 pr-3 font-medium">{t('models.providers.columns.admin')}</th>
                    <th className="py-2 pr-3 font-medium">{t('models.providers.columns.effective')}</th>
                    <th className="py-2 pr-3 font-medium">{t('models.providers.columns.models')}</th>
                    <th className="py-2 font-medium">{t('models.providers.columns.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.providers.map((provider) => (
                    <tr key={provider.id} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-3 font-medium text-foreground">{provider.id}</td>
                      <td className="py-2.5 pr-3">
                        <AdminStatusBadge
                          status={provider.configuredEnabled ? 'enabled' : 'disabled'}
                          label={
                            provider.configuredEnabled
                              ? t('models.configuredOn')
                              : t('models.configuredOff')
                          }
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <AdminStatusBadge
                          status={provider.adminEnabled ? 'enabled' : 'disabled-admin'}
                          label={provider.adminEnabled ? t('models.adminOn') : t('models.adminOff')}
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <AdminStatusBadge
                          status={provider.effectiveEnabled ? 'effective' : 'disabled-provider'}
                          label={
                            provider.effectiveEnabled
                              ? t('models.state.effective')
                              : t('models.effectiveOff')
                          }
                        />
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                        {provider.modelsEnabled} / {provider.modelsTotal}
                      </td>
                      <td className="py-2.5">
                        <Button
                          variant={provider.effectiveEnabled ? 'danger' : 'secondary'}
                          size="sm"
                          disabled={!canWrite || busy !== null || !provider.configuredEnabled}
                          onClick={() =>
                            setPendingProvider({
                              upstream: provider.id,
                              enabled: !provider.effectiveEnabled,
                            })
                          }
                        >
                          {provider.effectiveEnabled
                            ? t('models.disableProvider')
                            : t('models.enableProvider')}
                        </Button>
                        {!provider.configuredEnabled ? (
                          <p className="mt-1 max-w-[220px] text-2xs leading-relaxed text-foreground-subtle">
                            {t('models.configDisabledHint')}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AdminTableWrap>
          </AdminSection>

          <AdminSection
            title={t('models.catalogTitle')}
            description={t('models.catalogDescription')}
          >
            <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-2xs text-foreground-muted">
              <span>
                {t('models.syncCatalog')}:{' '}
                <span className="font-medium text-foreground">
                  {data.sync.catalog.status ?? t('models.never')}
                </span>
                {data.sync.catalog.lastSuccessAt ? (
                  <span className="ml-1 text-foreground-subtle">
                    · {formatDate(data.sync.catalog.lastSuccessAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                ) : null}
              </span>
              <span>
                {t('models.syncPrices')}:{' '}
                <span className="font-medium text-foreground">
                  {data.sync.prices.status ?? t('models.never')}
                </span>
                {data.sync.prices.lastSuccessAt ? (
                  <span className="ml-1 text-foreground-subtle">
                    · {formatDate(data.sync.prices.lastSuccessAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                ) : null}
              </span>
            </div>

            <div className="mb-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
              <input
                className="ui-input"
                type="search"
                value={query}
                placeholder={t('models.filterPlaceholder')}
                aria-label={t('models.filterLabel')}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => setQuery(event.target.value)}
              />
              <select
                className="ui-input"
                value={providerFilter}
                aria-label={t('models.providerFilterLabel')}
                onChange={(event) => setProviderFilter(event.target.value)}
              >
                <option value="all">{t('models.allProviders')}</option>
                {data.providers.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.id}
                  </option>
                ))}
              </select>
            </div>

            {filteredModels.length === 0 ? (
              <p className="text-xs text-foreground-muted">{t('models.empty')}</p>
            ) : (
              <AdminTableWrap>
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="text-2xs text-foreground-muted">
                    <tr className="border-b border-border">
                      <th className="py-2 pr-3 font-medium">{t('models.columns.model')}</th>
                      <th className="py-2 pr-3 font-medium">{t('models.columns.provider')}</th>
                      <th className="py-2 pr-3 font-medium">{t('models.columns.flags')}</th>
                      <th className="py-2 pr-3 font-medium">{t('models.columns.status')}</th>
                      <th className="py-2 pr-3 font-medium">{t('models.columns.context')}</th>
                      <th className="py-2 font-medium">{t('models.columns.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredModels.map((model) => {
                      const state = modelStateKey(model);
                      return (
                        <tr key={model.publicId} className="border-b border-border last:border-0">
                          <td className="max-w-[280px] py-2.5 pr-3">
                            <p className="truncate font-medium text-foreground">{model.name}</p>
                            <p className="truncate font-mono text-2xs text-foreground-subtle">
                              {model.publicId}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 text-foreground-muted">{model.upstream}</td>
                          <td className="py-2.5 pr-3 text-2xs text-foreground-muted">
                            <span className={model.catalogEnabled ? 'text-success' : 'text-danger'}>
                              {t('models.flagCatalog')}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className={model.adminEnabled ? 'text-success' : 'text-danger'}>
                              {t('models.flagAdmin')}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className={model.priced ? 'text-success' : 'text-danger'}>
                              {t('models.flagPriced')}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <AdminStatusBadge status={state.status} label={t(state.labelKey)} />
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                            {model.contextWindow.toLocaleString(locale)}
                          </td>
                          <td className="py-2.5">
                            <Button
                              variant={model.adminEnabled ? 'danger' : 'secondary'}
                              size="sm"
                              disabled={!canWrite || busy !== null}
                              onClick={() => void toggleModel(model)}
                            >
                              {busy === `model:${model.publicId}` ? <Spinner /> : null}
                              {model.adminEnabled ? t('models.disableModel') : t('models.enableModel')}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </AdminTableWrap>
            )}
          </AdminSection>
        </>
      ) : null}
    </div>
  );
}
