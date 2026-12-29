'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link } from '@/i18n/navigation';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type { AdminOverview } from '@/lib/admin/types';
import { formatCredits, formatDate, formatTokens } from '@/lib/zylara/format';
import { ConsoleCard, ConsoleNotice, ConsoleStat } from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminStatusBadge, AdminTableWrap } from './AdminUi';

export function AdminDashboardPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, onUnauthorized } = useAdminConsole();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorKey(null);
    try {
      setData(await adminApi.overview(apiUrl));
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

  if (loading && !data) {
    return (
      <ConsoleCard title={t('dashboard.title')}>
        <p className="flex items-center gap-2 text-sm text-foreground-muted">
          <Spinner />
          {t('dashboard.loading')}
        </p>
      </ConsoleCard>
    );
  }

  if (errorKey || !data) {
    return (
      <ConsoleNotice
        tone="danger"
        role="alert"
        title={t('dashboard.errorTitle')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            {t('shell.retry')}
          </Button>
        }
      >
        {t(errorKey ?? 'errors.unknown')}
      </ConsoleNotice>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <ConsoleStat
          label={t('dashboard.usersTotal')}
          value={formatTokens(data.users.total, locale)}
          hint={t('dashboard.usersBreakdown', {
            active: data.users.active,
            suspended: data.users.suspended,
            deleted: data.users.deleted,
          })}
        />
        <ConsoleStat
          label={t('dashboard.newSignups')}
          value={formatTokens(data.users.new7d, locale)}
          hint={t('dashboard.new30d', { count: data.users.new30d })}
        />
        <ConsoleStat
          label={t('dashboard.verified')}
          value={formatTokens(data.users.verified, locale)}
          hint={t('dashboard.unverified', { count: data.users.unverified })}
        />
        <ConsoleStat
          label={t('dashboard.creditsTotal')}
          value={formatCredits(data.credits.totalBalanceMicroCredits, locale)}
          hint={t('dashboard.creditsAvailable', {
            amount: formatCredits(data.credits.totalAvailableMicroCredits, locale),
          })}
        />
        <ConsoleStat
          label={t('dashboard.spent30d')}
          value={formatCredits(data.credits.spent30dMicroCredits, locale)}
          hint={t('dashboard.held', { amount: formatCredits(data.credits.totalHeldMicroCredits, locale) })}
        />
        <ConsoleStat
          label={t('dashboard.modelsEnabled')}
          value={`${formatTokens(data.models.effectiveEnabled, locale)} / ${formatTokens(data.models.total, locale)}`}
          hint={t('dashboard.apiKeysAndSessions', {
            keys: data.apiKeys.active,
            sessions: data.adminSessions.active,
          })}
        />
      </div>

      <ConsoleCard
        title={t('dashboard.recentSignupsTitle')}
        description={t('dashboard.recentSignupsBody')}
        action={
          <Link
            href="/admin/users"
            className="text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {t('dashboard.openUsers')}
          </Link>
        }
      >
        {data.recentSignups.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('dashboard.noSignups')}</p>
        ) : (
          <AdminTableWrap>
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="text-2xs text-foreground-muted">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-medium">{t('users.columns.email')}</th>
                  <th className="py-2 pr-3 font-medium">{t('users.columns.name')}</th>
                  <th className="py-2 pr-3 font-medium">{t('users.columns.status')}</th>
                  <th className="py-2 font-medium">{t('users.columns.createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {data.recentSignups.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="py-2.5 pr-3 font-mono text-2xs text-foreground">
                      {item.emailMasked ?? '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-foreground">{item.name || '—'}</td>
                    <td className="py-2.5 pr-3">
                      <AdminStatusBadge status={item.status} label={t(`status.${item.status}`)} />
                    </td>
                    <td className="py-2.5 tabular-nums text-foreground-muted">
                      {formatDate(item.createdAt, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableWrap>
        )}
      </ConsoleCard>

      <ConsoleCard
        title={t('dashboard.recentAuditTitle')}
        description={t('dashboard.recentAuditBody')}
        action={
          <Link
            href="/admin/audit"
            className="text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {t('dashboard.openAudit')}
          </Link>
        }
      >
        {data.recentAudit.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('dashboard.noAudit')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.recentAudit.map((item) => (
              <li key={item.id} className="ui-well flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <span className="min-w-0 text-xs text-foreground">
                  <span className="font-mono text-2xs text-accent">{item.action}</span>
                  {item.adminLabel ? (
                    <span className="ml-2 text-foreground-muted">· {item.adminLabel}</span>
                  ) : null}
                </span>
                <span className="text-2xs tabular-nums text-foreground-subtle">
                  {formatDate(item.createdAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </ConsoleCard>
    </div>
  );
}
