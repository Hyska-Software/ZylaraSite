'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

type Question = { question: string; answer: string };

export function PricingFaq() {
  const t = useTranslations('PricingPage');
  const faq = t.raw('faq') as Question[];
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();
  const results = faq
    .map((q, index) => ({ ...q, index }))
    .filter((q) => (q.question + ' ' + q.answer).toLowerCase().includes(normalized));
  const active = results.find((q) => q.index === selected) ?? results[0];
  return (
    <section
      id="pricing-faq"
      aria-labelledby="pricing-faq-title"
      className="bg-surface py-16 md:py-24"
    >
      <div className="container-page">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <h2 id="pricing-faq-title" className="text-3xl tracking-tighter sm:text-4xl">
            {t('faqTitle')}
          </h2>
          <ButtonLink variant="secondary" href="/faq">
            {t('help.all')}
          </ButtonLink>
        </div>
        <div
          data-agent-collider
          className="bg-background ring-border-strong mt-9 grid min-w-0 overflow-hidden rounded-3xl ring-1 ring-inset md:grid-cols-[0.9fr_1.1fr]"
        >
          <div className="bg-surface-raised min-w-0 p-4 sm:p-6">
            <label className="ui-field mb-4 px-3">
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <circle cx="8" cy="8" r="6" />
                <path d="m13 13 5 5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="placeholder:text-foreground-muted min-w-0 flex-1 bg-transparent text-sm outline-none"
                placeholder={t('help.search')}
                aria-label={t('help.search')}
              />
            </label>
            <div className="max-h-52 space-y-1 overflow-y-auto overscroll-contain pr-1 md:max-h-96">
              {results.map((q) => (
                <button
                  type="button"
                  key={q.index}
                  aria-pressed={active?.index === q.index}
                  aria-controls="pricing-answer"
                  onClick={() => setSelected(q.index)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-3 text-left text-sm transition-colors focus-visible:outline-offset-[-2px]',
                    active?.index === q.index
                      ? 'bg-accent-soft text-accent-ink ring-accent/30 ring-1 ring-inset'
                      : 'text-foreground-muted hover:bg-surface-hover hover:text-foreground',
                  )}
                >
                  {q.question}
                  <span className="shrink-0" aria-hidden="true">
                    ›
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div id="pricing-answer" aria-live="polite" className="min-w-0 p-5 sm:p-9">
            {active ? (
              <div key={active.index} className="ui-tab-panel" data-direction="next">
                <h3 className="bg-user-bubble ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm px-5 py-3 text-base font-medium">
                  {active.question}
                </h3>
                <div className="mt-7 flex gap-3">
                  <AgentIcon id="support" size={36} />
                  <p className="text-foreground/90 min-w-0 leading-[1.85]">{active.answer}</p>
                </div>
              </div>
            ) : (
              <p className="text-foreground-muted">{t('help.empty')}</p>
            )}
          </div>
        </div>
        <p className="text-foreground-muted mt-6 text-sm">{t('note')}</p>
      </div>
    </section>
  );
}
