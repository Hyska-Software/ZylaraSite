'use client';

import { animate, motion, useMotionValue, useScroll, useTransform } from 'motion/react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { AgentIconId } from '@/lib/agentIcons';
import { AgentIcon } from './AgentIcon';
import { useAgentDropStage } from './AgentDropStage';
import { useAgentMotion } from './useAgentMotion';

type CloudAgent = {
  id: AgentIconId;
  size: 24 | 36 | 48;
  positionClass: string;
  /** Alguns agentes caem e colidem com os componentes quando a página rola. */
  physics?: boolean;
};

const CLOUD_AGENTS: CloudAgent[] = [
  { id: 'assistant', size: 48, positionClass: 'left-[4%] top-[8%]' },
  { id: 'designer', size: 48, positionClass: 'left-[11%] top-[4%]' },
  { id: 'guardian', size: 36, positionClass: 'left-[2%] top-[18%]', physics: true },
  { id: 'engineer', size: 36, positionClass: 'left-[8%] top-[26%]', physics: true },
  { id: 'analyst', size: 36, positionClass: 'left-[3%] top-[32%]', physics: true },
  { id: 'challenger', size: 36, positionClass: 'left-[11%] top-[34%]', physics: true },
  { id: 'researcher', size: 48, positionClass: 'right-[5%] top-[7%]' },
  { id: 'explorer', size: 48, positionClass: 'right-[12%] top-[4%]' },
  { id: 'planner', size: 36, positionClass: 'right-[11%] top-[16%]', physics: true },
  { id: 'writer', size: 36, positionClass: 'right-[6%] top-[25%]', physics: true },
  { id: 'coder', size: 36, positionClass: 'right-[12%] top-[31%]', physics: true },
  { id: 'responder', size: 36, positionClass: 'right-[3%] top-[34%]', physics: true },
];

/** Faixa superior do hero no mobile/tablet: quatro ícones pequenos, sem queda. */
const MOBILE_AGENTS: CloudAgent[] = [
  { id: 'assistant', size: 36, positionClass: 'left-[5%] top-3' },
  { id: 'guardian', size: 24, positionClass: 'left-[26%] top-6' },
  { id: 'planner', size: 24, positionClass: 'right-[26%] top-6' },
  { id: 'designer', size: 36, positionClass: 'right-[5%] top-3' },
];

/** Dois ícones apoiados nos cantos superiores da captura do app no mobile/tablet. */
const MOBILE_SHOT_AGENTS: CloudAgent[] = [
  { id: 'coder', size: 36, positionClass: 'left-2 top-0' },
  { id: 'explorer', size: 36, positionClass: 'right-2 top-1' },
];

const RELEASE_SCROLL = 36;

const REPULSION_RADIUS = 132;
const REPULSION_STRENGTH = 28;

type FloatSpec = { duration: number; delay: number; lift: number; drift: number };

/** Ritmo próprio de cada ícone para a flutuação não ficar sincronizada. */
const FLOAT_CYCLES: Partial<Record<AgentIconId, FloatSpec>> = {
  assistant: { duration: 5.6, delay: -0.8, lift: -9, drift: 3 },
  designer: { duration: 5.1, delay: -2.6, lift: -8, drift: -3 },
  guardian: { duration: 4.6, delay: -2.1, lift: -6, drift: -2 },
  engineer: { duration: 5.2, delay: -3.4, lift: -8, drift: 2 },
  analyst: { duration: 4.9, delay: -1.2, lift: -7, drift: -3 },
  challenger: { duration: 4.8, delay: -1.5, lift: -7, drift: 2 },
  researcher: { duration: 5.9, delay: -2.8, lift: -8, drift: -2 },
  explorer: { duration: 5.7, delay: -3.1, lift: -9, drift: 3 },
  planner: { duration: 4.4, delay: -0.4, lift: -6, drift: 3 },
  writer: { duration: 5.4, delay: -3.9, lift: -8, drift: -2 },
  coder: { duration: 4.7, delay: -1.9, lift: -7, drift: 2 },
  responder: { duration: 4.5, delay: -2.3, lift: -6, drift: -2 },
};

const DEFAULT_FLOAT: FloatSpec = { duration: 5, delay: 0, lift: -7, drift: 2 };

/**
 * Nuvem magnética de agentes nas laterais da dobra inicial.
 *
 * São doze agentes: quatro decorativos e oito com física. Em repouso, cada
 * ícone flutua devagar com ritmo próprio e só para quando o primeiro scroll
 * solta os agentes com `physics` para a camada de queda. Cada um tem âncora
 * própria, reage ao ponteiro nas proximidades, pode ser arrastado (e volta com
 * mola) e dá um pulinho no clique. O bloco inteiro faz paralaxe de saída
 * conforme o scroll. Em `lg+` os doze agentes ficam nas margens; abaixo de
 * `lg` a mesma flutuação aparece em quatro ícones na faixa superior do hero e
 * dois apoiados nos cantos da captura (sem a queda física, que é só desktop).
 */
export function HeroAgentCloud() {
  const { ready, reduced } = useAgentMotion();
  const dropStage = useAgentDropStage();
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 680], [0, -64]);
  const [released, setReleased] = useState(false);
  const releasedRef = useRef(false);
  const anchorsRef = useRef<Partial<Record<AgentIconId, HTMLDivElement | null>>>({});

  useEffect(() => {
    if (!ready || reduced || !dropStage) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    const maybeRelease = () => {
      if (releasedRef.current || window.scrollY < RELEASE_SCROLL) return;

      const specs = CLOUD_AGENTS.filter((agent) => agent.physics).flatMap((agent) => {
        const anchor = anchorsRef.current[agent.id];
        // Mede o ícone visível (inclui a flutuação/arrasto) para a queda começar
        // exatamente de onde ele está, sem pulo de posição.
        const node = anchor?.querySelector<HTMLElement>('[data-hero-agent]') ?? anchor;
        if (!node) return [];
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return [];

        return [
          {
            id: agent.id,
            size: agent.size,
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          },
        ];
      });

      if (specs.length === 0) return;
      releasedRef.current = true;
      window.removeEventListener('scroll', maybeRelease);
      setReleased(true);
      dropStage.releaseAgents(specs);
    };

    maybeRelease();
    window.addEventListener('scroll', maybeRelease, { passive: true });
    return () => window.removeEventListener('scroll', maybeRelease);
  }, [dropStage, ready, reduced]);

  const visibleAgents = CLOUD_AGENTS.filter((agent) => !(released && agent.physics));

  return (
    <>
      <div
        aria-hidden="true"
        data-hero-agent-mobile
        className="pointer-events-none absolute inset-x-0 top-0 h-16 overflow-hidden lg:hidden"
      >
        {MOBILE_AGENTS.map((agent) => (
          <HeroAgent key={agent.id} {...agent} />
        ))}
      </div>

      <div
        aria-hidden="true"
        data-hero-agent-cloud
        className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block"
      >
        <motion.div
          className="absolute inset-0"
          style={reduced ? undefined : { y: parallaxY }}
        >
          {visibleAgents.map((agent) => (
            <HeroAgent
              key={agent.id}
              {...agent}
              registerAnchor={(node) => {
                anchorsRef.current[agent.id] = node;
              }}
            />
          ))}
        </motion.div>
      </div>
    </>
  );
}

/** Ícones móveis apoiados nos cantos da captura do hero (visíveis abaixo de `lg`). */
export function HeroShotAgents() {
  return (
    <div
      aria-hidden="true"
      data-hero-shot-agents
      className="pointer-events-none absolute inset-x-0 -top-5 z-10 h-0 lg:hidden"
    >
      {MOBILE_SHOT_AGENTS.map((agent) => (
        <HeroAgent key={agent.id} {...agent} />
      ))}
    </div>
  );
}

function HeroAgent({
  id,
  size,
  positionClass,
  registerAnchor,
}: CloudAgent & { registerAnchor?: (node: HTMLDivElement | null) => void }) {
  const { ready, reduced, finePointer } = useAgentMotion();
  const active = ready && !reduced;
  const anchorRef = useRef<HTMLDivElement>(null);
  const float = FLOAT_CYCLES[id] ?? DEFAULT_FLOAT;
  const floatStyle = active
    ? ({
        '--agent-float-duration': `${float.duration}s`,
        '--agent-float-delay': `${float.delay}s`,
        '--agent-float-lift': `${float.lift}px`,
        '--agent-float-drift': `${float.drift}px`,
      } as CSSProperties)
    : undefined;
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
    moved: boolean;
  } | null>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);

  const springBack = useCallback(() => {
    animate(x, 0, { type: 'spring', stiffness: 230, damping: 17, mass: 0.6 });
    animate(y, 0, { type: 'spring', stiffness: 230, damping: 17, mass: 0.6 });
    animate(rotate, 0, { type: 'spring', stiffness: 210, damping: 19, mass: 0.6 });
  }, [rotate, x, y]);

  useEffect(() => {
    if (!active || !finePointer) {
      x.set(0);
      y.set(0);
      return;
    }

    const onPointerMove = (event: PointerEvent) => {
      if (dragRef.current) return;
      const anchor = anchorRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      const distance = Math.hypot(dx, dy);

      if (distance > 0.001 && distance < REPULSION_RADIUS) {
        const push = (1 - distance / REPULSION_RADIUS) * REPULSION_STRENGTH;
        x.set((dx / distance) * push);
        y.set((dy / distance) * push);
        rotate.set(Math.max(-10, Math.min(10, (dx / distance) * push * 0.35)));
      } else {
        x.set(0);
        y.set(0);
        rotate.set(0);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [active, finePointer, rotate, x, y]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!active) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: x.get(),
      baseY: y.get(),
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;

    x.set(drag.baseX + dx);
    y.set(drag.baseY + dy);
    rotate.set(Math.max(-16, Math.min(16, (drag.baseX + dx) * 0.1)));
  };

  const finishPointer = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (cancelled) {
      springBack();
      return;
    }

    if (!drag.moved) {
      animate(y, [y.get(), -28, 0], { duration: 0.52, ease: 'easeOut' });
      animate(rotate, [rotate.get(), 12, -8, 0], { duration: 0.52, ease: 'easeInOut' });
      return;
    }

    springBack();
  };

  return (
    <div
      ref={(node) => {
        anchorRef.current = node;
        registerAnchor?.(node);
      }}
      className={`pointer-events-none absolute ${positionClass}`}
      style={{ width: size, height: size }}
    >
      <motion.div
        data-hero-agent={id}
        className={
          active
            ? 'agent-float-host pointer-events-auto cursor-grab touch-none select-none active:cursor-grabbing'
            : 'pointer-events-none select-none'
        }
        style={{ x, y, rotate }}
        whileHover={active ? { scale: 1.08 } : undefined}
        whileTap={active ? { scale: 0.94 } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finishPointer(event)}
        onPointerCancel={(event) => finishPointer(event, true)}
      >
        <span className={active ? 'agent-float' : 'block'} style={floatStyle}>
          <AgentIcon id={id} size={size} decorative />
        </span>
      </motion.div>
    </div>
  );
}
