import type { CSSProperties } from 'react';
import { AgentIcon } from '@/components/agents/AgentIcon';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

type FloatingBotProps = {
  id: AgentIconId;
  size?: number;
  className?: string;
  /** Duração do ciclo de flutuação, em segundos. */
  duration?: number;
  /** Atraso inicial (negativo entra no meio do ciclo, sem pulo inicial). */
  delay?: number;
  /** Deslocamento vertical no ponto alto do ciclo, em px. */
  lift?: number;
  /** Deriva horizontal no ponto alto do ciclo, em px. */
  drift?: number;
};

/**
 * Ícone de agente decorativo com a flutuação lenta do hero (`.agent-float`).
 * A preferência de movimento reduzido global já desliga a animação.
 */
export function FloatingBot({
  id,
  size = 36,
  className,
  duration = 5,
  delay = 0,
  lift = -6,
  drift = 2,
}: FloatingBotProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('agent-float', className)}
      style={
        {
          '--agent-float-duration': `${duration}s`,
          '--agent-float-delay': `${delay}s`,
          '--agent-float-lift': `${lift}px`,
          '--agent-float-drift': `${drift}px`,
        } as CSSProperties
      }
    >
      <AgentIcon id={id} size={size} decorative />
    </span>
  );
}
