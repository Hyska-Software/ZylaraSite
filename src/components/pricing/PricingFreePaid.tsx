'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Logo } from '@/components/brand/Logo';
import { Link } from '@/i18n/navigation';

const features = [
  'assistant',
  'ops',
  'planner',
  'engineer',
  'cloud',
  'launcher',
  'archivist',
  'guardian',
] as const;
const topics = [
  'models-and-providers',
  'credits',
  'routines-and-queues',
  'code-execution',
] as const;

const guides = [
  'agents',
  'routines-and-queues',
  'interface',
  'computer-use',
  'models-and-providers',
  'installation',
  'customization',
  'data-and-privacy',
];
export function PricingFreePaid() {
  const t = useTranslations('PricingPage');
  const [active, setActive] = useState(0);
  const labels = t.raw('included.labels') as string[];
  const included = t.raw('included.items') as string[];
  const paid = t.raw('paid.items') as { title: string; description: string }[];
  return (
    <section
      id="included"
      aria-labelledby="included-title"
      className="container-page py-16 md:py-24"
    >
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
        <div className="lg:sticky lg:top-28">
          <Logo size={64} withWordmark={false} />
          <h2 id="included-title" className="mt-5 text-3xl tracking-tighter sm:text-4xl">
            {t('included.title')}
          </h2>
          <p className="text-foreground-muted mt-4 sm:text-lg">{t('included.subtitle')}</p>
          <Link
            href="/download"
            className="text-accent-ink mt-6 inline-flex items-center gap-2 hover:underline"
          >
            {t('included.download')} <span aria-hidden="true">↓</span>
          </Link>
        </div>
        <div data-agent-collider className="min-w-0">
          <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-4" role="group" aria-label={t('included.eyebrow')}>
            {features.map((icon, index) => (
              <button
                type="button"
                aria-pressed={active === index}
                key={icon}
                onClick={() => setActive(index)}
                className={cn(
                  'flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl px-1 py-2 text-center text-xs transition-colors sm:text-sm',
                  active === index
                    ? 'bg-accent-soft text-accent-ink ring-accent/50 ring-1 ring-inset'
                    : 'bg-surface text-foreground-muted hover:bg-surface-hover hover:text-foreground',
                )}
              >
                <AgentIcon id={icon} size={36} />
                {labels[index]}
              </button>
            ))}
          </div>
          <div
            className="border-border mt-5 flex flex-wrap items-center justify-between gap-4 border-t pt-5"
            aria-live="polite"
          >
            <p className="min-w-[12rem] flex-1">{included[active]}</p>
            <Link
              href={'/docs/' + guides[active]}
              className="text-accent-ink text-sm hover:underline"
            >
              {t('paid.docs')} →
            </Link>
          </div>
        </div>
      </div>
      <div id="paid" className="bg-surface mt-16 rounded-3xl p-6 sm:p-10">
        <h3 className="text-2xl tracking-tighter">{t('paid.title')}</h3>
        <p className="text-foreground-muted mt-3 max-w-3xl">{t('paid.subtitle')}</p>
        <div className="mt-7 grid gap-x-10 md:grid-cols-2">
          {paid.map((item, i) => (
            <details key={item.title} className="group border-border border-t">
              <summary className="hover:text-accent-ink flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
                {item.title}
                <span
                  aria-hidden="true"
                  className="text-foreground-muted text-lg transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="text-foreground-muted text-sm">{item.description}</p>
              <Link
                href={topics[i] === 'credits' ? '#offers' : '/docs/' + topics[i]}
                className="text-accent-ink my-4 inline-flex gap-2 text-sm hover:underline"
              >
                {topics[i] === 'credits' ? t('heroPlansCta') : t('paid.docs')}
                <span aria-hidden="true">→</span>
              </Link>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
