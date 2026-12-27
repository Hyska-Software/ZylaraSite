import type { CSSProperties } from 'react';
import { agentIconIds } from '@/lib/agentIcons';
import { AgentIcon } from './AgentIcon';

/** Inclinação estática alternada para cada ícone da faixa, sem ficar repetitiva. */
const TILTS = [-7, 4, -3, 8, -5, 2, 7, -4, 5, -8, 3, -2, 6, -5, 4, -7, 3, 8, -3, 5, -6, 3, -4, 7, -2, 5] as const;

/**
 * Faixa decorativa com os 26 agentes no rodapé. Fica em todas as páginas que
 * usam o `SiteFooter` (inclusive docs e legais): os ícones ficam sem moldura de
 * fundo, cada um com uma inclinação leve própria, e reagem ao hover com um
 * pulinho curto. É puramente decorativa para leitores de tela.
 */
export function FooterAgentTeam() {
  return (
    <div
      aria-hidden="true"
      data-footer-agent-team
      className="flex flex-wrap items-center gap-1.5"
    >
      {agentIconIds.map((id, index) => (
        <span
          key={id}
          className="agent-team-icon inline-flex size-9 items-center justify-center"
          style={{ '--agent-rotate': `${TILTS[index % TILTS.length] ?? 0}deg` } as CSSProperties}
        >
          <AgentIcon id={id} size={24} decorative />
        </span>
      ))}
    </div>
  );
}
