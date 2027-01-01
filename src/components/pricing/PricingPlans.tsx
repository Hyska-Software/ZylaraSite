'use client';

import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { HeroLandscape } from '@/components/sections/HeroLandscape';
import { HeroAgentCloud } from '@/components/agents/HeroAgentCloud';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import {
  BUSINESS_PLAN,
  CREDIT_TIERS,
  annualSavingsCents,
  creditMicros,
  monthlyEquivalentCents,
  type CreditTierId,
} from '@/lib/pricing';
import { formatCredits, formatUsdFromCents } from '@/lib/zylara/format';
import { FloatingBot } from './FloatingBot';
import { usePricingMode, type PricingMode } from './PricingModeContext';

type TierCopy = {
  name: string;
  description: string;
  badge: string;
};

type OffersCopy = {
  packsHint: string;
  plansHint: string;
  annualHint: string;
  perMonth: string;
  oneTimeShort: string;
  billingMonthly: string;
  annualBilling: string;
  annualSavings: string;
  creditsUnit: string;
  allPlansInclude: string;
  ctaBuy: string;
  ctaSubscribe: string;
  ctaAnnual: string;
  modeLabel: string;
  modeMonthly: string;
  modeAnnual: string;
  modeOneTime: string;
  businessTitle: string;
  businessPrice: string;
  businessAnnualPrice: string;
  businessCredits: string;
  businessSeats: string;
  businessBannerCta: string;
  features: string[];
  tiers: Record<CreditTierId, TierCopy>;
};

const MODE_TABS: { id: PricingMode; icon: 'planner' | 'archivist' | 'launcher' }[] = [
  { id: 'monthly', icon: 'planner' },
  { id: 'annual', icon: 'archivist' },
  { id: 'oneTime', icon: 'launcher' },
];

export function PricingPlans() {
  const t = useTranslations('PricingPage');
  const locale = useLocale();
  const offers = t.raw('offers') as OffersCopy;
  const tabsId = useId();
  const { mode, setMode } = usePricingMode();

  const isMonthly = mode === 'monthly';
  const isAnnual = mode === 'annual';
  const isOneTime = mode === 'oneTime';

  const hint = isAnnual ? offers.annualHint : isMonthly ? offers.plansHint : offers.packsHint;
  const discount = Math.min(
    ...CREDIT_TIERS.map((tier) =>
      Math.round(
        (100 * annualSavingsCents(tier.amountCents, tier.annualAmountCents)) /
          (tier.amountCents * 12),
      ),
    ),
  );
  const ctaLabel = isAnnual ? offers.ctaAnnual : isMonthly ? offers.ctaSubscribe : offers.ctaBuy;
  const tabs = MODE_TABS.map((tab) => ({
    id: tab.id,
    label: (
      <>
        <AgentIcon id={tab.icon} size={24} decorative />
        <span>
          {tab.id === 'monthly'
            ? offers.modeMonthly
            : tab.id === 'annual'
              ? offers.modeAnnual
              : offers.modeOneTime}
        </span>
        {tab.id === 'annual' && discount > 0 && <Badge tone="accent">−{discount}%</Badge>}
      </>
    ),
  }));

  const businessPriceText = isAnnual
    ? offers.businessAnnualPrice
        .replace(
          '{monthly}',
          formatUsdFromCents(monthlyEquivalentCents(BUSINESS_PLAN.annualAmountCents), locale),
        )
        .replace('{annual}', formatUsdFromCents(BUSINESS_PLAN.annualAmountCents, locale))
    : offers.businessPrice.replace(
        '{price}',
        formatUsdFromCents(BUSINESS_PLAN.amountCents, locale),
      );

  return (
    <section id="offers" aria-labelledby="offers-title">
      <header className="relative pt-20 pb-20 text-center lg:pt-14 lg:pb-24">
        <HeroLandscape compact />
        <HeroAgentCloud compact />
        <div className="container-page relative flex flex-col items-center">
          <h1
            id="offers-title"
            className="text-4xl font-semibold tracking-[-0.045em] sm:text-5xl xl:text-6xl"
          >
            {t('title')}
          </h1>
          <p className="text-foreground-muted mt-4 max-w-lg text-balance sm:text-lg lg:max-w-[44vw] xl:max-w-xl">
            {t('subtitle')}
          </p>
          <CapsuleTabs
            idBase={tabsId}
            items={tabs}
            value={mode}
            onChange={(id) => setMode(id as PricingMode)}
            label={offers.modeLabel}
            className="mt-7 w-fit [&_.ui-tabs-trigger]:min-h-11 [&_.ui-tabs-trigger]:px-4 max-sm:[&_.ui-tabs-trigger]:px-2 max-[460px]:[&_img]:hidden!"
          />
        </div>
      </header>
      <div className="container-page relative pb-6">
        <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-tab-${mode}`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CREDIT_TIERS.map((tier) => {
              const copy = offers.tiers[tier.id];
              const featured = tier.id === 'plus';
              const price = isAnnual
                ? monthlyEquivalentCents(tier.annualAmountCents)
                : tier.amountCents;
              const savings = annualSavingsCents(tier.amountCents, tier.annualAmountCents);
              return (
                <li
                  key={tier.id}
                  data-agent-collider
                  className={cn(
                    'shadow-soft flex min-w-0 flex-col rounded-3xl p-5 ring-1 ring-inset xl:p-6',
                    featured
                      ? 'ui-accent-wash bg-surface-raised ring-accent/70'
                      : 'bg-surface-raised ring-border-strong',
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <AgentIcon id={tier.icon} size={48} />
                    {copy.badge && (
                      <Badge tone={featured ? 'accent' : 'neutral'}>{copy.badge}</Badge>
                    )}
                  </div>
                  <h2 className="mt-4 text-2xl font-semibold tracking-tighter">{copy.name}</h2>
                  <p className="text-foreground-muted mt-1.5 grow text-sm">{copy.description}</p>
                  <div key={mode} className="ui-tab-panel mt-6" data-direction="next">
                    <div
                      className={cn(
                        'flex flex-wrap items-baseline gap-x-1.5',
                        isOneTime && 'flex-col gap-y-1',
                      )}
                    >
                      <span className="text-[2.125rem] leading-tight font-semibold tracking-[-0.045em] tabular-nums lg:max-xl:text-[1.75rem]">
                        {formatUsdFromCents(price, locale)}
                      </span>
                      <span className="text-foreground-muted text-xs">
                        {isOneTime ? offers.oneTimeShort : offers.perMonth}
                      </span>
                    </div>
                    <div className="text-foreground-muted mt-2 flex flex-col items-start gap-1.5 text-xs empty:hidden">
                      {isAnnual ? (
                        <>
                          <span>
                            {offers.annualBilling.replace(
                              '{price}',
                              formatUsdFromCents(tier.annualAmountCents, locale),
                            )}
                          </span>
                          <span className="text-success-ink font-medium">
                            {offers.annualSavings.replace(
                              '{value}',
                              formatUsdFromCents(savings, locale),
                            )}
                          </span>
                        </>
                      ) : isMonthly ? (
                        offers.billingMonthly
                      ) : null}
                    </div>
                    <p className="border-border-strong text-foreground-muted mt-5 flex flex-wrap items-baseline gap-x-1.5 border-t pt-4 text-xs">
                      <span className="text-foreground text-xl font-semibold tracking-tight tabular-nums">
                        {formatCredits(creditMicros(tier.credits), locale)}
                      </span>
                      {offers.creditsUnit} {!isOneTime && offers.perMonth}
                    </p>
                  </div>
                  <Link
                    href="/billing"
                    aria-label={`${ctaLabel} — ${copy.name}`}
                    className={buttonClassName({
                      variant: featured ? 'primary' : 'secondary',
                      size: 'lg',
                      className: 'mt-5 w-full',
                    })}
                  >
                    {ctaLabel}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p
            role="status"
            className="text-foreground-muted mx-auto mt-5 max-w-3xl text-center text-sm text-balance"
          >
            {hint}
          </p>
          <ul
            aria-label={offers.allPlansInclude}
            className="text-foreground-muted my-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm"
          >
            {offers.features.map((feature) => (
              <li key={feature} className="flex items-center gap-2">
                <MiniCheck />
                {feature}
              </li>
            ))}
          </ul>
          <div
            data-agent-collider
            className="bg-surface flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center md:px-8"
          >
            <div aria-hidden="true" className="relative hidden h-16 w-24 shrink-0 md:block">
              <FloatingBot id="architect" size={48} className="absolute top-1 left-0" />
              <FloatingBot
                id="assistant"
                size={36}
                className="absolute top-7 left-12"
                delay={-1.8}
              />
              <FloatingBot id="ops" size={24} className="absolute top-0 left-16" />
            </div>
            <div className="grow">
              <h2 className="text-xl tracking-tight">{offers.businessTitle}</h2>
              <p className="text-foreground-muted mt-1 text-sm">
                {offers.businessCredits.replace(
                  '{credits}',
                  formatCredits(creditMicros(BUSINESS_PLAN.credits), locale),
                )}{' '}
                · {offers.businessSeats.replace('{seats}', String(BUSINESS_PLAN.maxMembers))}
              </p>
            </div>
            <p className="text-lg font-medium tabular-nums">{businessPriceText}</p>
            <a href="#business" className={buttonClassName({ variant: 'secondary', size: 'lg' })}>
              {offers.businessBannerCta}
              <ArrowDownIcon />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function MiniCheck() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="text-accent shrink-0"
    >
      <path
        d="m3.5 8.5 3 3 6-7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowDownIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M6 2.5v7m0 0L3.25 6.75M6 9.5l2.75-2.75"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
