'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Badge } from '@/components/ui/Badge';
import { TEAM_ICONS, type AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

type Member = { title: string; description: string; request: string };

/** Um ícone por template e, por último, o do agente criado pela pessoa. */
const ICONS: AgentIconId[] = [...TEAM_ICONS, 'designer'];

/** Escalação do time: escolha um template e veja o que pedir a ele. */
export function TeamRoster() {
  const t = useTranslations('ProductPage.sections.team');
  const members = t.raw('items') as Member[];
  const fields = t.raw('fields') as string[];
  const [active, setActive] = useState(0);
  const member = members[active] ?? members[0];

  if (!member) return null;

  // O último item não é template: é o agente que a pessoa cria.
  const custom = members.length - 1;

  return (
    <div data-agent-collider className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div
        role="group"
        aria-label={t('rosterLabel')}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2"
      >
        {members.map((item, index) => (
          <button
            key={item.title}
            type="button"
            aria-pressed={active === index}
            onClick={() => setActive(index)}
            className={cn(
              'group flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3 text-sm transition-colors lg:flex-row lg:justify-start lg:gap-3 lg:px-4',
              index === custom && 'col-span-2 sm:col-span-4 lg:col-span-2',
              active === index
                ? 'bg-accent-soft text-accent-ink ring-accent/50 ring-1 ring-inset'
                : 'bg-surface text-foreground-muted hover:bg-surface-hover hover:text-foreground',
            )}
          >
            <AgentIcon id={ICONS[index] ?? 'assistant'} size={36} />
            {item.title}
          </button>
        ))}
      </div>

      <div className="ui-card flex flex-col p-6 sm:p-8" aria-live="polite">
        <div className="flex items-center gap-4">
          <AgentIcon id={ICONS[active] ?? 'assistant'} size={72} />
          <div className="min-w-0">
            <h3 className="text-2xl tracking-tighter">{member.title}</h3>
            <Badge tone="accent" className="mt-1.5">
              {t(active === custom ? 'custom' : 'template')}
            </Badge>
          </div>
        </div>
        <p className="text-foreground-muted mt-5 sm:text-lg">{member.description}</p>

        <p className="text-foreground-muted mt-6 text-xs">{t('requestLabel')}</p>
        <p className="bg-user-bubble text-foreground ring-border mt-2 mb-6 ml-auto max-w-md rounded-2xl rounded-tr-md px-4 py-3 ring-1 ring-inset">
          {member.request}
        </p>

        <div className="border-border mt-auto border-t pt-5">
          <p className="text-foreground-muted text-xs">{t('fieldsLabel')}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {fields.map((field) => (
              <li key={field} className="ui-pill text-foreground-muted px-3 py-1 text-xs">
                {field}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
