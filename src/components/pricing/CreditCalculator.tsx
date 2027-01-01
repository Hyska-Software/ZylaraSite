'use client';

import { useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { ButtonLink } from '@/components/ui/Button';
import {
  BUSINESS_PLAN,
  CREDIT_TIERS,
  MAX_SIMULATED_CREDITS,
  creditMicros,
  monthlyEquivalentCents,
  recommendCreditPlan,
} from '@/lib/pricing';
import { formatCredits, formatUsdFromCents } from '@/lib/zylara/format';
import { usePricingMode } from './PricingModeContext';
import { cn } from '@/lib/cn';

const levels = [...CREDIT_TIERS, { ...BUSINESS_PLAN, id: 'business' }];
const minimum = 1000;

export function CreditCalculator() {
  const t = useTranslations('PricingPage');
  const locale = useLocale();
  const { mode } = usePricingMode();
  const [credits, setCredits] = useState(20500);
  const plan = recommendCreditPlan(credits);
  const annual = mode === 'annual';
  const single = mode === 'oneTime' && plan.kind !== 'business';
  const price = annual ? monthlyEquivalentCents(plan.annualAmountCents) : plan.amountCents;
  const usd = (n: number) => formatUsdFromCents(n, locale);
  const count = (n: number) => formatCredits(creditMicros(n), locale);
  const name = (id: string) =>
    id === 'business' ? t('business.name') : t(`offers.tiers.${id}.name`);
  const quota = count(plan.credits);
  const ratio = (credits - minimum) / (MAX_SIMULATED_CREDITS - minimum);
  return (
    <section
      id="calculator"
      aria-labelledby="calculator-title"
      className="bg-surface py-16 md:py-24"
    >
      <div className="container-page">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-20">
          <div>
            <h2 id="calculator-title" className="text-3xl tracking-tighter sm:text-4xl">
              {t('calculator.title')}
            </h2>
            <p className="text-foreground-muted mt-4 max-w-lg sm:text-lg">
              {t('calculator.subtitle')}
            </p>
            <div className="mt-9 flex flex-wrap items-baseline gap-x-3">
              <output
                htmlFor="pricing-volume"
                className="text-4xl font-semibold tracking-tighter tabular-nums sm:text-5xl"
              >
                {count(credits)}
              </output>
              <span className="text-foreground-muted">{t('calculator.creditsUnit')}</span>
            </div>
            <input
              id="pricing-volume"
              type="range"
              min={minimum}
              max={MAX_SIMULATED_CREDITS}
              step={500}
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
              aria-label={t('calculator.sliderAria')}
              aria-valuetext={count(credits) + ' ' + t('calculator.creditsUnit')}
              className="pricing-range mt-5"
              style={{ '--pricing-range-fill': ratio * 100 + '%' } as CSSProperties}
            />
            <div className="text-foreground-muted flex justify-between text-xs">
              <span>{count(minimum)}</span>
              <span>{count(MAX_SIMULATED_CREDITS)}</span>
            </div>
          </div>
          <div
            data-agent-collider
            role="group"
            aria-label={t('calculator.presetsLabel')}
            className="grid grid-cols-5 items-end gap-1.5 sm:gap-4"
          >
            {levels.map((level) => {
              const chosen = level.id === plan.id;
              const fill = Math.min(1, credits / level.credits);
              return (
                <button
                  type="button"
                  key={level.id}
                  aria-pressed={chosen}
                  onClick={() => setCredits(level.credits)}
                  className="group flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl text-xs tabular-nums sm:text-sm"
                >
                  <span
                    className={cn(
                      'transition-transform group-hover:-translate-y-1 motion-reduce:transform-none',
                      chosen ? 'opacity-100' : 'opacity-60 group-hover:opacity-100',
                    )}
                  >
                    <AgentIcon id={level.icon} size={36} />
                  </span>
                  <span
                    className={cn(
                      'relative w-full overflow-hidden rounded-t-md ring-1 transition-colors ring-inset',
                      chosen
                        ? 'bg-accent-soft ring-accent/60'
                        : 'bg-surface-raised ring-border-strong group-hover:ring-accent/70',
                    )}
                    style={{ height: (level.credits / MAX_SIMULATED_CREDITS) * 210 }}
                  >
                    <span
                      className={cn(
                        'absolute inset-x-0 bottom-0 [mask-image:repeating-linear-gradient(to_top,black_0_6px,transparent_6px_9px)] transition-[height] duration-300',
                        chosen ? 'bg-accent' : 'bg-border-strong group-hover:bg-foreground-subtle',
                      )}
                      style={{ height: fill * 100 + '%' }}
                    />
                  </span>
                  <span
                    className={cn(
                      'max-sm:text-2xs font-semibold max-[370px]:tracking-tighter',
                      chosen ? 'text-accent-ink' : 'text-foreground',
                    )}
                  >
                    {name(level.id)}
                  </span>
                  <span className="text-foreground-muted max-sm:text-2xs">
                    {count(level.credits)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div
          className="border-border-strong mt-10 flex flex-wrap items-center justify-between gap-5 border-y py-6"
          aria-live="polite"
        >
          <div className="flex items-center gap-4">
            <AgentIcon key={plan.id} className="pricing-seat-pop" id={plan.icon} size={48} />
            <div>
              <p className="text-foreground-muted text-sm">{t('calculator.suggestedLabel')}</p>
              <h3 className="text-2xl">{name(plan.id)}</h3>
            </div>
          </div>
          <p className="text-base">
            {single
              ? quota + ' ' + t('calculator.creditsUnit')
              : t('calculator.planCredits', { credits: quota })}
          </p>
          <div>
            <span className="text-2xl font-semibold tracking-tighter">{usd(price)}</span>{' '}
            <span className="text-foreground-muted text-sm">
              {single ? t('offers.oneTimeShort') : t('offers.perMonth')}
            </span>
            {annual && (
              <p className="text-accent-ink text-sm">
                {t('offers.annualBilling', { price: usd(plan.annualAmountCents) })}
              </p>
            )}
          </div>
          <ButtonLink size="lg" href="/billing">
            {t('calculator.cta', { plan: name(plan.id) })}
          </ButtonLink>
        </div>
        <p className="text-foreground-muted mt-4 text-sm">
          {plan.kind === 'business' ? t('calculator.businessNote') : t('calculator.tipBody')}
        </p>
      </div>
    </section>
  );
}
