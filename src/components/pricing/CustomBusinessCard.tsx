'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/Badge';
import { buttonClassName } from '@/components/ui/Button';
import { site } from '@/lib/site';
import { FloatingBot } from './FloatingBot';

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

/**
 * Card de contato para empresas que precisam de um plano Business sob medida.
 * Fica logo abaixo do banner do plano Business, na seção de planos.
 */
export function CustomBusinessCard() {
  const t = useTranslations('PricingPage');
  const custom = (t.raw('business') as { custom: CustomBusinessCopy }).custom;
  const customMailto = `mailto:${site.contactEmail}?subject=${encodeURIComponent(
    custom.mailSubject,
  )}&body=${encodeURIComponent(custom.mailBody)}`;

  return (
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
              href={`mailto:${site.contactEmail}`}
              className="underline underline-offset-2 transition-colors duration-150 hover:text-foreground"
            >
              {site.contactEmail}
            </a>
          </p>
          <p className="max-w-xs text-2xs text-foreground-subtle lg:text-right">
            {custom.note}
          </p>
        </div>
      </div>
    </div>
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
