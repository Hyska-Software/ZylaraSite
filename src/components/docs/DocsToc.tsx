'use client';

import { useEffect, useState } from 'react';
import type { DocsTocItem } from '@/lib/docs';
import { cn } from '@/lib/cn';

/**
 * Índice "Nesta página" da coluna direita.
 *
 * O item ativo é calculado por posição (`scroll`), não por
 * `IntersectionObserver`: seções têm alturas muito diferentes e o observador
 * elege "visível" o que acabou de entrar na tela, o que faz o índice pular para
 * frente. Aqui vale a última seção cujo topo já passou da linha de referência —
 * o mesmo critério que o leitor enxerga. `scrollend` não é usado porque não
 * existe em todos os navegadores.
 *
 * O estado ativo usa o wash accent + hairline inset de `.ui-menu-item`; não há
 * barra na borda esquerda (DESIGN.md §15).
 */
export function DocsToc({
  items,
  label,
  className,
}: {
  items: readonly DocsTocItem[];
  label: string;
  className?: string;
}) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? '');

  useEffect(() => {
    let frame = 0;

    function measure() {
      frame = 0;
      const line = 98; // scroll-padding da página e margem de arredondamento
      let current = items[0]?.id ?? '';

      for (const item of items) {
        const element = document.getElementById(item.id);
        if (!element) continue;
        const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
        if (element.getBoundingClientRect().top <= line + margin) current = item.id;
      }

      setActiveId(current);
    }

    function onScroll() {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    }

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav aria-label={label} className={className}>
      <p className="text-foreground text-sm font-semibold">{label}</p>

      <ul className="mt-3 flex flex-col gap-0.5">
        {items.map((item) => {
          const active = item.id === activeId;

          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active ? 'location' : undefined}
                className={cn(
                  'ui-menu-item ui-menu-item-muted focus-visible:outline-accent block px-2 py-1.5 text-sm [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-[-2px]',
                  active && 'font-medium',
                )}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
