'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AgentIcon } from '@/components/agents/AgentIcon';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { CapsuleTabs } from '@/components/ui/CapsuleTabs';

type State = 'run' | 'ask' | 'off';
type Mode = { id: string; name: string; description: string };

/** Ler, editar, comandos e fora do workspace (este pergunta em qualquer modo). */
const MATRIX: Record<string, State[]> = {
  read: ['run', 'off', 'off', 'ask'],
  review: ['run', 'ask', 'ask', 'ask'],
  edit: ['run', 'run', 'ask', 'ask'],
  auto: ['run', 'run', 'run', 'ask'],
};

const TONES: Record<State, BadgeTone> = { run: 'success', ask: 'warning', off: 'neutral' };

/** Seletor dos quatro modos de permissão com o efeito de cada um. */
export function PermissionModes() {
  const t = useTranslations('ProductPage.sections.control');
  const modes = t.raw('modes') as Mode[];
  const actions = t.raw('actions') as string[];
  const idBase = useId();
  const [active, setActive] = useState('review');
  const mode = modes.find((item) => item.id === active) ?? modes[0];

  if (!mode) return null;

  return (
    <div data-agent-collider className="mx-auto max-w-3xl">
      <div className="flex justify-center">
        <CapsuleTabs
          idBase={idBase}
          items={modes.map((item) => ({ id: item.id, label: item.name }))}
          value={mode.id}
          onChange={setActive}
          label={t('modesLabel')}
          className="[&_.ui-tabs-trigger]:min-h-10 max-[420px]:[&_.ui-tabs-trigger]:px-2"
        />
      </div>

      <div
        role="tabpanel"
        id={`${idBase}-panel`}
        aria-labelledby={`${idBase}-tab-${mode.id}`}
        className="ui-card mt-5 p-6 sm:p-8"
      >
        <div className="flex items-center gap-4">
          <AgentIcon id="guardian" size={48} />
          <p className="text-foreground-muted">{mode.description}</p>
        </div>
        <ul className="divide-border border-border mt-6 divide-y border-t">
          {actions.map((action, index) => {
            const state = MATRIX[mode.id]?.[index] ?? 'ask';
            return (
              <li key={action} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="text-foreground">{action}</span>
                <Badge tone={TONES[state]} dot>
                  {t(`states.${state}`)}
                </Badge>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
