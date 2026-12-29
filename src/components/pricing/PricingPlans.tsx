'use client';

import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AgentBadge, AgentIcon } from '@/components/agents/AgentIcon';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Link } from '@/i18n/navigation';
import {
  BUSINESS_PLAN,
  CREDIT_TIERS,
  annualSavingsCents,
  creditMicros,
  monthlyEquivalentCents,
  type CreditTierId,
} from '@/lib/pricing';
import { formatCredits, formatUsdFromCents } from '@/lib/zylara/format';
import { CustomBusinessCard } from './CustomBusinessCard';
import { FloatingBot } from './FloatingBot';
import { usePricingMode, type PricingMode } from './PricingModeContext';

type TierCopy = {
  name: string;
  description: string;
  badge: string;
};

type OffersCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  packsHint: string;
  plansHint: string;
  annualHint: string;
  perMonth: string;
  oneTimeShort: string;
  billingMonthly: string;
  annualBilling: string;
  annualSavings: string;
  annualQuota: string;
  creditsUnit: string;
  creditsNote: string;
  ctaBuy: string;
  ctaSubscribe: string;
  ctaAnnual: string;
  modeLabel: string;
  modeMonthly: string;
  modeAnnual: string;
  modeOneTime: string;
  businessTitle: string;
  businessHint: string;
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

/**
 * Planos recorrentes e avulsos.
 *
 * O padrão é o plano mensal. O toggle troca para o plano anual (12 meses com
 * desconto, mesma cota mensal) ou para os pacotes avulsos; cada modo ajusta
 * preço exibido, legenda, CTA e a chamada do Business. Os botões levam ao
 * console de cobrança (`/billing`), onde o checkout Stripe é aberto.
 */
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
  const hintKey = mode;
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
      </>
    ),
  }));

  const businessAnnual = isAnnual;
  const businessPriceText = businessAnnual
    ? offers.businessAnnualPrice
        .replace(
          '{monthly}',
          formatUsdFromCents(
            monthlyEquivalentCents(BUSINESS_PLAN.annualAmountCents),
            locale,
          ),
        )
        .replace('{annual}', formatUsdFromCents(BUSINESS_PLAN.annualAmountCents, locale))
    : offers.businessPrice.replace(
        '{price}',
        formatUsdFromCents(BUSINESS_PLAN.amountCents, locale),
      );

  return (
    <section
      id="offers"
      aria-labelledby="offers-title"
      className="scroll-mt-24 bg-surface py-16 md:py-20"
    >
      <div className="container-page">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            eyebrow={offers.eyebrow}
            title={offers.title}
            subtitle={offers.subtitle}
            id="offers-title"
          />

          <div className="flex shrink-0 flex-col gap-2.5 lg:items-end">
            <CapsuleTabs
              idBase={tabsId}
              items={tabs}
              value={mode}
              onChange={(id) => setMode(id as PricingMode)}
              label={offers.modeLabel}
              className="w-fit"
            />
            <p
              key={hintKey}
              data-direction="next"
              className="ui-tab-panel max-w-xs text-xs text-foreground-muted lg:text-right"
            >
              {hint}
            </p>
          </div>
        </div>

        <ul
          data-agent-collider
          className="mt-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {CREDIT_TIERS.map((tier) => {
            const copy = offers.tiers[tier.id];
            const featured = tier.id === 'plus';
            const ctaLabel = isAnnual
              ? offers.ctaAnnual
              : isMonthly
                ? offers.ctaSubscribe
                : offers.ctaBuy;
            const displayedPriceCents = isAnnual
              ? monthlyEquivalentCents(tier.annualAmountCents)
              : tier.amountCents;
            const annualSavings = annualSavingsCents(tier.amountCents, tier.annualAmountCents);

            return (
              <li key={tier.id} className="min-w-0">
                <article
                  data-agent-collider
                  className="ui-card ui-card-interactive group flex h-full flex-col p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <AgentBadge id={tier.icon} size={24} />
                    {copy.badge ? (
                      <Badge tone={featured ? 'accent' : 'neutral'}>{copy.badge}</Badge>
                    ) : null}
                  </div>

                  <h3 className="mt-4 text-lg font-medium text-foreground">{copy.name}</h3>
                  <p className="mt-1 min-h-11 text-sm text-foreground-muted">{copy.description}</p>

                  <div className="mt-4">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                        {formatUsdFromCents(displayedPriceCents, locale)}
                      </span>
                      <span className="text-xs text-foreground-muted">
                        {isOneTime ? offers.oneTimeShort : offers.perMonth}
                      </span>
                    </div>
                    <div className="mt-1.5 flex min-h-5 flex-wrap items-center gap-1.5 text-xs">
                      {isAnnual ? (
                        <>
                          <span className="text-foreground-muted">
                            {offers.annualBilling.replace(
                              '{price}',
                              formatUsdFromCents(tier.annualAmountCents, locale),
                            )}
                          </span>
                          <Badge tone="success">
                            {offers.annualSavings.replace(
                              '{value}',
                              formatUsdFromCents(annualSavings, locale),
                            )}
                          </Badge>
                        </>
                      ) : isMonthly ? (
                        <span className="text-foreground-muted">{offers.billingMonthly}</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="ui-well mt-4 p-3.5">
                    <p className="flex flex-wrap items-baseline gap-x-1.5">
                      <span className="font-mono text-xl font-medium text-foreground tabular-nums">
                        {formatCredits(creditMicros(tier.credits), locale)}
                      </span>
                      <span className="text-xs text-foreground-muted">{offers.creditsUnit}</span>
                      {!isOneTime ? (
                        <span className="text-xs text-foreground-muted">{offers.perMonth}</span>
                      ) : null}
                    </p>
                    {isAnnual ? (
                      <p className="mt-2 border-t border-border pt-2 text-xs text-foreground-muted">
                        {offers.annualQuota}
                      </p>
                    ) : null}
                  </div>

                  <ul className="mt-4 flex flex-1 flex-col gap-2">
                    {offers.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2 text-xs text-foreground-muted"
                      >
                        <MiniCheck />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/billing"
                    aria-label={`${ctaLabel} — ${copy.name}`}
                    className={buttonClassName({
                      variant: featured ? 'primary' : 'secondary',
                      size: 'md',
                      className: 'mt-5 w-full',
                    })}
                  >
                    {ctaLabel}
                  </Link>
                </article>
              </li>
            );
          })}
        </ul>

        <p className="mt-4 text-xs text-foreground-muted">{offers.creditsNote}</p>

        <div
          data-agent-collider
          className="ui-card mt-4 flex flex-col gap-5 p-5 md:p-6 lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <div
              aria-hidden="true"
              className="relative hidden h-16 w-28 shrink-0 sm:block"
            >
              <FloatingBot
                id="architect"
                size={48}
                className="absolute top-1 left-0"
                duration={5.4}
                delay={-0.4}
                lift={-7}
                drift={2}
              />
              <FloatingBot
                id="assistant"
                size={36}
                className="absolute top-7 left-12"
                duration={4.8}
                delay={-1.8}
                lift={-6}
                drift={-2}
              />
              <FloatingBot
                id="ops"
                size={24}
                className="absolute top-0 left-[4.6rem]"
                duration={5.8}
                delay={-2.6}
                lift={-5}
                drift={2}
              />
            </div>

            <div className="min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{offers.businessTitle}</Badge>
                <span className="font-mono text-sm font-medium text-foreground tabular-nums">
                  {businessPriceText}
                </span>
              </div>
              <p className="mt-2 text-sm text-foreground-muted">{offers.businessHint}</p>
              <ul className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-muted">
                <li className="font-medium text-foreground">
                  {offers.businessCredits.replace(
                    '{credits}',
                    formatCredits(creditMicros(BUSINESS_PLAN.credits), locale),
                  )}
                </li>
                <li>{offers.businessSeats.replace('{seats}', String(BUSINESS_PLAN.maxMembers))}</li>
              </ul>
            </div>
          </div>

          <a
            href="#business"
            className={buttonClassName({
              variant: 'secondary',
              size: 'md',
              className: 'shrink-0',
            })}
          >
            {offers.businessBannerCta}
            <ArrowDownIcon />
          </a>
        </div>

        <CustomBusinessCard />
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
      className="mt-0.5 shrink-0 text-accent"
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
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="shrink-0">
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
