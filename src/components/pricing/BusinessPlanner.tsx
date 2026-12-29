'use client';

import { useId, useState, type CSSProperties } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AgentBadge, AgentIcon } from '@/components/agents/AgentIcon';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Link } from '@/i18n/navigation';
import { agentIconIds, type AgentIconId } from '@/lib/agentIcons';
import {
  BUSINESS_PLAN,
  annualSavingsCents,
  creditMicros,
  monthlyEquivalentCents,
} from '@/lib/pricing';
import { cn } from '@/lib/cn';
import { legalContactEmail } from '@/lib/legal';
import { formatCredits, formatUsdFromCents } from '@/lib/zylara/format';
import { FloatingBot } from './FloatingBot';
import { usePricingMode } from './PricingModeContext';

type CustomBusinessCopy = {
  badge: string;
  title: string;
  description: string;
  points: string[];
  cta: string;
  emailPrefix: string;
  mailSubject: string;
  mailBody: string;
  note: string;
};

type BusinessCopy = {
  name: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  billingLabel: string;
  billingMonthly: string;
  billingAnnual: string;
  seatsLabel: string;
  seatsAria: string;
  seatsCount: string;
  rosterTitle: string;
  ownerLabel: string;
  memberLabel: string;
  emptySeat: string;
  statPrice: string;
  statCredits: string;
  statPerSeat: string;
  perSeatValue: string;
  poolNote: string;
  featuresTitle: string;
  features: { title: string; description: string }[];
  rulesTitle: string;
  rules: string[];
  cta: string;
  ctaAnnual: string;
  consoleCta: string;
  custom: CustomBusinessCopy;
};

const OWNER_ICON: AgentIconId = 'architect';
const MEMBER_ICONS: readonly AgentIconId[] = agentIconIds.filter((id) => id !== OWNER_ICON);
const FEATURE_ICONS: readonly AgentIconId[] = ['architect', 'guardian', 'ops', 'assistant'];

/**
 * Seção do plano Business: simulador de assentos com o roster de bots e a
 * lista do que está incluído. O slider é um `<input type="range">` nativo
 * (teclado e leitor de tela funcionam sem script extra) e os ícones dos
 * assentos novos entram com um pop curto; com movimento reduzido, ficam fixos.
 */
export function BusinessPlanner() {
  const t = useTranslations('PricingPage');
  const locale = useLocale();
  const business = t.raw('business') as BusinessCopy;
  const offers = t.raw('offers') as {
    perMonth: string;
    annualBilling: string;
    annualSavings: string;
  };
  const rangeId = useId();
  const tabsId = useId();
  const { mode, setMode } = usePricingMode();
  const [seats, setSeats] = useState(5);

  const maxSeats = BUSINESS_PLAN.maxMembers;
  const billingInterval = mode === 'annual' ? 'annual' : 'monthly';
  const annual = billingInterval === 'annual';
  const seatsText = business.seatsCount
    .replace('{used}', String(seats))
    .replace('{total}', String(maxSeats));
  const sliderFill = maxSeats > 1 ? ((seats - 1) / (maxSeats - 1)) * 100 : 100;
  const monthlyCents = annual
    ? monthlyEquivalentCents(BUSINESS_PLAN.annualAmountCents)
    : BUSINESS_PLAN.amountCents;
  const perSeat = formatUsdFromCents(monthlyCents / seats, locale);
  const annualSavings = annualSavingsCents(
    BUSINESS_PLAN.amountCents,
    BUSINESS_PLAN.annualAmountCents,
  );
  const custom = business.custom;
  const customMailto = `mailto:${legalContactEmail}?subject=${encodeURIComponent(
    custom.mailSubject,
  )}&body=${encodeURIComponent(custom.mailBody)}`;

  return (
    <section
      id="business"
      aria-labelledby="business-title"
      className="scroll-mt-24 py-16 md:py-20"
    >
      <div className="container-page">
        <SectionHeading
          eyebrow={business.eyebrow}
          title={business.title}
          subtitle={business.subtitle}
          id="business-title"
        />

        <div className="mt-10 grid items-start gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-6">
          <div data-agent-collider className="ui-card p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-foreground-muted">
                  {business.rosterTitle}
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {seats}
                  <span className="text-base font-normal text-foreground-muted"> / {maxSeats}</span>
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge tone="accent">{business.name}</Badge>
                <CapsuleTabs
                  idBase={tabsId}
                  items={[
                    { id: 'monthly', label: business.billingMonthly },
                    { id: 'annual', label: business.billingAnnual },
                  ]}
                  value={billingInterval}
                  onChange={(id) => setMode(id === 'annual' ? 'annual' : 'monthly')}
                  label={business.billingLabel}
                  size="sm"
                  className="w-fit"
                />
              </div>
            </div>

            <ul
              aria-label={business.rosterTitle}
              className="mt-4 grid grid-cols-5 gap-2"
            >
              {Array.from({ length: maxSeats }, (_, index) => {
                const active = index < seats;
                const isOwner = index === 0;
                const icon = isOwner ? OWNER_ICON : MEMBER_ICONS[index - 1];
                const label = isOwner
                  ? business.ownerLabel
                  : active
                    ? business.memberLabel
                    : business.emptySeat;

                return (
                  <li
                    key={index}
                    className={cn(
                      'flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center ring-1 ring-inset',
                      !active && 'bg-surface opacity-60 ring-border',
                      active && isOwner && 'bg-accent-soft text-accent-ink ring-accent/30',
                      active && !isOwner && 'bg-surface-hover text-foreground ring-border-strong',
                    )}
                  >
                    {active && icon ? (
                      <span key={`${index}-active`} className="pricing-seat-pop inline-flex">
                        <AgentIcon id={icon} size={36} decorative />
                      </span>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex size-9 items-center justify-center text-base text-foreground-muted"
                      >
                        +
                      </span>
                    )}
                    <span className="max-w-full truncate text-2xs font-medium">{label}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={rangeId} className="text-sm font-medium text-foreground">
                  {business.seatsLabel}
                </label>
                <span className="ui-pill h-7 px-2.5 font-mono text-2xs tabular-nums text-foreground-muted">
                  {seatsText}
                </span>
              </div>
              <input
                id={rangeId}
                type="range"
                min={1}
                max={maxSeats}
                step={1}
                value={seats}
                onChange={(event) => setSeats(Number(event.target.value))}
                aria-label={business.seatsAria}
                aria-valuetext={seatsText}
                className="pricing-range mt-3"
                style={{ '--pricing-range-fill': `${sliderFill}%` } as CSSProperties}
              />
              <div
                aria-hidden="true"
                className="mt-1 flex justify-between font-mono text-2xs text-foreground-muted"
              >
                <span>1</span>
                <span>{maxSeats}</span>
              </div>
            </div>

            <dl className="mt-5 grid gap-2 sm:grid-cols-3">
              <div className="ui-well p-3">
                <dt className="text-2xs text-foreground-muted">{business.statPrice}</dt>
                <dd className="mt-1 flex flex-wrap items-baseline gap-x-1 font-mono text-lg font-medium text-foreground tabular-nums">
                  {formatUsdFromCents(monthlyCents, locale)}
                  <span className="font-sans text-2xs font-normal text-foreground-muted">
                    {offers.perMonth}
                  </span>
                </dd>
              </div>
              <div className="ui-well p-3">
                <dt className="text-2xs text-foreground-muted">{business.statCredits}</dt>
                <dd className="mt-1 font-mono text-lg font-medium text-foreground tabular-nums">
                  {formatCredits(creditMicros(BUSINESS_PLAN.credits), locale)}
                </dd>
              </div>
              <div className="ui-well p-3">
                <dt className="text-2xs text-foreground-muted">{business.statPerSeat}</dt>
                <dd className="mt-1 font-mono text-lg font-medium text-foreground tabular-nums">
                  {business.perSeatValue.replace('{price}', perSeat)}
                </dd>
              </div>
            </dl>

            {annual ? (
              <p className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
                <span>
                  {offers.annualBilling.replace(
                    '{price}',
                    formatUsdFromCents(BUSINESS_PLAN.annualAmountCents, locale),
                  )}
                </span>
                <Badge tone="success">
                  {offers.annualSavings.replace(
                    '{value}',
                    formatUsdFromCents(annualSavings, locale),
                  )}
                </Badge>
              </p>
            ) : null}

            <p className="mt-3 text-xs text-foreground-muted">{business.poolNote}</p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link
                href="/billing"
                className={buttonClassName({ variant: 'primary', size: 'md' })}
              >
                {annual ? business.ctaAnnual : business.cta}
                <ArrowRightIcon />
              </Link>
              <Link
                href="/team"
                className={buttonClassName({ variant: 'secondary', size: 'md' })}
              >
                {business.consoleCta}
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-medium text-foreground">{business.featuresTitle}</h3>
            <ul className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {business.features.map((feature, index) => (
                <li
                  key={feature.title}
                  className="flex items-start gap-3 border-t border-border pt-4"
                >
                  <AgentBadge id={FEATURE_ICONS[index] ?? 'assistant'} size={24} />
                  <div className="min-w-0">
                    <h4 className="text-sm font-medium text-foreground">{feature.title}</h4>
                    <p className="mt-1 text-sm text-foreground-muted">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="ui-well mt-5 p-4">
              <h4 className="text-xs font-medium text-foreground-muted">{business.rulesTitle}</h4>
              <ul className="mt-2.5 flex flex-col gap-2">
                {business.rules.map((rule) => (
                  <li key={rule} className="flex items-start gap-2.5 text-xs text-foreground-muted">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent"
                    />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div
          id="custom-business"
          data-agent-collider
          className="ui-card ui-card-interactive group mt-4 scroll-mt-24 overflow-hidden p-5 md:p-6"
        >
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
              <div
                aria-hidden="true"
                className="relative hidden h-20 w-32 shrink-0 sm:block"
              >
                <FloatingBot
                  id="concierge"
                  size={48}
                  className="absolute top-2 left-1"
                  duration={5.2}
                  delay={-0.6}
                  lift={-7}
                  drift={2}
                />
                <FloatingBot
                  id="architect"
                  size={36}
                  className="absolute top-9 left-14"
                  duration={4.7}
                  delay={-1.9}
                  lift={-6}
                  drift={-2}
                />
                <FloatingBot
                  id="guardian"
                  size={24}
                  className="absolute top-0 left-[5.1rem]"
                  duration={5.6}
                  delay={-2.8}
                  lift={-5}
                  drift={2}
                />
              </div>

              <div className="min-w-0">
                <Badge tone="accent">{custom.badge}</Badge>
                <h3 className="mt-2.5 text-xl font-medium text-foreground">{custom.title}</h3>
                <p className="mt-2 max-w-2xl text-sm text-foreground-muted">
                  {custom.description}
                </p>
                <ul className="mt-4 grid gap-x-6 gap-y-2 text-xs text-foreground-muted sm:grid-cols-2">
                  {custom.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <CustomBullet />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
              <a
                href={customMailto}
                className={buttonClassName({ variant: 'primary', size: 'md' })}
              >
                {custom.cta}
                <ArrowRightIcon />
              </a>
              <p className="text-xs text-foreground-muted">
                {custom.emailPrefix}{' '}
                <a
                  href={`mailto:${legalContactEmail}`}
                  className="underline underline-offset-2 transition-colors duration-150 hover:text-foreground"
                >
                  {legalContactEmail}
                </a>
              </p>
              <p className="max-w-xs text-2xs text-foreground-subtle lg:text-right">
                {custom.note}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CustomBullet() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className="mt-0.5 shrink-0 text-accent"
    >
      <path
        d="m2.5 6.2 2.2 2.2 4.8-5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
