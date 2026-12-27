'use client';

import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { useEffect } from 'react';
import type { AgentIconId } from '@/lib/agentIcons';
import { AgentIcon } from './AgentIcon';
import { useAgentMotion } from './useAgentMotion';

type PageIconSet = readonly [AgentIconId, AgentIconId, AgentIconId, AgentIconId];

const PAGE_ICONS: Record<string, PageIconSet> = {
  '/product': ['architect', 'concierge', 'engineer', 'support'],
  '/features': ['coach', 'challenger', 'guardian', 'designer'],
  '/how-it-works': ['architect', 'responder', 'reviewer', 'writer'],
  '/why-zylara': ['guardian', 'diver', 'explorer', 'companion'],
  '/pricing': ['analyst', 'cloud', 'assistant', 'ops'],
  '/faq': ['concierge', 'translator', 'support', 'companion'],
  '/changelog': ['launcher', 'writer', 'scout', 'explorer'],
};

const DEFAULT_ICONS: PageIconSet = ['assistant', 'researcher', 'archivist', 'architect'];

/**
 * Quatro agentes decorativos no canto direito do `PageHero`, escolhidos pelo
 * `path` da página. Reagem ao ponteiro com paralaxe suave e descem um pouco
 * com o scroll. Ficam ocultos abaixo de `xl` para não disputar espaço com o
 * título.
 */
export function PageHeroAgents({ path }: { path: string }) {
  const icons = PAGE_ICONS[path] ?? DEFAULT_ICONS;
  const { ready, reduced, finePointer } = useAgentMotion();
  const px = useSpring(0, { stiffness: 110, damping: 20, mass: 0.7 });
  const py = useSpring(0, { stiffness: 110, damping: 20, mass: 0.7 });
  const { scrollY } = useScroll();
  const scrollLift = useTransform(scrollY, [0, 420], [0, -28]);
  const active = ready && !reduced;

  useEffect(() => {
    if (!ready || reduced || !finePointer) {
      px.set(0);
      py.set(0);
      return;
    }

    const onPointerMove = (event: PointerEvent) => {
      px.set((event.clientX / window.innerWidth - 0.5) * 2);
      py.set((event.clientY / window.innerHeight - 0.5) * 2);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [finePointer, px, py, ready, reduced]);

  return (
    <div
      aria-hidden="true"
      data-page-hero-agents={path}
      className="pointer-events-none absolute inset-0 hidden overflow-hidden xl:block"
    >
      <motion.div style={active ? { y: scrollLift } : undefined} className="absolute inset-0">
        <ParallaxAgent
          id={icons[0]}
          size={60}
          positionClass="right-[3%] top-9"
          factor={12}
          baseRotate={3}
          px={px}
          py={py}
          active={active}
        />
        <ParallaxAgent
          id={icons[1]}
          size={48}
          positionClass="right-[12%] top-24"
          factor={-9}
          baseRotate={-4}
          px={px}
          py={py}
          active={active}
        />
        <ParallaxAgent
          id={icons[2]}
          size={36}
          positionClass="right-[6%] top-44"
          factor={6}
          baseRotate={2}
          px={px}
          py={py}
          active={active}
        />
        <ParallaxAgent
          id={icons[3]}
          size={24}
          positionClass="right-[19%] top-36"
          factor={8}
          baseRotate={-2}
          px={px}
          py={py}
          active={active}
        />
      </motion.div>
    </div>
  );
}

function ParallaxAgent({
  id,
  size,
  positionClass,
  factor,
  baseRotate,
  px,
  py,
  active,
}: {
  id: AgentIconId;
  size: number;
  positionClass: string;
  factor: number;
  baseRotate: number;
  px: MotionValue<number>;
  py: MotionValue<number>;
  active: boolean;
}) {
  const x = useTransform(px, (value) => value * factor);
  const y = useTransform(py, (value) => value * factor * 0.65);
  const rotate = useTransform(px, (value) => baseRotate + value * 2.5);

  return (
    <motion.div
      className={`absolute ${positionClass}`}
      style={active ? { x, y, rotate } : { rotate: baseRotate }}
    >
      <AgentIcon id={id} size={size} decorative />
    </motion.div>
  );
}
