'use client';

import { useId, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { ButtonLink, IconButton } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import {
  BUSINESS_PLAN,
  annualSavingsCents,
  creditMicros,
  monthlyEquivalentCents,
} from '@/lib/pricing';
import { formatCredits, formatUsdFromCents } from '@/lib/zylara/format';
import { usePricingMode } from './PricingModeContext';
import { cn } from '@/lib/cn';

const agents = [
  'architect',
  'assistant',
  'analyst',
  'designer',
  'guardian',
  'planner',
  'explorer',
  'engineer',
  'researcher',
  'writer',
] as const;
const featureIcons = ['cloud', 'guardian', 'ops', 'assistant'] as const;

export function BusinessPlanner() {
  const t = useTranslations('PricingPage.business');
  const offers = useTranslations('PricingPage.offers');
  const locale = useLocale();
  const id = useId();
  const { mode, setMode } = usePricingMode();
  const [seats, setSeats] = useState(5);
  const { maxMembers, credits, annualAmountCents, amountCents } = BUSINESS_PLAN;
  const annual = mode === 'annual';
  const monthly = annual ? monthlyEquivalentCents(annualAmountCents) : amountCents;
  const usd = (amount: number) => formatUsdFromCents(amount, locale);
  const features = t.raw('features') as { title: string; description: string }[];
  const rules = t.raw('rules') as string[];
  return (
    <section
      id="business"
      aria-labelledby="business-title"
      className="container-page pt-16 md:pt-24"
    >
      <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
        <div className="lg:order-last">
          <p className="text-accent-ink mb-3 font-medium">{t('eyebrow')}</p>
          <h2 id="business-title" className="text-3xl tracking-tighter sm:text-4xl">
            {t('title')}
          </h2>
          <p className="text-foreground-muted mt-4 text-base sm:text-lg">{t('subtitle')}</p>
          <CapsuleTabs
            idBase={id}
            items={[
              { id: 'monthly', label: t('billingMonthly') },
              { id: 'annual', label: t('billingAnnual') },
            ]}
            value={annual ? 'annual' : 'monthly'}
            onChange={(v) => setMode(v === 'annual' ? 'annual' : 'monthly')}
            label={t('billingLabel')}
            className="mt-6 [&_.ui-tabs-trigger]:min-h-10"
          />
          <div
            id={id + '-panel'}
            role="tabpanel"
            aria-labelledby={id + '-tab-' + (annual ? 'annual' : 'monthly')}
            className="mt-5"
          >
            <p className="flex flex-wrap items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-tighter tabular-nums">
                {usd(monthly)}
              </span>
              {offers('perMonth')}
            </p>
            {annual && (
              <p className="text-accent-ink mt-2 text-sm">
                {offers('annualBilling', { price: usd(annualAmountCents) })} ·{' '}
                {offers('annualSavings', {
                  value: usd(annualSavingsCents(amountCents, annualAmountCents)),
                })}
              </p>
            )}
            <p className="text-foreground-muted mt-2">
              {offers('businessCredits', { credits: formatCredits(creditMicros(credits), locale) })}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink size="lg" href="/billing">
                {annual ? t('ctaAnnual') : t('cta')}
              </ButtonLink>
              <ButtonLink size="lg" variant="secondary" href="/team">
                {t('consoleCta')}
              </ButtonLink>
            </div>
          </div>
        </div>
        <div data-agent-collider className="bg-surface relative rounded-3xl px-3 pt-8 pb-6 sm:px-8">
          <div
            className="pointer-events-none absolute inset-0 rounded-3xl [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:16px_16px] opacity-60"
            aria-hidden="true"
          />
          <div className="relative mx-auto aspect-[1.55] w-full max-w-lg">
            <div className="bg-accent-soft shadow-float ring-accent/40 absolute inset-x-[12%] inset-y-[16%] flex flex-col items-center justify-center rounded-[50%] ring-1 ring-inset">
              <span className="text-accent-ink text-xs sm:text-base">{t('statPerSeat')}</span>
              <output className="mt-1 text-xl font-semibold tracking-tighter tabular-nums sm:text-4xl">
                {t('perSeatValue', { price: usd(monthly / seats) })}
              </output>
              <span className="text-foreground-muted text-xs">{offers('perMonth')}</span>
            </div>
            <ol aria-label={t('rosterTitle')}>
              {Array.from({ length: maxMembers }, (_, i) => {
                const angle = (i * 2 * Math.PI) / maxMembers;
                const filled = i < seats;
                return (
                  <li
                    key={i}
                    className={cn(
                      'absolute flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ring-1 sm:size-14',
                      filled ? 'bg-surface-raised ring-accent/50' : 'bg-surface ring-border-strong',
                    )}
                    style={{
                      left: (50 + 42 * Math.sin(angle)).toFixed(3) + '%',
                      top: (50 - 42 * Math.cos(angle)).toFixed(3) + '%',
                    }}
                  >
                    {filled ? (
                      <AgentIcon
                        className="pricing-seat-pop max-sm:scale-75"
                        id={agents[i] ?? 'assistant'}
                        size={36}
                      />
                    ) : (
                      <span aria-hidden="true" className="text-foreground-muted text-lg">
                        +
                      </span>
                    )}
                    <span className="sr-only">
                      {i === 0 ? t('ownerLabel') : filled ? t('memberLabel') : t('emptySeat')}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <p className="text-sm font-medium">{t('seatsLabel')}</p>
            <div className="flex items-center gap-2">
              <IconButton
                aria-label={t('removeSeat')}
                size="lg"
                disabled={seats <= 1}
                onClick={() => setSeats(seats - 1)}
              >
                −
              </IconButton>
              <span
                className="min-w-16 text-center text-lg font-semibold tabular-nums"
                aria-live="polite"
              >
                <span aria-hidden="true">
                  {seats} / {maxMembers}
                </span>
                <span className="sr-only">
                  {t('seatsCount', { used: seats, total: maxMembers })}
                </span>
              </span>
              <IconButton
                aria-label={t('addSeat')}
                size="lg"
                disabled={seats >= maxMembers}
                onClick={() => setSeats(seats + 1)}
              >
                +
              </IconButton>
            </div>
          </div>
        </div>
      </div>
      <ul className="mt-12 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((feature, i) => (
          <li key={feature.title} className="border-border border-t pt-5">
            <AgentIcon size={36} id={featureIcons[i] ?? 'assistant'} />
            <h3 className="mt-4 text-lg">{feature.title}</h3>
            <p className="text-foreground-muted mt-2 text-sm">{feature.description}</p>
          </li>
        ))}
      </ul>
      <details className="border-border mt-8 border-t">
        <summary className="hover:text-accent-ink cursor-pointer py-4 text-sm font-medium">
          {t('rulesTitle')}
        </summary>
        <ul className="text-foreground-muted grid gap-4 text-sm sm:grid-cols-2">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
