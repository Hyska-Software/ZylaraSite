'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type { AdminAuditPage } from '@/lib/admin/types';
import { formatDate } from '@/lib/zylara/format';
import { ConsoleNotice } from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminPagination, AdminSection, AdminTableWrap } from './AdminUi';

const AUDIT_ACTIONS = [
  'admin.auth.login',
  'admin.auth.login_failed',
  'admin.auth.logout',
  'admin.auth.reauth',
  'admin.auth.reauth_failed',
  'admin.auth.session_revoked',
  'admin.user.viewed',
  'admin.user.status_changed',
  'admin.user.deleted',
  'admin.user.sessions_revoked',
  'admin.user.api_keys_revoked',
  'admin.api_key.viewed',
  'admin.api_key.updated',
  'admin.api_key.disabled',
  'admin.api_key.enabled',
  'admin.api_key.revoked',
  'admin.monitoring.alert_acknowledged',
  'admin.credits.adjusted',
  'admin.quota.updated',
  'admin.model.availability_changed',
  'admin.provider.availability_changed',
  'admin.operator.created',
  'admin.operator.updated',
  'admin.operator.role_changed',
  'admin.operator.revoked',
  'admin.operator.sessions_revoked',
  'admin.provider_key.created',
  'admin.provider_key.updated',
  'admin.provider_key.disabled',
  'admin.provider_key.enabled',
  'admin.provider_key.revoked',
];

export function AdminAuditPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, onUnauthorized } = useAdminConsole();
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminAuditPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    adminApi
      .audit(apiUrl, { page, perPage: 25, action: action || undefined })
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
  }, [apiUrl, action, page, onUnauthorized]);

  // Códigos técnicos estáveis; o filtro mostra o mesmo identificador da auditoria.
  const actionLabel = (value: string): string => value;

  return (
    <div className="flex flex-col gap-4">
      <AdminSection
        title={t('audit.title')}
        description={t('audit.subtitle')}
        action={
          <div className="flex items-center gap-2">
            <label htmlFor="admin-audit-action" className="sr-only">
              {t('audit.filterLabel')}
            </label>
            <select
              id="admin-audit-action"
              className="ui-input h-8 w-64 text-xs"
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{t('audit.allActions')}</option>
              {AUDIT_ACTIONS.map((item) => (
                <option key={item} value={item}>
                  {actionLabel(item)}
                </option>
              ))}
            </select>
            {loading ? <Spinner /> : null}
          </div>
        }
      >
        {errorKey ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(errorKey)}
          </ConsoleNotice>
        ) : !data && loading ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('audit.loading')}
          </p>
        ) : data && data.items.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('audit.empty')}</p>
        ) : data ? (
          <div className="flex flex-col gap-4">
            <AdminTableWrap>
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="text-2xs text-foreground-muted">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">{t('audit.columns.date')}</th>
                    <th className="py-2 pr-3 font-medium">{t('audit.columns.admin')}</th>
                    <th className="py-2 pr-3 font-medium">{t('audit.columns.action')}</th>
                    <th className="py-2 pr-3 font-medium">{t('audit.columns.target')}</th>
                    <th className="py-2 font-medium">{t('audit.columns.details')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id} className="border-b border-border align-top last:border-0">
                      <td className="whitespace-nowrap py-2.5 pr-3 tabular-nums text-foreground-muted">
                        {formatDate(item.createdAt, locale, {
                          dateStyle: 'short',
                          timeStyle: 'medium',
                        })}
                      </td>
                      <td className="py-2.5 pr-3 text-foreground">
                        {item.adminLabel ?? '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <code className="rounded-lg bg-code-bg px-1.5 py-0.5 font-mono text-2xs text-accent">
                          {item.action}
                        </code>
                      </td>
                      <td className="max-w-[200px] py-2.5 pr-3">
                        {item.targetType || item.targetId ? (
                          <span className="block truncate font-mono text-2xs text-foreground-muted">
                            {item.targetType ?? '—'}
                            {item.targetId ? ` · ${item.targetId}` : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="max-w-[260px] py-2.5">
                        {item.metadata && Object.keys(item.metadata).length > 0 ? (
                          <details>
                            <summary className="cursor-pointer text-2xs text-accent">
                              {t('audit.viewMetadata')}
                            </summary>
                            <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-code-bg p-2 font-mono text-2xs text-foreground-muted">
                              {JSON.stringify(item.metadata, null, 2)}
                            </pre>
                          </details>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AdminTableWrap>
            <AdminPagination
              page={data.page}
              perPage={data.perPage}
              total={data.total}
              onPage={setPage}
              labels={{ previous: t('pagination.previous'), next: t('pagination.next') }}
            />
          </div>
        ) : null}
      </AdminSection>
    </div>
  );
}
