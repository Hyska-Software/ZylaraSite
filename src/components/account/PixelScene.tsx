import type { ReactNode } from 'react';

import { AgentIcon } from '@/components/agents/AgentIcon';
import { CityBlocks } from '@/components/sections/CitySkyline';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

/**
 * Faixa em pixel art das páginas internas: a cidade do site ao fundo e os
 * sprites dos agentes pousados no canto. O conteúdo fica por cima, à esquerda.
 */
export function PixelScene({
  id,
  agents,
  children,
  className,
}: {
  /** Prefixo único do padrão de janelas quando há mais de uma cena na página. */
  id: string;
  agents: readonly AgentIconId[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('ui-card isolate overflow-hidden', className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 312 100"
        preserveAspectRatio="xMaxYMax slice"
        shapeRendering="crispEdges"
        className="text-accent-ink pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-full opacity-30 [mask-image:linear-gradient(90deg,transparent,black_45%)] sm:w-1/2 sm:opacity-100"
      >
        <CityBlocks id={id} ground="var(--surface-raised)" />
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-5 bottom-3 hidden items-end gap-3 sm:flex"
      >
        {agents.map((agent, index) => (
          <span
            key={agent}
            className="agent-float"
            style={{ '--agent-float-delay': `${index * -1.4}s` } as React.CSSProperties}
          >
            <AgentIcon id={agent} size={index === 0 ? 48 : 36} />
          </span>
        ))}
      </div>
      {children}
    </div>
  );
}
