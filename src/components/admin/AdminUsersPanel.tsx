'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link } from '@/i18n/navigation';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type { AdminUsersPage } from '@/lib/admin/types';
import { formatCredits, formatDate } from '@/lib/zylara/format';
import {
  ConsoleLabel,
  ConsoleNotice,
  ConsoleStat,
} from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminPagination, AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

export function AdminUsersPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, onUnauthorized } = useAdminConsole();

  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [verified, setVerified] = useState('');
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [data, setData] = useState<AdminUsersPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    adminApi
      .users(apiUrl, {
        query: appliedQuery || undefined,
        status: status === 'all' ? undefined : status,
        verified: verified === '' ? undefined : verified === 'true',
        page,
        perPage: 25,
      })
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
  }, [apiUrl, appliedQuery, status, verified, page, reloadToken, onUnauthorized]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedQuery(queryInput.trim());
  };

  return (
    <div className="flex flex-col gap-4">
      <AdminSection
        title={t('users.title')}
        description={t('users.subtitle')}
        action={
          <Button variant="ghost" size="sm" disabled={loading} onClick={() => setReloadToken((value) => value + 1)}>
            {t('shell.refresh')}
          </Button>
        }
      >
        <form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px_auto] md:items-end" onSubmit={submitSearch}>
          <div className="min-w-0">
            <ConsoleLabel htmlFor="admin-users-query" hint={t('users.queryHint')}>
              {t('users.queryLabel')}
            </ConsoleLabel>
            <input
              id="admin-users-query"
              className="ui-input mt-1.5"
              type="search"
              value={queryInput}
              placeholder={t('users.queryPlaceholder')}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setQueryInput(event.target.value)}
            />
          </div>
          <div>
            <ConsoleLabel htmlFor="admin-users-status">{t('users.statusLabel')}</ConsoleLabel>
            <select
              id="admin-users-status"
              className="ui-input mt-1.5"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">{t('users.statusAll')}</option>
              <option value="active">{t('status.active')}</option>
              <option value="suspended">{t('status.suspended')}</option>
              <option value="deleted">{t('status.deleted')}</option>
            </select>
          </div>
          <div>
            <ConsoleLabel htmlFor="admin-users-verified">{t('users.verifiedLabel')}</ConsoleLabel>
            <select
              id="admin-users-verified"
              className="ui-input mt-1.5"
              value={verified}
              onChange={(event) => {
                setVerified(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{t('users.verifiedAll')}</option>
              <option value="true">{t('users.verifiedYes')}</option>
              <option value="false">{t('users.verifiedNo')}</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" size="md" className="w-full md:w-auto">
              {t('users.search')}
            </Button>
            {appliedQuery || status !== 'all' || verified !== '' ? (
              <Button
                variant="ghost"
                size="md"
                onClick={() => {
                  setQueryInput('');
                  setAppliedQuery('');
                  setStatus('all');
                  setVerified('');
                  setPage(1);
                }}
              >
                {t('users.clear')}
              </Button>
            ) : null}
          </div>
        </form>
      </AdminSection>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <ConsoleStat label={t('users.totalLabel')} value={String(data.total)} />
          <ConsoleStat label={t('users.pageLabel')} value={String(data.page)} />
          <ConsoleStat label={t('users.perPageLabel')} value={String(data.perPage)} />
        </div>
      ) : null}

      {errorKey ? (
        <ConsoleNotice tone="danger" role="alert" title={t('users.errorTitle')}>
          {t(errorKey)}
        </ConsoleNotice>
      ) : null}

      <AdminSection
        title={t('users.listTitle')}
        description={t('users.listDescription')}
        action={loading ? <Spinner /> : null}
      >
        {!data && loading ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('users.loading')}
          </p>
        ) : data && data.items.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('users.empty')}</p>
        ) : data ? (
          <div className="flex flex-col gap-4">
            <AdminTableWrap>
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="text-2xs text-foreground-muted">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">{t('users.columns.email')}</th>
                    <th className="py-2 pr-3 font-medium">{t('users.columns.name')}</th>
                    <th className="py-2 pr-3 font-medium">{t('users.columns.status')}</th>
                    <th className="py-2 pr-3 font-medium">{t('users.columns.balance')}</th>
                    <th className="py-2 pr-3 font-medium">{t('users.columns.apiKeys')}</th>
                    <th className="py-2 pr-3 font-medium">{t('users.columns.createdAt')}</th>
                    <th className="py-2 font-medium">{t('users.columns.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-3 font-mono text-2xs text-foreground">
                        {item.emailMasked ?? '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-foreground">{item.name || '—'}</td>
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <AdminStatusBadge
                            status={item.status}
                            label={t(`status.${item.status}`)}
                          />
                          {item.status !== 'deleted' ? (
                            <span className="text-2xs text-foreground-subtle">
                              {item.emailVerified ? t('users.verifiedYes') : t('users.verifiedNo')}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground">
                        {formatCredits(item.balanceMicroCredits, locale)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                        {item.activeApiKeys}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                        {formatDate(item.createdAt, locale)}
                      </td>
                      <td className="py-2.5">
                        {item.status === 'deleted' ? (
                          <span className="text-2xs text-foreground-subtle">—</span>
                        ) : (
                          <Link
                            href={`/admin/users/${item.id}`}
                            className="text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          >
                            {t('users.open')}
                          </Link>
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
