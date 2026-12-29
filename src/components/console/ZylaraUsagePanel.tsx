'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { zylaraApi } from '@/lib/zylara/client';
import {
  formatCredits,
  formatDate,
  formatTokens,
  totalUsageTokens,
  UPSTREAM_PROVIDER_IDS,
  upstreamProviderLabel,
  usagePresetRange,
  type UsagePeriodPreset,
} from '@/lib/zylara/format';
import type {
  ZylaraUsageItem,
  ZylaraUsageParams,
  ZylaraUsageProviderFacet,
  ZylaraUsageSummary,
} from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice, ConsoleStat } from './ZylaraConsoleUi';

function statusLabelKey(status: string): string {
  if (status === 'completed') return 'usage.statusCompleted';
  if (status === 'error') return 'usage.statusError';
  return 'usage.statusCancelled';
}

export function ZylaraUsagePanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, onUnauthorized } = useZylaraConsole();

  const [period, setPeriod] = useState<UsagePeriodPreset>('30d');
  const [model, setModel] = useState('');
  const [provider, setProvider] = useState('');
  const [status, setStatus] = useState('');
  const [summary, setSummary] = useState<ZylaraUsageSummary | null>(null);
  const [usage, setUsage] = useState<ZylaraUsageItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [providerFacets, setProviderFacets] = useState<ZylaraUsageProviderFacet[] | null>(null);

  useEffect(() => {
    let active = true;
    zylaraApi
      .usageFacets(apiUrl)
      .then((data) => {
        if (active) setProviderFacets(data.providers);
      })
      .catch(() => {
        /* fallback: fixed provider list below */
      });
    return () => {
      active = false;
    };
  }, [apiUrl]);

  const providerOptions: ZylaraUsageProviderFacet[] =
    providerFacets ??
    UPSTREAM_PROVIDER_IDS.map((id) => ({ id, requests: 0, enabled: true }));
  const providerLabel = (id: string) => {
    const option = providerOptions.find((item) => item.id === id);
    const label = upstreamProviderLabel(id);
    return option && !option.enabled ? `${label} (${t('common.providerDisabled')})` : label;
  };

  const filterParams = useCallback((): ZylaraUsageParams => {
    const params: ZylaraUsageParams = { ...usagePresetRange(period) };
    const trimmedModel = model.trim();
    if (trimmedModel) params.model = trimmedModel;
    if (provider) params.provider = provider;
    if (status) params.status = status;
    return params;
  }, [period, model, provider, status]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setErrorKey(null);
      setLoadMoreError(null);
      const base = filterParams();
      Promise.all([
        zylaraApi.usageSummary(apiUrl, { ...base, groupBy: 'day' }),
        zylaraApi.usage(apiUrl, { ...base, limit: 20 }),
      ])
        .then(([nextSummary, page]) => {
          if (!active) return;
          setSummary(nextSummary);
          setUsage(page.items);
          setCursor(page.nextCursor ?? null);
        })
        .catch((error: unknown) => {
          if (!active) return;
          const key = consoleErrorKey(error);
          if (key === 'errors.unauthorized') {
            onUnauthorized();
            return;
          }
          setErrorKey(key);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [apiUrl, filterParams, onUnauthorized, reloadToken]);

  const loadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const page = await zylaraApi.usage(apiUrl, { ...filterParams(), limit: 20, cursor });
      setUsage((current) => [...current, ...page.items]);
      setCursor(page.nextCursor ?? null);
    } catch (error) {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setLoadMoreError(key);
    } finally {
      setLoadingMore(false);
    }
  };

  const totals = summary?.totals;
  const groups = summary?.groups ?? [];
  const maxCost = Math.max(1, ...groups.map((group) => group.costMicroCredits));
  const labelStep = Math.max(1, Math.ceil(groups.length / 7));
  const totalTokens = totals ? totalUsageTokens(totals) : 0;

  return (
    <div className="flex flex-col gap-4">
      <ConsoleCard title={t('usage.title')} description={t('usage.subtitle')}>
        <div
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          role="group"
          aria-label={t('usage.filtersLabel')}
        >
          <div>
            <ConsoleLabel htmlFor="zylara-usage-period">{t('usage.period')}</ConsoleLabel>
            <select
              id="zylara-usage-period"
              className="ui-input mt-1.5"
              value={period}
              onChange={(event) => setPeriod(event.target.value as UsagePeriodPreset)}
            >
              <option value="7d">{t('usage.period7d')}</option>
              <option value="30d">{t('usage.period30d')}</option>
              <option value="90d">{t('usage.period90d')}</option>
              <option value="all">{t('usage.periodAll')}</option>
            </select>
          </div>

          <div>
            <ConsoleLabel htmlFor="zylara-usage-model">{t('usage.model')}</ConsoleLabel>
            <input
              id="zylara-usage-model"
              className="ui-input mt-1.5"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={model}
              placeholder={t('usage.modelPlaceholder')}
              onChange={(event) => setModel(event.target.value)}
            />
          </div>

          <div>
            <ConsoleLabel htmlFor="zylara-usage-provider">{t('usage.provider')}</ConsoleLabel>
            <select
              id="zylara-usage-provider"
              className="ui-input mt-1.5"
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
            >
              <option value="">{t('usage.allProviders')}</option>
              {providerOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {providerLabel(option.id)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <ConsoleLabel htmlFor="zylara-usage-status">{t('usage.status')}</ConsoleLabel>
            <select
              id="zylara-usage-status"
              className="ui-input mt-1.5"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">{t('usage.allStatuses')}</option>
              <option value="completed">{t('usage.statusCompleted')}</option>
              <option value="error">{t('usage.statusError')}</option>
              <option value="cancelled">{t('usage.statusCancelled')}</option>
            </select>
          </div>
        </div>

        {errorKey ? (
          <ConsoleNotice
            tone="danger"
            role="alert"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadToken((value) => value + 1)}
              >
                {t('common.retry')}
              </Button>
            }
          >
            {t(errorKey)}
          </ConsoleNotice>
        ) : null}
      </ConsoleCard>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={t('usage.summaryLabel')}>
        <ConsoleStat label={t('usage.spent')} value={formatCredits(totals?.costMicroCredits ?? 0, locale)} />
        <ConsoleStat label={t('usage.requests')} value={formatTokens(totals?.requests ?? 0, locale)} />
        <ConsoleStat label={t('usage.tokens')} value={formatTokens(totalTokens, locale)} />
        <ConsoleStat label={t('usage.failed')} value={formatTokens(totals?.failedRequests ?? 0, locale)} />
      </div>

      <ConsoleCard title={t('usage.chartTitle')}>
        {loading && groups.length === 0 ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('usage.loading')}
          </p>
        ) : groups.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('usage.chartEmpty')}</p>
        ) : (
          <div className="ui-well px-3 py-3">
            <div role="img" aria-label={t('usage.chartAria')} className="flex h-32 items-end gap-1">
              {groups.map((group, index) => {
                const height = Math.max(2, Math.round((group.costMicroCredits / maxCost) * 100));
                const showLabel =
                  index === 0 || index === groups.length - 1 || index % labelStep === 0;
                return (
                  <div
                    key={group.key}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                    title={`${group.key}: ${formatCredits(group.costMicroCredits, locale)}`}
                  >
                    <div
                      className="w-full max-w-8 rounded-t bg-accent/70"
                      style={{ height: `${height}%` }}
                    />
                    <span className="h-3 w-full truncate text-center text-2xs leading-none text-foreground-subtle">
                      {showLabel ? group.key.slice(5) : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </ConsoleCard>

      <ConsoleCard title={t('usage.tableTitle')}>
        {loadMoreError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(loadMoreError)}
          </ConsoleNotice>
        ) : null}

        {loading && usage.length === 0 ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('usage.loading')}
          </p>
        ) : usage.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('usage.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-2xs text-foreground-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('usage.tableDate')}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('usage.tableModel')}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('usage.tableProvider')}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    {t('usage.tableStatus')}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    {t('usage.tableTokens')}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    {t('usage.tableCost')}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {t('usage.tableLatency')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {usage.map((item) => (
                  <tr key={item.id} className="border-b border-border/60">
                    <td className="whitespace-nowrap py-2 pr-3 text-foreground-muted">
                      {formatDate(item.createdAt, locale, {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td
                      className="max-w-[200px] truncate py-2 pr-3 font-mono text-2xs text-foreground"
                      title={item.modelId}
                    >
                      {item.modelId}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-foreground-muted">
                      {providerLabel(item.upstreamProvider)}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3">
                      <Badge
                        tone={
                          item.status === 'completed'
                            ? 'success'
                            : item.status === 'error'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {t(statusLabelKey(item.status))}
                      </Badge>
                      {item.usageEstimated ? (
                        <span className="ml-1.5 text-2xs text-foreground-subtle">
                          {t('usage.estimated')}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums text-foreground-muted">
                      {formatTokens(totalUsageTokens(item), locale)}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right font-medium tabular-nums text-foreground">
                      {formatCredits(item.costMicroCredits, locale)}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right tabular-nums text-foreground-muted">
                      {item.latencyMs != null ? `${formatTokens(item.latencyMs, locale)} ms` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {cursor ? (
          <div className="mt-3">
            <Button
              variant="ghost"
              size="sm"
              disabled={loadingMore}
              onClick={() => void loadMore()}
            >
              {loadingMore ? <Spinner /> : null}
              {t('usage.loadMore')}
            </Button>
          </div>
        ) : null}
      </ConsoleCard>
    </div>
  );
}
