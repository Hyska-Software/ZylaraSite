'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { buttonClassName } from '@/components/ui/Button';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { site } from '@/lib/site';

export function CustomBusinessCard() {
  const t = useTranslations('PricingPage.business.custom');
  const points = t.raw('points') as string[];
  const [needs, setNeeds] = useState<string[]>([]);
  const body = [t('mailBody'), ...needs.map((point) => '• ' + point)].join('\n');
  const mailto =
    'mailto:' +
    site.contactEmail +
    '?subject=' +
    encodeURIComponent(t('mailSubject')) +
    '&body=' +
    encodeURIComponent(body);
  return (
    <section
      id="custom-business"
      aria-labelledby="custom-title"
      className="bg-accent-soft mt-10 grid items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14"
    >
      <div>
        <div className="text-accent-ink flex items-center gap-3 text-sm font-medium">
          <AgentIcon id="concierge" size={36} />
          {t('badge')}
        </div>
        <h2 className="mt-4 text-3xl tracking-tighter" id="custom-title">
          {t('title')}
        </h2>
        <p className="text-foreground/80 mt-3">{t('description')}</p>
      </div>
      <div>
        <fieldset>
          <legend className="text-sm font-medium">{t('choose')}</legend>
          <div className="mt-4 flex flex-wrap gap-2">
            {points.map((point) => (
              <label key={point} className="cursor-pointer">
                <input
                  type="checkbox"
                  className="ui-choice-input sr-only"
                  checked={needs.includes(point)}
                  onChange={(e) =>
                    setNeeds(
                      e.target.checked ? [...needs, point] : needs.filter((x) => x !== point),
                    )
                  }
                />
                <span className="ui-choice-chip min-h-10 px-4 py-2 text-sm">
                  <span aria-hidden="true">{needs.includes(point) ? '✓' : '+'}</span>
                  {point}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a href={mailto} className={buttonClassName({ size: 'lg' })}>
            {t('cta')}
            <span aria-hidden="true">↗</span>
          </a>
          <a
            className="text-accent-ink text-sm hover:underline"
            href={'mailto:' + site.contactEmail}
          >
            {site.contactEmail}
          </a>
        </div>
        <p className="text-foreground-muted mt-3 text-xs">{t('note')}</p>
      </div>
    </section>
  );
}
