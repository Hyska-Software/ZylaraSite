import { agentIconIds } from '@/lib/agentIcons';
import { AgentIcon } from './AgentIcon';

/**
 * Faixa decorativa com os 16 agentes no rodapé. Fica em todas as páginas que
 * usam o `SiteFooter` (inclusive docs e legais) e reage ao hover com um
 * pulinho curto; é puramente decorativa para leitores de tela.
 */
export function FooterAgentTeam() {
  return (
    <div
      aria-hidden="true"
      data-footer-agent-team
      className="flex flex-wrap items-center gap-1.5"
    >
      {agentIconIds.map((id) => (
        <span
          key={id}
          className="agent-team-icon ui-well inline-flex size-9 items-center justify-center"
        >
          <AgentIcon id={id} size={24} decorative />
        </span>
      ))}
    </div>
  );
}
