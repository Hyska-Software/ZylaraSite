'use client';

import { usePathname } from '@/i18n/navigation';
import type { AgentIconId } from '@/lib/agentIcons';
import { useEffect, useRef } from 'react';
import { AgentIcon } from './AgentIcon';
import { useAgentMotion } from './useAgentMotion';

/** Rotas de marketing onde o trilho ambiente aparece; docs/legais ficam limpos. */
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

/** Um agente diferente por rota, para o trilho não repetir sempre o mesmo ícone. */
const RIDER_ICONS: Record<string, AgentIconId> = {
  '/': 'explorer',
  '/product': 'concierge',
  '/features': 'coach',
  '/how-it-works': 'architect',
  '/why-zylara': 'diver',
  '/pricing': 'cloud',
  '/faq': 'support',
  '/changelog': 'scout',
  '/download': 'launcher',
};

const RIDER_FALLBACK: AgentIconId = 'planner';

const RIDER_TRACK = 160;
const RIDER_SIZE = 36;

/**
 * Camada decorativa fixa dos agentes, montada uma vez no layout do idioma.
 *
 * Um agente escolhido pela rota desliza pelo trilho lateral conforme o
 * progresso de scroll; nenhum ícone segue o cursor. Tudo é `aria-hidden` e
 * `pointer-events-none`, aparece só em rotas de marketing com ponteiro fino e
 * some por completo com movimento reduzido.
 */
export function AgentAmbientLayer() {
  const pathname = usePathname();
  const { ready, reduced, finePointer } = useAgentMotion();
  const riderId = RIDER_ICONS[pathname ?? '/'] ?? RIDER_FALLBACK;
  const enabled = ready && !reduced && finePointer && MARKETING_PATHS.has(pathname ?? '/');
  const riderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return;

    const riderNode = riderRef.current;
    if (!riderNode) return;

    let raf = 0;
    let running = false;
    let target = 0;
    let current = 0;

    const apply = () => {
      const riderY = current * (RIDER_TRACK - RIDER_SIZE);
      riderNode.style.transform = `translate3d(0, ${riderY.toFixed(2)}px, 0)`;
    };

    const syncScroll = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      target = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
    };

    const tick = () => {
      current += (target - current) * 0.2;
      if (Math.abs(target - current) < 0.001) {
        current = target;
        apply();
        running = false;
        return;
      }
      apply();
      raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };

    const onScroll = () => {
      syncScroll();
      kick();
    };

    const onResize = () => {
      syncScroll();
      current = target;
      apply();
    };

    syncScroll();
    current = target;
    apply();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-1/2 right-5 z-30 hidden -translate-y-1/2 xl:block"
    >
      <div className="relative flex h-40 w-8 items-center justify-center">
        <span className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-border-strong" />
        <div ref={riderRef} className="absolute top-0 left-1/2 -ml-[18px] will-change-transform">
          <AgentIcon id={riderId} size={RIDER_SIZE} decorative />
        </div>
      </div>
    </div>
  );
}
