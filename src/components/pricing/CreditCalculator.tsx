'use client';

import { useId, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import { AgentBadge } from '@/components/agents/AgentIcon';
import { buttonClassName } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Link } from '@/i18n/navigation';
import {
  CALCULATOR_PRESETS,
  MAX_SIMULATED_CREDITS,
  creditMicros,
  recommendCreditPlan,
  usageValueCents,
  type CreditTierId,
} from '@/lib/pricing';
import { formatCredits, formatUsdFromCents } from '@/lib/zylara/format';

type CalculatorCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  usageLabel: string;
  sliderAria: string;
  creditsUnit: string;
  presetsLabel: string;
  usageValueLabel: string;
  usageValueHint: string;
  suggestedLabel: string;
  planCredits: string;
  suggestionHint: string;
  businessNote: string;
  cta: string;
};

type OffersCopy = {
  perMonth: string;
  tiers: Record<CreditTierId, { name: string }>;
};

const MIN_CREDITS = 1000;

/**
 * Simulador de créditos: o visitante escolhe o uso mensal esperado e vê o
 * equivalente em uso de modelos e o menor plano único que cobre o volume.
 * Acima de 83.000 créditos a sugestão vira o Business, único plano que chega a
 * 120.000 créditos por mês. O resultado é uma estimativa, não um checkout.
 */
export function CreditCalculator() {
  const t = useTranslations('PricingPage');
  const locale = useLocale();
  const calculator = t.raw('calculator') as CalculatorCopy;
  const offers = t.raw('offers') as OffersCopy;
  const business = t.raw('business') as { name: string };
  const rangeId = useId();
  const presetName = useId();
  const [credits, setCredits] = useState(20500);

  const recommendation = recommendCreditPlan(credits);
  const planName =
    recommendation.kind === 'business'
      ? business.name
      : (offers.tiers[recommendation.id as CreditTierId]?.name ?? business.name);
  const sliderFill = ((credits - MIN_CREDITS) / (MAX_SIMULATED_CREDITS - MIN_CREDITS)) * 100;
  const usageValue = formatUsdFromCents(usageValueCents(credits), locale);
  const planCreditsText = calculator.planCredits.replace(
    '{credits}',
    formatCredits(creditMicros(recommendation.credits), locale),
  );

  return (
    <section
      id="calculator"
      aria-labelledby="calculator-title"
      className="scroll-mt-24 py-16 md:py-20"
    >
      <div className="container-page relative">
        <ScrollAgent id="analyst" size={48} className="top-24 right-2 hidden xl:block" />
        <ScrollAgent
          id="cloud"
          size={36}
          parallax={40}
          className="top-52 right-20 hidden 2xl:block"
        />

        <SectionHeading
          eyebrow={calculator.eyebrow}
          title={calculator.title}
          subtitle={calculator.subtitle}
          id="calculator-title"
        />

        <div className="mt-10 grid items-stretch gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div data-agent-collider className="ui-card flex flex-col p-5 md:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <label htmlFor={rangeId} className="text-sm font-medium text-foreground">
                {calculator.usageLabel}
              </label>
              <p className="flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatCredits(creditMicros(credits), locale)}
                </span>
                <span className="text-xs text-foreground-muted">{calculator.creditsUnit}</span>
              </p>
            </div>

            <input
              id={rangeId}
              type="range"
              min={MIN_CREDITS}
              max={MAX_SIMULATED_CREDITS}
              step={500}
              value={credits}
              onChange={(event) => setCredits(Number(event.target.value))}
              aria-label={calculator.sliderAria}
              aria-valuetext={`${formatCredits(creditMicros(credits), locale)} ${calculator.creditsUnit}`}
              className="pricing-range mt-3"
              style={{ '--pricing-range-fill': `${sliderFill}%` } as CSSProperties}
            />
            <div
              aria-hidden="true"
              className="mt-1 flex justify-between font-mono text-2xs text-foreground-muted"
            >
              <span>{formatCredits(creditMicros(MIN_CREDITS), locale)}</span>
              <span>{formatCredits(creditMicros(MAX_SIMULATED_CREDITS), locale)}</span>
            </div>

            <fieldset className="mt-6">
              <legend className="text-xs font-medium text-foreground-muted">
                {calculator.presetsLabel}
              </legend>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {CALCULATOR_PRESETS.map((preset) => (
                  <label key={preset} className="cursor-pointer">
                    <input
                      type="radio"
                      name={presetName}
                      checked={credits === preset}
                      onChange={() => setCredits(preset)}
                      className="ui-choice-input peer sr-only"
                    />
                    <span className="ui-choice-chip h-8 px-2.5 font-mono text-2xs tabular-nums">
                      <span aria-hidden="true" className="ui-choice-dot" />
                      {formatCredits(creditMicros(preset), locale)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="ui-well mt-6 flex flex-wrap items-start justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-medium text-foreground-muted">
                  {calculator.usageValueLabel}
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {usageValue}
                </p>
              </div>
              <p className="max-w-xs text-xs text-foreground-muted">{calculator.usageValueHint}</p>
            </div>
          </div>

          <aside data-agent-collider className="ui-card flex flex-col p-5 md:p-6">
            <p className="sr-only" aria-live="polite">
              {calculator.suggestedLabel}: {planName}. {planCreditsText}
            </p>

            <p className="text-xs font-medium text-foreground-muted">
              {calculator.suggestedLabel}
            </p>

            <div
              key={recommendation.id}
              data-direction="next"
              className="ui-tab-panel mt-3 flex items-center gap-3"
            >
              <AgentBadge id={recommendation.icon} size={24} />
              <div className="min-w-0">
                <p className="text-xl font-medium text-foreground">{planName}</p>
                <p className="text-xs text-foreground-muted">{planCreditsText}</p>
              </div>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatUsdFromCents(recommendation.amountCents, locale)}
              </span>
              <span className="text-xs text-foreground-muted">{offers.perMonth}</span>
            </div>

            {recommendation.kind === 'business' ? (
              <p className="mt-3 rounded-xl bg-accent-soft p-3 text-xs text-accent-ink">
                {calculator.businessNote}
              </p>
            ) : null}

            <div className="mt-auto pt-5">
              <Link
                href="/billing"
                className={buttonClassName({
                  variant: 'primary',
                  size: 'md',
                  className: 'w-full',
                })}
              >
                {calculator.cta.replace('{plan}', planName)}
                <ArrowRightIcon />
              </Link>
              <p className="mt-3 text-xs text-foreground-muted">{calculator.suggestionHint}</p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M2.5 6h7m0 0L6.75 3.25M9.5 6 6.75 8.75"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
