'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { Spinner } from '@/components/ui/Spinner';
import { zylaraApi } from '@/lib/zylara/client';
import {
  analyticsRange,
  bucketForRange,
  DEFAULT_ANALYTICS_PERIOD,
  fillUsageSeries,
  isInvalidCustomRange,
  type AnalyticsPeriodPreset,
  type UsageMetric,
} from '@/lib/zylara/analytics';
import {
  formatCredits,
  formatTokens,
  totalUsageTokens,
  upstreamProviderLabel,
} from '@/lib/zylara/format';
import type {
  ZylaraUsageFacets,
  ZylaraUsageGroup,
  ZylaraUsageParams,
  ZylaraUsageTotals,
} from '@/lib/zylara/types';

import { UsageBreakdownList, UsageTimeSeriesChart } from './UsageAnalyticsCharts';
import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice, ConsoleStat } from './ZylaraConsoleUi';

function LoadingRow({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 text-xs text-foreground-muted">
      <Spinner />
      {label}
    </p>
  );
}

export function ZylaraAnalyticsPanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, onUnauthorized } = useZylaraConsole();

  const [period, setPeriod] = useState<AnalyticsPeriodPreset>(DEFAULT_ANALYTICS_PERIOD);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [model, setModel] = useState('');
  const [provider, setProvider] = useState('');
  const [apiKeyId, setApiKeyId] = useState('');
  const [metric, setMetric] = useState<UsageMetric>('cost');

  const [facets, setFacets] = useState<ZylaraUsageFacets | null>(null);
  const [facetsLoading, setFacetsLoading] = useState(true);
  const [facetsError, setFacetsError] = useState<string | null>(null);
  const [facetsReload, setFacetsReload] = useState(0);

  const [totals, setTotals] = useState<ZylaraUsageTotals | null>(null);
  const [series, setSeries] = useState<ZylaraUsageGroup[]>([]);
  const [byModel, setByModel] = useState<ZylaraUsageGroup[]>([]);
  const [byProvider, setByProvider] = useState<ZylaraUsageGroup[]>([]);
  const [byApiKey, setByApiKey] = useState<ZylaraUsageGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const range = useMemo(
    () => analyticsRange(period, { from: customFrom, to: customTo }),
    [period, customFrom, customTo],
  );
  const invalidRange = isInvalidCustomRange(period, { from: customFrom, to: customTo });
  const bucket = bucketForRange(period, range);

  useEffect(() => {
    let active = true;
    setFacetsLoading(true);
    setFacetsError(null);
    zylaraApi
      .usageFacets(apiUrl)
      .then((data) => {
        if (active) setFacets(data);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const key = consoleErrorKey(error);
        if (key === 'errors.unauthorized') {
          onUnauthorized();
          return;
        }
        setFacetsError(key);
      })
      .finally(() => {
        if (active) setFacetsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiUrl, facetsReload, onUnauthorized]);

  useEffect(() => {
    if (invalidRange) {
      setLoading(false);
      setErrorKey(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setErrorKey(null);
      const base: ZylaraUsageParams = { ...range };
      if (model) base.model = model;
      if (provider) base.provider = provider;
      if (apiKeyId) base.apiKeyId = apiKeyId;
      Promise.all([
        zylaraApi.usageSummary(apiUrl, { ...base, groupBy: bucket }),
        zylaraApi.usageSummary(apiUrl, { ...base, groupBy: 'model' }),
        zylaraApi.usageSummary(apiUrl, { ...base, groupBy: 'provider' }),
        zylaraApi.usageSummary(apiUrl, { ...base, groupBy: 'apiKey' }),
      ])
        .then(([seriesSummary, modelSummary, providerSummary, apiKeySummary]) => {
          if (!active) return;
          setTotals(seriesSummary.totals);
          setSeries(fillUsageSeries(seriesSummary.groups, bucket, range));
          setByModel(modelSummary.groups);
          setByProvider(providerSummary.groups);
          setByApiKey(apiKeySummary.groups);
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
  }, [apiUrl, bucket, invalidRange, model, onUnauthorized, provider, apiKeyId, range, reloadToken]);

  const apiKeyLabel = useCallback(
    (key: string) => {
      if (!key) return t('analytics.noApiKey');
      const found = facets?.apiKeys.find((item) => item.id === key);
      if (!found) return key;
      const base = t('analytics.apiKeyOption', {
        name: found.name,
        lastFour: found.lastFour,
      });
      return found.revoked ? `${base} (${t('analytics.revoked')})` : base;
    },
    [facets, t],
  );

  const providerLabel = useCallback(
    (key: string) => {
      const label = upstreamProviderLabel(key);
      const enabled = facets?.providers.find((item) => item.id === key)?.enabled;
      return enabled === false ? `${label} (${t('common.providerDisabled')})` : label;
    },
    [facets, t],
  );

  const clearFilters = () => {
    setPeriod(DEFAULT_ANALYTICS_PERIOD);
    setCustomFrom('');
    setCustomTo('');
    setModel('');
    setProvider('');
    setApiKeyId('');
  };

  const hasActiveFilters =
    period !== DEFAULT_ANALYTICS_PERIOD ||
    Boolean(model || provider || apiKeyId) ||
    (period === 'custom' && Boolean(customFrom || customTo));

  const totalTokens = totals ? totalUsageTokens(totals) : 0;
  const failedRequests = totals?.failedRequests ?? 0;
  const chartTitle =
    metric === 'cost'
      ? bucket === 'hour'
        ? t('analytics.hourlyCostTitle')
        : t('analytics.dailyCostTitle')
      : bucket === 'hour'
        ? t('analytics.hourlyTokensTitle')
        : t('analytics.dailyTokensTitle');
  const metricLabel =
    metric === 'cost' ? t('analytics.metricCost') : t('analytics.metricTokens');
  const breakdownLabels = {
    requests: t('analytics.metaRequests'),
    tokens: t('analytics.metaTokens'),
  };

  const models = facets?.models ?? [];
  const providers = facets?.providers ?? [];
  const apiKeys = facets?.apiKeys ?? [];
  const modelMissing = Boolean(model) && !models.some((item) => item.id === model);
  const providerMissing = Boolean(provider) && !providers.some((item) => item.id === provider);
  const apiKeyMissing = Boolean(apiKeyId) && !apiKeys.some((item) => item.id === apiKeyId);

  return (
    <div className="flex flex-col gap-4">
      <ConsoleCard
        title={t('analytics.filtersTitle')}
        description={t('analytics.filtersDescription')}
        action={
          <div className="flex items-center gap-2">
            {(loading && !invalidRange) || facetsLoading ? <Spinner /> : null}
            <Button variant="ghost" size="sm" disabled={!hasActiveFilters} onClick={clearFilters}>
              {t('analytics.clearFilters')}
            </Button>
          </div>
        }
      >
        <div
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          role="group"
          aria-label={t('analytics.filtersLabel')}
        >
          <div>
            <ConsoleLabel htmlFor="zylara-analytics-period">{t('analytics.period')}</ConsoleLabel>
            <select
              id="zylara-analytics-period"
              className="ui-input mt-1.5"
              value={period}
              onChange={(event) => setPeriod(event.target.value as AnalyticsPeriodPreset)}
            >
              <option value="24h">{t('analytics.period24h')}</option>
              <option value="7d">{t('analytics.period7d')}</option>
              <option value="30d">{t('analytics.period30d')}</option>
              <option value="90d">{t('analytics.period90d')}</option>
              <option value="all">{t('analytics.periodAll')}</option>
              <option value="custom">{t('analytics.periodCustom')}</option>
            </select>
          </div>

          <div>
            <ConsoleLabel htmlFor="zylara-analytics-model">{t('analytics.model')}</ConsoleLabel>
            <select
              id="zylara-analytics-model"
              className="ui-input mt-1.5"
              value={model}
              onChange={(event) => setModel(event.target.value)}
            >
              <option value="">{t('analytics.allModels')}</option>
              {models.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id}
                </option>
              ))}
              {modelMissing ? <option value={model}>{model}</option> : null}
            </select>
          </div>

          <div>
            <ConsoleLabel htmlFor="zylara-analytics-provider">
              {t('analytics.provider')}
            </ConsoleLabel>
            <select
              id="zylara-analytics-provider"
              className="ui-input mt-1.5"
              value={provider}
              onChange={(event) => setProvider(event.target.value)}
            >
              <option value="">{t('analytics.allProviders')}</option>
              {providers.map((item) => (
                <option key={item.id} value={item.id}>
                  {providerLabel(item.id)}
                </option>
              ))}
              {providerMissing ? (
                <option value={provider}>{providerLabel(provider)}</option>
              ) : null}
            </select>
          </div>

          <div>
            <ConsoleLabel htmlFor="zylara-analytics-api-key">{t('analytics.apiKey')}</ConsoleLabel>
            <select
              id="zylara-analytics-api-key"
              className="ui-input mt-1.5"
              value={apiKeyId}
              onChange={(event) => setApiKeyId(event.target.value)}
            >
              <option value="">{t('analytics.allApiKeys')}</option>
              {apiKeys.map((item) => (
                <option key={item.id} value={item.id}>
                  {apiKeyLabel(item.id)}
                </option>
              ))}
              {apiKeyMissing ? <option value={apiKeyId}>{apiKeyLabel(apiKeyId)}</option> : null}
            </select>
          </div>
        </div>

        {period === 'custom' ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <ConsoleLabel htmlFor="zylara-analytics-from">{t('analytics.from')}</ConsoleLabel>
              <input
                id="zylara-analytics-from"
                className="ui-input mt-1.5"
                type="date"
                value={customFrom}
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </div>
            <div>
              <ConsoleLabel htmlFor="zylara-analytics-to">{t('analytics.to')}</ConsoleLabel>
              <input
                id="zylara-analytics-to"
                className="ui-input mt-1.5"
                type="date"
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </div>
          </div>
        ) : null}

        {invalidRange ? (
          <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {t('analytics.invalidRange')}
          </p>
        ) : null}

        {facetsError ? (
          <div className="mt-3">
            <ConsoleNotice
              tone="danger"
              role="alert"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setFacetsReload((value) => value + 1)}
                >
                  {t('common.retry')}
                </Button>
              }
            >
              {t(facetsError)}
            </ConsoleNotice>
          </div>
        ) : null}
      </ConsoleCard>

      {invalidRange ? null : errorKey ? (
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
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3" aria-label={t('analytics.summaryLabel')}>
            <ConsoleStat
              label={t('analytics.cost')}
              value={formatCredits(totals?.costMicroCredits ?? 0, locale)}
            />
            <ConsoleStat
              label={t('analytics.requests')}
              value={formatTokens(totals?.requests ?? 0, locale)}
              hint={
                failedRequests > 0
                  ? t('analytics.failedHint', { count: failedRequests })
                  : undefined
              }
            />
            <ConsoleStat
              label={t('analytics.tokens')}
              value={formatTokens(totalTokens, locale)}
            />
          </div>

          <ConsoleCard
            title={chartTitle}
            description={t('analytics.chartSubtitle')}
            action={
              <CapsuleTabs
                idBase="zylara-analytics-metric"
                items={[
                  { id: 'cost', label: t('analytics.metricCost') },
                  { id: 'tokens', label: t('analytics.metricTokens') },
                ]}
                value={metric}
                onChange={(id) => setMetric(id as UsageMetric)}
                label={t('analytics.metricLabel')}
                size="sm"
              />
            }
          >
            <div
              id="zylara-analytics-metric-panel"
              role="tabpanel"
              aria-labelledby={`zylara-analytics-metric-tab-${metric}`}
            >
              {loading && !totals ? (
                <LoadingRow label={t('analytics.loading')} />
              ) : (
                <>
                  <UsageTimeSeriesChart
                    groups={series}
                    bucket={bucket}
                    metric={metric}
                    locale={locale}
                    ariaLabel={t('analytics.chartAria', { metric: metricLabel })}
                    emptyTitle={t('analytics.emptyTitle')}
                    emptyBody={t('analytics.emptyBody')}
                  />
                  <p className="mt-2 text-2xs text-foreground-subtle">
                    {t('analytics.timezoneHint')}
                  </p>
                </>
              )}
            </div>
          </ConsoleCard>

          <ConsoleCard
            title={t('analytics.byModelTitle')}
            description={t('analytics.byModelSubtitle')}
            action={
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge>{t('analytics.modelCount', { count: byModel.length })}</Badge>
                <Badge>{t('analytics.providerCount', { count: byProvider.length })}</Badge>
              </div>
            }
          >
            {loading && !totals ? (
              <LoadingRow label={t('analytics.loading')} />
            ) : (
              <UsageBreakdownList
                groups={byModel}
                metric={metric}
                locale={locale}
                labelFor={(key) => key}
                emptyTitle={t('analytics.byModelEmptyTitle')}
                emptyBody={t('analytics.byModelEmptyBody')}
                labels={breakdownLabels}
              />
            )}
          </ConsoleCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <ConsoleCard
              title={t('analytics.byProviderTitle')}
              description={t('analytics.byProviderSubtitle')}
            >
              {loading && !totals ? (
                <LoadingRow label={t('analytics.loading')} />
              ) : (
                <UsageBreakdownList
                  groups={byProvider}
                  metric={metric}
                  locale={locale}
                  labelFor={providerLabel}
                  emptyTitle={t('analytics.byProviderEmptyTitle')}
                  emptyBody={t('analytics.byProviderEmptyBody')}
                  labels={breakdownLabels}
                />
              )}
            </ConsoleCard>

            <ConsoleCard
              title={t('analytics.byApiKeyTitle')}
              description={t('analytics.byApiKeySubtitle')}
            >
              {loading && !totals ? (
                <LoadingRow label={t('analytics.loading')} />
              ) : (
                <UsageBreakdownList
                  groups={byApiKey}
                  metric={metric}
                  locale={locale}
                  labelFor={apiKeyLabel}
                  emptyTitle={t('analytics.byApiKeyEmptyTitle')}
                  emptyBody={t('analytics.byApiKeyEmptyBody')}
                  labels={breakdownLabels}
                />
              )}
            </ConsoleCard>
          </div>
        </>
      )}
    </div>
  );
}
