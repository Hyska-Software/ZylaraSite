'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

export type CapsuleTabItem = { id: string; label: ReactNode };

type Props = {
  /** Base estável para `id`/`aria-controls` dos triggers (`${idBase}-tab-${item.id}`). */
  idBase: string;
  items: readonly CapsuleTabItem[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  size?: 'md' | 'sm';
  className?: string;
  /** Marca a tablist como superfície de colisão para os agentes do hero. */
  collider?: boolean;
};

/**
 * Tablist-cápsula do DESIGN.md §3.2.
 *
 * Mantém o padrão ARIA de tablist (roving tabindex, setas, Home/End, painel
 * controlado pelo chamador) e mede o trigger ativo para deslizar o indicador
 * `.ui-tabs-indicator` atrás dele. A primeira medição e o resize não animam;
 * só a troca de aba usa os 420ms de `--ease-swift`.
 */
export function CapsuleTabs({
  idBase,
  items,
  value,
  onChange,
  label,
  size = 'md',
  className,
  collider = false,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const buttonsRef = useRef(new Map<string, HTMLButtonElement>());
  const measuredRef = useRef<{
    value: string;
    x: number;
    width: number;
    viewportWidth: number;
  } | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const place = useCallback((animate: boolean) => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    const button = buttonsRef.current.get(valueRef.current);
    if (!list || !indicator || !button || !button.offsetWidth) return;

    const x = button.offsetLeft;
    const width = button.offsetWidth;
    const viewportWidth = list.clientWidth;
    const previous = measuredRef.current;
    const changed = previous?.value !== valueRef.current;
    const geometryChanged = previous?.x !== x || previous.width !== width;

    // O ResizeObserver pode rodar durante a transição; só atualize se a
    // geometria mudar de fato, para preservar o movimento em andamento.
    if (!geometryChanged && !changed && previous.viewportWidth === viewportWidth) return;

    const reduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('reduce-motion');
    const shouldAnimate = animate && previous !== null && changed && !reduced;
    if (geometryChanged || changed) {
      indicator.dataset.animate = shouldAnimate ? 'true' : 'false';
      indicator.style.setProperty('--ui-tabs-x', `${x}px`);
      indicator.style.width = `${width}px`;
      indicator.dataset.measured = 'true';
    }
    measuredRef.current = { value: valueRef.current, x, width, viewportWidth };

    // Mantenha a aba selecionada visível quando a lista rolar horizontalmente.
    const inset = list.clientLeft + parseFloat(getComputedStyle(list).paddingInlineStart);
    const left = list.scrollLeft;
    const right = left + list.clientWidth;
    let target = left;
    if (x < left + inset) target = x - inset;
    else if (x + width > right - inset) target = x + width + inset - list.clientWidth;

    if (target !== left) {
      list.scrollTo({ left: target, behavior: shouldAnimate ? 'smooth' : 'instant' });
    }
  }, []);

  const itemKey = items.map((item) => item.id).join('|');

  useLayoutEffect(() => {
    place(true);
  }, [place, value, itemKey]);

  // Re-mede em resize/fonte sem animar o indicador.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    let frame = 0;
    const reposition = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => place(false));
    };

    const observer = new ResizeObserver(reposition);
    observer.observe(list);
    for (const button of buttonsRef.current.values()) observer.observe(button);
    document.fonts?.ready.then(reposition).catch(() => undefined);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [place, itemKey]);

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = items.length - 1;
    let next: number;

    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;

    event.preventDefault();
    const target = items[next];
    if (!target) return;
    onChange(target.id);
    buttonsRef.current.get(target.id)?.focus({ preventScroll: true });
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      data-size={size}
      data-agent-collider={collider ? true : undefined}
      className={cn('ui-tabs-list max-w-full overflow-x-auto', className)}
    >
      <span ref={indicatorRef} aria-hidden="true" className="ui-tabs-indicator" />
      {items.map((item, index) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(node) => {
              if (node) buttonsRef.current.set(item.id, node);
              else buttonsRef.current.delete(item.id);
            }}
            id={`${idBase}-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idBase}-panel`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onTriggerKeyDown(event, index)}
            className="ui-tabs-trigger"
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
