'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type {
  AdminMonitoringAlert,
  AdminMonitoringRange,
  AdminMonitoringSnapshot,
} from '@/lib/admin/types';
import {
  formatCredits,
  formatDate,
  formatTokens,
  formatUsdFromCents,
  formatUsdMicros,
} from '@/lib/zylara/format';
import {
  ConsoleNotice,
  ConsoleStat,
} from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { MonitoringBarChart } from './AdminMonitoringCharts';
import { AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

const STATUS_KEYS: Record<string, string> = {
  ok: 'monitoring.status.ok',
  failed: 'monitoring.status.failed',
  stale: 'monitoring.status.stale',
  never: 'monitoring.status.never',
  pending: 'monitoring.status.pending',
  unavailable: 'monitoring.status.unavailable',
  degraded: 'monitoring.status.degraded',
  not_ready: 'monitoring.status.not_ready',
};

function statusKey(status: string): string | null {
  return STATUS_KEYS[status] ?? null;
}

function badgeStatus(status: string): string {
  if (status === 'ok') return 'active';
  if (status === 'failed' || status === 'unavailable') return 'deleted';
  if (status === 'stale' || status === 'degraded' || status === 'pending' || status === 'not_ready') {
    return 'suspended';
  }
  return 'inherited';
}

function formatPercent(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function formatMs(value: number | null | undefined, locale: string): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${formatTokens(Math.round(value), locale)} ms`;
}

function formatBucket(
  iso: string,
  bucket: 'hour' | 'day',
  locale: string,
  long = false,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (bucket === 'hour') {
    return (
      new Intl.DateTimeFormat(locale, {
        ...(long ? { month: '2-digit', day: '2-digit' } : {}),
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      }).format(date) + ' UTC'
    );
  }
  return new Intl.DateTimeFormat(locale, {
    ...(long ? { dateStyle: 'medium' as const } : { day: '2-digit', month: '2-digit' }),
    timeZone: 'UTC',
  }).format(date);
}

function metaNumber(metadata: Record<string, unknown>, key: string): number {
  const value = metadata[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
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

export function AdminMonitoringPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, run, onUnauthorized, canWrite } = useAdminConsole();

  const [range, setRange] = useState<AdminMonitoringRange>('24h');
  const [data, setData] = useState<AdminMonitoringSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    adminApi
      .monitoring(apiUrl, range)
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

  const fail = (error: unknown) => {
    const key = adminErrorKey(error);
    if (key === 'errors.unauthorized') {
      onUnauthorized();
      return;
    }
    if (key === 'errors.reauth_cancelled') return;
    setActionError(key);
  };

  const changeRange = (next: AdminMonitoringRange) => {
    if (next === range) return;
    setData(null);
    setRange(next);
  };

  const evaluateNow = async () => {
    setBusy('evaluate');
    setActionError(null);
    setNotice(null);
    try {
      const result = await run((csrf) => adminApi.evaluateMonitoring(apiUrl, csrf));
      setNotice(
        t('monitoring.notices.evaluated', {
          open: result.alertsOpen,
          sent: result.notificationsSent,
        }),
      );
      setReloadToken((value) => value + 1);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const acknowledge = async (ruleKey: string) => {
    setBusy(`ack:${ruleKey}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) => adminApi.acknowledgeMonitoringAlert(apiUrl, csrf, ruleKey));
      setNotice(t('monitoring.notices.acknowledged'));
      setReloadToken((value) => value + 1);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const statusLabel = (status: string): string => {
    const key = statusKey(status);
    return key ? t(key) : status;
  };

  const alertSummary = (alert: AdminMonitoringAlert): string | null => {
    const metadata = alert.metadata ?? {};
    switch (alert.ruleKey) {
      case 'stripe_events_unhealthy':
        return t('monitoring.rules.stripe_events_unhealthy.summary', {
          failed: metaNumber(metadata, 'failed24h'),
          stuck: metaNumber(metadata, 'stuckPending'),
        });
      case 'sync_catalog_unhealthy':
        return t('monitoring.rules.sync_catalog_unhealthy.summary', {
          status: statusLabel(String(metadata.status ?? 'unavailable')),
        });
      case 'sync_prices_unhealthy':
        return t('monitoring.rules.sync_prices_unhealthy.summary', {
          status: statusLabel(String(metadata.status ?? 'unavailable')),
        });
      case 'cleanup_unhealthy':
        return t('monitoring.rules.cleanup_unhealthy.summary', {
          status: statusLabel(String(metadata.status ?? 'degraded')),
        });
      case 'inference_5xx_rate_high':
        return t('monitoring.rules.inference_5xx_rate_high.summary', {
          requests: metaNumber(metadata, 'requests'),
          errors: metaNumber(metadata, 'serverErrors'),
          rate: formatPercent(metaNumber(metadata, 'rate'), locale),
        });
      case 'credit_holds_stale':
        return t('monitoring.rules.credit_holds_stale.summary', {
          count: metaNumber(metadata, 'count'),
          amount: formatCredits(metaNumber(metadata, 'amountMicroCredits'), locale),
        });
      case 'wallet_ledger_mismatch':
        return t('monitoring.rules.wallet_ledger_mismatch.summary', {
          mismatches: metaNumber(metadata, 'mismatches'),
        });
      case 'admin_login_failures_high':
        return t('monitoring.rules.admin_login_failures_high.summary', {
          count: metaNumber(metadata, 'failedAttempts15m'),
        });
      default:
        return null;
    }
  };

  const header = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="inline-flex items-center gap-1 rounded-2xl bg-surface p-1 ring-1 ring-inset ring-border"
          role="group"
          aria-label={t('monitoring.rangeLabel')}
        >
          {(['24h', '7d'] as const).map((option) => (
            <Button
              key={option}
              variant={range === option ? 'subtle' : 'ghost'}
              size="sm"
              aria-pressed={range === option}
              onClick={() => changeRange(option)}
            >
              {t(`monitoring.range.${option}`)}
            </Button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={loading || busy !== null}
          onClick={() => setReloadToken((value) => value + 1)}
        >
          {loading ? <Spinner /> : null}
          {t('shell.refresh')}
        </Button>
        <Button
          variant="primary"
          size="sm"
          disabled={!canWrite || busy !== null || loading}
          onClick={() => void evaluateNow()}
        >
          {busy === 'evaluate' ? <Spinner /> : null}
          {busy === 'evaluate' ? t('monitoring.verifying') : t('monitoring.verifyNow')}
        </Button>
      </div>
    </div>
  );

  const alerts = data?.alerts;
  const notifications = alerts?.notifications;
  const alertItems = alerts?.items ?? [];
  const resolvedItems = alerts?.recentResolved ?? [];
  const health = data?.health;
  const checks = health?.checks;
  const jobs = data?.jobs;
  const traffic = data?.traffic;
  const credits = data?.credits;

  return (
    <div className="flex flex-col gap-4">
      {notice ? (
        <ConsoleNotice tone="success" role="status">
          {notice}
        </ConsoleNotice>
      ) : null}
      {actionError ? (
        <ConsoleNotice tone="danger" role="alert">
          {t(actionError)}
        </ConsoleNotice>
      ) : null}

      <AdminSection
        title={t('monitoring.title')}
        description={t('monitoring.subtitle')}
        action={header}
      >
        {errorKey && !data ? (
          <ConsoleNotice
            tone="danger"
            role="alert"
            title={t('monitoring.errorTitle')}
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
            {t('monitoring.loading')}
          </p>
        ) : data ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-foreground-subtle">
            <span>
              {t('monitoring.updatedAt', {
                date: formatDateTime(data.generatedAt, locale),
              })}
            </span>
            <span>{t('monitoring.autoRefresh')}</span>
          </div>
        ) : null}
      </AdminSection>

      {data && alerts && notifications ? (
        <AdminSection
          title={t('monitoring.alerts.title')}
          description={t('monitoring.alerts.subtitle', {
            interval: notifications.evalIntervalSecs,
          })}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="danger" dot>
                {t('monitoring.alerts.counts.critical')}: {alerts.counts.critical}
              </Badge>
              <Badge tone="warning" dot>
                {t('monitoring.alerts.counts.warning')}: {alerts.counts.warning}
              </Badge>
              <Badge tone="neutral">
                {t('monitoring.alerts.counts.open')}: {alerts.counts.open}
              </Badge>
              <Badge tone="accent">
                {t('monitoring.alerts.counts.acknowledged')}: {alerts.counts.acknowledged}
              </Badge>
              {alerts.evaluation ? (
                <span className="ml-auto text-2xs tabular-nums text-foreground-subtle">
                  {t('monitoring.alerts.evaluatedAt', {
                    date: formatDateTime(alerts.evaluation.lastFinishedAt ?? alerts.evaluation.lastStartedAt, locale),
                  })}
                </span>
              ) : (
                <span className="ml-auto text-2xs text-foreground-subtle">
                  {t('monitoring.alerts.neverEvaluated')}
                </span>
              )}
            </div>

            {alerts.evaluation && alerts.evaluation.status !== 'ok' ? (
              <ConsoleNotice tone="danger" role="alert">
                {t('monitoring.alerts.evaluationError')}
              </ConsoleNotice>
            ) : null}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-foreground-muted">
              {notifications.emailRecipients === 0 && !notifications.webhookConfigured ? (
                <span>{t('monitoring.alerts.notificationsDisabled')}</span>
              ) : (
                <>
                  <span>
                    {t('monitoring.alerts.emailCount', {
                      count: notifications.emailRecipients,
                    })}
                  </span>
                  <span>
                    {notifications.webhookConfigured
                      ? t('monitoring.alerts.webhookOn')
                      : t('monitoring.alerts.webhookOff')}
                  </span>
                </>
              )}
              <span>
                {t('monitoring.alerts.cooldown', {
                  minutes: Math.max(1, Math.round(notifications.cooldownSecs / 60)),
                })}
              </span>
            </div>

            {alertItems.length === 0 ? (
              <p className="text-xs text-foreground-muted">{t('monitoring.alerts.none')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {alertItems.map((alert) => {
                  const critical = alert.severity === 'critical';
                  const summary = alertSummary(alert);
                  return (
                    <li
                      key={alert.ruleKey}
                      className="ui-well flex flex-col gap-2 px-4 py-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={critical ? 'danger' : 'warning'} dot>
                          {critical
                            ? t('monitoring.alerts.severity.critical')
                            : t('monitoring.alerts.severity.warning')}
                        </Badge>
                        <h3 className="font-medium text-foreground">
                          {t(`monitoring.rules.${alert.ruleKey}.title`)}
                        </h3>
                        <Badge tone={alert.status === 'open' ? 'neutral' : 'accent'}>
                          {alert.status === 'open'
                            ? t('monitoring.alerts.status.open')
                            : t('monitoring.alerts.status.acknowledged')}
                        </Badge>
                        <code className="ml-auto font-mono text-2xs text-foreground-subtle">
                          {alert.ruleKey}
                        </code>
                      </div>
                      <p className="leading-relaxed text-foreground-muted">
                        {t(`monitoring.rules.${alert.ruleKey}.description`)}
                      </p>
                      {summary ? <p className="font-medium text-foreground">{summary}</p> : null}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-foreground-subtle">
                        <span>
                          {t('monitoring.alerts.firstDetected')}:{' '}
                          {formatDateTime(alert.firstDetectedAt, locale)}
                        </span>
                        <span>
                          {t('monitoring.alerts.lastDetected')}:{' '}
                          {formatDateTime(alert.lastDetectedAt, locale)}
                        </span>
                        <span>
                          {alert.lastNotifiedAt
                            ? `${t('monitoring.alerts.lastNotified')}: ${formatDateTime(alert.lastNotifiedAt, locale)}`
                            : t('monitoring.alerts.notNotified')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {alert.status === 'open' ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!canWrite || busy !== null}
                            onClick={() => void acknowledge(alert.ruleKey)}
                          >
                            {busy === `ack:${alert.ruleKey}` ? <Spinner /> : null}
                            {busy === `ack:${alert.ruleKey}`
                              ? t('monitoring.alerts.acknowledging')
                              : t('monitoring.alerts.acknowledge')}
                          </Button>
                        ) : (
                          <span className="text-2xs text-foreground-muted">
                            {t('monitoring.alerts.acknowledgedBy', {
                              label: alert.acknowledgedByLabel ?? '—',
                              date: formatDateTime(alert.acknowledgedAt, locale),
                            })}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {resolvedItems.length > 0 ? (
              <details className="text-xs">
                <summary className="cursor-pointer text-2xs font-medium text-accent">
                  {t('monitoring.alerts.recentResolvedTitle')} ({resolvedItems.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-1.5">
                  {resolvedItems.map((alert) => (
                    <li
                      key={`${alert.ruleKey}-${alert.resolvedAt ?? ''}`}
                      className="flex flex-wrap items-center gap-2 rounded-xl bg-surface px-3 py-2 text-2xs ring-1 ring-inset ring-border"
                    >
                      <Badge tone={alert.severity === 'critical' ? 'danger' : 'warning'}>
                        {alert.severity === 'critical'
                          ? t('monitoring.alerts.severity.critical')
                          : t('monitoring.alerts.severity.warning')}
                      </Badge>
                      <span className="font-medium text-foreground">
                        {t(`monitoring.rules.${alert.ruleKey}.title`)}
                      </span>
                      <span className="ml-auto text-foreground-subtle">
                        {t('monitoring.alerts.resolvedAt', {
                          date: formatDateTime(alert.resolvedAt, locale),
                        })}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </AdminSection>
      ) : null}

      {data && health && checks && jobs ? (
        <AdminSection
          title={t('monitoring.health.title')}
          description={t('monitoring.health.description')}
        >
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <ConsoleStat
                label={t('monitoring.health.overall')}
                value={statusLabel(health.status)}
                hint={
                  health.db
                    ? t('monitoring.health.databaseHint', { status: statusLabel(health.db) })
                    : undefined
                }
              />
              <ConsoleStat
                label={t('monitoring.health.uptime')}
                value={t('monitoring.uptimeValue', {
                  days: Math.floor((health.uptimeSeconds ?? 0) / 86_400),
                  hours: Math.floor(((health.uptimeSeconds ?? 0) % 86_400) / 3_600),
                  minutes: Math.floor(((health.uptimeSeconds ?? 0) % 3_600) / 60),
                })}
                hint={
                  health.version
                    ? t('monitoring.health.versionValue', {
                        version: health.version,
                        environment: health.environment ?? '—',
                      })
                    : undefined
                }
              />
              <ConsoleStat
                label={t('monitoring.health.database')}
                value={
                  checks.database
                    ? `${formatTokens(checks.database.latencyMs, locale)} ms`
                    : '—'
                }
                hint={
                  checks.database
                    ? t('monitoring.health.poolValue', {
                        size: checks.database.pool.size,
                        max: checks.database.pool.max,
                        idle: checks.database.pool.idle,
                      })
                    : undefined
                }
              />
              <ConsoleStat
                label={t('monitoring.health.inference')}
                value={
                  checks.inference
                    ? `${checks.inference.availableSlots} / ${checks.inference.concurrencyLimit}`
                    : '—'
                }
                hint={
                  checks.inference
                    ? t('monitoring.health.inferenceHint')
                    : undefined
                }
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-2xs text-foreground-muted">
              <span className="inline-flex items-center gap-1.5">
                {t('monitoring.health.migrations')}
                <AdminStatusBadge
                  status={badgeStatus(checks.migrations?.status ?? 'unavailable')}
                  label={statusLabel(checks.migrations?.status ?? 'unavailable')}
                />
              </span>
              <span className="inline-flex items-center gap-1.5">
                {t('monitoring.health.catalog')}
                <AdminStatusBadge
                  status={badgeStatus(checks.catalog?.status ?? 'unavailable')}
                  label={statusLabel(checks.catalog?.status ?? 'unavailable')}
                />
                {checks.catalog
                  ? `· ${t('monitoring.health.catalogValue', {
                      priced: checks.catalog.modelsPriced,
                      enabled: checks.catalog.modelsEnabled,
                    })}`
                  : null}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {t('monitoring.health.cleanup')}
                <AdminStatusBadge
                  status={badgeStatus(jobs.cleanup.status)}
                  label={statusLabel(jobs.cleanup.status)}
                />
                {jobs.cleanup.lastRunAt
                  ? `· ${t('monitoring.health.lastRunValue', {
                      date: formatDateTime(jobs.cleanup.lastRunAt, locale),
                    })}`
                  : `· ${t('monitoring.health.neverRun')}`}
              </span>
            </div>

            <div>
              <h3 className="text-xs font-medium text-foreground">
                {t('monitoring.health.syncTitle')}
              </h3>
              <AdminTableWrap>
                <table className="mt-2 w-full min-w-[640px] text-left text-xs">
                  <thead className="text-2xs text-foreground-muted">
                    <tr className="border-b border-border">
                      <th className="py-2 pr-3 font-medium">{t('monitoring.health.columns.job')}</th>
                      <th className="py-2 pr-3 font-medium">{t('monitoring.health.columns.status')}</th>
                      <th className="py-2 pr-3 font-medium">{t('monitoring.health.columns.lastRun')}</th>
                      <th className="py-2 pr-3 font-medium">{t('monitoring.health.columns.lastSuccess')}</th>
                      <th className="py-2 font-medium">{t('monitoring.health.columns.nextRun')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['catalog', 'prices'] as const).map((kind) => {
                      const job = jobs.sync[kind];
                      return (
                        <tr key={kind} className="border-b border-border last:border-0">
                          <td className="py-2.5 pr-3 font-medium text-foreground">
                            {t(`monitoring.health.jobs.${kind}`)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <AdminStatusBadge
                              status={badgeStatus(job.status)}
                              label={statusLabel(job.status)}
                            />
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                            {formatDateTime(job.lastFinishedAt, locale)}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                            {formatDateTime(job.lastSuccessAt, locale)}
                          </td>
                          <td className="py-2.5 tabular-nums text-foreground-muted">
                            {formatDateTime(job.nextRunAt, locale)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </AdminTableWrap>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="ui-well px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('monitoring.health.stripeTitle')}
                </p>
                <dl className="mt-2 flex flex-col gap-1.5 text-2xs">
                  <MetricRow
                    label={t('monitoring.health.stripePending')}
                    value={String(jobs.stripe.pending)}
                  />
                  <MetricRow
                    label={t('monitoring.health.stripeProcessing')}
                    value={String(jobs.stripe.processing)}
                  />
                  <MetricRow
                    label={t('monitoring.health.stripeStuck')}
                    value={String(jobs.stripe.stuck)}
                  />
                  <MetricRow
                    label={t('monitoring.health.stripeFailed')}
                    value={String(jobs.stripe.failed24h)}
                  />
                  <MetricRow
                    label={t('monitoring.health.stripeOldest')}
                    value={
                      jobs.stripe.pending > 0
                        ? t('monitoring.health.secondsValue', {
                            seconds: jobs.stripe.oldestPendingSecs,
                          })
                        : '—'
                    }
                  />
                </dl>
              </div>
              <div className="ui-well px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('monitoring.health.holdsTitle')}
                </p>
                <dl className="mt-2 flex flex-col gap-1.5 text-2xs">
                  <MetricRow
                    label={t('monitoring.health.holdsActive')}
                    value={String(jobs.holds.active)}
                  />
                  <MetricRow
                    label={t('monitoring.health.holdsActiveAmount')}
                    value={formatCredits(jobs.holds.activeMicroCredits, locale)}
                  />
                  <MetricRow
                    label={t('monitoring.health.holdsExpiring')}
                    value={String(jobs.holds.expiringSoon)}
                  />
                  <MetricRow
                    label={t('monitoring.health.holdsStale')}
                    value={String(jobs.holds.stale)}
                  />
                  <MetricRow
                    label={t('monitoring.health.holdsStaleAmount')}
                    value={formatCredits(jobs.holds.staleMicroCredits, locale)}
                  />
                </dl>
              </div>
            </div>
          </div>
        </AdminSection>
      ) : null}

      {data && traffic ? (
        <AdminSection
          title={t('monitoring.traffic.title')}
          description={t('monitoring.traffic.description')}
        >
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <ConsoleStat
                label={t('monitoring.traffic.requests')}
                value={formatTokens(traffic.summary.requests, locale)}
                hint={t('monitoring.traffic.requestsHint', {
                  billed: traffic.summary.billedRequests,
                  failed: traffic.summary.failedRequests,
                })}
              />
              <ConsoleStat
                label={t('monitoring.traffic.errorRate')}
                value={formatPercent(traffic.summary.errorRate, locale)}
                hint={t('monitoring.traffic.errorRateHint', {
                  client: traffic.summary.clientErrors,
                  server: traffic.summary.serverErrors,
                })}
              />
              <ConsoleStat
                label={t('monitoring.traffic.serverErrors')}
                value={formatTokens(traffic.summary.serverErrors, locale)}
                hint={t('monitoring.traffic.serverErrorsHint')}
              />
              <ConsoleStat
                label={t('monitoring.traffic.latencyP95')}
                value={formatMs(traffic.summary.latencyP95Ms, locale)}
                hint={t('monitoring.traffic.latencyHint', {
                  p50: formatMs(traffic.summary.latencyP50Ms, locale),
                  p99: formatMs(traffic.summary.latencyP99Ms, locale),
                })}
              />
              <ConsoleStat
                label={t('monitoring.traffic.ttftP95')}
                value={formatMs(traffic.summary.ttftP95Ms, locale)}
                hint={t('monitoring.traffic.ttftHint')}
              />
              <ConsoleStat
                label={t('monitoring.traffic.cost')}
                value={formatUsdMicros(traffic.summary.costMicros, locale)}
                hint={t('monitoring.traffic.tokensValue', {
                  input: formatTokens(traffic.summary.inputTokens, locale),
                  output: formatTokens(traffic.summary.outputTokens, locale),
                })}
              />
            </div>

            <MonitoringBarChart
              ariaLabel={t('monitoring.charts.trafficAria', {
                range: t(`monitoring.range.${data.range}`),
              })}
              points={traffic.series.map((point) => ({
                label: formatBucket(point.bucketStart, data.bucket, locale),
                tooltip: formatBucket(point.bucketStart, data.bucket, locale, true),
              }))}
              series={[
                {
                  label: t('monitoring.charts.requests'),
                  values: traffic.series.map((point) => point.requests),
                  tone: 'accent',
                },
                {
                  label: t('monitoring.charts.serverErrors'),
                  values: traffic.series.map((point) => point.serverErrors),
                  tone: 'danger',
                },
              ]}
              formatValue={(value) => formatTokens(Math.round(value), locale)}
              emptyLabel={t('monitoring.charts.trafficEmpty')}
            />

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="flex flex-col gap-4">
                <div className="ui-well px-4 py-3 text-xs">
                  <p className="text-2xs font-medium text-foreground-muted">
                    {t('monitoring.traffic.errorCodesTitle')}
                  </p>
                  {traffic.errorCodes.length === 0 ? (
                    <p className="mt-2 text-xs text-foreground-muted">
                      {t('monitoring.traffic.noErrors')}
                    </p>
                  ) : (
                    <table className="mt-2 w-full text-left text-2xs">
                      <thead className="text-foreground-muted">
                        <tr className="border-b border-border">
                          <th className="py-1.5 pr-3 font-medium">
                            {t('monitoring.traffic.errorCode')}
                          </th>
                          <th className="py-1.5 text-right font-medium">
                            {t('monitoring.traffic.count')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {traffic.errorCodes.map((item) => (
                          <tr key={item.code} className="border-b border-border last:border-0">
                            <td className="py-1.5 pr-3 font-mono text-foreground">{item.code}</td>
                            <td className="py-1.5 text-right tabular-nums text-foreground-muted">
                              {formatTokens(item.count, locale)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div className="ui-well px-4 py-3 text-xs">
                  <p className="text-2xs font-medium text-foreground-muted">
                    {t('monitoring.traffic.providersTitle')}
                  </p>
                  {traffic.providers.length === 0 ? (
                    <p className="mt-2 text-xs text-foreground-muted">
                      {t('monitoring.traffic.empty')}
                    </p>
                  ) : (
                    <table className="mt-2 w-full text-left text-2xs">
                      <thead className="text-foreground-muted">
                        <tr className="border-b border-border">
                          <th className="py-1.5 pr-3 font-medium">
                            {t('monitoring.traffic.provider')}
                          </th>
                          <th className="py-1.5 pr-3 text-right font-medium">
                            {t('monitoring.traffic.requestsShort')}
                          </th>
                          <th className="py-1.5 pr-3 text-right font-medium">
                            {t('monitoring.traffic.errorsShort')}
                          </th>
                          <th className="py-1.5 text-right font-medium">
                            {t('monitoring.traffic.costShort')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {traffic.providers.map((item) => (
                          <tr key={item.provider} className="border-b border-border last:border-0">
                            <td className="py-1.5 pr-3 text-foreground">{item.provider}</td>
                            <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                              {formatTokens(item.requests, locale)}
                            </td>
                            <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                              {formatTokens(item.errors, locale)}
                            </td>
                            <td className="py-1.5 text-right tabular-nums text-foreground-muted">
                              {formatUsdMicros(item.costMicros, locale)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
              <div className="ui-well px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('monitoring.traffic.modelsTitle')}
                </p>
                {traffic.models.length === 0 ? (
                  <p className="mt-2 text-xs text-foreground-muted">
                    {t('monitoring.traffic.empty')}
                  </p>
                ) : (
                  <AdminTableWrap>
                    <table className="mt-2 w-full min-w-[360px] text-left text-2xs">
                      <thead className="text-foreground-muted">
                        <tr className="border-b border-border">
                          <th className="py-1.5 pr-3 font-medium">
                            {t('monitoring.traffic.model')}
                          </th>
                          <th className="py-1.5 pr-3 font-medium">
                            {t('monitoring.traffic.provider')}
                          </th>
                          <th className="py-1.5 pr-3 text-right font-medium">
                            {t('monitoring.traffic.requestsShort')}
                          </th>
                          <th className="py-1.5 pr-3 text-right font-medium">
                            {t('monitoring.traffic.errorsShort')}
                          </th>
                          <th className="py-1.5 text-right font-medium">
                            {t('monitoring.traffic.costShort')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {traffic.models.map((item) => (
                          <tr
                            key={`${item.provider}-${item.modelId}`}
                            className="border-b border-border last:border-0"
                          >
                            <td className="max-w-[190px] truncate py-1.5 pr-3 font-medium text-foreground">
                              {item.modelId}
                            </td>
                            <td className="py-1.5 pr-3 text-foreground-muted">
                              {item.provider}
                            </td>
                            <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                              {formatTokens(item.requests, locale)}
                            </td>
                            <td className="py-1.5 pr-3 text-right tabular-nums text-foreground-muted">
                              {formatTokens(item.errors, locale)}
                            </td>
                            <td className="py-1.5 text-right tabular-nums text-foreground-muted">
                              {formatUsdMicros(item.costMicros, locale)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </AdminTableWrap>
                )}
              </div>
            </div>
          </div>
        </AdminSection>
      ) : null}

      {data && credits ? (
        <AdminSection
          title={t('monitoring.credits.title')}
          description={t('monitoring.credits.description')}
        >
          <div className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <ConsoleStat
                label={t('monitoring.credits.balance')}
                value={formatCredits(credits.totalBalanceMicroCredits, locale)}
              />
              <ConsoleStat
                label={t('monitoring.credits.held')}
                value={formatCredits(credits.totalHeldMicroCredits, locale)}
              />
              <ConsoleStat
                label={t('monitoring.credits.available')}
                value={formatCredits(credits.totalAvailableMicroCredits, locale)}
              />
              <ConsoleStat
                label={t('monitoring.credits.spentRange')}
                value={formatCredits(credits.spent.rangeMicroCredits, locale)}
                hint={t('monitoring.credits.spentRangeHint', {
                  range: t(`monitoring.range.${data.range}`),
                })}
              />
              <ConsoleStat
                label={t('monitoring.credits.burn')}
                value={formatCredits(credits.averageDailyBurnMicroCredits, locale)}
                hint={t('monitoring.credits.burnHint')}
              />
              <ConsoleStat
                label={t('monitoring.credits.runway')}
                value={
                  credits.runwayDays == null
                    ? t('monitoring.credits.noRunway')
                    : t('monitoring.credits.runwayValue', { days: credits.runwayDays })
                }
                hint={t('monitoring.credits.runwayHint')}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <ConsoleStat
                label={t('monitoring.credits.spent1h')}
                value={formatCredits(credits.spent.last1hMicroCredits, locale)}
              />
              <ConsoleStat
                label={t('monitoring.credits.spent24h')}
                value={formatCredits(credits.spent.last24hMicroCredits, locale)}
              />
              <ConsoleStat
                label={t('monitoring.credits.spent7d')}
                value={formatCredits(credits.spent.last7dMicroCredits, locale)}
              />
              <ConsoleStat
                label={t('monitoring.credits.spent30d')}
                value={formatCredits(credits.spent.last30dMicroCredits, locale)}
              />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="ui-well flex flex-col gap-1 px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('monitoring.credits.purchasesTitle')}
                </p>
                <p className="font-medium text-foreground">
                  {t('monitoring.credits.purchasesValue', {
                    count: credits.purchases.paidCount,
                    amount: formatUsdFromCents(credits.purchases.amountCents, locale),
                  })}
                </p>
                <p className="text-2xs text-foreground-subtle">
                  {t('monitoring.credits.purchasesCredits', {
                    credits: formatCredits(credits.purchases.creditsMicroCredits, locale),
                  })}
                </p>
              </div>
              <div className="ui-well flex flex-col gap-1 px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('monitoring.credits.reconciliationTitle')}
                </p>
                <p
                  className={
                    credits.reconciliation.mismatches > 0
                      ? 'font-medium text-danger-ink'
                      : 'font-medium text-success-ink'
                  }
                >
                  {credits.reconciliation.mismatches > 0
                    ? t('monitoring.credits.mismatchesValue', {
                        mismatches: credits.reconciliation.mismatches,
                        checked: credits.reconciliation.checkedWallets,
                      })
                    : t('monitoring.credits.mismatchesOk', {
                        checked: credits.reconciliation.checkedWallets,
                      })}
                </p>
              </div>
            </div>

            <MonitoringBarChart
              ariaLabel={t('monitoring.charts.creditsAria', {
                range: t(`monitoring.range.${data.range}`),
              })}
              points={credits.series.map((point) => ({
                label: formatBucket(point.bucketStart, data.bucket, locale),
                tooltip: formatBucket(point.bucketStart, data.bucket, locale, true),
              }))}
              series={[
                {
                  label: t('monitoring.charts.spent'),
                  values: credits.series.map((point) => point.spentMicroCredits),
                  tone: 'accent',
                },
                {
                  label: t('monitoring.charts.purchased'),
                  values: credits.series.map((point) => point.purchasedMicroCredits),
                  tone: 'neutral',
                },
              ]}
              formatValue={(value) => formatCredits(Math.round(value), locale)}
              emptyLabel={t('monitoring.charts.creditsEmpty')}
            />
          </div>
        </AdminSection>
      ) : null}
    </div>
  );
}
