'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { Spinner } from '@/components/ui/Spinner';
import { navigateToExternal, STRIPE_BILLING_HOSTS, zylaraApi } from '@/lib/zylara/client';
import {
  DEFAULT_LOW_BALANCE_THRESHOLD_MICRO_CREDITS,
  formatCredits,
  formatDate,
  formatUsdCents,
  MAX_LIMIT_MICRO_CREDITS,
  microCreditsToInput,
  parseCreditsInputToMicros,
} from '@/lib/zylara/format';
import type {
  ZylaraBillingCatalog,
  ZylaraCheckoutInput,
  ZylaraLedgerItem,
} from '@/lib/zylara/types';

import { consoleErrorKey, useZylaraConsole } from './ZylaraConsoleShell';
import {
  ConsoleCard,
  ConsoleEmpty,
  ConsoleLabel,
  ConsoleLoading,
  ConsoleMeter,
  ConsoleNotice,
  ConsoleStat,
} from './ZylaraConsoleUi';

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
  return `billing.kind.${LEDGER_KINDS.has(kind) ? kind : 'other'}`;
}

function subscriptionStatusKey(status: string): string {
  switch (status) {
    case 'pending':
    case 'active':
    case 'trialing':
    case 'past_due':
    case 'unpaid':
    case 'paused':
    case 'incomplete':
    case 'canceled':
      return `billing.subscription.status.${status}`;
    default:
      return 'billing.subscription.status.other';
  }
}

export function ZylaraBillingPanel() {
  const t = useTranslations('ZylaraConsole');
  const locale = useLocale();
  const { apiUrl, overview, setOverview, refreshOverview, onUnauthorized } = useZylaraConsole();

  const plansTabsId = useId();
  const [catalog, setCatalog] = useState<ZylaraBillingCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [planInterval, setPlanInterval] = useState<'month' | 'year'>('month');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyOffer, setBusyOffer] = useState<string | null>(null);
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

  const team = overview.team ?? null;
  const activeTeamMember = Boolean(
    team && team.role === 'member' && team.active && team.memberStatus !== 'suspended',
  );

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

  // Retorno do Stripe Checkout: mostra o aviso e renova a cota enquanto o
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
      setCatalog(null);
      return;
    }
    let active = true;
    setCatalogLoading(true);
    setCatalogError(null);
    zylaraApi
      .catalog(apiUrl)
      .then((response) => {
        if (!active) return;
        setCatalog(response);
      })
      .catch((error: unknown) => {
        if (active) fail(error, setCatalogError);
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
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
    if (activeTeamMember) {
      setLedger([]);
      setLedgerCursor(null);
      return;
    }
    void loadLedger(null);
  }, [activeTeamMember, loadLedger]);

  useEffect(() => {
    setMonthlyInput(
      overview.quota.monthlyLimitMicroCredits == null
        ? ''
        : microCreditsToInput(overview.quota.monthlyLimitMicroCredits),
    );
    setThresholdInput(microCreditsToInput(overview.credits.lowBalanceThresholdMicroCredits));
  }, [overview.quota.monthlyLimitMicroCredits, overview.credits.lowBalanceThresholdMicroCredits]);

  const startCheckout = async (offerKey: string, input: ZylaraCheckoutInput) => {
    setActionError(null);
    setBusyOffer(offerKey);
    try {
      const checkout = await zylaraApi.createCheckout(apiUrl, input);
      if (!navigateToExternal(checkout.url, STRIPE_BILLING_HOSTS)) {
        setActionError('errors.invalid_pack');
      }
    } catch (error) {
      fail(error, setActionError);
    } finally {
      setBusyOffer(null);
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
      const parsed = parseCreditsInputToMicros(monthlyInput);
      if (parsed == null) {
        setQuotaError('billing.quotaInvalid');
        return;
      }
      if (parsed > MAX_LIMIT_MICRO_CREDITS) {
        setQuotaError('billing.quotaTooHigh');
        return;
      }
      monthly = parsed;
    }
    let threshold: number | null = null;
    if (thresholdInput.trim() !== '') {
      const parsed = parseCreditsInputToMicros(thresholdInput);
      if (parsed == null) {
        setQuotaError('billing.quotaInvalid');
        return;
      }
      if (parsed > MAX_LIMIT_MICRO_CREDITS) {
        setQuotaError('billing.quotaTooHigh');
        return;
      }
      threshold = parsed;
    }
    setQuotaBusy(true);
    try {
      const updated = await zylaraApi.setQuota(apiUrl, {
        monthlyLimitMicroCredits: monthly,
        lowBalanceThresholdMicroCredits: threshold,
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

  const packs = catalog?.packs ?? [];
  const plans = catalog?.plans ?? [];
  const visiblePlans = plans.filter(
    (plan) => (plan.interval === 'year' ? 'year' : 'month') === planInterval,
  );
  const annualDiscountPercent = (() => {
    let best = 0;
    for (const annual of plans.filter((plan) => plan.interval === 'year')) {
      const monthly = plans.find(
        (plan) =>
          plan.interval !== 'year' &&
          plan.credits === annual.credits &&
          (plan.maxMembers ?? null) === (annual.maxMembers ?? null),
      );
      if (!monthly || monthly.amountCents <= 0) continue;
      const percent = Math.round(
        (1 - annual.amountCents / (monthly.amountCents * 12)) * 100,
      );
      if (percent > best) best = percent;
    }
    return best;
  })();
  const subscription = overview.subscription ?? null;
  const subscriptionPlan = subscription
    ? plans.find((plan) => plan.id === subscription.planId) ?? null
    : null;
  const planBillingLine = (plan: NonNullable<typeof subscriptionPlan>) => {
    const annual = plan.interval === 'year';
    const price = formatUsdCents(annual ? plan.amountCents / 12 : plan.amountCents, locale);
    const credits = formatCredits(plan.credits * 1_000_000, locale);
    if (plan.maxMembers != null) {
      return t(
        annual
          ? 'billing.subscription.teamPlanLineAnnual'
          : 'billing.subscription.teamPlanLine',
        { credits, price, seats: plan.maxMembers },
      );
    }
    return t(
      annual ? 'billing.subscription.planLineAnnual' : 'billing.subscription.planLine',
      { credits, price },
    );
  };
  const quotaLimit = overview.quota.monthlyLimitMicroCredits;
  const quotaRemaining = overview.quota.monthlyRemainingMicroCredits;
  const quotaPercent =
    quotaLimit && quotaLimit > 0
      ? Math.min(100, Math.round((overview.quota.monthlySpentMicroCredits / quotaLimit) * 100))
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

      {activeTeamMember && team ? (
        <ConsoleNotice
          tone="accent"
          role="status"
          action={
            <ButtonLink href="/team" variant="secondary" size="sm">
              {t('billing.team.manage')}
            </ButtonLink>
          }
        >
          {t('billing.team.memberNotice', { team: team.name })}
        </ConsoleNotice>
      ) : null}

      <ConsoleCard title={t('billing.eyebrow')}>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="ui-well ui-accent-wash flex flex-col justify-center gap-1 px-5 py-5">
            <p className="text-2xs font-medium text-foreground-muted">{t('billing.available')}</p>
            <p className="text-4xl font-semibold tracking-tight break-words tabular-nums text-foreground">
              {formatCredits(overview.credits.availableMicroCredits, locale)}
            </p>
            <p className="text-xs text-accent-ink">{t('billing.unit')}</p>
          </div>
          <div className="grid gap-3">
            <ConsoleStat
              label={t('billing.balance')}
              value={`${formatCredits(overview.credits.balanceMicroCredits, locale)} ${t('billing.unit')}`}
            />
            <ConsoleStat
              label={t('billing.held')}
              value={`${formatCredits(overview.credits.heldMicroCredits, locale)} ${t('billing.unit')}`}
            />
          </div>
        </div>
        {overview.credits.lowBalance ? (
          <ConsoleNotice tone="warning" role="status">
            {t('billing.lowBalance')}
          </ConsoleNotice>
        ) : null}
        {subscription ? (
          <div className="ui-well mt-4 flex flex-wrap items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {t('billing.subscription.activeTitle')}
              </p>
              <p className="mt-1 text-xs text-foreground-muted">
                {subscriptionPlan ? planBillingLine(subscriptionPlan) : subscription.planId}
                {' · '}
                {t(subscriptionStatusKey(subscription.status))}
              </p>
              {subscription.cancelAtPeriodEnd ? (
                <p className="mt-1 text-2xs text-warning">
                  {subscription.currentPeriodEnd
                    ? t('billing.subscription.cancelsOn', {
                        date: formatDate(subscription.currentPeriodEnd, locale, {
                          dateStyle: 'medium',
                        }),
                      })
                    : t('billing.subscription.cancelScheduled')}
                </p>
              ) : subscription.currentPeriodEnd ? (
                <p className="mt-1 text-2xs text-foreground-subtle">
                  {t('billing.subscription.renewsOn', {
                    date: formatDate(subscription.currentPeriodEnd, locale, { dateStyle: 'medium' }),
                  })}
                </p>
              ) : null}
            </div>
            {overview.billingConfigured && !activeTeamMember ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={busyPortal}
                onClick={() => void openPortal()}
              >
                {busyPortal ? <Spinner /> : null}
                {t('billing.subscription.manage')}
              </Button>
            ) : null}
          </div>
        ) : null}
        {team && team.role === 'owner' ? (
          <div className="ui-well mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {t('billing.team.ownerTitle', { team: team.name })}
              </p>
              <p className="mt-1 text-xs text-foreground-muted">
                {t('billing.team.ownerLine', {
                  seatsUsed: team.seatsUsed,
                  maxMembers: team.maxMembers,
                  plan: team.planId,
                })}
              </p>
            </div>
            <ButtonLink href="/team" variant="secondary" size="sm">
              {t('billing.team.manage')}
            </ButtonLink>
          </div>
        ) : null}
      </ConsoleCard>

      {activeTeamMember ? null : (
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
              disabled={busyPortal || busyOffer !== null}
              onClick={() => void openPortal()}
            >
              {busyPortal ? <Spinner /> : null}
              {busyPortal ? t('billing.openingPortal') : t('billing.portal')}
            </Button>
          ) : undefined
        }
      >
        {!overview.billingConfigured ? null : catalogLoading && !catalog ? (
          <ConsoleLoading label={t('billing.loadingPacks')} />
        ) : catalogError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(catalogError)}
          </ConsoleNotice>
        ) : (
          <div className="flex flex-col gap-5">
            <div>
              <p className="text-sm font-medium text-foreground">{t('billing.packsTitle')}</p>
              <p className="mt-0.5 text-xs text-foreground-muted">{t('billing.packsHint')}</p>
              {packs.length === 0 ? (
                <p className="mt-2 text-xs text-foreground-muted">{t('billing.packsEmpty')}</p>
              ) : (
                <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
                  {packs.map((pack) => (
                    <li key={pack.id} className="ui-well flex flex-col gap-3 px-4 py-4">
                      <span aria-hidden="true" className="pixel-mark" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          {t('billing.packCredits', {
                            amount: formatCredits(pack.credits * 1_000_000, locale),
                          })}
                        </p>
                        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                          {formatUsdCents(pack.amountCents, locale)}
                        </p>
                      </div>
                      <Button
                        variant="primary"
                        size="sm"
                        className="w-full"
                        disabled={busyOffer !== null || busyPortal}
                        onClick={() => void startCheckout(`pack:${pack.id}`, { packId: pack.id })}
                      >
                        {busyOffer === `pack:${pack.id}` ? <Spinner /> : null}
                        {busyOffer === `pack:${pack.id}` ? t('billing.buying') : t('billing.buy')}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-sm font-medium text-foreground">{t('billing.plansTitle')}</p>
              <p className="mt-0.5 text-xs text-foreground-muted">{t('billing.plansHint')}</p>
              {subscription ? (
                <p className="mt-2 text-xs text-foreground-muted">
                  {t('billing.subscription.alreadyActive')}
                </p>
              ) : plans.length === 0 ? (
                <p className="mt-2 text-xs text-foreground-muted">{t('billing.plansEmpty')}</p>
              ) : (
                <>
                  <CapsuleTabs
                    idBase={`${plansTabsId}-plans`}
                    items={[
                      { id: 'month', label: t('billing.intervalMonthly') },
                      {
                        id: 'year',
                        label: (
                          <>
                            {t('billing.intervalAnnual')}
                            {annualDiscountPercent > 0 ? (
                              <Badge
                                tone="success"
                                className="hidden px-1.5 py-0 text-2xs sm:inline-flex"
                              >
                                -{annualDiscountPercent}%
                              </Badge>
                            ) : null}
                          </>
                        ),
                      },
                    ]}
                    value={planInterval}
                    onChange={(id) => setPlanInterval(id as 'month' | 'year')}
                    label={t('billing.intervalLabel')}
                    size="sm"
                    className="mt-3 w-fit"
                  />
                  {visiblePlans.length === 0 ? (
                    <p className="mt-2 text-xs text-foreground-muted">
                      {t('billing.plansEmpty')}
                    </p>
                  ) : (
                    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                      {visiblePlans.map((plan) => {
                        const annual = plan.interval === 'year';
                        return (
                          <li
                            key={plan.id}
                            className="ui-well flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground">
                                {t('billing.planCreditsPerMonth', {
                                  amount: formatCredits(plan.credits * 1_000_000, locale),
                                })}
                              </p>
                              <p className="mt-0.5 text-xs text-foreground-muted">
                                {annual
                                  ? t('billing.perMonthBilledAnnually', {
                                      price: formatUsdCents(plan.amountCents / 12, locale),
                                      annual: formatUsdCents(plan.amountCents, locale),
                                    })
                                  : t('billing.perMonth', {
                                      price: formatUsdCents(plan.amountCents, locale),
                                    })}
                              </p>
                              {plan.maxMembers != null ? (
                                <p className="mt-0.5 text-2xs text-foreground-subtle">
                                  {t('billing.team.planSeats', { seats: plan.maxMembers })}
                                </p>
                              ) : null}
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busyOffer !== null || busyPortal}
                              onClick={() =>
                                void startCheckout(`plan:${plan.id}`, { planId: plan.id })
                              }
                            >
                              {busyOffer === `plan:${plan.id}` ? <Spinner /> : null}
                              {busyOffer === `plan:${plan.id}`
                                ? t('billing.subscribing')
                                : t('billing.subscribe')}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </ConsoleCard>
      )}

      {activeTeamMember && team ? (
        <ConsoleCard
          title={t('billing.team.memberQuotaTitle')}
          description={t('billing.team.memberQuotaHint')}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <ConsoleStat
              label={t('billing.team.memberLimit')}
              value={
                overview.quota.monthlyLimitMicroCredits == null
                  ? t('billing.quotaUnlimited')
                  : `${formatCredits(overview.quota.monthlyLimitMicroCredits, locale)} ${t('billing.unit')}`
              }
            />
            <ConsoleStat
              label={t('billing.team.memberSpent')}
              value={`${formatCredits(overview.quota.monthlySpentMicroCredits, locale)} ${t('billing.unit')}`}
            />
            <ConsoleStat
              label={t('billing.team.memberRemaining')}
              value={
                overview.quota.monthlyRemainingMicroCredits == null
                  ? t('billing.quotaUnlimited')
                  : `${formatCredits(Math.max(0, overview.quota.monthlyRemainingMicroCredits), locale)} ${t('billing.unit')}`
              }
            />
          </div>
        </ConsoleCard>
      ) : (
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
              placeholder={t('billing.quotaThresholdPlaceholder', {
                amount: formatCredits(DEFAULT_LOW_BALANCE_THRESHOLD_MICRO_CREDITS, locale),
              })}
              onChange={(event) => setThresholdInput(event.target.value)}
            />
          </div>
        </div>

        <div className="ui-well mt-4 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted">
            <span>
              {t('billing.quotaSpent')}: {formatCredits(overview.quota.monthlySpentMicroCredits, locale)}
              {quotaLimit != null
                ? ` / ${formatCredits(quotaLimit, locale)}`
                : ` · ${t('billing.quotaUnlimited')}`}
            </span>
            <span>
              {t('billing.quotaRemaining')}:{' '}
              {quotaRemaining == null
                ? t('billing.quotaUnlimited')
                : formatCredits(Math.max(0, quotaRemaining), locale)}
            </span>
          </div>
          {quotaLimit != null ? (
            <div className="mt-2">
              <ConsoleMeter percent={quotaPercent} label={t('billing.quotaSpent')} />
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
      )}

      {activeTeamMember ? null : (
      <ConsoleCard title={t('billing.ledgerTitle')}>
        {ledgerError ? (
          <ConsoleNotice tone="danger" role="alert">
            {t(ledgerError)}
          </ConsoleNotice>
        ) : ledger.length === 0 && !ledgerLoading ? (
          <ConsoleEmpty agent="analyst">{t('billing.ledgerEmpty')}</ConsoleEmpty>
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
                      amount: formatCredits(entry.balanceAfterMicroCredits, locale),
                    })}
                  </p>
                </div>
                <span
                  className={
                    entry.amountMicroCredits >= 0
                      ? 'shrink-0 text-xs font-semibold tabular-nums text-success'
                      : 'shrink-0 text-xs font-semibold tabular-nums text-foreground'
                  }
                >
                  {formatCredits(entry.amountMicroCredits, locale, { signed: true })}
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
      )}
    </div>
  );
}
