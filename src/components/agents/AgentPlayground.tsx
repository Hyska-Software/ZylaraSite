'use client';

import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { PLAYGROUND_ICONS, TEAM_ICONS, type AgentIconId } from '@/lib/agentIcons';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { AgentIcon } from './AgentIcon';
import {
  clamp,
  layoutBodies,
  resetBodiesToAnchors,
  stepBodies,
  syncAnchors,
  type PhysicsBody,
  type PhysicsBounds,
} from './physics';
import { useAgentMotion } from './useAgentMotion';

type PlaygroundVariant = 'compact' | 'full';

type AgentPlaygroundProps = {
  variant?: PlaygroundVariant;
  className?: string;
};

type DragState = {
  id: string;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastT: number;
  moved: boolean;
};

const COMPACT_ICONS: readonly AgentIconId[] = TEAM_ICONS;
const FULL_ICONS: readonly AgentIconId[] = PLAYGROUND_ICONS;

function initialTransform(index: number, size: number, variant: PlaygroundVariant) {
  const columns = 4;
  const x = 58 + (index % columns) * 74;
  const y = 46 + Math.floor(index / columns) * (variant === 'compact' ? 58 : 64);
  return `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`;
}

/**
 * Playground físico dos agentes: gravidade, colisões, paredes, arrastar e
 * jogar. A física roda em `requestAnimationFrame` e escreve `transform`
 * direto nos sprites (sem re-render por frame). Com movimento reduzido, os
 * ícones ficam parados em uma grade determinística e os controles somem.
 */
export function AgentPlayground({ variant = 'compact', className }: AgentPlaygroundProps) {
  const t = useTranslations('AgentPlayground');
  const { ready, reduced } = useAgentMotion();
  const [paused, setPaused] = useState(false);
  const hintId = useId();

  const iconIds = variant === 'compact' ? COMPACT_ICONS : FULL_ICONS;
  const size = variant === 'compact' ? 36 : 48;
  const radius = size / 2 + 4;
  const layoutKey = iconIds.join('|');

  const fieldRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef(new Map<string, HTMLDivElement>());
  const bodiesRef = useRef<PhysicsBody[]>([]);
  const layoutKeyRef = useRef('');
  const boundsRef = useRef({ left: 0, top: 0, width: 0, height: 0 });
  const pointerRef = useRef({ x: 0, y: 0, active: false });
  const dragRef = useRef<DragState | null>(null);

  const canInteract = ready && !reduced && !paused;

  const applyTransforms = useCallback(() => {
    const half = size / 2;
    for (const body of bodiesRef.current) {
      const node = nodesRef.current.get(body.id);
      if (!node) continue;
      node.style.transform = `translate3d(${body.x - half}px, ${body.y - half}px, 0) rotate(${body.rotation.toFixed(2)}deg)`;
    }
  }, [size]);

  const arrangeBodies = useCallback(() => {
    const bounds = boundsRef.current;
    if (bounds.width <= 0 || bounds.height <= 0) return;
    bodiesRef.current = layoutBodies(
      iconIds,
      { width: bounds.width, height: bounds.height },
      radius,
    );
    layoutKeyRef.current = layoutKey;
    applyTransforms();
  }, [applyTransforms, iconIds, layoutKey, radius]);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;

    const measure = () => {
      const rect = field.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      boundsRef.current = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      };

      const bounds: PhysicsBounds = { width: rect.width, height: rect.height };

      if (layoutKeyRef.current !== layoutKey || bodiesRef.current.length !== iconIds.length) {
        bodiesRef.current = layoutBodies(iconIds, bounds, radius);
        layoutKeyRef.current = layoutKey;
      } else {
        syncAnchors(bodiesRef.current, iconIds, bounds, radius);
      }

      applyTransforms();
    };

    measure();

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(field);

    if (reduced) {
      resetBodiesToAnchors(bodiesRef.current);
      applyTransforms();
      return () => resizeObserver.disconnect();
    }

    if (ready === false || paused) {
      return () => resizeObserver.disconnect();
    }

    let visible = true;
    let streaming = false;
    let frameId = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const bounds = boundsRef.current;
      const activeDrag = dragRef.current;
      const pointer = pointerRef.current;

      if (bounds.width > 0 && bounds.height > 0) {
        stepBodies(
          bodiesRef.current,
          { width: bounds.width, height: bounds.height },
          dt,
          {
            gravity: 1300,
            damping: 0.38,
            restitution: 0.7,
            floorFriction: 2.4,
            pointer:
              pointer.active && !activeDrag
                ? { x: pointer.x, y: pointer.y, radius: 84, strength: 1500 }
                : null,
          },
        );
        applyTransforms();
      }

      if (streaming) frameId = requestAnimationFrame(frame);
    };

    const start = () => {
      if (streaming || document.hidden) return;
      streaming = true;
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    };

    const stop = () => {
      streaming = false;
      cancelAnimationFrame(frameId);
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else if (visible) start();
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) start();
        else stop();
      },
      { threshold: 0.05 },
    );

    intersectionObserver.observe(field);
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [applyTransforms, iconIds, layoutKey, paused, radius, ready, reduced]);

  const clampToField = useCallback(
    (x: number, y: number) => {
      const bounds = boundsRef.current;
      return {
        x: clamp(x, radius, Math.max(radius, bounds.width - radius)),
        y: clamp(y, radius, Math.max(radius, bounds.height - radius)),
      };
    },
    [radius],
  );

  const handleFieldPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canInteract) return;
    const bounds = boundsRef.current;
    pointerRef.current = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
      active: true,
    };
  };

  const handleFieldPointerLeave = () => {
    pointerRef.current.active = false;
  };

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    body: PhysicsBody,
  ) => {
    if (!canInteract) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const node = event.currentTarget;
    node.setPointerCapture(event.pointerId);
    delete node.dataset.hop;

    const bounds = boundsRef.current;
    const localX = event.clientX - bounds.left;
    const localY = event.clientY - bounds.top;

    dragRef.current = {
      id: body.id,
      pointerId: event.pointerId,
      offsetX: localX - body.x,
      offsetY: localY - body.y,
      startX: localX,
      startY: localY,
      lastX: body.x,
      lastY: body.y,
      lastT: performance.now(),
      moved: false,
    };

    body.dragging = true;
    body.vx = 0;
    body.vy = 0;
    body.angularVelocity = 0;
    node.dataset.dragging = 'true';
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const body = bodiesRef.current.find((candidate) => candidate.id === drag.id);
    if (!body) return;

    const bounds = boundsRef.current;
    const localX = event.clientX - bounds.left;
    const localY = event.clientY - bounds.top;
    const next = clampToField(localX - drag.offsetX, localY - drag.offsetY);

    const now = performance.now();
    const dt = Math.max((now - drag.lastT) / 1000, 0.008);
    const vx = (next.x - drag.lastX) / dt;
    const vy = (next.y - drag.lastY) / dt;

    body.x = next.x;
    body.y = next.y;
    body.vx = clamp(vx, -1600, 1600);
    body.vy = clamp(vy, -1600, 1600);
    body.angularVelocity = clamp(vx * 0.05, -260, 260);
    body.rotation = clamp(body.rotation + body.angularVelocity * dt, -22, 22);

    if (Math.hypot(localX - drag.startX, localY - drag.startY) > 6) {
      drag.moved = true;
    }

    drag.lastX = next.x;
    drag.lastY = next.y;
    drag.lastT = now;
    applyTransforms();
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const node = nodesRef.current.get(drag.id);
    if (node) {
      node.dataset.dragging = 'false';
      if (node.hasPointerCapture(event.pointerId)) {
        node.releasePointerCapture(event.pointerId);
      }
    }

    const body = bodiesRef.current.find((candidate) => candidate.id === drag.id);
    if (body) {
      body.dragging = false;
      if (!drag.moved && !cancelled) {
        body.vy = Math.min(body.vy, -560);
        body.vx = (body.x < boundsRef.current.width / 2 ? 1 : -1) * 130;
        body.angularVelocity = 280;
        if (node) {
          node.dataset.hop = 'true';
          window.setTimeout(() => {
            if (node.isConnected) delete node.dataset.hop;
          }, 560);
        }
      } else if (cancelled) {
        body.vx = 0;
        body.vy = 0;
        body.angularVelocity = 0;
      }
    }

    dragRef.current = null;
  };

  const handleReset = () => {
    dragRef.current = null;
    pointerRef.current.active = false;
    for (const node of nodesRef.current.values()) {
      delete node.dataset.dragging;
      delete node.dataset.hop;
    }
    if (bodiesRef.current.length > 0) {
      resetBodiesToAnchors(bodiesRef.current);
      applyTransforms();
    } else {
      arrangeBodies();
    }
  };

  return (
    <div
      className={cn('ui-card overflow-hidden', className)}
      data-agent-playground={variant}
      data-agent-collider
    >
      <div className="flex flex-col gap-4 border-b border-border p-5 md:flex-row md:items-end md:justify-between md:p-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-foreground-muted">{t('eyebrow')}</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            {t('title')}
          </h2>
          <p id={hintId} className="mt-2 text-sm text-foreground-muted">
            {t('hint')}
          </p>
        </div>

        {ready && !reduced ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPaused((value) => !value)}
              aria-pressed={paused}
            >
              {paused ? <PlayIcon /> : <PauseIcon />}
              <span>{paused ? t('resume') : t('pause')}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <ResetIcon />
              <span>{t('reset')}</span>
            </Button>
          </div>
        ) : null}
      </div>

      <div
        ref={fieldRef}
        role="group"
        aria-label={t('regionLabel')}
        aria-describedby={hintId}
        onPointerMove={handleFieldPointerMove}
        onPointerLeave={handleFieldPointerLeave}
        className={cn(
          'relative overflow-hidden bg-surface',
          variant === 'compact' ? 'h-56 sm:h-60' : 'h-72 sm:h-80',
        )}
      >
        <div
          aria-hidden="true"
          className="bg-grid pointer-events-none absolute inset-0 opacity-35"
        />

        {iconIds.map((id, index) => (
          <div
            key={id}
            ref={(node) => {
              if (node) nodesRef.current.set(id, node);
              else nodesRef.current.delete(id);
            }}
            data-agent-sprite={id}
            className="agent-sprite"
            style={{
              width: size,
              height: size,
              transform: initialTransform(index, size, variant),
            }}
            onPointerDown={(event) => {
              const body = bodiesRef.current.find((candidate) => candidate.id === id);
              if (body) handlePointerDown(event, body);
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) => finishDrag(event)}
            onPointerCancel={(event) => finishDrag(event, true)}
          >
            <span className="agent-sprite__inner">
              <AgentIcon id={id} size={size} decorative />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PauseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M4 2.5v7M8 2.5v7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M4 2.5 9.5 6 4 9.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.5 5.5A3.75 3.75 0 1 1 3.7 8.8M2.5 2.75v2.75h2.75"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
