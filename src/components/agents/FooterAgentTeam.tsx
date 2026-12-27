'use client';

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { agentIconIds } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';
import { AgentIcon } from './AgentIcon';
import { stepDropBodies, type DropBody, type DropBounds } from './dropPhysics';
import { useAgentMotion } from './useAgentMotion';

/** O triplo do tamanho da faixa antiga (24px → 72px), sem moldura de fundo. */
const ICON_SIZE = 72;
const RADIUS = ICON_SIZE / 2;
const GRID_GAP = 6;
const WALL_MARGIN = 4;
const BASE_RESTITUTION = [0.28, 0.44, 0.62, 0.34, 0.52, 0.7, 0.4, 0.56];

/** Inclinação inicial alternada, como ícones espalhados sobre a mesa. */
const TILTS = [-10, 6, -5, 12, -8, 4, 10, -6, 7, -12, 5, -3, 9, -7, 6, -10, 4, 11, -5, 8, -9, 5, -6, 10, -4, 7] as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Distribui os 26 agentes em fileiras na parte de cima da arena. A partir daí
 * a gravidade e as colisões (com paredes, chão e entre os próprios ícones)
 * cuidam de empilhá-los no fundo quando a arena aparece.
 */
function createBodies(width: number, height: number): DropBody[] {
  const ids = agentIconIds;
  const spacing = ICON_SIZE + GRID_GAP;
  const cols = Math.max(
    1,
    Math.min(ids.length, Math.floor((Math.max(ICON_SIZE, width - WALL_MARGIN * 2) + GRID_GAP) / spacing)),
  );
  const rows = Math.ceil(ids.length / cols);
  const base = Math.floor(ids.length / rows);
  const extra = ids.length % rows;
  const spacingY =
    rows > 1
      ? Math.max(
          ICON_SIZE,
          Math.min(spacing, (height - RADIUS * 2 - WALL_MARGIN * 2) / (rows - 1)),
        )
      : 0;
  const startY = RADIUS + WALL_MARGIN;
  const bodies: DropBody[] = [];
  let index = 0;

  for (let row = 0; row < rows; row += 1) {
    const count = base + (row < extra ? 1 : 0);
    const rowWidth = (count - 1) * spacing;
    const startX = WALL_MARGIN + Math.max(0, (width - WALL_MARGIN * 2 - rowWidth) / 2);

    for (let col = 0; col < count; col += 1) {
      const id = ids[index];
      if (!id) continue;

      const x = clamp(startX + col * spacing, RADIUS + WALL_MARGIN, width - RADIUS - WALL_MARGIN);
      const y = clamp(startY + row * spacingY, RADIUS + WALL_MARGIN, height - RADIUS - WALL_MARGIN);
      const baseRestitution = BASE_RESTITUTION[index % BASE_RESTITUTION.length] ?? 0.5;

      bodies.push({
        id,
        size: ICON_SIZE,
        radius: RADIUS,
        x,
        y,
        vx: (Math.random() - 0.5) * 100,
        vy: -10 + Math.random() * 20,
        rotation: (TILTS[index % TILTS.length] ?? 0) + (Math.random() - 0.5) * 4,
        angularVelocity: (Math.random() - 0.5) * 50,
        restitution: clamp(baseRestitution + (Math.random() - 0.5) * 0.08, 0.24, 0.74),
        restTime: 0,
        asleep: false,
        skipCollisions: 0,
        ghostIndex: -1,
        dragging: false,
        dragX: x,
        dragY: y,
        dragBreak: false,
      });

      index += 1;
    }
  }

  return bodies;
}

/**
 * Arena de física dos 26 ícones antes do wordmark gigante do rodapé.
 *
 * Usa o mesmo motor dos agentes que caem do hero (gravidade, arrasto, quique,
 * colisão círculo × círculo, arrasto com o ponteiro e sono), mas restrito a um
 * retângulo menor no rodapé. Os ícones ficam sem fundo, com o triplo do tamanho
 * antigo, e só começam a cair quando a arena entra na viewport. Com movimento
 * reduzido, ficam parados na grade inicial inclinada.
 */
export function FooterAgentTeam() {
  const arenaRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef(new Map<string, HTMLDivElement>());
  const bodiesRef = useRef<DropBody[]>([]);
  const boundsRef = useRef<DropBounds>({ width: 0, height: 0 });
  const dragRef = useRef<{
    pointerId: number;
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const wakeRef = useRef<() => void>(() => {});
  const { ready, reduced } = useAgentMotion();
  const active = ready && !reduced;

  useEffect(() => {
    const arena = arenaRef.current;
    if (!arena || !ready) return;

    const readBounds = (): DropBounds => {
      const rect = arena.getBoundingClientRect();
      const bounds = {
        width: Math.max(1, Math.round(rect.width)),
        height: Math.max(1, Math.round(rect.height)),
      };
      boundsRef.current = bounds;
      return bounds;
    };

    const bounds = readBounds();
    const bodies = createBodies(bounds.width, bounds.height);
    bodiesRef.current = bodies;

    const apply = () => {
      for (const body of bodies) {
        const node = nodesRef.current.get(body.id);
        if (!node) continue;
        const half = body.size / 2;
        node.style.transform = `translate3d(${(body.x - half).toFixed(2)}px, ${(body.y - half).toFixed(2)}px, 0) rotate(${body.rotation.toFixed(2)}deg)`;
      }
    };

    apply();
    arena.dataset.ready = 'true';

    if (reduced) {
      wakeRef.current = () => {};
      return () => {
        wakeRef.current = () => {};
      };
    }

    let raf = 0;
    let running = false;
    let visible = false;
    let last = performance.now();

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const awake = stepDropBodies(bodies, boundsRef.current, [], dt);
      apply();

      const keepGoing = visible || bodies.some((body) => body.dragging);
      if (awake && keepGoing) {
        raf = window.requestAnimationFrame(frame);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (running) return;
      if (!visible && !bodies.some((body) => body.dragging)) return;
      if (!bodies.some((body) => !body.asleep || body.dragging)) {
        apply();
        return;
      }
      running = true;
      last = performance.now();
      raf = window.requestAnimationFrame(frame);
    };

    wakeRef.current = wake;

    const visibility = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) {
          wake();
        } else if (running) {
          if (raf !== 0) window.cancelAnimationFrame(raf);
          raf = 0;
          running = false;
        }
      },
      { threshold: 0.12 },
    );
    visibility.observe(arena);

    const resize = new ResizeObserver(() => {
      const next = readBounds();
      for (const body of bodies) {
        body.x = clamp(
          body.x,
          body.radius + WALL_MARGIN,
          Math.max(body.radius + WALL_MARGIN, next.width - body.radius - WALL_MARGIN),
        );
        body.y = clamp(
          body.y,
          body.radius + WALL_MARGIN,
          Math.max(body.radius + WALL_MARGIN, next.height - body.radius - WALL_MARGIN),
        );
        body.asleep = false;
        body.restTime = 0;
        body.ghostIndex = -1;
      }
      apply();
      wake();
    });
    resize.observe(arena);

    return () => {
      visibility.disconnect();
      resize.disconnect();
      if (raf !== 0) window.cancelAnimationFrame(raf);
      wakeRef.current = () => {};
    };
  }, [ready, reduced]);

  const arenaPoint = (clientX: number, clientY: number) => {
    const arena = arenaRef.current;
    if (!arena) return null;
    const rect = arena.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const onSpritePointerDown = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    if (!active) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const arena = arenaRef.current;
    const body = bodiesRef.current.find((entry) => entry.id === id);
    const point = arenaPoint(event.clientX, event.clientY);
    if (!arena || !body || !point) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = 'true';

    boundsRef.current = {
      width: Math.max(1, Math.round(arena.clientWidth)),
      height: Math.max(1, Math.round(arena.clientHeight)),
    };
    dragRef.current = {
      pointerId: event.pointerId,
      id,
      offsetX: body.x - point.x,
      offsetY: body.y - point.y,
    };

    body.dragging = true;
    body.dragBreak = false;
    body.skipCollisions = 0;
    body.ghostIndex = -1;
    body.asleep = false;
    body.restTime = 0;
    body.dragX = body.x;
    body.dragY = body.y;
    wakeRef.current();
  };

  const onSpritePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const body = bodiesRef.current.find((entry) => entry.id === drag.id);
    const point = arenaPoint(event.clientX, event.clientY);
    if (!body || !point) return;

    body.dragX = point.x + drag.offsetX;
    body.dragY = point.y + drag.offsetY;
  };

  const onSpritePointerEnd = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    delete event.currentTarget.dataset.dragging;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const body = bodiesRef.current.find((entry) => entry.id === drag.id);
    if (body) {
      body.dragging = false;
      body.dragBreak = false;
      body.asleep = false;
      body.restTime = 0;
      if (cancelled) {
        body.vx = 0;
        body.vy = 0;
      } else {
        body.vx = clamp(body.vx * 0.35, -420, 420);
        body.vy = clamp(body.vy * 0.35, -420, 420);
      }
    }
    wakeRef.current();
  };

  return (
    <div
      ref={arenaRef}
      aria-hidden="true"
      data-footer-agent-team
      className="agent-footer-arena relative h-[760px] w-full overflow-hidden sm:h-[460px] md:h-[380px] lg:h-[320px]"
    >
      {agentIconIds.map((id) => (
        <div
          key={id}
          ref={(node) => {
            if (node) nodesRef.current.set(id, node);
            else nodesRef.current.delete(id);
          }}
          data-footer-agent={id}
          className={cn(
            'agent-footer-sprite',
            active
              ? 'pointer-events-auto cursor-grab touch-none select-none active:cursor-grabbing'
              : 'pointer-events-none select-none',
          )}
          onPointerDown={(event) => onSpritePointerDown(event, id)}
          onPointerMove={onSpritePointerMove}
          onPointerUp={(event) => onSpritePointerEnd(event)}
          onPointerCancel={(event) => onSpritePointerEnd(event, true)}
          style={{ width: ICON_SIZE, height: ICON_SIZE }}
        >
          <AgentIcon id={id} size={ICON_SIZE} decorative />
        </div>
      ))}
    </div>
  );
}
