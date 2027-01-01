'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { AgentIconId } from '@/lib/agentIcons';
import { AgentIcon } from './AgentIcon';
import {
  liftBodyToColliderTop,
  solveDropLaunch,
  stepDropBodies,
  type DropBody,
  type DropBounds,
  type DropObstacle,
} from './dropPhysics';
import { useAgentMotion } from './useAgentMotion';

export type HeroDropSpec = {
  id: AgentIconId;
  size: number;
  /** Centro do ícone em coordenadas de viewport no momento da soltura. */
  x: number;
  y: number;
};

type AgentDropContextValue = {
  releaseAgents: (specs: HeroDropSpec[]) => void;
};

const AgentDropContext = createContext<AgentDropContextValue | null>(null);

export function useAgentDropStage() {
  return useContext(AgentDropContext);
}

type DropSprite = {
  id: AgentIconId;
  size: number;
  x: number;
  y: number;
  rotation: number;
};

const OBSTACLE_REFRESH = 0.4;
const BASE_RESTITUTION = [0.28, 0.44, 0.62, 0.34, 0.52, 0.7, 0.4, 0.56];
const TARGET_CENTER_MIN = 0.25;
const TARGET_CENTER_MAX = 0.75;

/**
 * Sorteia um ponto de pouso na faixa central da página, entre os elementos
 * abaixo do hero. O alvo fica sempre mais para o meio do site do que a borda
 * de onde o agente saiu, evitando lançamentos laterais artificiais.
 */
function pickDropTarget(
  startY: number,
  bounds: DropBounds,
  obstacles: DropObstacle[],
  radius: number,
): { x: number; y: number } {
  const centerLeft = bounds.width * TARGET_CENTER_MIN;
  const centerRight = bounds.width * TARGET_CENTER_MAX;
  const minTop = startY + Math.max(480, bounds.height * 0.12);
  const maxTop = Math.min(bounds.height - radius - 120, bounds.height * 0.84);
  const candidates: { xMin: number; xMax: number; y: number }[] = [];

  for (const rect of obstacles) {
    const xMin = Math.max(rect.left + radius, centerLeft);
    const xMax = Math.min(rect.right - radius, centerRight);
    const top = rect.top - radius;
    if (xMax <= xMin + 4 || top < minTop || top > maxTop) continue;
    candidates.push({ xMin, xMax, y: top });
  }

  const picked =
    candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : null;

  if (picked) {
    return {
      x: picked.xMin + Math.random() * (picked.xMax - picked.xMin),
      y: picked.y,
    };
  }

  const fallbackMinY = Math.min(maxTop, Math.max(minTop, bounds.height * 0.28));
  const fallbackMaxY = Math.max(fallbackMinY, Math.min(maxTop, bounds.height * 0.62));
  return {
    x: centerLeft + Math.random() * (centerRight - centerLeft),
    y: fallbackMinY + Math.random() * (fallbackMaxY - fallbackMinY),
  };
}

/**
 * Palco da queda dos agentes do hero.
 *
 * Envolve o conteúdo da home, coleta os componentes marcados com
 * `data-agent-collider` e mantém uma camada absoluta (coordenadas de
 * documento) onde os corpos caem, quicam e dormem. Cada agente é lançado rumo
 * a um alvo aleatório na faixa central da página e pode atravessar de um a dois
 * colisores antes de pousar em um elemento mais abaixo. Depois de soltos, os
 * ícones podem ser arrastados com o ponteiro: o corpo segue o cursor e respeita
 * colisores e outros ícones; puxando com força ele atravessa colisores, e ao
 * ser solto dentro de um deles volta para a tampa do colisor atual. A camada
 * fica `aria-hidden`; a página continua rolando por baixo sem custo quando
 * todos os corpos já dormiram.
 */
export function AgentDropStage({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  const { reduced } = useAgentMotion();
  const [sprites, setSprites] = useState<DropSprite[]>([]);
  const layerRef = useRef<HTMLDivElement>(null);
  const bodiesRef = useRef<DropBody[]>([]);
  const nodesRef = useRef(new Map<string, HTMLDivElement>());
  const obstaclesRef = useRef<DropObstacle[]>([]);
  const boundsRef = useRef<DropBounds>({ width: 0, height: 0 });
  const releasedRef = useRef(false);
  const wakeRef = useRef<() => void>(() => {});
  const dragRef = useRef<{
    pointerId: number;
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const collectObstacles = useCallback((layer: HTMLDivElement): DropObstacle[] => {
    const scope = layer.parentElement;
    if (!scope) return [];

    const layerRect = layer.getBoundingClientRect();
    const width = layer.clientWidth || window.innerWidth;
    const height = layer.clientHeight || document.documentElement.scrollHeight;
    const obstacles: DropObstacle[] = [];

    for (const element of scope.querySelectorAll<HTMLElement>('[data-agent-collider]')) {
      if (element.closest('[data-agent-drop-layer]')) continue;
      // Mantém só o colisor mais interno: uma grade com cards não vira um bloco
      // único que engoliria todos os cards quando o agente a atravessa.
      if (element.querySelector('[data-agent-collider]')) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 24) continue;

      const left = rect.left - layerRect.left;
      const top = rect.top - layerRect.top;
      const right = rect.right - layerRect.left;
      const bottom = rect.bottom - layerRect.top;

      if (right <= 0 || left >= width || bottom <= 0 || top >= height) continue;
      obstacles.push({ left, top, right, bottom });
    }

    return obstacles;
  }, []);

  const refreshScene = useCallback(
    (layer: HTMLDivElement) => {
      boundsRef.current = {
        width: layer.clientWidth || window.innerWidth,
        height: layer.clientHeight || document.documentElement.scrollHeight,
      };
      obstaclesRef.current = collectObstacles(layer);
    },
    [collectObstacles],
  );

  const releaseAgents = useCallback(
    (specs: HeroDropSpec[]) => {
      const layer = layerRef.current;
      if (!layer || specs.length === 0 || releasedRef.current) return;

      const layerRect = layer.getBoundingClientRect();
      const width = layer.clientWidth || window.innerWidth;
      const height = layer.clientHeight || document.documentElement.scrollHeight;
      const maxX = Math.max(24, width - 24);

      const bounds = { width, height };
      boundsRef.current = bounds;
      const sceneObstacles = collectObstacles(layer);
      obstaclesRef.current = sceneObstacles;

      const bodies: DropBody[] = specs.map((spec, index) => {
        const radius = spec.size / 2;
        const base = BASE_RESTITUTION[index % BASE_RESTITUTION.length] ?? 0.52;
        const restitution = Math.min(0.86, Math.max(0.22, base + (Math.random() - 0.5) * 0.1));
        const centerX = spec.x - layerRect.left;
        const centerY = spec.y - layerRect.top;
        const startX = Math.min(Math.max(centerX, radius + 4), maxX - radius);
        const startY = Math.max(radius + 4, centerY);
        const target = pickDropTarget(startY, bounds, sceneObstacles, radius);
        const launch = solveDropLaunch(
          startX,
          startY,
          target.x,
          target.y,
          90 + Math.random() * 220,
        );
        const spinDirection = launch.vx >= 0 ? 1 : -1;

        return {
          id: spec.id,
          size: spec.size,
          radius,
          x: startX,
          y: startY,
          vx: launch.vx,
          vy: launch.vy,
          rotation: (Math.random() - 0.5) * 18,
          angularVelocity: spinDirection * (90 + Math.random() * 170),
          restitution,
          restTime: 0,
          asleep: false,
          // No download só há dois níveis de apoio. Alterne entre o painel e os guias.
          skipCollisions: compact ? index % 2 : 1 + Math.floor(Math.random() * 2),
          ghostIndex: -1,
          dragging: false,
          dragX: startX,
          dragY: startY,
          dragBreak: false,
        };
      });

      bodiesRef.current = bodies;
      releasedRef.current = true;
      setSprites(
        bodies.map((body) => ({
          id: body.id as AgentIconId,
          size: body.size,
          x: body.x,
          y: body.y,
          rotation: body.rotation,
        })),
      );
    },
    [collectObstacles, compact],
  );

  const contextValue = useMemo(() => ({ releaseAgents }), [releaseAgents]);

  useEffect(() => {
    if (sprites.length === 0) return;
    const layer = layerRef.current;
    if (!layer) return;

    const bodies = bodiesRef.current;

    const apply = () => {
      for (const body of bodies) {
        const node = nodesRef.current.get(body.id);
        if (!node) continue;
        const half = body.size / 2;
        node.style.transform = `translate3d(${(body.x - half).toFixed(2)}px, ${(body.y - half).toFixed(2)}px, 0) rotate(${body.rotation.toFixed(2)}deg)`;
      }
    };

    apply();
    if (reduced) return;

    let raf = 0;
    let running = false;
    let last = performance.now();
    let obstacleAge = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      obstacleAge += dt;

      if (obstacleAge >= OBSTACLE_REFRESH) {
        obstacleAge = 0;
        refreshScene(layer);
      }

      const awake = stepDropBodies(bodies, boundsRef.current, obstaclesRef.current, dt);
      apply();

      if (awake) {
        raf = requestAnimationFrame(frame);
      } else {
        running = false;
      }
    };

    const start = () => {
      if (running) return;
      if (!bodies.some((body) => !body.asleep || body.dragging)) {
        apply();
        return;
      }
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    wakeRef.current = start;

    const onResize = () => {
      const previous = obstaclesRef.current;
      refreshScene(layer);
      for (const body of bodies) {
        // Uma seção expansível pode deslocar o apoio mesmo sem resize da janela.
        // Acompanhe o deslocamento antes de reativar a gravidade.
        if (body.asleep) {
          const index = previous.findIndex(
            (rect) =>
              body.x >= rect.left &&
              body.x <= rect.right &&
              Math.abs(body.y + body.radius - rect.top) < 2,
          );
          const before = previous[index];
          const after = obstaclesRef.current[index];
          if (before && after) body.y += after.top - before.top;
        }
        body.asleep = false;
        body.restTime = 0;
        body.ghostIndex = -1;
      }
      start();
    };

    start();
    const observer = new ResizeObserver(onResize);
    observer.observe(layer);

    return () => {
      cancelAnimationFrame(raf);
      wakeRef.current = () => {};
      observer.disconnect();
    };
  }, [reduced, refreshScene, sprites]);

  const spritePoint = (clientX: number, clientY: number) => {
    const layer = layerRef.current;
    if (!layer) return null;
    const rect = layer.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const onSpritePointerDown = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    if (reduced) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const layer = layerRef.current;
    const body = bodiesRef.current.find((entry) => entry.id === id);
    const point = spritePoint(event.clientX, event.clientY);
    if (!layer || !body || !point) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = 'true';

    refreshScene(layer);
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
    const point = spritePoint(event.clientX, event.clientY);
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

      const layer = layerRef.current;
      if (layer) refreshScene(layer);

      // Solto no meio de um card: volta para cima do colisor atual.
      if (!liftBodyToColliderTop(body, obstaclesRef.current)) {
        if (cancelled) {
          body.vx = 0;
          body.vy = 0;
        } else {
          body.vx = Math.max(-420, Math.min(420, body.vx * 0.35));
          body.vy = Math.max(-420, Math.min(420, body.vy * 0.35));
        }
      }
    }
    wakeRef.current();
  };

  return (
    <AgentDropContext.Provider value={contextValue}>
      {children}
      <div
        ref={layerRef}
        aria-hidden="true"
        data-agent-drop-layer
        className="pointer-events-none absolute inset-0 z-20 overflow-clip max-lg:hidden"
      >
        {sprites.map((sprite) => {
          const half = sprite.size / 2;
          return (
            <div
              key={sprite.id}
              ref={(node) => {
                if (node) nodesRef.current.set(sprite.id, node);
                else nodesRef.current.delete(sprite.id);
              }}
              data-agent-drop={sprite.id}
              className="agent-drop-sprite"
              onPointerDown={(event) => onSpritePointerDown(event, sprite.id)}
              onPointerMove={onSpritePointerMove}
              onPointerUp={(event) => onSpritePointerEnd(event)}
              onPointerCancel={(event) => onSpritePointerEnd(event, true)}
              style={{
                width: sprite.size,
                height: sprite.size,
                transform: `translate3d(${(sprite.x - half).toFixed(2)}px, ${(sprite.y - half).toFixed(2)}px, 0) rotate(${sprite.rotation.toFixed(2)}deg)`,
              }}
            >
              <span className="agent-drop-sprite__inner">
                <AgentIcon id={sprite.id} size={sprite.size} decorative />
              </span>
            </div>
          );
        })}
      </div>
    </AgentDropContext.Provider>
  );
}
