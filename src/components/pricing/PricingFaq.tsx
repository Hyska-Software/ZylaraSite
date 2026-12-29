'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentBadge } from '@/components/agents/AgentIcon';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

type Question = { question: string; answer: string };

const FAQ_ICONS: readonly AgentIconId[] = [
  'support',
  'cloud',
  'planner',
  'companion',
  'archivist',
  'concierge',
  'guardian',
  'ops',
  'analyst',
  'challenger',
  'reviewer',
];

/**
 * Acordeão exclusivo do FAQ de preços. O primeiro item já abre para a resposta
 * ficar visível sem clique; cada botão controla seu painel por `aria-expanded`
 * e `aria-controls`, e o painel usa a grade 0fr→1fr para animar a altura. Com
 * movimento reduzido a transição é neutralizada pelo CSS global.
 */
export function PricingFaq() {
  const t = useTranslations('PricingPage');
  const items = t.raw('faq') as Question[];
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <ul className="flex max-w-3xl flex-col">
      {items.map((item, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-faq-trigger-${index}`;
        const panelId = `${baseId}-faq-panel-${index}`;

        return (
          <li key={item.question} className="group border-t border-border last:border-b">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className="flex w-full items-start justify-between gap-4 py-4 text-left text-sm font-medium text-foreground transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="flex min-w-0 items-start gap-3">
                  <AgentBadge
                    id={FAQ_ICONS[index % FAQ_ICONS.length] ?? 'support'}
                    size={24}
                    className="-mt-0.5"
                  />
                  <span>{item.question}</span>
                </span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 shrink-0 text-foreground-muted transition-transform duration-200',
                    open && 'rotate-180',
                  )}
                >
                  <path
                    d="M3.5 5.5 7 9l3.5-3.5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              aria-hidden={!open}
              className={cn(
                'grid transition-[grid-template-rows] duration-300 ease-out',
                open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              <div className="overflow-hidden">
                <p className="pr-8 pb-5 pl-12 text-sm text-foreground-muted">{item.answer}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
