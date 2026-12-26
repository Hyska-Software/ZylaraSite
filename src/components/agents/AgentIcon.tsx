import Image from 'next/image';
import { agentIconSrc, type AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';

type AgentIconProps = {
  id: AgentIconId;
  /** Múltiplo de 12px para manter a grade pixel-art nítida. */
  size?: number;
  className?: string;
  /** Decorativo por padrão (aria-hidden, alt vazio). */
  decorative?: boolean;
  alt?: string;
  priority?: boolean;
};

/**
 * Sprite pixel-art de um agente.
 *
 * A arte oficial mora em `Assets/` e é servida de `public/agents/`; o tamanho
 * padrão é múltiplo de 12 para cada célula da grade 12×12 continuar inteira.
 */
export function AgentIcon({
  id,
  size = 48,
  className,
  decorative = true,
  alt,
  priority = false,
}: AgentIconProps) {
  return (
    <Image
      src={agentIconSrc(id)}
      alt={decorative ? '' : (alt ?? id)}
      width={size}
      height={size}
      unoptimized
      draggable={false}
      priority={priority}
      aria-hidden={decorative ? true : undefined}
      data-agent-icon={id}
      className={cn('agent-icon', className)}
      style={{ width: size, height: size }}
    />
  );
}

type AgentBadgeProps = {
  id: AgentIconId;
  size?: 24 | 36;
  className?: string;
  badgeClassName?: string;
};

const BADGE_BOX = {
  24: 'size-9',
  36: 'size-12',
} as const;

/**
 * Ícone dentro de uma pílula tonal (`ui-well`) para cabeçalhos de card, abas e
 * listas. O wrapper reage ao hover do card pai (`group`).
 */
export function AgentBadge({ id, size = 24, className, badgeClassName }: AgentBadgeProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'agent-badge ui-well inline-flex shrink-0 items-center justify-center',
        BADGE_BOX[size],
        className,
        badgeClassName,
      )}
    >
      <AgentIcon id={id} size={size} decorative className="agent-badge__icon" />
    </span>
  );
}
