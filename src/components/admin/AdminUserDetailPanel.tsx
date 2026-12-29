'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button, buttonClassName } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link, useRouter } from '@/i18n/navigation';
import {
  adminApi,
  adminErrorKey,
  isAdminUnauthorized,
  newAdminIdempotencyKey,
} from '@/lib/admin/client';
import { adminPaths } from '@/lib/admin/routes';
import type {
  AdminLedgerItem,
  AdminUserDetail,
} from '@/lib/admin/types';
import {
  formatCredits,
  formatDate,
  formatTokens,
  MAX_LIMIT_MICRO_CREDITS,
  microCreditsToInput,
  parseCreditsInputToMicros,
} from '@/lib/zylara/format';
import {
  ConsoleCard,
  ConsoleLabel,
  ConsoleNotice,
  ConsoleStat,
} from '@/components/console/ZylaraConsoleUi';

import { useAdminConsole } from './AdminConsoleShell';
import { AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

const LEDGER_KINDS = new Set([
  'purchase',
  'subscription_grant',
  'usage',
  'refund',
  'dispute',
  'dispute_won',
  'admin_adjustment',
]);

function ledgerKindKey(kind: string): string {
  return `user.ledger.kind.${LEDGER_KINDS.has(kind) ? kind : 'other'}`;
}

function parseOptionalCredits(raw: string): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, invalid: false };
  const parsed = parseCreditsInputToMicros(trimmed);
  if (parsed == null || parsed > MAX_LIMIT_MICRO_CREDITS) return { value: null, invalid: true };
  return { value: parsed, invalid: false };
}

export function AdminUserDetailPanel({ userId }: { userId: string }) {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const router = useRouter();
  const { apiUrl, run, onUnauthorized, canWrite, isOwner } = useAdminConsole();

  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [ledger, setLedger] = useState<AdminLedgerItem[]>([]);
  const [ledgerCursor, setLedgerCursor] = useState<number | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const [adjustMode, setAdjustMode] = useState<'credit' | 'debit'>('credit');
  const [amountInput, setAmountInput] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustConfirm, setAdjustConfirm] = useState<{
    amountMicroCredits: number;
    reason: string;
    idempotencyKey: string;
  } | null>(null);
  const idempotencyRef = useRef<string | null>(null);

  const [monthlyInput, setMonthlyInput] = useState('');
  const [thresholdInput, setThresholdInput] = useState('');

  const [statusReason, setStatusReason] = useState('');
  const [pendingStatus, setPendingStatus] = useState<'active' | 'suspended' | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<'sessions' | 'keys' | null>(null);

  const [deleteReason, setDeleteReason] = useState('');
  const [deleteEmail, setDeleteEmail] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const fail = useCallback(
    (error: unknown) => {
      const key = adminErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      if (key === 'errors.reauth_cancelled') return;
      setActionError(key);
    },
    [onUnauthorized],
  );

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await adminApi.user(apiUrl, userId);
      setDetail(data);
      setMonthlyInput(
        data.quota.monthlyLimitMicroCredits == null
          ? ''
          : microCreditsToInput(data.quota.monthlyLimitMicroCredits),
      );
      setThresholdInput(microCreditsToInput(data.credits.lowBalanceThresholdMicroCredits));
    } catch (error) {
      if (isAdminUnauthorized(error)) {
        onUnauthorized();
        return;
      }
      setLoadError(adminErrorKey(error));
    } finally {
      setLoading(false);
    }
  }, [apiUrl, userId, onUnauthorized]);

  const loadLedger = useCallback(
    async (beforeId: number | null) => {
      setLedgerLoading(true);
      setLedgerError(null);
      try {
        const page = await adminApi.ledger(apiUrl, userId, beforeId, 20);
        setLedger((current) => (beforeId == null ? page.items : [...current, ...page.items]));
        setLedgerCursor(page.nextCursor ? Number(page.nextCursor) : null);
      } catch (error) {
        if (isAdminUnauthorized(error)) {
          onUnauthorized();
          return;
        }
        setLedgerError(adminErrorKey(error));
      } finally {
        setLedgerLoading(false);
      }
    },
    [apiUrl, userId, onUnauthorized],
  );

  useEffect(() => {
    void loadDetail();
    void loadLedger(null);
  }, [loadDetail, loadLedger]);

  const refreshAll = async () => {
    await loadDetail();
    await loadLedger(null);
  };

  /* ------------------------------ Credits ------------------------------ */

  const previewAdjustment = (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setNotice(null);
    const parsed = parseCreditsInputToMicros(amountInput);
    if (parsed == null || parsed <= 0) {
      setActionError('errors.invalid_adjustment');
      return;
    }
    if (adjustReason.trim().length < 3) {
      setActionError('errors.invalid_reason');
      return;
    }
    idempotencyRef.current ??= newAdminIdempotencyKey();
    setAdjustConfirm({
      amountMicroCredits: adjustMode === 'debit' ? -parsed : parsed,
      reason: adjustReason.trim(),
      idempotencyKey: idempotencyRef.current,
    });
  };

  const confirmAdjustment = async () => {
    if (!adjustConfirm) return;
    setBusy('adjust');
    setActionError(null);
    try {
      const result = await run((csrf) =>
        adminApi.adjustCredits(apiUrl, csrf, userId, adjustConfirm),
      );
      setAdjustConfirm(null);
      setAmountInput('');
      setAdjustReason('');
      idempotencyRef.current = null;
      setNotice(result.applied ? 'notices.adjustApplied' : 'notices.adjustReplayed');
      await refreshAll();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  /* ------------------------------- Quota ------------------------------- */

  const saveQuota = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setNotice(null);
    const monthly = parseOptionalCredits(monthlyInput);
    const threshold = parseOptionalCredits(thresholdInput);
    if (monthly.invalid || threshold.invalid) {
      setActionError('errors.invalid_quota');
      return;
    }
    setBusy('quota');
    try {
      await run((csrf) =>
        adminApi.updateQuota(apiUrl, csrf, userId, {
          monthlyLimitMicroCredits: monthly.value,
          lowBalanceThresholdMicroCredits: threshold.value,
        }),
      );
      setNotice('notices.quotaSaved');
      await loadDetail();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  /* ------------------------------ Status ------------------------------- */

  const askStatus = (target: 'active' | 'suspended') => {
    setActionError(null);
    setNotice(null);
    if (statusReason.trim().length < 3) {
      setActionError('errors.invalid_reason');
      return;
    }
    setPendingStatus(target);
  };

  const confirmStatus = async () => {
    if (!pendingStatus) return;
    setBusy('status');
    setActionError(null);
    try {
      await run((csrf) =>
        adminApi.updateUserStatus(apiUrl, csrf, userId, pendingStatus, statusReason.trim()),
      );
      setNotice(pendingStatus === 'suspended' ? 'notices.userSuspended' : 'notices.userReactivated');
      setPendingStatus(null);
      setStatusReason('');
      await loadDetail();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  /* ------------------------------ Revokes ------------------------------ */

  const confirmRevoke = async () => {
    if (!pendingRevoke) return;
    setBusy(pendingRevoke);
    setActionError(null);
    try {
      if (pendingRevoke === 'sessions') {
        await run((csrf) => adminApi.revokeUserSessions(apiUrl, csrf, userId));
        setNotice('notices.sessionsRevoked');
      } else {
        await run((csrf) => adminApi.revokeUserApiKeys(apiUrl, csrf, userId));
        setNotice('notices.keysRevoked');
      }
      setPendingRevoke(null);
      await loadDetail();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  /* ------------------------------ Delete ------------------------------- */

  const askDelete = () => {
    setActionError(null);
    setNotice(null);
    if (deleteReason.trim().length < 3) {
      setActionError('errors.invalid_reason');
      return;
    }
    if (!deleteEmail.trim()) {
      setActionError('errors.invalid_confirmation');
      return;
    }
    setDeleteOpen(true);
  };

  const confirmDelete = async () => {
    setBusy('delete');
    setActionError(null);
    try {
      await run((csrf) =>
        adminApi.deleteUser(apiUrl, csrf, userId, {
          reason: deleteReason.trim(),
          confirmEmail: deleteEmail.trim(),
        }),
      );
      router.push('/admin/users');
    } catch (error) {
      fail(error);
      setDeleteOpen(false);
    } finally {
      setBusy(null);
    }
  };

  if (loading && !detail) {
    return (
      <ConsoleCard title={t('user.title')}>
        <p className="flex items-center gap-2 text-sm text-foreground-muted">
          <Spinner />
          {t('user.loading')}
        </p>
      </ConsoleCard>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          href="/admin/users"
          className="w-fit text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {t('user.back')}
        </Link>
        <ConsoleNotice
          tone="danger"
          role="alert"
          title={t('user.errorTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={() => void loadDetail()}>
              {t('shell.retry')}
            </Button>
          }
        >
          {t(loadError ?? 'errors.unknown')}
        </ConsoleNotice>
      </div>
    );
  }

  const { user, credits, quota, usage30d, apiKeys, sessions } = detail;
  const isSuspended = user.status === 'suspended';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/admin/users"
            className="text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {t('user.back')}
          </Link>
          <h2 className="mt-2 break-all text-xl font-semibold tracking-tight text-foreground">
            {user.email}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
            <span>{user.name || t('user.noName')}</span>
            <AdminStatusBadge status={user.status} label={t(`status.${user.status}`)} />
            <span className="font-mono text-2xs">{user.id}</span>
          </p>
        </div>
        <Button variant="ghost" size="sm" disabled={loading} onClick={() => void refreshAll()}>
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

      <div className="grid gap-3 sm:grid-cols-3">
        <ConsoleStat label={t('user.balance')} value={formatCredits(credits.balanceMicroCredits, locale)} />
        <ConsoleStat
          label={t('user.available')}
          value={formatCredits(credits.availableMicroCredits, locale)}
          hint={t('user.heldHint', { amount: formatCredits(credits.heldMicroCredits, locale) })}
        />
        <ConsoleStat
          label={t('user.spent30d')}
          value={formatCredits(usage30d.costMicroCredits, locale)}
          hint={t('user.requests30d', {
            count: formatTokens(usage30d.requests, locale),
            failed: formatTokens(usage30d.failedRequests, locale),
          })}
        />
      </div>

      <ConsoleCard title={t('user.profileTitle')} description={t('user.profileDescription')}>
        <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="ui-well px-3 py-2.5">
            <dt className="text-2xs text-foreground-muted">{t('user.fields.emailVerified')}</dt>
            <dd className="mt-1 text-foreground">
              {user.emailVerified ? t('users.verifiedYes') : t('users.verifiedNo')}
              {user.pendingEmail ? (
                <span className="block text-2xs text-warning">
                  {t('user.pendingEmail', { email: user.pendingEmail })}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="ui-well px-3 py-2.5">
            <dt className="text-2xs text-foreground-muted">{t('user.fields.authMethods')}</dt>
            <dd className="mt-1 break-words text-foreground">
              {user.authMethods.length > 0 ? user.authMethods.join(', ') : '—'}
            </dd>
          </div>
          <div className="ui-well px-3 py-2.5">
            <dt className="text-2xs text-foreground-muted">{t('user.fields.createdAt')}</dt>
            <dd className="mt-1 tabular-nums text-foreground">
              {formatDate(user.createdAt, locale, { dateStyle: 'medium', timeStyle: 'short' })}
            </dd>
          </div>
          <div className="ui-well px-3 py-2.5">
            <dt className="text-2xs text-foreground-muted">{t('user.fields.updatedAt')}</dt>
            <dd className="mt-1 tabular-nums text-foreground">
              {formatDate(user.updatedAt, locale, { dateStyle: 'medium', timeStyle: 'short' })}
            </dd>
          </div>
          <div className="ui-well px-3 py-2.5">
            <dt className="text-2xs text-foreground-muted">{t('user.fields.sessions')}</dt>
            <dd className="mt-1 tabular-nums text-foreground">{detail.counts.activeSessions}</dd>
          </div>
          <div className="ui-well px-3 py-2.5">
            <dt className="text-2xs text-foreground-muted">{t('user.fields.tokens30d')}</dt>
            <dd className="mt-1 tabular-nums text-foreground">
              {t('user.tokensValue', {
                input: formatTokens(usage30d.inputTokens, locale),
                output: formatTokens(usage30d.outputTokens, locale),
              })}
            </dd>
          </div>
        </dl>
      </ConsoleCard>

      {/* Credits adjustment + quota */}
      {isOwner ? (
      <div className="grid gap-4 lg:grid-cols-2">
        <ConsoleCard title={t('user.adjustTitle')} description={t('user.adjustDescription')}>
          <form className="flex flex-col gap-3" onSubmit={previewAdjustment}>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('user.adjustModeLabel')}>
              <Button
                size="sm"
                variant={adjustMode === 'credit' ? 'subtle' : 'secondary'}
                aria-pressed={adjustMode === 'credit'}
                onClick={() => {
                  setAdjustMode('credit');
                  setAdjustConfirm(null);
                }}
              >
                {t('user.adjustCredit')}
              </Button>
              <Button
                size="sm"
                variant={adjustMode === 'debit' ? 'subtle' : 'secondary'}
                aria-pressed={adjustMode === 'debit'}
                onClick={() => {
                  setAdjustMode('debit');
                  setAdjustConfirm(null);
                }}
              >
                {t('user.adjustDebit')}
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <ConsoleLabel htmlFor="admin-adjust-amount">
                  {adjustMode === 'credit' ? t('user.amountCreditLabel') : t('user.amountDebitLabel')}
                </ConsoleLabel>
                <input
                  id="admin-adjust-amount"
                  className="ui-input mt-1.5 tabular-nums"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  placeholder="1000"
                  autoComplete="off"
                  onChange={(event) => {
                    setAmountInput(event.target.value);
                    setAdjustConfirm(null);
                    idempotencyRef.current = null;
                  }}
                />
              </div>
              <div>
                <ConsoleLabel htmlFor="admin-adjust-reason">{t('user.reasonLabel')}</ConsoleLabel>
                <input
                  id="admin-adjust-reason"
                  className="ui-input mt-1.5"
                  type="text"
                  value={adjustReason}
                  maxLength={200}
                  placeholder={t('user.reasonPlaceholder')}
                  autoComplete="off"
                  onChange={(event) => {
                    setAdjustReason(event.target.value);
                    setAdjustConfirm(null);
                    idempotencyRef.current = null;
                  }}
                />
              </div>
            </div>
            {!adjustConfirm ? (
              <div>
                <Button type="submit" variant="primary" size="md" disabled={busy !== null}>
                  {t('user.reviewAdjustment')}
                </Button>
              </div>
            ) : (
              <div className="rounded-2xl bg-surface px-4 py-3 text-xs ring-1 ring-inset ring-border">
                <p className="font-medium text-foreground">{t('user.adjustConfirmTitle')}</p>
                <p className="mt-1 leading-relaxed text-foreground-muted">
                  {t('user.adjustConfirmBody', {
                    amount: formatCredits(adjustConfirm.amountMicroCredits, locale, { signed: true }),
                    email: user.email,
                  })}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant={adjustMode === 'debit' ? 'danger' : 'primary'}
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void confirmAdjustment()}
                  >
                    {busy === 'adjust' ? <Spinner /> : null}
                    {busy === 'adjust' ? t('user.adjusting') : t('user.confirmAdjustment')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => setAdjustConfirm(null)}
                  >
                    {t('user.cancel')}
                  </Button>
                </div>
              </div>
            )}
          </form>
        </ConsoleCard>

        <ConsoleCard title={t('user.quotaTitle')} description={t('user.quotaDescription')}>
          <form className="flex flex-col gap-3" onSubmit={(event) => void saveQuota(event)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <ConsoleLabel htmlFor="admin-quota-monthly">{t('user.quotaMonthly')}</ConsoleLabel>
                <input
                  id="admin-quota-monthly"
                  className="ui-input mt-1.5 tabular-nums"
                  type="text"
                  inputMode="decimal"
                  value={monthlyInput}
                  placeholder={t('user.quotaUnlimited')}
                  autoComplete="off"
                  onChange={(event) => setMonthlyInput(event.target.value)}
                />
              </div>
              <div>
                <ConsoleLabel htmlFor="admin-quota-threshold">{t('user.quotaThreshold')}</ConsoleLabel>
                <input
                  id="admin-quota-threshold"
                  className="ui-input mt-1.5 tabular-nums"
                  type="text"
                  inputMode="decimal"
                  value={thresholdInput}
                  placeholder="1000"
                  autoComplete="off"
                  onChange={(event) => setThresholdInput(event.target.value)}
                />
              </div>
            </div>
            <p className="text-2xs leading-relaxed text-foreground-subtle">
              {t('user.quotaSpent', {
                spent: formatCredits(quota.monthlySpentMicroCredits, locale),
                remaining:
                  quota.monthlyRemainingMicroCredits == null
                    ? t('user.quotaUnlimited')
                    : formatCredits(quota.monthlyRemainingMicroCredits, locale),
              })}
            </p>
            <div>
              <Button type="submit" variant="secondary" size="md" disabled={busy !== null}>
                {busy === 'quota' ? <Spinner /> : null}
                {busy === 'quota' ? t('user.saving') : t('user.saveQuota')}
              </Button>
            </div>
          </form>
        </ConsoleCard>
      </div>
      ) : null}

      {/* Ledger */}
      <ConsoleCard
        title={t('user.ledgerTitle')}
        description={t('user.ledgerDescription')}
        action={
          <Button variant="ghost" size="sm" disabled={ledgerLoading} onClick={() => void loadLedger(null)}>
            {ledgerLoading ? <Spinner /> : null}
            {t('shell.refresh')}
          </Button>
        }
      >
        {ledgerError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(ledgerError)}
          </ConsoleNotice>
        ) : ledger.length === 0 && !ledgerLoading ? (
          <p className="text-xs text-foreground-muted">{t('user.ledgerEmpty')}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <AdminTableWrap>
              <table className="w-full min-w-[660px] text-left text-xs">
                <thead className="text-2xs text-foreground-muted">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">{t('user.ledger.columns.kind')}</th>
                    <th className="py-2 pr-3 font-medium">{t('user.ledger.columns.amount')}</th>
                    <th className="py-2 pr-3 font-medium">{t('user.ledger.columns.balance')}</th>
                    <th className="py-2 pr-3 font-medium">{t('user.ledger.columns.reason')}</th>
                    <th className="py-2 font-medium">{t('user.ledger.columns.date')}</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((item) => (
                    <tr key={item.id} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-3 text-foreground">{t(ledgerKindKey(item.kind))}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground">
                        {formatCredits(item.amountMicroCredits, locale, { signed: true })}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                        {formatCredits(item.balanceAfterMicroCredits, locale)}
                      </td>
                      <td className="max-w-[240px] truncate py-2.5 pr-3 text-foreground-muted">
                        {typeof item.metadata?.reason === 'string' ? item.metadata.reason : '—'}
                      </td>
                      <td className="py-2.5 tabular-nums text-foreground-muted">
                        {formatDate(item.createdAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AdminTableWrap>
            <div className="flex items-center justify-between gap-3">
              {ledgerLoading ? (
                <span className="flex items-center gap-2 text-2xs text-foreground-muted">
                  <Spinner />
                  {t('user.ledgerLoading')}
                </span>
              ) : (
                <span />
              )}
              {ledgerCursor != null ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={ledgerLoading}
                  onClick={() => void loadLedger(ledgerCursor)}
                >
                  {t('user.ledgerMore')}
                </Button>
              ) : null}
            </div>
          </div>
        )}
      </ConsoleCard>

      {/* API keys */}
      <ConsoleCard
        title={t('user.keysTitle')}
        description={t('user.keysDescription')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`${adminPaths.apiKeys}?userId=${encodeURIComponent(user.id)}`}
              className={buttonClassName({ variant: 'secondary', size: 'sm' })}
            >
              {t('user.manageKeys')}
            </Link>
            {canWrite && apiKeys.length > 0 ? (
              <Button
                variant="danger"
                size="sm"
                disabled={busy !== null}
                onClick={() => setPendingRevoke('keys')}
              >
                {t('user.revokeAllKeys')}
              </Button>
            ) : null}
          </div>
        }
      >
        {canWrite && pendingRevoke === 'keys' ? (
          <div className="mb-3 rounded-2xl bg-danger-soft px-4 py-3 text-xs text-danger-ink ring-1 ring-inset ring-danger/25">
            <p className="font-medium">{t('user.confirmRevokeKeys')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="danger" size="sm" disabled={busy !== null} onClick={() => void confirmRevoke()}>
                {busy === 'keys' ? <Spinner /> : null}
                {t('user.confirm')}
              </Button>
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setPendingRevoke(null)}>
                {t('user.cancel')}
              </Button>
            </div>
          </div>
        ) : null}
        {apiKeys.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('user.keysEmpty')}</p>
        ) : (
          <AdminTableWrap>
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="text-2xs text-foreground-muted">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-medium">{t('user.keys.columns.name')}</th>
                  <th className="py-2 pr-3 font-medium">{t('user.keys.columns.masked')}</th>
                  <th className="py-2 pr-3 font-medium">{t('user.keys.columns.status')}</th>
                  <th className="py-2 pr-3 font-medium">{t('user.keys.columns.lastUsed')}</th>
                  <th className="py-2 font-medium">{t('user.keys.columns.createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {apiKeys.map((key) => {
                  const revoked = Boolean(key.revokedAt);
                  const expired = key.expiresAt ? Date.parse(key.expiresAt) < Date.now() : false;
                  const disabled = Boolean(key.adminDisabledAt);
                  const status = revoked
                    ? 'revoked'
                    : expired
                      ? 'expired'
                      : disabled
                        ? 'disabled'
                        : 'active';
                  return (
                    <tr key={key.id} className="border-b border-border last:border-0">
                      <td className="py-2.5 pr-3 text-foreground">{key.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-2xs text-foreground-muted">
                        {key.keyPrefix}…{key.lastFour}
                      </td>
                      <td className="py-2.5 pr-3">
                        <AdminStatusBadge
                          status={status === 'disabled' ? 'suspended' : status}
                          label={t(`user.keys.status.${status}`)}
                        />
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-foreground-muted">
                        {key.lastUsedAt
                          ? formatDate(key.lastUsedAt, locale, { dateStyle: 'short', timeStyle: 'short' })
                          : '—'}
                      </td>
                      <td className="py-2.5 tabular-nums text-foreground-muted">
                        {formatDate(key.createdAt, locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrap>
        )}
      </ConsoleCard>

      {/* Sessions + account status */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ConsoleCard
          title={t('user.sessionsTitle')}
          description={t('user.sessionsDescription')}
          action={
            canWrite && sessions.length > 0 ? (
              <Button
                variant="danger"
                size="sm"
                disabled={busy !== null}
                onClick={() => setPendingRevoke('sessions')}
              >
                {t('user.revokeAllSessions')}
              </Button>
            ) : null
          }
        >
          {canWrite && pendingRevoke === 'sessions' ? (
            <div className="mb-3 rounded-2xl bg-danger-soft px-4 py-3 text-xs text-danger-ink ring-1 ring-inset ring-danger/25">
              <p className="font-medium">{t('user.confirmRevokeSessions')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="danger" size="sm" disabled={busy !== null} onClick={() => void confirmRevoke()}>
                  {busy === 'sessions' ? <Spinner /> : null}
                  {t('user.confirm')}
                </Button>
                <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setPendingRevoke(null)}>
                  {t('user.cancel')}
                </Button>
              </div>
            </div>
          ) : null}
          {sessions.length === 0 ? (
            <p className="text-xs text-foreground-muted">{t('user.sessionsEmpty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {sessions.map((session) => (
                <li key={session.id} className="ui-well px-3 py-2.5 text-xs">
                  <p className="break-words font-medium text-foreground">
                    {session.userAgent || t('user.unknownBrowser')}
                  </p>
                  <p className="mt-1 text-2xs text-foreground-subtle">
                    {t('user.sessionMeta', {
                      lastSeen: formatDate(session.lastSeenAt, locale, {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      }),
                      expires: formatDate(session.expiresAt, locale),
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </ConsoleCard>

        {canWrite ? (
        <ConsoleCard title={t('user.statusTitle')} description={t('user.statusDescription')}>
          <div className="flex flex-col gap-3">
            <div>
              <ConsoleLabel htmlFor="admin-status-reason">{t('user.reasonLabel')}</ConsoleLabel>
              <input
                id="admin-status-reason"
                className="ui-input mt-1.5"
                type="text"
                value={statusReason}
                maxLength={200}
                placeholder={t('user.statusReasonPlaceholder')}
                autoComplete="off"
                onChange={(event) => {
                  setStatusReason(event.target.value);
                  setPendingStatus(null);
                }}
              />
            </div>
            {pendingStatus ? (
              <div className="rounded-2xl bg-surface px-4 py-3 text-xs ring-1 ring-inset ring-border">
                <p className="font-medium text-foreground">
                  {pendingStatus === 'suspended' ? t('user.confirmSuspend') : t('user.confirmReactivate')}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    variant={pendingStatus === 'suspended' ? 'danger' : 'primary'}
                    size="sm"
                    disabled={busy !== null}
                    onClick={() => void confirmStatus()}
                  >
                    {busy === 'status' ? <Spinner /> : null}
                    {t('user.confirm')}
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setPendingStatus(null)}>
                    {t('user.cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {isSuspended ? (
                  <Button variant="secondary" size="md" disabled={busy !== null} onClick={() => askStatus('active')}>
                    {t('user.reactivate')}
                  </Button>
                ) : (
                  <Button variant="danger" size="md" disabled={busy !== null} onClick={() => askStatus('suspended')}>
                    {t('user.suspend')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </ConsoleCard>
        ) : null}
      </div>

      {/* Danger zone */}
      {isOwner ? (
      <AdminSection title={t('user.dangerTitle')} description={t('user.dangerDescription')}>
        {!deleteOpen ? (
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <ConsoleLabel htmlFor="admin-delete-reason">{t('user.reasonLabel')}</ConsoleLabel>
                <input
                  id="admin-delete-reason"
                  className="ui-input mt-1.5"
                  type="text"
                  value={deleteReason}
                  maxLength={200}
                  autoComplete="off"
                  onChange={(event) => setDeleteReason(event.target.value)}
                />
              </div>
              <div>
                <ConsoleLabel htmlFor="admin-delete-email">{t('user.deleteEmailLabel')}</ConsoleLabel>
                <input
                  id="admin-delete-email"
                  className="ui-input mt-1.5"
                  type="email"
                  value={deleteEmail}
                  placeholder={user.email}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => setDeleteEmail(event.target.value)}
                />
              </div>
            </div>
            <div>
              <Button variant="danger" size="md" disabled={busy !== null} onClick={askDelete}>
                {t('user.deleteAccount')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-danger-soft px-4 py-3 text-xs text-danger-ink ring-1 ring-inset ring-danger/25">
            <p className="font-medium">{t('user.confirmDeleteTitle')}</p>
            <p className="mt-1 leading-relaxed">
              {t('user.confirmDeleteBody', { email: user.email })}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="danger" size="sm" disabled={busy !== null} onClick={() => void confirmDelete()}>
                {busy === 'delete' ? <Spinner /> : null}
                {busy === 'delete' ? t('user.deleting') : t('user.confirmDelete')}
              </Button>
              <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => setDeleteOpen(false)}>
                {t('user.cancel')}
              </Button>
            </div>
          </div>
        )}
      </AdminSection>
      ) : null}
    </div>
  );
}
