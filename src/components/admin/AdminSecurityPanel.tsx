'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type { AdminSessionItem } from '@/lib/admin/types';
import { formatDate } from '@/lib/zylara/format';
import {
  ConsoleCard,
  ConsoleNotice,
  ConsoleStat,
} from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminStatusBadge, AdminTableWrap } from './AdminUi';

export function AdminSecurityPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, session, run, onUnauthorized } = useAdminConsole();
  const [sessions, setSessions] = useState<AdminSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorKey(null);
    try {
      const response = await adminApi.sessions(apiUrl);
      setSessions(response.items);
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

  const revoke = async (item: AdminSessionItem) => {
    setBusyId(item.id);
    setErrorKey(null);
    setNotice(null);
    try {
      const response = await run((csrf) =>
        adminApi.revokeSession(apiUrl, csrf, item.id),
      );
      if (response.current) {
        onUnauthorized();
        return;
      }
      setNotice('notices.sessionRevoked');
      await load();
    } catch (error) {
      const key = adminErrorKey(error);
      if (key === 'errors.unauthorized') onUnauthorized();
      else if (key !== 'errors.reauth_cancelled') setErrorKey(key);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <ConsoleStat
          label={t('security.adminLabel')}
          value={session.admin.label}
          hint={session.admin.id}
        />
        <ConsoleStat
          label={t('security.idleTimeout')}
          value={t('security.minutes', { count: Math.round(session.sessionIdleSecs / 60) })}
          hint={t('security.idleHint')}
        />
        <ConsoleStat
          label={t('security.absoluteTimeout')}
          value={t('security.hours', { count: Math.round(session.sessionAbsoluteSecs / 3600) })}
          hint={t('security.absoluteHint')}
        />
      </div>

      {notice ? (
        <ConsoleNotice tone="success" role="status">
          {t(notice)}
        </ConsoleNotice>
      ) : null}
      {errorKey ? (
        <ConsoleNotice tone="danger" role="alert">
          {t(errorKey)}
        </ConsoleNotice>
      ) : null}

      <ConsoleCard
        title={t('security.sessionsTitle')}
        description={t('security.sessionsDescription')}
        action={
          <Button variant="ghost" size="sm" disabled={loading} onClick={() => void load()}>
            {loading ? <Spinner /> : null}
            {t('shell.refresh')}
          </Button>
        }
      >
        {sessions.length === 0 && loading ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('security.loading')}
          </p>
        ) : sessions.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('security.empty')}</p>
        ) : (
          <AdminTableWrap>
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="text-2xs text-foreground-muted">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-medium">{t('security.columns.device')}</th>
                  <th className="py-2 pr-3 font-medium">{t('security.columns.createdAt')}</th>
                  <th className="py-2 pr-3 font-medium">{t('security.columns.lastSeen')}</th>
                  <th className="py-2 pr-3 font-medium">{t('security.columns.idleExpires')}</th>
                  <th className="py-2 font-medium">{t('security.columns.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="max-w-[280px] py-2.5 pr-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-foreground">
                          {item.userAgent || t('security.unknownDevice')}
                        </span>
                        {item.current ? (
                          <AdminStatusBadge status="active" label={t('security.current')} />
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                      {formatDate(item.createdAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                      {formatDate(item.lastSeenAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                      {formatDate(item.idleExpiresAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-2.5">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busyId !== null}
                        onClick={() => void revoke(item)}
                      >
                        {busyId === item.id ? <Spinner /> : null}
                        {t('security.revoke')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableWrap>
        )}
      </ConsoleCard>

      <ConsoleCard title={t('security.rotateTitle')} description={t('security.rotateDescription')}>
        <ol className="flex list-decimal flex-col gap-2 pl-4 text-xs leading-relaxed text-foreground-muted">
          <li>{t('security.rotateStepOne')}</li>
          <li>{t('security.rotateStepTwo')}</li>
          <li>{t('security.rotateStepThree')}</li>
        </ol>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-code-bg px-3 py-2.5 font-mono text-2xs text-foreground">
          docker compose -f docker-compose.prod.yml exec api admin rotate &lt;admin-id&gt;
        </pre>
        <p className="mt-2 text-2xs leading-relaxed text-foreground-subtle">
          {t('security.rotateNote')}
        </p>
      </ConsoleCard>
    </div>
  );
}
