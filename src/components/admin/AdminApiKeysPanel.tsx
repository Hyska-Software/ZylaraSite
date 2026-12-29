'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Link } from '@/i18n/navigation';
import { adminApi, adminErrorKey, isAdminUnauthorized } from '@/lib/admin/client';
import type {
  AdminApiKeyDetail,
  AdminApiKeyPeriod,
  AdminApiKeysPage,
  AdminApiKeyStatus,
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
import { AdminPagination, AdminSection, AdminStatusBadge, AdminTableWrap } from './AdminUi';

const STATUS_OPTIONS: AdminApiKeyStatus[] = ['active', 'disabled', 'expired', 'revoked'];

function badgeStatus(status: AdminApiKeyStatus): string {
  return status === 'disabled' ? 'suspended' : status;
}

function toLocalDateTimeInput(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function parseOptionalLimit(raw: string): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, invalid: false };
  const parsed = parseCreditsInputToMicros(trimmed);
  if (parsed == null || parsed < 0 || parsed > MAX_LIMIT_MICRO_CREDITS) {
    return { value: null, invalid: true };
  }
  return { value: parsed, invalid: false };
}

export function AdminApiKeysPanel({ initialUserId }: { initialUserId?: string }) {
  const t = useTranslations('AdminConsole');
  const locale = useLocale();
  const { apiUrl, run, onUnauthorized, canWrite } = useAdminConsole();

  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [userId, setUserId] = useState(initialUserId ?? '');
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  const [data, setData] = useState<AdminApiKeysPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminApiKeyDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [nameInput, setNameInput] = useState('');
  const [enabledInput, setEnabledInput] = useState<'true' | 'false'>('true');
  const [expiresInput, setExpiresInput] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [periodInput, setPeriodInput] = useState<AdminApiKeyPeriod>('monthly');
  const [reasonInput, setReasonInput] = useState('');
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');

  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorKey(null);
    adminApi
      .apiKeys(apiUrl, {
        query: appliedQuery || undefined,
        status: status === 'all' ? undefined : status,
        userId: userId || undefined,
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
  }, [apiUrl, appliedQuery, status, userId, page, reloadToken, onUnauthorized]);

  const fail = (error: unknown) => {
    const key = adminErrorKey(error);
    if (key === 'errors.unauthorized') {
      onUnauthorized();
      return;
    }
    if (key === 'errors.reauth_cancelled') return;
    setActionError(key);
  };

  const applyDetail = (next: AdminApiKeyDetail) => {
    const key = next.key;
    setDetail(next);
    setNameInput(key.name);
    setEnabledInput(key.adminDisabledAt ? 'false' : 'true');
    setExpiresInput(toLocalDateTimeInput(key.expiresAt));
    setLimitInput(
      key.usageLimitMicroCredits == null ? '' : microCreditsToInput(key.usageLimitMicroCredits),
    );
    setPeriodInput(key.usageLimitPeriod);
    setReasonInput('');
    setRevokeOpen(false);
    setRevokeReason('');
  };

  const openManage = async (keyId: string) => {
    setSelectedId(keyId);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    setActionError(null);
    setNotice(null);
    try {
      applyDetail(await adminApi.apiKey(apiUrl, keyId));
    } catch (error) {
      if (isAdminUnauthorized(error)) {
        onUnauthorized();
        return;
      }
      setDetailError(adminErrorKey(error));
    } finally {
      setDetailLoading(false);
    }
  };

  const closeManage = () => {
    setSelectedId(null);
    setDetail(null);
    setDetailError(null);
    setActionError(null);
    setRevokeOpen(false);
    setRevokeReason('');
  };

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedQuery(queryInput.trim());
  };

  const clearFilters = () => {
    setQueryInput('');
    setAppliedQuery('');
    setStatus('all');
    setUserId('');
    setPage(1);
  };

  const saveChanges = async (event: FormEvent) => {
    event.preventDefault();
    if (!detail) return;
    setActionError(null);
    setNotice(null);
    const name = nameInput.trim();
    if (!name || name.length > 64) {
      setActionError('errors.invalid_name');
      return;
    }
    const reason = reasonInput.trim();
    if (reason.length < 3) {
      setActionError('errors.invalid_reason');
      return;
    }
    const limit = parseOptionalLimit(limitInput);
    if (limit.invalid) {
      setActionError('errors.invalid_usage_limit');
      return;
    }
    let expiresAt: string | null = null;
    if (expiresInput.trim()) {
      const parsed = new Date(expiresInput);
      if (Number.isNaN(parsed.getTime())) {
        setActionError('errors.invalid_expiry');
        return;
      }
      expiresAt = parsed.toISOString();
    }
    const wasDisabled = Boolean(detail.key.adminDisabledAt);
    const willEnable = enabledInput === 'true';
    setBusy('save');
    try {
      const updated = await run((csrf) =>
        adminApi.updateApiKey(apiUrl, csrf, detail.key.id, {
          name,
          enabled: willEnable,
          expiresAt,
          usageLimitMicroCredits: limit.value,
          usageLimitPeriod: periodInput,
          reason,
        }),
      );
      applyDetail(updated);
      setNotice(
        !wasDisabled && !willEnable
          ? 'notices.apiKeyDisabled'
          : wasDisabled && willEnable
            ? 'notices.apiKeyEnabled'
            : 'notices.apiKeyUpdated',
      );
      setReloadToken((value) => value + 1);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const confirmRevoke = async () => {
    if (!detail) return;
    setActionError(null);
    setNotice(null);
    if (revokeReason.trim().length < 3) {
      setActionError('errors.invalid_reason');
      return;
    }
    setBusy('revoke');
    try {
      await run((csrf) =>
        adminApi.revokeApiKey(apiUrl, csrf, detail.key.id, revokeReason.trim()),
      );
      applyDetail(await adminApi.apiKey(apiUrl, detail.key.id));
      setNotice('notices.apiKeyRevoked');
      setReloadToken((value) => value + 1);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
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

      {selectedId ? (
        <ConsoleCard
          title={t('apiKeys.manageTitle')}
          description={t('apiKeys.manageSubtitle')}
          action={
            <Button variant="ghost" size="sm" disabled={busy !== null} onClick={closeManage}>
              {t('apiKeys.close')}
            </Button>
          }
        >
          {detailLoading ? (
            <p className="flex items-center gap-2 text-xs text-foreground-muted">
              <Spinner />
              {t('apiKeys.loading')}
            </p>
          ) : detailError ? (
            <ConsoleNotice tone="danger" role="alert">
              {t(detailError)}
            </ConsoleNotice>
          ) : detail ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold tracking-tight text-foreground">
                      {detail.key.name}
                    </h3>
                    <AdminStatusBadge
                      status={badgeStatus(detail.key.status)}
                      label={t(`apiKeys.statusOptions.${detail.key.status}`)}
                    />
                    {detail.key.limitExceeded ? (
                      <span className="rounded-full bg-danger-soft px-2 py-0.5 text-2xs font-medium text-danger-ink ring-1 ring-inset ring-danger/25">
                        {t('apiKeys.limitExceeded')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 font-mono text-2xs text-foreground-subtle">
                    {detail.key.id} · {detail.key.keyPrefix}…{detail.key.lastFour}
                  </p>
                </div>
              </div>

              {detail.key.status === 'revoked' ? (
                <ConsoleNotice tone="neutral" role="status">
                  {t('apiKeys.revokedNotice')}
                </ConsoleNotice>
              ) : null}
              {detail.key.status === 'active' && !detail.key.effectiveActive ? (
                <ConsoleNotice tone="warning" role="status">
                  {t('apiKeys.inactiveOwnerWarning')}
                </ConsoleNotice>
              ) : null}

              <div className="grid gap-3 md:grid-cols-2">
                <div className="ui-well flex flex-col gap-1 px-4 py-3 text-xs">
                  <p className="text-2xs font-medium text-foreground-muted">
                    {t('apiKeys.owner')}
                  </p>
                  <p className="font-medium text-foreground">
                    {detail.key.userEmailMasked ?? '—'}
                  </p>
                  <p className="text-2xs text-foreground-subtle">
                    {t(`status.${detail.key.userStatus}`)} ·{' '}
                    <span className="font-mono">{detail.key.userId}</span>
                  </p>
                  <Link
                    href={`/admin/users/${detail.key.userId}`}
                    className="mt-1 w-fit text-2xs font-medium text-accent hover:underline"
                  >
                    {t('apiKeys.viewUser')}
                  </Link>
                </div>
                <div className="ui-well flex flex-col gap-1 px-4 py-3 text-xs">
                  <p className="text-2xs font-medium text-foreground-muted">
                    {t('apiKeys.keyPrefix')} / {t('apiKeys.scopes')}
                  </p>
                  <p className="font-mono text-foreground">
                    {detail.key.keyPrefix}…{detail.key.lastFour}
                  </p>
                  <p className="text-2xs text-foreground-subtle">
                    {detail.key.scopes.length > 0 ? detail.key.scopes.join(', ') : '—'}
                  </p>
                </div>
              </div>

              <div className="ui-well flex flex-col gap-1.5 px-4 py-3 text-xs">
                <p className="text-2xs font-medium text-foreground-muted">
                  {t('apiKeys.usageTitle')}
                </p>
                <p className="text-foreground">
                  {t('apiKeys.usageCurrent', {
                    spent: formatCredits(detail.usage.currentPeriodMicroCredits, locale),
                    requests: detail.usage.currentPeriodRequests,
                  })}
                </p>
                {detail.key.usageLimitMicroCredits != null ? (
                  <>
                    <p className="font-medium text-foreground">
                      {t('apiKeys.limitSpentOf', {
                        spent: formatCredits(detail.key.usageSpentMicroCredits, locale),
                        limit: formatCredits(detail.key.usageLimitMicroCredits, locale),
                      })}{' '}
                      · {t(`apiKeys.period.${detail.key.usageLimitPeriod}`)}
                    </p>
                    <p className="text-2xs text-foreground-subtle">
                      {detail.key.usageLimitPeriod === 'total'
                        ? t('apiKeys.limitTotal')
                        : detail.usage.limitResetAt
                          ? t('apiKeys.limitResetAt', {
                              date: formatDate(detail.usage.limitResetAt, locale, {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              }),
                            })
                          : null}
                    </p>
                  </>
                ) : null}
                <p className="text-foreground-muted">
                  {t('apiKeys.usage30d', {
                    spent: formatCredits(detail.usage.last30d.spentMicroCredits, locale),
                    requests: detail.usage.last30d.requests,
                    input: formatTokens(detail.usage.last30d.inputTokens, locale),
                    output: formatTokens(detail.usage.last30d.outputTokens, locale),
                  })}
                </p>
              </div>

              <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-2xs text-foreground-muted">{t('apiKeys.createdAt')}</dt>
                  <dd className="tabular-nums text-foreground">
                    {formatDate(detail.key.createdAt, locale, {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </dd>
                </div>
                <div>
                  <dt className="text-2xs text-foreground-muted">{t('apiKeys.lastUsedAt')}</dt>
                  <dd className="tabular-nums text-foreground">
                    {detail.key.lastUsedAt
                      ? formatDate(detail.key.lastUsedAt, locale, {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : t('apiKeys.neverUsed')}
                  </dd>
                </div>
                <div>
                  <dt className="text-2xs text-foreground-muted">{t('apiKeys.expiresAt')}</dt>
                  <dd className="tabular-nums text-foreground">
                    {detail.key.expiresAt
                      ? formatDate(detail.key.expiresAt, locale, {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : t('apiKeys.noExpiry')}
                  </dd>
                </div>
                {detail.key.adminDisabledAt ? (
                  <div>
                    <dt className="text-2xs text-foreground-muted">{t('apiKeys.disabledAt')}</dt>
                    <dd className="tabular-nums text-foreground">
                      {formatDate(detail.key.adminDisabledAt, locale, {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </dd>
                  </div>
                ) : null}
                {detail.key.adminDisabledReason ? (
                  <div className="sm:col-span-2">
                    <dt className="text-2xs text-foreground-muted">
                      {t('apiKeys.disabledReason')}
                    </dt>
                    <dd className="text-foreground">{detail.key.adminDisabledReason}</dd>
                  </div>
                ) : null}
                {detail.key.revokedAt ? (
                  <div>
                    <dt className="text-2xs text-foreground-muted">{t('apiKeys.revokedAt')}</dt>
                    <dd className="tabular-nums text-foreground">
                      {formatDate(detail.key.revokedAt, locale, {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {canWrite && detail.key.status !== 'revoked' ? (
                <>
                  <div className="border-t border-border pt-4">
                    <h4 className="text-sm font-medium text-foreground">
                      {t('apiKeys.editTitle')}
                    </h4>
                    <form className="mt-3 grid gap-3 md:grid-cols-2" onSubmit={(event) => void saveChanges(event)}>
                      <div>
                        <ConsoleLabel htmlFor="admin-key-name" hint={t('apiKeys.nameHint')}>
                          {t('apiKeys.nameLabel')}
                        </ConsoleLabel>
                        <input
                          id="admin-key-name"
                          className="ui-input mt-1.5"
                          type="text"
                          maxLength={64}
                          value={nameInput}
                          autoComplete="off"
                          onChange={(event) => setNameInput(event.target.value)}
                        />
                      </div>
                      <div>
                        <ConsoleLabel htmlFor="admin-key-enabled">
                          {t('apiKeys.enabledLabel')}
                        </ConsoleLabel>
                        <select
                          id="admin-key-enabled"
                          className="ui-input mt-1.5"
                          value={enabledInput}
                          onChange={(event) =>
                            setEnabledInput(event.target.value === 'false' ? 'false' : 'true')
                          }
                        >
                          <option value="true">{t('apiKeys.enabledOn')}</option>
                          <option value="false">{t('apiKeys.enabledOff')}</option>
                        </select>
                      </div>
                      <div>
                        <ConsoleLabel htmlFor="admin-key-expires" hint={t('apiKeys.expiresHint')}>
                          {t('apiKeys.expiresLabel')}
                        </ConsoleLabel>
                        <input
                          id="admin-key-expires"
                          className="ui-input mt-1.5 tabular-nums"
                          type="datetime-local"
                          step={1}
                          value={expiresInput}
                          onChange={(event) => setExpiresInput(event.target.value)}
                        />
                      </div>
                      <div>
                        <ConsoleLabel htmlFor="admin-key-limit" hint={t('apiKeys.limitHint')}>
                          {t('apiKeys.limitLabel')}
                        </ConsoleLabel>
                        <input
                          id="admin-key-limit"
                          className="ui-input mt-1.5 tabular-nums"
                          type="text"
                          inputMode="decimal"
                          value={limitInput}
                          placeholder={t('apiKeys.noLimit')}
                          autoComplete="off"
                          onChange={(event) => setLimitInput(event.target.value)}
                        />
                      </div>
                      <div>
                        <ConsoleLabel htmlFor="admin-key-period">
                          {t('apiKeys.periodLabel')}
                        </ConsoleLabel>
                        <select
                          id="admin-key-period"
                          className="ui-input mt-1.5"
                          value={periodInput}
                          onChange={(event) =>
                            setPeriodInput(event.target.value as AdminApiKeyPeriod)
                          }
                        >
                          {(['daily', 'monthly', 'total'] as const).map((period) => (
                            <option key={period} value={period}>
                              {t(`apiKeys.period.${period}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <ConsoleLabel htmlFor="admin-key-reason">
                          {t('apiKeys.reasonLabel')}
                        </ConsoleLabel>
                        <input
                          id="admin-key-reason"
                          className="ui-input mt-1.5"
                          type="text"
                          maxLength={200}
                          value={reasonInput}
                          placeholder={t('apiKeys.reasonPlaceholder')}
                          autoComplete="off"
                          onChange={(event) => setReasonInput(event.target.value)}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Button type="submit" variant="primary" size="md" disabled={busy !== null}>
                          {busy === 'save' ? <Spinner /> : null}
                          {busy === 'save' ? t('apiKeys.saving') : t('apiKeys.save')}
                        </Button>
                      </div>
                    </form>
                  </div>

                  <div className="rounded-2xl bg-danger-soft px-4 py-3 text-xs text-danger-ink ring-1 ring-inset ring-danger/25">
                    <p className="font-medium">{t('apiKeys.revokeTitle')}</p>
                    <p className="mt-1 leading-relaxed">{t('apiKeys.revokeBody')}</p>
                    {revokeOpen ? (
                      <div className="mt-3 flex flex-col gap-2">
                        <input
                          className="ui-input"
                          type="text"
                          maxLength={200}
                          value={revokeReason}
                          placeholder={t('apiKeys.revokeReasonPlaceholder')}
                          aria-label={t('apiKeys.revokeReasonPlaceholder')}
                          autoComplete="off"
                          onChange={(event) => setRevokeReason(event.target.value)}
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() => void confirmRevoke()}
                          >
                            {busy === 'revoke' ? <Spinner /> : null}
                            {busy === 'revoke'
                              ? t('apiKeys.revoking')
                              : t('apiKeys.confirmRevoke')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy !== null}
                            onClick={() => {
                              setRevokeOpen(false);
                              setRevokeReason('');
                            }}
                          >
                            {t('apiKeys.cancel')}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        className="mt-3"
                        disabled={busy !== null}
                        onClick={() => {
                          setActionError(null);
                          setRevokeOpen(true);
                        }}
                      >
                        {t('apiKeys.revoke')}
                      </Button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          ) : null}
        </ConsoleCard>
      ) : null}

      <AdminSection
        title={t('apiKeys.title')}
        description={t('apiKeys.subtitle')}
        action={
          <Button
            variant="ghost"
            size="sm"
            disabled={loading}
            onClick={() => setReloadToken((value) => value + 1)}
          >
            {loading ? <Spinner /> : null}
            {t('shell.refresh')}
          </Button>
        }
      >
        <form
          className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_auto] md:items-end"
          onSubmit={submitFilters}
        >
          <div className="min-w-0">
            <ConsoleLabel htmlFor="admin-api-keys-query" hint={t('apiKeys.queryHint')}>
              {t('apiKeys.queryLabel')}
            </ConsoleLabel>
            <input
              id="admin-api-keys-query"
              className="ui-input mt-1.5"
              type="search"
              value={queryInput}
              placeholder={t('apiKeys.queryPlaceholder')}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setQueryInput(event.target.value)}
            />
          </div>
          <div>
            <ConsoleLabel htmlFor="admin-api-keys-status">{t('apiKeys.statusLabel')}</ConsoleLabel>
            <select
              id="admin-api-keys-status"
              className="ui-input mt-1.5"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">{t('apiKeys.statusAll')}</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`apiKeys.statusOptions.${option}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" size="md" disabled={loading}>
              {t('apiKeys.filter')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              disabled={loading && !data}
              onClick={clearFilters}
            >
              {t('apiKeys.clearFilters')}
            </Button>
          </div>
        </form>

        {userId ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-2xs text-foreground-muted">
            <span className="rounded-full bg-surface px-2.5 py-1 font-mono ring-1 ring-inset ring-border">
              {t('apiKeys.userFilter', { userId })}
            </span>
          </p>
        ) : null}

        {data ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ConsoleStat label={t('apiKeys.counts.active')} value={String(data.counts.active)} />
            <ConsoleStat
              label={t('apiKeys.counts.disabled')}
              value={String(data.counts.disabled)}
            />
            <ConsoleStat label={t('apiKeys.counts.expired')} value={String(data.counts.expired)} />
            <ConsoleStat
              label={t('apiKeys.counts.revoked')}
              value={String(data.counts.revoked)}
            />
          </div>
        ) : null}

        <div className="mt-4">
          {errorKey ? (
            <ConsoleNotice
              tone="danger"
              role="alert"
              title={t('apiKeys.errorTitle')}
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
              {t('apiKeys.loading')}
            </p>
          ) : data && data.items.length === 0 ? (
            <p className="text-xs text-foreground-muted">{t('apiKeys.empty')}</p>
          ) : data ? (
            <div className="flex flex-col gap-3">
              <AdminTableWrap>
                <table className="w-full min-w-[1040px] text-left text-xs">
                  <thead className="text-2xs text-foreground-muted">
                    <tr className="border-b border-border">
                      <th className="py-2 pr-3 font-medium">{t('apiKeys.columns.name')}</th>
                      <th className="py-2 pr-3 font-medium">{t('apiKeys.columns.user')}</th>
                      <th className="py-2 pr-3 font-medium">{t('apiKeys.columns.status')}</th>
                      <th className="py-2 pr-3 font-medium">{t('apiKeys.columns.limit')}</th>
                      <th className="py-2 pr-3 font-medium">{t('apiKeys.columns.lastUsed')}</th>
                      <th className="py-2 pr-3 font-medium">{t('apiKeys.columns.created')}</th>
                      <th className="py-2 font-medium">{t('apiKeys.columns.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id} className="border-b border-border align-top last:border-0">
                        <td className="max-w-[210px] py-2.5 pr-3">
                          <p className="truncate font-medium text-foreground">{item.name}</p>
                          <p className="truncate font-mono text-2xs text-foreground-subtle">
                            {item.keyPrefix}…{item.lastFour}
                          </p>
                        </td>
                        <td className="max-w-[220px] py-2.5 pr-3">
                          <p className="truncate text-foreground">
                            {item.userEmailMasked ?? '—'}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-2xs text-foreground-subtle">
                            <Link
                              href={`/admin/users/${item.userId}`}
                              className="font-medium text-accent hover:underline"
                            >
                              {t('apiKeys.viewUser')}
                            </Link>
                            {item.userStatus !== 'active' ? (
                              <span className="text-warning-ink">
                                {t(`status.${item.userStatus}`)}
                              </span>
                            ) : null}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <AdminStatusBadge
                            status={badgeStatus(item.status)}
                            label={t(`apiKeys.statusOptions.${item.status}`)}
                          />
                        </td>
                        <td className="max-w-[200px] py-2.5 pr-3">
                          {item.usageLimitMicroCredits == null ? (
                            <span className="text-foreground-muted">{t('apiKeys.noLimit')}</span>
                          ) : (
                            <>
                              <p
                                className={
                                  item.limitExceeded
                                    ? 'tabular-nums font-medium text-danger-ink'
                                    : 'tabular-nums text-foreground'
                                }
                              >
                                {t('apiKeys.limitSpentOf', {
                                  spent: formatCredits(item.usageSpentMicroCredits, locale),
                                  limit: formatCredits(item.usageLimitMicroCredits, locale),
                                })}
                              </p>
                              <p className="text-2xs text-foreground-subtle">
                                {t(`apiKeys.period.${item.usageLimitPeriod}`)}
                                {item.limitExceeded ? ` · ${t('apiKeys.limitExceeded')}` : ''}
                              </p>
                            </>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 tabular-nums text-foreground-muted">
                          {item.lastUsedAt
                            ? formatDate(item.lastUsedAt, locale, {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })
                            : t('apiKeys.neverUsed')}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 tabular-nums text-foreground-muted">
                          {formatDate(item.createdAt, locale)}
                        </td>
                        <td className="py-2.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={detailLoading || busy !== null}
                            onClick={() => void openManage(item.id)}
                          >
                            {detailLoading && selectedId === item.id ? <Spinner /> : null}
                            {t('apiKeys.manage')}
                          </Button>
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
        </div>
      </AdminSection>
    </div>
  );
}
