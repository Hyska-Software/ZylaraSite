'use client';

import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';
import type { AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';
import { AgentIcon } from './AgentIcon';
import { useAgentMotion } from './useAgentMotion';

type ScrollAgentProps = {
  id: AgentIconId;
  size?: 36 | 48 | 60 | 72;
  className?: string;
  /** Deslocamento vertical total (px) ao atravessar a viewport. */
  parallax?: number;
  /** Rotação máxima (graus) nas pontas do percurso. */
  rotate?: number;
};

/**
 * Ícone decorativo com paralaxe e leve rotação guiados pelo scroll.
 *
 * O wrapper externo fica parado (posição absoluta definida por quem usa) e só
 * o filho `motion.div` se move — assim a medição do `useScroll` não entra em
 * realimentação com o próprio transform. Com movimento reduzido, fica estático.
 */
export function ScrollAgent({
  id,
  size = 48,
  className,
  parallax = 56,
  rotate = 8,
}: ScrollAgentProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const { ready, reduced } = useAgentMotion();
  const { scrollYProgress } = useScroll({
    target: anchorRef,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [parallax, -parallax]);
  const rotateValue = useTransform(scrollYProgress, [0, 0.5, 1], [-rotate, 0, rotate]);
  const opacity = useTransform(scrollYProgress, [0, 0.12, 0.88, 1], [0, 1, 1, 0]);
  const active = ready && !reduced;

  return (
    <div
      ref={anchorRef}
      aria-hidden="true"
      data-agent-scroll={id}
      className={cn('pointer-events-none absolute select-none', className)}
      style={{ width: size, height: size }}
    >
      <motion.div style={active ? { y, rotate: rotateValue, opacity } : { opacity: 1 }}>
        <AgentIcon id={id} size={size} decorative />
      </motion.div>
    </div>
  );
}
