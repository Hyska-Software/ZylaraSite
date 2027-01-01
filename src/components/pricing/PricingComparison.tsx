'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Button } from '@/components/ui/Button';

const keys = ['free', 'packs', 'monthly', 'business'] as const;
const icons = {
  free: 'companion',
  packs: 'archivist',
  monthly: 'planner',
  business: 'concierge',
} as const;
type Option = (typeof keys)[number];
type Row = { label: string } & Record<Option, string | boolean>;

export function PricingComparison() {
  const t = useTranslations('PricingPage.compare');
  const columns = t.raw('columns') as string[];
  const rows = t.raw('rows') as Row[];
  const [left, setLeft] = useState<Option>('monthly');
  const [right, setRight] = useState<Option>('business');
  const [differences, setDifferences] = useState(false);
  const visible = rows.filter((row) => !differences || row[left] !== row[right]);
  function select(side: 'left' | 'right', value: Option) {
    if (side === 'left') {
      if (value === right) setRight(left);
      setLeft(value);
    } else {
      if (value === left) setLeft(right);
      setRight(value);
    }
  }
  function cell(value: string | boolean) {
    if (typeof value === 'string') return value;
    return (
      <span className={value ? 'text-success-ink' : 'text-foreground-muted'}>
        <span aria-hidden="true">{value ? '✓' : '—'}</span>
        <span className="sr-only">{value ? t('included') : t('notIncluded')}</span>
      </span>
    );
  }
  return (
    <section id="compare" aria-labelledby="compare-title" className="bg-surface py-16 md:py-24">
      <div className="container-page">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 id="compare-title" className="text-3xl tracking-tighter sm:text-4xl">
                {t('title')}
              </h2>
              <p className="text-foreground-muted mt-3 max-w-xl">{t('subtitle')}</p>
            </div>
            <Button
              variant={differences ? 'subtle' : 'secondary'}
              aria-pressed={differences}
              onClick={() => setDifferences(!differences)}
            >
              <span
                className={differences ? 'text-accent-ink' : 'text-foreground-muted'}
                aria-hidden="true"
              >
                {differences ? '✓' : '≠'}
              </span>
              {t('differences')}
            </Button>
          </div>
          <div data-agent-collider className="mt-10">
            <div className="border-border-strong bg-surface sticky top-16 z-10 grid grid-cols-2 gap-3 border-b py-4 sm:gap-6 md:grid-cols-3 md:items-end">
              <span className="hidden pb-3 font-medium md:block">{t('featureColumn')}</span>
              {(['left', 'right'] as const).map((side) => {
                const key = side === 'left' ? left : right;
                return (
                  <label
                    key={side}
                    className="max-md:bg-surface-hover focus-within:ring-accent relative flex min-w-0 flex-col items-start gap-3 focus-within:ring-2 max-md:rounded-xl max-md:p-3 md:flex-row md:items-center"
                  >
                    <AgentIcon key={key} id={icons[key]} size={36} className="pricing-seat-pop" />
                    <select
                      value={key}
                      onChange={(e) => select(side, e.target.value as Option)}
                      aria-label={t(side)}
                      className="ui-field w-full min-w-0 cursor-pointer px-2 text-sm font-medium max-md:absolute max-md:inset-0 max-md:h-full max-md:opacity-0 sm:px-3"
                    >
                      {keys.map((key, i) => (
                        <option key={key} value={key}>
                          {columns[i]}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs font-medium md:hidden">
                      {columns[keys.indexOf(key)]} <span aria-hidden="true">⌄</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <dl aria-label={t('tableLabel')} className="divide-border divide-y">
              {visible.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-2 gap-x-3 gap-y-2 py-4 text-sm sm:gap-x-6 sm:text-base md:grid-cols-3"
                >
                  <dt className="col-span-full font-medium md:col-span-1">{row.label}</dt>
                  <dd className="text-foreground-muted">
                    <span className="sr-only">{columns[keys.indexOf(left)]} </span>
                    {cell(row[left])}
                  </dd>
                  <dd className="text-foreground-muted">
                    <span className="sr-only">{columns[keys.indexOf(right)]} </span>
                    {cell(row[right])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
