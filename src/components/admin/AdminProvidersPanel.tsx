'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type {
  AdminProviderKey,
  AdminProviderPool,
  AdminProvidersResponse,
} from '@/lib/admin/types';
import { formatDate } from '@/lib/zylara/format';
import { ConsoleNotice, ConsoleStat } from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

const KNOWN_KEY_ERRORS = ['rate_limited', 'unauthorized', 'quota_exceeded'];

function formatDateTime(value: string | null | undefined, locale: string): string {
  if (!value) return '—';
  return formatDate(value, locale, { dateStyle: 'short', timeStyle: 'short' });
}

export function AdminProvidersPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, run, onUnauthorized, isOwner } = useAdminConsole();

  const [data, setData] = useState<AdminProvidersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [addFor, setAddFor] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [secret, setSecret] = useState('');
  const [pendingRevoke, setPendingRevoke] = useState<{
    upstream: string;
    keyId: string;
    label: string;
  } | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setErrorKey(null);
      }
      try {
        setData(await adminApi.providers(apiUrl));
      } catch (error) {
        if (isAdminUnauthorized(error)) {
          onUnauthorized();
          return;
        }
        if (!silent) setErrorKey(adminErrorKey(error));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiUrl, onUnauthorized],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load(true);
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const handleFailure = (error: unknown) => {
    const key = adminErrorKey(error);
    if (key === 'errors.unauthorized') {
      onUnauthorized();
      return;
    }
    if (key !== 'errors.reauth_cancelled') setActionError(key);
  };

  const resetForm = () => {
    setAddFor(null);
    setLabel('');
    setSecret('');
  };

  const submitKey = async (upstream: string) => {
    if (!label.trim() || !secret.trim()) {
      setActionError('errors.invalid_provider_key');
      return;
    }
    setBusy(`add:${upstream}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.createProviderKey(apiUrl, csrf, upstream, {
          label: label.trim(),
          secret,
        }),
      );
      setNotice('providers.notices.created');
      resetForm();
      await load(true);
    } catch (error) {
      handleFailure(error);
    } finally {
      setSecret('');
      setBusy(null);
    }
  };

  const toggleKey = async (provider: AdminProviderPool, key: AdminProviderKey) => {
    const enable = key.status === 'disabled';
    setBusy(`key:${key.id}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.updateProviderKey(apiUrl, csrf, provider.id, key.id, { enabled: enable }),
      );
      setNotice(enable ? 'providers.notices.enabled' : 'providers.notices.disabled');
      await load(true);
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const confirmRevoke = async () => {
    if (!pendingRevoke) return;
    setBusy(`revoke:${pendingRevoke.keyId}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.revokeProviderKey(
          apiUrl,
          csrf,
          pendingRevoke.upstream,
          pendingRevoke.keyId,
        ),
      );
      setNotice('providers.notices.revoked');
      setPendingRevoke(null);
      await load(true);
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const errorLabel = (code: string | null | undefined): string | null => {
    if (!code) return null;
    if (KNOWN_KEY_ERRORS.includes(code)) return t(`providers.key.error.${code}`);
    return code;
  };

  const keyState = (key: AdminProviderKey): { status: string; label: string } => {
    if (key.status === 'disabled') {
      return { status: 'disabled-admin', label: t('providers.key.status.disabled') };
    }
    if (key.coolingDown) {
      return { status: 'suspended', label: t('providers.key.status.coolingDown') };
    }
    if (key.lastErrorCode) {
      return {
        status: 'suspended',
        label: errorLabel(key.lastErrorCode) ?? t('providers.key.status.error'),
      };
    }
    return { status: 'effective', label: t('providers.key.status.active') };
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {t('providers.title')}
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-foreground-muted">
            {t('providers.subtitle')}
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
          title={t('providers.errorTitle')}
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
        <AdminSection title={t('providers.title')}>
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('providers.loading')}
          </p>
        </AdminSection>
      ) : data ? (
        <>
          <AdminSection
            title={t('providers.limitsTitle')}
            description={t('providers.limitsDescription')}
          >
            <div className="flex flex-col gap-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <ConsoleStat
                  label={t('providers.limits.concurrency')}
                  value={String(data.limits.inferenceConcurrency)}
                  hint={t('providers.limits.concurrencyHint')}
                />
                <ConsoleStat
                  label={t('providers.limits.rpm')}
                  value={t('providers.limits.rpmValue', {
                    count: data.limits.inferenceRpmPerKey,
                  })}
                  hint={t('providers.limits.rpmHint')}
                />
                <ConsoleStat
                  label={t('providers.limits.dbPool')}
                  value={String(data.limits.dbPoolMaxConnections)}
                  hint={t('providers.limits.dbPoolHint')}
                />
                <ConsoleStat
                  label={t('providers.limits.maxKeys')}
                  value={String(data.limits.maxKeysPerUpstream)}
                  hint={t('providers.limits.maxKeysHint')}
                />
              </div>
              <ConsoleNotice tone="neutral">{t('providers.securityNote')}</ConsoleNotice>
              {!isOwner ? (
                <ConsoleNotice tone="neutral">{t('providers.ownerOnlyHint')}</ConsoleNotice>
              ) : null}
              <p className="text-2xs text-foreground-subtle">
                {t('providers.updatedAt', {
                  date: formatDateTime(data.generatedAt, locale),
                })}{' '}
                · {t('providers.autoRefresh')}
              </p>
            </div>
          </AdminSection>

          {data.providers.map((provider) => {
            const limitReached = provider.keys.length >= data.limits.maxKeysPerUpstream;
            const isAdding = addFor === provider.id;
            return (
              <AdminSection
                key={provider.id}
                title={provider.id}
                description={t('providers.providerDescription', {
                  protocol: provider.protocol,
                  envVar: provider.envKeyVar,
                })}
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <AdminStatusBadge
                      status={provider.configuredEnabled ? 'enabled' : 'disabled'}
                      label={
                        provider.configuredEnabled
                          ? t('providers.configuredOn')
                          : t('providers.configuredOff')
                      }
                    />
                    <AdminStatusBadge
                      status={provider.effectiveEnabled ? 'effective' : 'disabled-provider'}
                      label={
                        provider.effectiveEnabled
                          ? t('providers.effectiveOn')
                          : t('providers.effectiveOff')
                      }
                    />
                    {isOwner ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy !== null || limitReached}
                        onClick={() => {
                          setPendingRevoke(null);
                          setActionError(null);
                          setNotice(null);
                          setLabel('');
                          setSecret('');
                          setAddFor(isAdding ? null : provider.id);
                        }}
                      >
                        {t('providers.addKey')}
                      </Button>
                    ) : null}
                  </div>
                }
              >
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-2xs text-foreground-muted">
                    <Badge tone="accent" dot>
                      {t('providers.counts.ready', { count: provider.counts.ready })}
                    </Badge>
                    <Badge tone="warning" dot>
                      {t('providers.counts.coolingDown', {
                        count: provider.counts.coolingDown,
                      })}
                    </Badge>
                    <Badge tone="neutral">
                      {t('providers.counts.disabled', { count: provider.counts.disabled })}
                    </Badge>
                    <span className="ml-auto tabular-nums">
                      {t('providers.limitHint', {
                        used: provider.keys.length,
                        max: data.limits.maxKeysPerUpstream,
                      })}
                    </span>
                  </div>

                  {isOwner && isAdding ? (
                    <form
                      className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-inset ring-border"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void submitKey(provider.id);
                      }}
                    >
                      <p className="text-xs font-medium text-foreground">
                        {t('providers.form.title', { provider: provider.id })}
                      </p>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <label
                          className="flex flex-col gap-1 text-2xs font-medium text-foreground-muted"
                          htmlFor={`provider-key-label-${provider.id}`}
                        >
                          {t('providers.form.label')}
                          <input
                            id={`provider-key-label-${provider.id}`}
                            className="ui-input h-9 text-xs"
                            value={label}
                            onChange={(event) => setLabel(event.target.value)}
                            maxLength={80}
                            autoComplete="off"
                            disabled={busy !== null}
                            placeholder={t('providers.form.labelPlaceholder')}
                          />
                        </label>
                        <label
                          className="flex flex-col gap-1 text-2xs font-medium text-foreground-muted"
                          htmlFor={`provider-key-secret-${provider.id}`}
                        >
                          {t('providers.form.secret')}
                          <input
                            id={`provider-key-secret-${provider.id}`}
                            type="password"
                            className="ui-input h-9 font-mono text-xs"
                            value={secret}
                            onChange={(event) => setSecret(event.target.value)}
                            maxLength={512}
                            autoComplete="off"
                            spellCheck={false}
                            disabled={busy !== null}
                            placeholder={t('providers.form.secretPlaceholder')}
                          />
                        </label>
                      </div>
                      <p className="mt-2 text-2xs leading-relaxed text-foreground-subtle">
                        {t('providers.form.secretHint')}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          disabled={busy !== null}
                        >
                          {busy === `add:${provider.id}` ? <Spinner /> : null}
                          {t('providers.form.submit')}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy !== null}
                          onClick={resetForm}
                        >
                          {t('providers.cancel')}
                        </Button>
                      </div>
                    </form>
                  ) : null}

                  {isOwner && pendingRevoke?.upstream === provider.id ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-xs text-danger-ink ring-1 ring-inset ring-danger/25">
                      <p className="font-medium">
                        {t('providers.confirmRevoke', { label: pendingRevoke.label })}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void confirmRevoke()}
                        >
                          {busy === `revoke:${pendingRevoke.keyId}` ? <Spinner /> : null}
                          {t('providers.confirm')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => setPendingRevoke(null)}
                        >
                          {t('providers.cancel')}
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {provider.keys.length === 0 ? (
                    <p className="text-xs text-foreground-muted">
                      {t('providers.noKeys')}
                    </p>
                  ) : (
                    <AdminTableWrap>
                      <table className="w-full min-w-[860px] text-left text-xs">
                        <thead className="text-2xs text-foreground-muted">
                          <tr className="border-b border-border">
                            <th className="py-2 pr-3 font-medium">
                              {t('providers.columns.key')}
                            </th>
                            <th className="py-2 pr-3 font-medium">
                              {t('providers.columns.source')}
                            </th>
                            <th className="py-2 pr-3 font-medium">
                              {t('providers.columns.status')}
                            </th>
                            <th className="py-2 pr-3 font-medium">
                              {t('providers.columns.lastUsed')}
                            </th>
                            <th className="py-2 pr-3 font-medium">
                              {t('providers.columns.created')}
                            </th>
                            <th className="py-2 font-medium">
                              {t('providers.columns.actions')}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {provider.keys.map((key) => {
                            const state = keyState(key);
                            const isDisabled = key.status === 'disabled';
                            return (
                              <tr
                                key={key.id}
                                className="border-b border-border last:border-0"
                              >
                                <td className="py-2.5 pr-3">
                                  <p className="font-medium text-foreground">{key.label}</p>
                                  <code className="mt-0.5 block font-mono text-2xs text-foreground-subtle">
                                    {key.keyPrefix}…{key.lastFour}
                                  </code>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <Badge tone={key.source === 'env' ? 'neutral' : 'accent'}>
                                    {key.source === 'env'
                                      ? t('providers.source.env')
                                      : t('providers.source.admin')}
                                  </Badge>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <AdminStatusBadge status={state.status} label={state.label} />
                                  {key.coolingDown && key.cooldownUntil ? (
                                    <p className="mt-1 text-2xs text-foreground-subtle">
                                      {t('providers.key.cooldownUntil', {
                                        date: formatDateTime(key.cooldownUntil, locale),
                                      })}
                                    </p>
                                  ) : null}
                                  {key.lastErrorCode ? (
                                    <p className="mt-1 text-2xs text-foreground-subtle">
                                      {t('providers.key.lastError', {
                                        code: errorLabel(key.lastErrorCode) ?? key.lastErrorCode,
                                      })}
                                    </p>
                                  ) : null}
                                </td>
                                <td className="py-2.5 pr-3 text-2xs tabular-nums text-foreground-muted">
                                  <p>
                                    {t('providers.key.lastUsedValue', {
                                      date: formatDateTime(key.lastUsedAt, locale),
                                    })}
                                  </p>
                                  <p className="text-foreground-subtle">
                                    {t('providers.key.lastSuccessValue', {
                                      date: formatDateTime(key.lastSuccessAt, locale),
                                    })}
                                  </p>
                                </td>
                                <td className="py-2.5 pr-3 text-2xs text-foreground-muted">
                                  <p>{key.createdByLabel ?? '—'}</p>
                                  <p className="tabular-nums text-foreground-subtle">
                                    {formatDateTime(key.createdAt, locale)}
                                  </p>
                                </td>
                                <td className="py-2.5">
                                  {isOwner ? (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        disabled={busy !== null}
                                        onClick={() => void toggleKey(provider, key)}
                                      >
                                        {busy === `key:${key.id}` ? <Spinner /> : null}
                                        {isDisabled
                                          ? t('providers.key.enable')
                                          : t('providers.key.disable')}
                                      </Button>
                                      <Button
                                        variant="danger"
                                        size="sm"
                                        disabled={busy !== null}
                                        onClick={() => {
                                          setAddFor(null);
                                          setLabel('');
                                          setSecret('');
                                          setActionError(null);
                                          setNotice(null);
                                          setPendingRevoke({
                                            upstream: provider.id,
                                            keyId: key.id,
                                            label: key.label,
                                          });
                                        }}
                                      >
                                        {t('providers.key.revoke')}
                                      </Button>
                                    </div>
                                  ) : (
                                    <span className="text-foreground-subtle">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </AdminTableWrap>
                  )}
                </div>
              </AdminSection>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
