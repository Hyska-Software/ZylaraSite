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
import { ButtonLink } from '@/components/ui/Button';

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
    <section id="tour" aria-labelledby="tour-title" className="bg-surface py-16 md:py-24">
      <div id="workflow" className="container-page flex flex-col items-center">
        <h2
          data-agent-collider
          id="tour-title"
          className="text-center text-3xl font-semibold tracking-tighter sm:text-4xl"
        >
          {t('title')}
        </h2>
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
          className="mt-8 w-fit [&_.ui-tabs-trigger]:min-h-10"
        />

        <div
          key={selected.id}
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-tab-${selected.id}`}
          tabIndex={0}
          data-direction={direction}
          className="ui-tab-panel focus-visible:outline-accent mt-16 grid w-full min-w-0 items-center gap-8 focus-visible:outline-2 focus-visible:outline-offset-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-12 lg:gap-20"
        >
          <div className="flex flex-col items-start gap-4 md:pl-4">
            <h3 className="text-2xl font-semibold tracking-tighter lg:text-3xl">
              {selected.title}
            </h3>
            <p className="text-foreground-muted text-base sm:text-lg">{selected.description}</p>
            <ul className="flex flex-col gap-2">
              {selected.points.map((point) => (
                <li key={point} className="text-foreground flex items-start gap-2 text-base">
                  <CheckIcon />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <ButtonLink href="/how-it-works" variant="secondary" className="mt-2">
              {t('guide')}
            </ButtonLink>
          </div>
          <div
            data-agent-collider
            className="bg-background relative flex min-h-72 min-w-0 items-center justify-center rounded-3xl px-2 py-12 sm:min-h-96 sm:px-4 lg:px-8"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-3xl [background-image:radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:16px_16px]"
            />
            <div className="relative w-full max-w-md">
              <ScrollAgent
                id={TAB_ICONS[selected.id]}
                size={60}
                parallax={12}
                className="absolute -top-12 right-5 z-10"
              />
              <WindowFrame className="shadow-float [&_.text-2xs]:sm:text-sm">
                {renderPanel(selected.id)}
              </WindowFrame>
            </div>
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
      className="text-accent mt-1 shrink-0"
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
