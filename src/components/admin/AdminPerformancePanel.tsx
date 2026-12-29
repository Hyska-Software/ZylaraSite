'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type {
  AdminPerformanceRange,
  AdminPerformanceSnapshot,
} from '@/lib/admin/types';
import {
  formatDate,
  formatTokens,
  formatUsdMicros,
  upstreamProviderLabel,
} from '@/lib/zylara/format';
import {
  ConsoleNotice,
  ConsoleStat,
} from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { MonitoringBarChart } from './AdminMonitoringCharts';
import { PerformanceLineChart } from './AdminPerformanceCharts';
import { AdminSection, AdminTableWrap } from './AdminUi';

const RANGES: AdminPerformanceRange[] = ['1h', '24h', '7d'];

function formatDecimal(
  value: number | null | undefined,
  locale: string,
  digits = 2,
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatPercentValue(
  value: number | null | undefined,
  locale: string,
  digits = 1,
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)}%`;
}

function formatFractionPercent(
  value: number | null | undefined,
  locale: string,
  digits = 2,
): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: digits,
  }).format(value);
}

function formatLatency(value: number | null | undefined, locale: string): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (value >= 1000) return `${formatDecimal(value / 1000, locale, 2)} s`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)} ms`;
}

function formatCompact(value: number, locale: string): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(Math.max(0, value));
}

function formatBytes(value: number | null | undefined, locale: string): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let amount = Math.max(0, value);
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : amount >= 100 ? 0 : amount >= 10 ? 1 : 2;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(amount)} ${units[unit]}`;
}

function formatBytesPerSec(value: number | null | undefined, locale: string): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${formatBytes(value, locale)}/s`;
}

function formatAxisBytesPerSec(value: number, locale: string): string {
  return `${formatBytes(value, locale)}/s`;
}

function formatBucket(
  iso: string,
  range: AdminPerformanceRange,
  locale: string,
  long = false,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (range === '7d') {
    if (long) {
      return `${new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      }).format(date)} UTC`;
    }
    return `${new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'UTC',
    }).format(date)} UTC`;
  }
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    ...(long || range === '24h' ? { month: '2-digit', day: '2-digit' } : {}),
  };
  return `${new Intl.DateTimeFormat(locale, options).format(date)} UTC`;
}

function formatDateTime(value: string | null | undefined, locale: string): string {
  if (!value) return '—';
  return formatDate(value, locale, { dateStyle: 'short', timeStyle: 'short' });
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-foreground-muted">{label}</dt>
      <dd className="shrink-0 text-right font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

export function AdminPerformancePanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, onUnauthorized } = useAdminConsole();

  const [range, setRange] = useState<AdminPerformanceRange>('1h');
  const [data, setData] = useState<AdminPerformanceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    adminApi
      .performance(apiUrl, range)
      .then((response) => {
        if (active) setData(response);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (isAdminUnauthorized(error)) {
          onUnauthorized();
          return;
        }
        setErrorKey(adminErrorKey(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiUrl, range, reloadToken, onUnauthorized]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setReloadToken((value) => value + 1);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const changeRange = (next: AdminPerformanceRange) => {
    if (next === range) return;
    setData(null);
    setRange(next);
  };

  const header = (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="inline-flex items-center gap-1 rounded-2xl bg-surface p-1 ring-1 ring-inset ring-border"
        role="group"
        aria-label={t('performance.rangeLabel')}
      >
        {RANGES.map((option) => (
          <Button
            key={option}
            variant={range === option ? 'subtle' : 'ghost'}
            size="sm"
            aria-pressed={range === option}
            onClick={() => changeRange(option)}
          >
            {t(`performance.range.${option}`)}
          </Button>
        ))}
      </div>
      <Button
        variant="ghost"
        size="sm"
        disabled={loading}
        onClick={() => setReloadToken((value) => value + 1)}
      >
        {loading ? <Spinner /> : null}
        {t('shell.refresh')}
      </Button>
    </div>
  );

  const host = data?.host;
  const latest = host?.latest ?? null;
  const app = data?.app;
  const summary = app?.summary;

  const bucketLabel = (iso: string, long = false): string =>
    formatBucket(iso, data?.range ?? range, locale, long);

  return (
    <div className="flex flex-col gap-4">
      <AdminSection
        title={t('performance.title')}
        description={t('performance.subtitle')}
        action={header}
      >
        {errorKey && !data ? (
          <ConsoleNotice
            tone="danger"
            role="alert"
            title={t('performance.errorTitle')}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadToken((value) => value + 1)}
              >
                {t('shell.retry')}
              </Button>
            }
          >
            {t(errorKey)}
          </ConsoleNotice>
        ) : !data && loading ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('performance.loading')}
          </p>
        ) : data ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-foreground-subtle">
            <span>
              {t('performance.updatedAt', {
                date: formatDateTime(data.generatedAt, locale),
              })}
            </span>
            <span>{t('performance.autoRefresh')}</span>
          </div>
        ) : null}
      </AdminSection>

      {data && host ? (
        <AdminSection
          title={t('performance.host.title')}
          description={t('performance.host.description')}
        >
          {!host.configured ? (
            <ConsoleNotice
              tone="neutral"
              title={t('performance.host.notConfiguredTitle')}
            >
              {t('performance.host.notConfiguredBody')}
            </ConsoleNotice>
          ) : !latest ? (
            <ConsoleNotice tone="warning" title={t('performance.host.noDataTitle')}>
              {t('performance.host.noDataBody')}
            </ConsoleNotice>
          ) : (
            <div className="flex flex-col gap-4">
              {latest.stale ? (
                <ConsoleNotice tone="warning" title={t('performance.host.staleTitle')}>
                  {t('performance.host.staleBody', { seconds: latest.ageSeconds })}
                </ConsoleNotice>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <ConsoleStat
                  label={t('performance.host.cpu')}
                  value={formatPercentValue(latest.cpuPercent, locale)}
                  hint={t('performance.host.coresValue', { cores: latest.cores })}
                />
                <ConsoleStat
                  label={t('performance.host.memory')}
                  value={formatPercentValue(latest.memoryUsedPercent, locale)}
                  hint={t('performance.host.memoryHint', {
                    used: formatBytes(latest.memoryUsedBytes, locale),
                    total: formatBytes(latest.memoryTotalBytes, locale),
                  })}
                />
                <ConsoleStat
                  label={t('performance.host.disk')}
                  value={formatPercentValue(latest.diskUsedPercent, locale)}
                  hint={t('performance.host.diskHint', {
                    used: formatBytes(latest.diskUsedBytes, locale),
                    total: formatBytes(latest.diskTotalBytes, locale),
                  })}
                />
                <ConsoleStat
                  label={t('performance.host.load')}
                  value={formatDecimal(latest.load1, locale, 2)}
                  hint={t('performance.host.loadHint', {
                    load5: formatDecimal(latest.load5, locale, 2),
                    load15: formatDecimal(latest.load15, locale, 2),
                  })}
                />
              </div>

              <div className="ui-well px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('performance.host.detailsTitle')}
                </p>
                <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-2xs md:grid-cols-2">
                  <MetricRow
                    label={t('performance.host.cores')}
                    value={String(latest.cores)}
                  />
                  <MetricRow
                    label={t('performance.host.uptime')}
                    value={
                      latest.uptimeSeconds == null
                        ? '—'
                        : t('performance.host.uptimeValue', {
                            days: Math.floor(latest.uptimeSeconds / 86_400),
                            hours: Math.floor((latest.uptimeSeconds % 86_400) / 3_600),
                            minutes: Math.floor((latest.uptimeSeconds % 3_600) / 60),
                          })
                    }
                  />
                  <MetricRow
                    label={t('performance.host.swap')}
                    value={
                      latest.swapTotalBytes > 0
                        ? t('performance.host.swapHint', {
                            used: formatBytes(latest.swapUsedBytes, locale),
                            total: formatBytes(latest.swapTotalBytes, locale),
                          })
                        : t('performance.host.swapUnavailable')
                    }
                  />
                  <MetricRow
                    label={t('performance.host.collected')}
                    value={t('performance.host.ageSeconds', {
                      seconds: latest.ageSeconds,
                    })}
                  />
                  <MetricRow
                    label={t('performance.host.network')}
                    value={t('performance.host.networkValue', {
                      rx: formatBytesPerSec(latest.netRxBytesPerSec, locale),
                      tx: formatBytesPerSec(latest.netTxBytesPerSec, locale),
                    })}
                  />
                  <MetricRow
                    label={t('performance.host.diskIo')}
                    value={t('performance.host.diskIoValue', {
                      read: formatBytesPerSec(latest.diskReadBytesPerSec, locale),
                      write: formatBytesPerSec(latest.diskWriteBytesPerSec, locale),
                    })}
                  />
                </dl>
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                <div>
                  <h3 className="mb-2 text-xs font-medium text-foreground">
                    {t('performance.charts.hostUsageTitle')}
                  </h3>
                  <PerformanceLineChart
                    ariaLabel={t('performance.charts.hostUsageAria', {
                      range: t(`performance.range.${data.range}`),
                    })}
                    points={host.series.map((point) => ({
                      label: bucketLabel(point.bucketStart),
                      tooltip: bucketLabel(point.bucketStart, true),
                    }))}
                    series={[
                      {
                        label: t('performance.charts.cpu'),
                        values: host.series.map((point) => point.cpuPercent),
                        tone: 'accent',
                      },
                      {
                        label: t('performance.charts.memory'),
                        values: host.series.map((point) => point.memoryUsedPercent),
                        tone: 'warning',
                      },
                    ]}
                    formatValue={(value) => formatPercentValue(value, locale, 0)}
                    emptyLabel={t('performance.charts.hostUsageEmpty')}
                  />
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-medium text-foreground">
                    {t('performance.charts.hostIoTitle')}
                  </h3>
                  <PerformanceLineChart
                    ariaLabel={t('performance.charts.hostIoAria', {
                      range: t(`performance.range.${data.range}`),
                    })}
                    points={host.series.map((point) => ({
                      label: bucketLabel(point.bucketStart),
                      tooltip: bucketLabel(point.bucketStart, true),
                    }))}
                    series={[
                      {
                        label: t('performance.host.netRx'),
                        values: host.series.map((point) => point.netRxBytesPerSec),
                        tone: 'accent',
                      },
                      {
                        label: t('performance.host.netTx'),
                        values: host.series.map((point) => point.netTxBytesPerSec),
                        tone: 'danger',
                      },
                      {
                        label: t('performance.host.diskRead'),
                        values: host.series.map((point) => point.diskReadBytesPerSec),
                        tone: 'warning',
                      },
                      {
                        label: t('performance.host.diskWrite'),
                        values: host.series.map((point) => point.diskWriteBytesPerSec),
                        tone: 'neutral',
                      },
                    ]}
                    formatValue={(value) => formatAxisBytesPerSec(value, locale)}
                    emptyLabel={t('performance.charts.hostIoEmpty')}
                  />
                </div>
              </div>
            </div>
          )}
        </AdminSection>
      ) : null}

      {data && app && summary ? (
        <AdminSection
          title={t('performance.app.title')}
          description={t('performance.app.description')}
        >
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <ConsoleStat
                label={t('performance.app.requests')}
                value={formatTokens(summary.requests, locale)}
                hint={t('performance.app.requestsHint', {
                  success: formatFractionPercent(summary.successRate, locale, 1),
                  failed: formatTokens(summary.failed, locale),
                })}
              />
              <ConsoleStat
                label={t('performance.app.latencyP95')}
                value={formatLatency(summary.p95LatencyMs, locale)}
                hint={t('performance.app.latencyHint', {
                  avg: formatLatency(summary.avgLatencyMs, locale),
                })}
              />
              <ConsoleStat
                label={t('performance.app.errors')}
                value={formatTokens(summary.failed, locale)}
                hint={t('performance.app.errorsHint', {
                  server: formatTokens(summary.serverErrors, locale),
                })}
              />
              <ConsoleStat
                label={t('performance.app.ttftP95')}
                value={formatLatency(summary.ttftP95Ms, locale)}
                hint={t('performance.app.ttftHint')}
              />
              <ConsoleStat
                label={t('performance.app.tokensPerSecond')}
                value={
                  summary.outputTokensPerSecond == null
                    ? '—'
                    : t('performance.app.tokensPerSecondValue', {
                        value: formatDecimal(
                          summary.outputTokensPerSecond,
                          locale,
                          summary.outputTokensPerSecond >= 100 ? 0 : 1,
                        ),
                      })
                }
                hint={t('performance.app.tokensPerSecondHint')}
              />
              <ConsoleStat
                label={t('performance.app.cacheHit')}
                value={formatFractionPercent(summary.cacheHitRate, locale, 1)}
                hint={t('performance.app.cacheHitHint', {
                  cached: formatTokens(summary.cacheReadTokens, locale),
                  input: formatTokens(summary.inputTokens, locale),
                })}
              />
              <ConsoleStat
                label={t('performance.app.cost')}
                value={formatUsdMicros(summary.costMicros, locale)}
                hint={t('performance.app.costHint', {
                  per1k:
                    summary.costPer1kTokensMicros == null
                      ? '—'
                      : formatUsdMicros(summary.costPer1kTokensMicros, locale),
                  tokens: formatTokens(summary.totalTokens, locale),
                })}
              />
              <ConsoleStat
                label={t('performance.app.totalTokens')}
                value={formatTokens(summary.totalTokens, locale)}
                hint={t('performance.app.totalTokensHint', {
                  input: formatTokens(summary.inputTokens, locale),
                  output: formatTokens(summary.outputTokens, locale),
                  cacheRead: formatTokens(summary.cacheReadTokens, locale),
                  cacheWrite: formatTokens(summary.cacheWriteTokens, locale),
                })}
              />
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-medium text-foreground">
                  {t('performance.charts.requestsTitle')}
                </h3>
                <MonitoringBarChart
                  ariaLabel={t('performance.charts.requestsAria', {
                    range: t(`performance.range.${data.range}`),
                  })}
                  points={app.series.map((point) => ({
                    label: bucketLabel(point.bucketStart),
                    tooltip: bucketLabel(point.bucketStart, true),
                  }))}
                  series={[
                    {
                      label: t('performance.charts.requests'),
                      values: app.series.map((point) => point.requests),
                      tone: 'accent',
                    },
                    {
                      label: t('performance.charts.failed'),
                      values: app.series.map((point) => point.failed),
                      tone: 'danger',
                    },
                  ]}
                  formatValue={(value) => formatTokens(Math.round(value), locale)}
                  emptyLabel={t('performance.charts.requestsEmpty')}
                />
              </div>
              <div>
                <h3 className="mb-2 text-xs font-medium text-foreground">
                  {t('performance.charts.latencyTitle')}
                </h3>
                <PerformanceLineChart
                  ariaLabel={t('performance.charts.latencyAria', {
                    range: t(`performance.range.${data.range}`),
                  })}
                  points={app.series.map((point) => ({
                    label: bucketLabel(point.bucketStart),
                    tooltip: bucketLabel(point.bucketStart, true),
                  }))}
                  series={[
                    {
                      label: t('performance.charts.latencyP95'),
                      values: app.series.map((point) => point.p95LatencyMs),
                      tone: 'accent',
                    },
                    {
                      label: t('performance.charts.ttftP95'),
                      values: app.series.map((point) => point.ttftP95Ms),
                      tone: 'warning',
                    },
                  ]}
                  formatValue={(value) => formatLatency(value, locale)}
                  emptyLabel={t('performance.charts.latencyEmpty')}
                />
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-medium text-foreground">
                {t('performance.charts.tokensTitle')}
              </h3>
              <PerformanceLineChart
                ariaLabel={t('performance.charts.tokensAria', {
                  range: t(`performance.range.${data.range}`),
                })}
                points={app.series.map((point) => ({
                  label: bucketLabel(point.bucketStart),
                  tooltip: bucketLabel(point.bucketStart, true),
                }))}
                series={[
                  {
                    label: t('performance.charts.inputTokens'),
                    values: app.series.map((point) => point.inputTokens),
                    tone: 'accent',
                  },
                  {
                    label: t('performance.charts.outputTokens'),
                    values: app.series.map((point) => point.outputTokens),
                    tone: 'danger',
                  },
                  {
                    label: t('performance.charts.cacheReadTokens'),
                    values: app.series.map((point) => point.cacheReadTokens),
                    tone: 'warning',
                  },
                ]}
                formatValue={(value) => formatCompact(value, locale)}
                emptyLabel={t('performance.charts.tokensEmpty')}
              />
            </div>

            <div className="ui-well px-4 py-3 text-xs">
              <p className="text-2xs font-medium text-foreground-muted">
                {t('performance.app.modelsTitle')}
              </p>
              {app.models.length === 0 ? (
                <p className="mt-2 text-xs text-foreground-muted">
                  {t('performance.app.noModels')}
                </p>
              ) : (
                <AdminTableWrap>
                  <table className="mt-2 w-full min-w-[820px] text-left text-2xs">
                    <thead className="text-foreground-muted">
                      <tr className="border-b border-border">
                        <th className="py-1.5 pr-3 font-medium">
                          {t('performance.app.columns.model')}
                        </th>
                        <th className="py-1.5 pr-3 font-medium">
                          {t('performance.app.columns.provider')}
                        </th>
                        <th className="py-1.5 pr-3 text-right font-medium">
                          {t('performance.app.columns.requests')}
                        </th>
                        <th className="py-1.5 pr-3 text-right font-medium">
                          {t('performance.app.columns.failed')}
                        </th>
                        <th className="py-1.5 pr-3 text-right font-medium">
                          {t('performance.app.columns.tokens')}
                        </th>
                        <th className="py-1.5 pr-3 text-right font-medium">
                          {t('performance.app.columns.cacheRead')}
                        </th>
                        <th className="py-1.5 pr-3 text-right font-medium">
                          {t('performance.app.columns.cost')}
                        </th>
                        <th className="py-1.5 pr-3 text-right font-medium">
                          {t('performance.app.columns.p95')}
                        </th>
                        <th className="py-1.5 text-right font-medium">
                          {t('performance.app.columns.ttft')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {app.models.map((model) => (
                        <tr
                          key={`${model.provider}-${model.modelId}`}
                          className="border-b border-border last:border-0"
                        >
                          <td className="py-1.5 pr-3 font-mono text-foreground">
                            {model.modelId}
                          </td>
                          <td className="py-1.5 pr-3 text-foreground-muted">
                            {upstreamProviderLabel(model.provider)}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                            {formatTokens(model.requests, locale)}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                            {formatTokens(model.failed, locale)}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                            {t('performance.app.tokensInOut', {
                              input: formatTokens(model.inputTokens, locale),
                              output: formatTokens(model.outputTokens, locale),
                            })}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                            {formatTokens(model.cacheReadTokens, locale)}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                            {formatUsdMicros(model.costMicros, locale)}
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                            {formatLatency(model.p95LatencyMs, locale)}
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-foreground-muted">
                            {formatLatency(model.ttftP95Ms, locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </AdminTableWrap>
              )}
            </div>
          </div>
        </AdminSection>
      ) : null}
    </div>
  );
}
