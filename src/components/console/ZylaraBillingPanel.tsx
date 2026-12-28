'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { navigateToExternal, STRIPE_BILLING_HOSTS, zylaraApi } from '@/lib/zylara/client';
import {
  formatDate,
  formatUsdFromCents,
  formatUsdMicros,
  MAX_LIMIT_MICROS,
  microsToUsdInput,
  parseUsdInputToMicros,
} from '@/lib/zylara/format';
import type { ZylaraCreditPack, ZylaraLedgerItem } from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import { ConsoleCard, ConsoleLabel, ConsoleNotice, ConsoleStat } from './ZylaraConsoleUi';

const LEDGER_KINDS = new Set([
  'purchase',
  'usage',
  'refund',
  'dispute',
  'dispute_won',
  'admin_adjustment',
]);

function ledgerKindKey(kind: string): string {
  return `billing.kind.${LEDGER_KINDS.has(kind) ? kind : 'other'}`;
}

export function ZylaraBillingPanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, overview, setOverview, refreshOverview, onUnauthorized } = useZylaraConsole();

  const [packs, setPacks] = useState<ZylaraCreditPack[]>([]);
  const [packsLoading, setPacksLoading] = useState(false);
  const [packsError, setPacksError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyPack, setBusyPack] = useState<string | null>(null);
  const [busyPortal, setBusyPortal] = useState(false);

  const [ledger, setLedger] = useState<ZylaraLedgerItem[]>([]);
  const [ledgerCursor, setLedgerCursor] = useState<string | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const [monthlyInput, setMonthlyInput] = useState('');
  const [thresholdInput, setThresholdInput] = useState('');
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [quotaSaved, setQuotaSaved] = useState(false);
  const [quotaBusy, setQuotaBusy] = useState(false);

  const [checkoutNotice, setCheckoutNotice] = useState<'success' | 'cancel' | null>(null);

  const fail = useCallback(
    (error: unknown, setter: (key: string) => void) => {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
        return;
      }
      setter(key);
    },
    [onUnauthorized],
  );

  // Retorno do Stripe Checkout: mostra o aviso e renova o saldo enquanto o
  // webhook confirma o pagamento (que pode chegar alguns segundos depois).
  useEffect(() => {
    const checkout = new URLSearchParams(window.location.search).get('checkout');
    if (checkout !== 'success' && checkout !== 'cancel') return;
    setCheckoutNotice(checkout);
    if (checkout !== 'success') return;
    const first = window.setTimeout(() => void refreshOverview(), 1500);
    const second = window.setTimeout(() => void refreshOverview(), 4500);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [refreshOverview]);

  useEffect(() => {
    if (!overview.billingConfigured) {
      setPacks([]);
      return;
    }
    let active = true;
    setPacksLoading(true);
    setPacksError(null);
    zylaraApi
      .packs(apiUrl)
      .then((response) => {
        if (!active) return;
        setPacks(response.packs);
      })
      .catch((error: unknown) => {
        if (active) fail(error, setPacksError);
      })
      .finally(() => {
        if (active) setPacksLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiUrl, overview.billingConfigured, fail]);

  const loadLedger = useCallback(
    async (beforeId: number | null) => {
      setLedgerLoading(true);
      setLedgerError(null);
      try {
        const page = await zylaraApi.ledger(apiUrl, beforeId, 20);
        setLedger((current) => (beforeId == null ? page.items : [...current, ...page.items]));
        setLedgerCursor(page.nextCursor ?? null);
      } catch (error) {
        fail(error, setLedgerError);
      } finally {
        setLedgerLoading(false);
      }
    },
    [apiUrl, fail],
  );

  useEffect(() => {
    void loadLedger(null);
  }, [loadLedger]);

  useEffect(() => {
    setMonthlyInput(
      overview.quota.monthlyLimitMicros == null
        ? ''
        : microsToUsdInput(overview.quota.monthlyLimitMicros),
    );
    setThresholdInput(microsToUsdInput(overview.credits.lowBalanceThresholdMicros));
  }, [overview.quota.monthlyLimitMicros, overview.credits.lowBalanceThresholdMicros]);

  const buyPack = async (packId: string) => {
    setActionError(null);
    setBusyPack(packId);
    try {
      const checkout = await zylaraApi.createCheckout(apiUrl, packId);
      if (!navigateToExternal(checkout.url, STRIPE_BILLING_HOSTS)) {
        setActionError('errors.invalid_pack');
      }
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusyPack(null);
    }
  };

  const openPortal = async () => {
    setActionError(null);
    setBusyPortal(true);
    try {
      const portal = await zylaraApi.createPortal(apiUrl);
      if (!navigateToExternal(portal.url, STRIPE_BILLING_HOSTS)) {
        setActionError('errors.billing_unavailable');
      }
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusyPortal(false);
    }
  };

  const saveQuota = async () => {
    setQuotaError(null);
    setQuotaSaved(false);
    let monthly: number | null = null;
    if (monthlyInput.trim() !== '') {
      const parsed = parseUsdInputToMicros(monthlyInput);
      if (parsed == null) {
        setQuotaError('billing.quotaInvalid');
        return;
      }
      if (parsed > MAX_LIMIT_MICROS) {
        setQuotaError('billing.quotaTooHigh');
        return;
      }
      monthly = parsed;
    }
    let threshold: number | null = null;
    if (thresholdInput.trim() !== '') {
      const parsed = parseUsdInputToMicros(thresholdInput);
      if (parsed == null) {
        setQuotaError('billing.quotaInvalid');
        return;
      }
      if (parsed > MAX_LIMIT_MICROS) {
        setQuotaError('billing.quotaTooHigh');
        return;
      }
      threshold = parsed;
    }
    setQuotaBusy(true);
    try {
      const updated = await zylaraApi.setQuota(apiUrl, {
        monthlyLimitMicros: monthly,
        lowBalanceThresholdMicros: threshold,
      });
      setOverview(updated);
      setQuotaSaved(true);
    } catch (error) {
      const key = consoleErrorKey(error);
      if (key === 'errors.unauthorized') {
        onUnauthorized();
      } else if (key === 'errors.invalid_quota') {
        setQuotaError('billing.quotaTooHigh');
      } else {
        setQuotaError(key);
      }
    } finally {
      setQuotaBusy(false);
    }
  };

  const quotaLimit = overview.quota.monthlyLimitMicros;
  const quotaRemaining = overview.quota.monthlyRemainingMicros;
  const quotaPercent =
    quotaLimit && quotaLimit > 0
      ? Math.min(100, Math.round((overview.quota.monthlySpentMicros / quotaLimit) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-4">
      {checkoutNotice ? (
        <ConsoleNotice tone={checkoutNotice === 'success' ? 'success' : 'warning'} role="status">
          {checkoutNotice === 'success'
            ? t('billing.checkoutSuccess')
            : t('billing.checkoutCancel')}
        </ConsoleNotice>
      ) : null}

      {actionError ? (
        <ConsoleNotice tone="danger" role="alert">
          {t(actionError)}
        </ConsoleNotice>
      ) : null}

      <ConsoleCard
        title={t('billing.eyebrow')}
        description={t('billing.subtitle')}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <ConsoleStat
            label={t('billing.balance')}
            value={formatUsdMicros(overview.credits.balanceMicros, locale)}
          />
          <ConsoleStat
            label={t('billing.available')}
            value={formatUsdMicros(overview.credits.availableMicros, locale)}
          />
          <ConsoleStat
            label={t('billing.held')}
            value={formatUsdMicros(overview.credits.heldMicros, locale)}
          />
        </div>
        {overview.credits.lowBalance ? (
          <ConsoleNotice tone="warning" role="status">
            {t('billing.lowBalance')}
          </ConsoleNotice>
        ) : null}
      </ConsoleCard>

      <ConsoleCard
        title={t('billing.buyTitle')}
        description={
          overview.billingConfigured
            ? t('billing.buySubtitle')
            : t('billing.billingUnavailable')
        }
        action={
          overview.billingConfigured ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={busyPortal || busyPack !== null}
              onClick={() => void openPortal()}
            >
              {busyPortal ? <Spinner /> : null}
              {busyPortal ? t('billing.openingPortal') : t('billing.portal')}
            </Button>
          ) : undefined
        }
      >
        {!overview.billingConfigured ? null : packsLoading ? (
          <p className="flex items-center gap-2 text-xs text-foreground-muted">
            <Spinner />
            {t('billing.loadingPacks')}
          </p>
        ) : packsError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(packsError)}
          </ConsoleNotice>
        ) : packs.length === 0 ? (
          <p className="text-xs text-foreground-muted">{t('billing.packsEmpty')}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {packs.map((pack) => (
              <li
                key={pack.id}
                className="ui-well flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {t('billing.packCredits', {
                      amount: formatUsdMicros(pack.creditsMicroUsd, locale),
                    })}
                  </p>
                  <p className="mt-0.5 text-xs text-foreground-muted">
                    {formatUsdFromCents(pack.amountCents, locale)}
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busyPack !== null || busyPortal}
                  onClick={() => void buyPack(pack.id)}
                >
                  {busyPack === pack.id ? <Spinner /> : null}
                  {busyPack === pack.id ? t('billing.buying') : t('billing.buy')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </ConsoleCard>

      <ConsoleCard title={t('billing.quotaTitle')} description={t('billing.quotaSubtitle')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <ConsoleLabel htmlFor="zylara-quota-monthly">{t('billing.quotaMonthly')}</ConsoleLabel>
            <input
              id="zylara-quota-monthly"
              className="ui-input mt-1.5"
              inputMode="decimal"
              autoComplete="off"
              value={monthlyInput}
              placeholder={t('billing.quotaMonthlyPlaceholder')}
              onChange={(event) => setMonthlyInput(event.target.value)}
            />
          </div>
          <div>
            <ConsoleLabel htmlFor="zylara-quota-threshold">{t('billing.quotaThreshold')}</ConsoleLabel>
            <input
              id="zylara-quota-threshold"
              className="ui-input mt-1.5"
              inputMode="decimal"
              autoComplete="off"
              value={thresholdInput}
              placeholder={t('billing.quotaThresholdPlaceholder')}
              onChange={(event) => setThresholdInput(event.target.value)}
            />
          </div>
        </div>

        <div className="ui-well mt-4 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted">
            <span>
              {t('billing.quotaSpent')}: {formatUsdMicros(overview.quota.monthlySpentMicros, locale)}
              {quotaLimit != null
                ? ` / ${formatUsdMicros(quotaLimit, locale)}`
                : ` · ${t('billing.quotaUnlimited')}`}
            </span>
            <span>
              {t('billing.quotaRemaining')}:{' '}
              {quotaRemaining == null
                ? t('billing.quotaUnlimited')
                : formatUsdMicros(Math.max(0, quotaRemaining), locale)}
            </span>
          </div>
          {quotaLimit != null ? (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-hover">
              <div className="h-full rounded-full bg-accent" style={{ width: `${quotaPercent}%` }} />
            </div>
          ) : null}
          {overview.quota.periodEnd ? (
            <p className="mt-2 text-2xs text-foreground-subtle">
              {t('billing.quotaResets', {
                date: formatDate(overview.quota.periodEnd, locale, { dateStyle: 'medium' }),
              })}
            </p>
          ) : null}
        </div>

        {quotaError ? (
          <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {t(quotaError)}
          </p>
        ) : null}
        {quotaSaved ? (
          <p role="status" className="mt-3 text-xs font-medium text-success">
            {t('billing.quotaSaved')}
          </p>
        ) : null}

        <div className="mt-4">
          <Button
            variant="primary"
            size="sm"
            disabled={quotaBusy}
            onClick={() => void saveQuota()}
          >
            {quotaBusy ? <Spinner /> : null}
            {quotaBusy ? t('billing.quotaSaving') : t('billing.quotaSave')}
          </Button>
        </div>
      </ConsoleCard>

      <ConsoleCard title={t('billing.ledgerTitle')}>
        {ledgerError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(ledgerError)}
          </ConsoleNotice>
        ) : ledger.length === 0 && !ledgerLoading ? (
          <p className="text-xs text-foreground-muted">{t('billing.ledgerEmpty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {ledger.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">{t(ledgerKindKey(entry.kind))}</p>
                  <p className="mt-0.5 text-2xs text-foreground-subtle">
                    {formatDate(entry.createdAt, locale, { dateStyle: 'short', timeStyle: 'short' })}
                    {' · '}
                    {t('billing.ledgerBalanceAfter', {
                      amount: formatUsdMicros(entry.balanceAfterMicros, locale),
                    })}
                  </p>
                </div>
                <span
                  className={
                    entry.amountMicros >= 0
                      ? 'shrink-0 text-xs font-semibold tabular-nums text-success'
                      : 'shrink-0 text-xs font-semibold tabular-nums text-foreground'
                  }
                >
                  {formatUsdMicros(entry.amountMicros, locale, { signed: true })}
                </span>
              </li>
            ))}
          </ul>
        )}
        {ledgerCursor ? (
          <div className="mt-3">
            <Button
              variant="ghost"
              size="sm"
              disabled={ledgerLoading}
              onClick={() => {
                const beforeId = Number(ledgerCursor);
                if (Number.isFinite(beforeId)) void loadLedger(beforeId);
              }}
            >
              {ledgerLoading ? <Spinner /> : null}
              {t('billing.ledgerLoadMore')}
            </Button>
          </div>
        ) : null}
      </ConsoleCard>
    </div>
  );
}
