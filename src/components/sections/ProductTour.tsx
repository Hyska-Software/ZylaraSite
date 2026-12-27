'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { ScrollAgent } from '@/components/agents/ScrollAgent';
import {
  DiffFragment,
  LibraryFragment,
  PermissionFragment,
  PlanFragment,
  SkillsFragment,
  WindowFrame,
} from '@/components/sections/fragments';
import type { AgentIconId } from '@/lib/agentIcons';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';
import { SectionHeading } from '@/components/ui/SectionHeading';

type TourTab = {
  id: 'plan' | 'permissions' | 'diff' | 'library' | 'skills';
  label: string;
  title: string;
  description: string;
  points: string[];
};

const TAB_ICONS: Record<TourTab['id'], AgentIconId> = {
  plan: 'planner',
  permissions: 'guardian',
  diff: 'coder',
  library: 'archivist',
  skills: 'coach',
};

/**
 * Tour do produto: cinco telas reais do app, uma por aba.
 *
 * A tablist segue o padrão ARIA de `CapsuleTabs` (setas, Home e End percorrem,
 * só a aba ativa entra na ordem de tabulação). O painel entra na direção da
 * troca e o WindowFrame usa `variant="plain"` para não aninhar cards.
 */
export function ProductTour() {
  const t = useTranslations('Tour');
  const tabs = t.raw('tabs') as TourTab[];
  const baseId = useId();
  const [active, setActive] = useState(0);
  const [direction, setDirection] = useState<'next' | 'previous' | undefined>(undefined);

  const selected = tabs[active] ?? tabs[0];

  if (!selected) return null;

  function selectTab(id: string) {
    const next = tabs.findIndex((tab) => tab.id === id);
    if (next < 0 || next === active) return;
    setDirection(next > active ? 'next' : 'previous');
    setActive(next);
  }

  return (
    <section id="tour" aria-labelledby="tour-title" className="scroll-mt-24 py-20 md:py-28">
      <div className="container-page relative">
        <ScrollAgent
          id="diver"
          size={48}
          className="top-16 right-0 hidden xl:block"
        />

        <SectionHeading
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          id="tour-title"
        />

        <CapsuleTabs
          idBase={baseId}
          items={tabs.map((tab) => ({
            id: tab.id,
            label: (
              <span className="inline-flex items-center gap-2">
                <AgentIcon id={TAB_ICONS[tab.id]} size={24} decorative />
                {tab.label}
              </span>
            ),
          }))}
          value={selected.id}
          onChange={selectTab}
          label={t('tabsLabel')}
          className="mt-10 w-fit"
          collider
        />

        <div
          key={selected.id}
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-tab-${selected.id}`}
          tabIndex={0}
          data-direction={direction}
          data-agent-collider
          className="ui-tab-panel ui-card mt-4 grid gap-8 p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center"
        >
          <div className="min-w-0">
            <WindowFrame variant="plain">{renderPanel(selected.id)}</WindowFrame>
          </div>

          <div className="flex flex-col gap-4">
            <h3 className="text-xl font-medium text-foreground">{selected.title}</h3>
            <p className="text-sm text-foreground-muted">{selected.description}</p>
            <ul className="flex flex-col gap-2">
              {selected.points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm text-foreground-muted">
                  <CheckIcon />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function renderPanel(id: TourTab['id']) {
  if (id === 'permissions') return <PermissionFragment />;
  if (id === 'diff') return <DiffFragment />;
  if (id === 'library') return <LibraryFragment />;
  if (id === 'skills') return <SkillsFragment />;
  return <PlanFragment />;
}

function CheckIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="mt-1 shrink-0 text-accent"
    >
      <path
        d="m3.5 8.5 3 3 6-7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
