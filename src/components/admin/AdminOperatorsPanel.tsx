'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type {
  AdminOperator,
  AdminOperatorCredentials,
  AdminRole,
} from '@/lib/admin/types';
import { formatDate } from '@/lib/zylara/format';
import { ConsoleCard, ConsoleNotice } from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

const ROLE_OPTIONS: AdminRole[] = ['owner', 'operator', 'read_only'];

function formatDateTime(value: string | null | undefined, locale: string): string {
  if (!value) return '—';
  return formatDate(value, locale, { dateStyle: 'short', timeStyle: 'short' });
}

export function AdminOperatorsPanel() {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, isOwner, run, refreshSession, onUnauthorized } = useAdminConsole();

  const [items, setItems] = useState<AdminOperator[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('operator');
  const [roleDraft, setRoleDraft] = useState<Record<string, AdminRole>>({});
  const [credentials, setCredentials] = useState<{
    operatorId: string;
    label: string;
    role: AdminRole;
    createdAt: string;
    values: AdminOperatorCredentials;
  } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<AdminOperator | null>(null);

  const roleLabel = (role: AdminRole) =>
    role === 'owner'
      ? t('roles.owner')
      : role === 'operator'
        ? t('roles.operator')
        : t('roles.read_only');

  const load = useCallback(async () => {
    if (!isOwner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorKey(null);
    try {
      const response = await adminApi.operators(apiUrl);
      setItems(response.items);
      setRoleDraft(
        Object.fromEntries(response.items.map((item) => [item.id, item.role])) as Record<
          string,
          AdminRole
        >,
      );
    } catch (error) {
      if (isAdminUnauthorized(error)) {
        onUnauthorized();
        return;
      }
      setErrorKey(adminErrorKey(error));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, isOwner, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFailure = (error: unknown) => {
    const key = adminErrorKey(error);
    if (key === 'errors.unauthorized') {
      onUnauthorized();
      return;
    }
    if (key !== 'errors.reauth_cancelled') setActionError(key);
  };

  const clearCredentials = () => {
    setCredentials(null);
    setCopied(null);
  };

  const openCreate = () => {
    clearCredentials();
    setPendingRevoke(null);
    setActionError(null);
    setNotice(null);
    setNewLabel('');
    setNewRole('operator');
    setCreateOpen((open) => !open);
  };

  const submitCreate = async () => {
    if (!newLabel.trim()) {
      setActionError('errors.invalid_operator_label');
      return;
    }
    setBusy('create');
    setActionError(null);
    setNotice(null);
    try {
      const response = await run((csrf) =>
        adminApi.createOperator(apiUrl, csrf, {
          label: newLabel.trim(),
          role: newRole,
        }),
      );
      setCredentials({
        operatorId: response.operator.id,
        label: response.operator.label,
        role: response.operator.role,
        createdAt: response.operator.createdAt,
        values: response.credentials,
      });
      setCreateOpen(false);
      setNewLabel('');
      setNewRole('operator');
      await load();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const saveRole = async (operator: AdminOperator) => {
    const nextRole = roleDraft[operator.id] ?? operator.role;
    if (nextRole === operator.role) return;
    setBusy(`role:${operator.id}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.updateOperator(apiUrl, csrf, operator.id, { role: nextRole }),
      );
      setNotice('operators.notices.roleUpdated');
      if (operator.current && nextRole !== 'owner') {
        clearCredentials();
        await refreshSession();
        return;
      }
      await load();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const revokeSessions = async (operator: AdminOperator) => {
    setBusy(`sessions:${operator.id}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.revokeOperatorSessions(apiUrl, csrf, operator.id),
      );
      setNotice('operators.notices.sessionsRevoked');
      await load();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const confirmRevoke = async () => {
    if (!pendingRevoke) return;
    setBusy(`revoke:${pendingRevoke.id}`);
    setActionError(null);
    setNotice(null);
    try {
      await run((csrf) =>
        adminApi.revokeOperator(apiUrl, csrf, pendingRevoke.id),
      );
      setPendingRevoke(null);
      setNotice('operators.notices.revoked');
      await load();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const copyValue = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      window.setTimeout(() => {
        setCopied((current) => (current === field ? null : current));
      }, 2000);
    } catch {
      setActionError('operators.copyError');
    }
  };

  const downloadCredentials = () => {
    if (!credentials) return;
    const payload = {
      label: credentials.label,
      role: credentials.role,
      operatorId: credentials.operatorId,
      createdAt: credentials.createdAt,
      accessKey: credentials.values.accessKey,
      totpSecret: credentials.values.totpSecret,
      otpauthUri: credentials.values.otpauthUri,
    };
    const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zylara-admin-${credentials.role}-${credentials.operatorId}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!isOwner) {
    return (
      <ConsoleNotice tone="danger" role="alert">
        {t('errors.role_forbidden')}
      </ConsoleNotice>
    );
  }

  const credentialRows: Array<{
    field: string;
    labelKey: string;
    value: string;
  }> = credentials
    ? [
        {
          field: 'access',
          labelKey: 'operators.credentials.accessKey',
          value: credentials.values.accessKey,
        },
        {
          field: 'totp',
          labelKey: 'operators.credentials.totpSecret',
          value: credentials.values.totpSecret,
        },
        {
          field: 'uri',
          labelKey: 'operators.credentials.otpauthUri',
          value: credentials.values.otpauthUri,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {t('operators.title')}
          </h2>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-foreground-muted">
            {t('operators.subtitle')}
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
          title={t('operators.errorTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={() => void load()}>
              {t('shell.retry')}
            </Button>
          }
        >
          {t(errorKey)}
        </ConsoleNotice>
      ) : null}

      {credentials ? (
        <ConsoleCard
          title={t('operators.credentials.title')}
          description={t('operators.credentials.warning')}
        >
          <div className="flex flex-col gap-3">
            <p className="text-xs text-foreground-muted">
              {t('operators.credentials.forLabel', { label: credentials.label })}
            </p>
            {credentialRows.map((row) => (
              <div
                key={row.field}
                className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-inset ring-border"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-2xs font-medium text-foreground-muted">
                    {t(row.labelKey)}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void copyValue(row.field, row.value)}
                  >
                    {copied === row.field
                      ? t('operators.credentials.copied')
                      : t('operators.credentials.copy')}
                  </Button>
                </div>
                <code className="mt-2 block break-all font-mono text-xs text-foreground">
                  {row.value}
                </code>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" size="sm" onClick={downloadCredentials}>
                {t('operators.credentials.download')}
              </Button>
              <Button variant="secondary" size="sm" onClick={clearCredentials}>
                {t('operators.credentials.dismiss')}
              </Button>
            </div>
          </div>
        </ConsoleCard>
      ) : null}

      {createOpen ? (
        <AdminSection
          title={t('operators.createTitle')}
          description={t('operators.createDescription')}
        >
          <form
            className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-inset ring-border"
            onSubmit={(event) => {
              event.preventDefault();
              void submitCreate();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className="flex flex-col gap-1 text-2xs font-medium text-foreground-muted"
                htmlFor="admin-operator-new-label"
              >
                {t('operators.form.label')}
                <input
                  id="admin-operator-new-label"
                  className="ui-input h-9 text-xs"
                  value={newLabel}
                  onChange={(event) => setNewLabel(event.target.value)}
                  maxLength={80}
                  autoComplete="off"
                  disabled={busy !== null}
                  placeholder={t('operators.form.labelPlaceholder')}
                />
              </label>
              <label
                className="flex flex-col gap-1 text-2xs font-medium text-foreground-muted"
                htmlFor="admin-operator-new-role"
              >
                {t('operators.form.role')}
                <select
                  id="admin-operator-new-role"
                  className="ui-input h-9 text-xs"
                  value={newRole}
                  onChange={(event) => setNewRole(event.target.value as AdminRole)}
                  disabled={busy !== null}
                >
                  {ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel(role)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="mt-2 text-2xs leading-relaxed text-foreground-subtle">
              {t('operators.createHint')}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="submit" variant="primary" size="sm" disabled={busy !== null}>
                {busy === 'create' ? <Spinner /> : null}
                {t('operators.form.submit')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy !== null}
                onClick={openCreate}
              >
                {t('operators.cancel')}
              </Button>
            </div>
          </form>
        </AdminSection>
      ) : null}

      <AdminSection
        title={t('operators.listTitle')}
        description={t('operators.listDescription')}
        action={
          <Button
            variant="secondary"
            size="sm"
            disabled={busy !== null}
            onClick={openCreate}
          >
            {t('operators.add')}
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <ConsoleNotice tone="neutral">{t('operators.securityNote')}</ConsoleNotice>

          {pendingRevoke ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-xs text-danger-ink ring-1 ring-inset ring-danger/25">
              <p className="font-medium">
                {t('operators.confirmRevoke', { label: pendingRevoke.label })}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => void confirmRevoke()}
                >
                  {busy === `revoke:${pendingRevoke.id}` ? <Spinner /> : null}
                  {t('operators.confirm')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => setPendingRevoke(null)}
                >
                  {t('operators.cancel')}
                </Button>
              </div>
            </div>
          ) : null}

          {loading && items.length === 0 ? (
            <p className="flex items-center gap-2 text-xs text-foreground-muted">
              <Spinner />
              {t('operators.loading')}
            </p>
          ) : items.length === 0 ? (
            <p className="text-xs text-foreground-muted">{t('operators.empty')}</p>
          ) : (
            <AdminTableWrap>
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="text-2xs text-foreground-muted">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">{t('operators.columns.operator')}</th>
                    <th className="py-2 pr-3 font-medium">{t('operators.columns.role')}</th>
                    <th className="py-2 pr-3 font-medium">{t('operators.columns.status')}</th>
                    <th className="py-2 pr-3 font-medium">{t('operators.columns.lastLogin')}</th>
                    <th className="py-2 pr-3 font-medium">{t('operators.columns.sessions')}</th>
                    <th className="py-2 font-medium">{t('operators.columns.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((operator) => {
                    const draft = roleDraft[operator.id] ?? operator.role;
                    const revoked = operator.status === 'revoked';
                    const roleChanged = draft !== operator.role;
                    return (
                      <tr
                        key={operator.id}
                        className="border-b border-border last:border-0"
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">
                              {operator.label}
                            </span>
                            {operator.current ? (
                              <Badge tone="accent">{t('operators.you')}</Badge>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-2xs text-foreground-subtle">
                            {t('operators.createdAt', {
                              date: formatDateTime(operator.createdAt, locale),
                            })}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="sr-only" htmlFor={`operator-role-${operator.id}`}>
                              {t('operators.columns.role')}
                            </label>
                            <select
                              id={`operator-role-${operator.id}`}
                              className="ui-input h-8 w-36 text-xs"
                              value={draft}
                              disabled={revoked || busy !== null}
                              onChange={(event) =>
                                setRoleDraft((current) => ({
                                  ...current,
                                  [operator.id]: event.target.value as AdminRole,
                                }))
                              }
                            >
                              {ROLE_OPTIONS.map((role) => (
                                <option key={role} value={role}>
                                  {roleLabel(role)}
                                </option>
                              ))}
                            </select>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={!roleChanged || revoked || busy !== null}
                              onClick={() => void saveRole(operator)}
                            >
                              {busy === `role:${operator.id}` ? <Spinner /> : null}
                              {t('operators.saveRole')}
                            </Button>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <AdminStatusBadge
                            status={operator.status === 'active' ? 'enabled' : 'disabled'}
                            label={
                              operator.status === 'active'
                                ? t('operators.status.active')
                                : t('operators.status.revoked')
                            }
                          />
                        </td>
                        <td className="py-2.5 pr-3 text-2xs tabular-nums text-foreground-muted">
                          {formatDateTime(operator.lastLoginAt, locale)}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                          {operator.activeSessions}
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={
                                revoked ||
                                operator.current ||
                                operator.activeSessions === 0 ||
                                busy !== null
                              }
                              onClick={() => void revokeSessions(operator)}
                            >
                              {busy === `sessions:${operator.id}` ? <Spinner /> : null}
                              {t('operators.revokeSessions')}
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={revoked || operator.current || busy !== null}
                              onClick={() => {
                                setPendingRevoke(operator);
                                setActionError(null);
                                setNotice(null);
                              }}
                            >
                              {t('operators.revoke')}
                            </Button>
                          </div>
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
    </div>
  );
}
