'use client';

import { usePathname } from '@/i18n/navigation';
import { useEffect, useRef } from 'react';
import { AgentIcon } from './AgentIcon';
import { useAgentMotion } from './useAgentMotion';

/** Rotas de marketing onde a camada ambiente aparece; docs/legais ficam limpos. */
const MARKETING_PATHS = new Set([
  '/',
  '/product',
  '/features',
  '/how-it-works',
  '/why-zylara',
  '/pricing',
  '/faq',
  '/changelog',
  '/download',
]);

type FlockBody = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  stiffness: number;
  damping: number;
  offsetX: number;
  offsetY: number;
  size: number;
};

const RIDER_TRACK = 160;
const RIDER_SIZE = 36;
const FLOCK_SIZE = 36;

/**
 * Camada decorativa fixa dos agentes, montada uma vez no layout do idioma.
 *
 * - Dois agentes (`scout` e `companion`) seguem o ponteiro com molas, inclinam
 *   com a velocidade do scroll e dão um pulinho no clique.
 * - Um `planner` desliza pelo trilho lateral conforme o progresso de scroll.
 *
 * Tudo é `aria-hidden` e `pointer-events-none`, aparece só em rotas de
 * marketing com ponteiro fino e some por completo com movimento reduzido.
 */
export function AgentAmbientLayer() {
  const pathname = usePathname();
  const { ready, reduced, finePointer } = useAgentMotion();
  const enabled = ready && !reduced && finePointer && MARKETING_PATHS.has(pathname ?? '/');

  const scoutRef = useRef<HTMLDivElement>(null);
  const companionRef = useRef<HTMLDivElement>(null);
  const riderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return;

    const scoutNode = scoutRef.current;
    const companionNode = companionRef.current;
    const riderNode = riderRef.current;
    if (!scoutNode || !companionNode || !riderNode) return;

    const viewport = { width: window.innerWidth, height: window.innerHeight };
    const pointer = {
      x: viewport.width * 0.5,
      y: viewport.height * 0.5,
      active: false,
    };
    const scroll = { progress: 0, velocity: 0, lastY: window.scrollY };

    const makeBody = (
      x: number,
      y: number,
      offsetX: number,
      offsetY: number,
      stiffness: number,
      damping: number,
    ): FlockBody => ({
      x,
      y,
      vx: 0,
      vy: 0,
      targetX: x,
      targetY: y,
      stiffness,
      damping,
      offsetX,
      offsetY,
      size: FLOCK_SIZE,
    });

    const scout = makeBody(
      Math.max(24, viewport.width * 0.5 - 120),
      Math.max(24, viewport.height * 0.5 + 80),
      28,
      22,
      170,
      21,
    );
    const companion = makeBody(
      Math.max(24, viewport.width * 0.5 + 100),
      Math.max(24, viewport.height * 0.5 - 70),
      -34,
      26,
      92,
      16,
    );

    let tilt = 0;
    let scrollImpulse = 0;
    let hopUntil = 0;
    let raf = 0;
    let last = performance.now();

    const syncScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      scroll.progress = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
      scroll.velocity = window.scrollY - scroll.lastY;
      scroll.lastY = window.scrollY;
    };

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      scoutNode.style.opacity = '1';
      companionNode.style.opacity = '1';
    };

    const onPointerLeave = () => {
      pointer.active = false;
      scoutNode.style.opacity = '0';
      companionNode.style.opacity = '0';
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      pointer.active = true;
      hopUntil = performance.now() + 280;
      scout.vy -= 150;
      scout.vx += 70;
      companion.vy -= 120;
      companion.vx -= 60;
    };

    const onResize = () => {
      viewport.width = window.innerWidth;
      viewport.height = window.innerHeight;
      syncScroll();
    };

    const onScroll = () => {
      syncScroll();
      scrollImpulse = Math.min(Math.max(scroll.velocity * 0.35, -16), 16);
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;

      scrollImpulse *= Math.exp(-7 * dt);
      tilt += (Math.min(Math.max(scrollImpulse, -12), 12) - tilt) * Math.min(1, dt * 10);

      const hop = now < hopUntil ? 1 : 0;

      for (const [body, node] of [
        [scout, scoutNode],
        [companion, companionNode],
      ] as const) {
        body.targetX = pointer.x + body.offsetX;
        body.targetY = pointer.y + body.offsetY + (hop ? -8 : 0);

        const ax = (body.targetX - body.x) * body.stiffness - body.vx * body.damping;
        const ay = (body.targetY - body.y) * body.stiffness - body.vy * body.damping;
        body.vx += ax * dt;
        body.vy += ay * dt;
        body.x += body.vx * dt;
        body.y += body.vy * dt;

        const half = body.size / 2;
        node.style.transform = `translate3d(${(body.x - half).toFixed(2)}px, ${(body.y - half).toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      }

      const riderY = scroll.progress * (RIDER_TRACK - RIDER_SIZE);
      riderNode.style.transform = `translate3d(0, ${riderY.toFixed(2)}px, 0)`;

      raf = requestAnimationFrame(frame);
    };

    syncScroll();
    document.documentElement.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      <div ref={scoutRef} aria-hidden="true" className="agent-cursor-sprite" style={{ opacity: 0 }}>
        <AgentIcon id="scout" size={FLOCK_SIZE} decorative />
      </div>
      <div
        ref={companionRef}
        aria-hidden="true"
        className="agent-cursor-sprite"
        style={{ opacity: 0 }}
      >
        <AgentIcon id="companion" size={FLOCK_SIZE} decorative />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 right-5 z-30 hidden -translate-y-1/2 xl:block"
      >
        <div className="relative flex h-40 w-8 items-center justify-center">
          <span className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-border-strong" />
          <div ref={riderRef} className="absolute top-0 left-1/2 -ml-[18px] will-change-transform">
            <AgentIcon id="planner" size={RIDER_SIZE} decorative />
          </div>
        </div>
      </div>
    </>
  );
}
