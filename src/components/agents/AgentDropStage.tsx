'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AgentIconId } from '@/lib/agentIcons';
import { AgentIcon } from './AgentIcon';
import {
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

/**
 * Palco da queda dos agentes do hero.
 *
 * Envolve o conteúdo da home, coleta os componentes marcados com
 * `data-agent-collider` e mantém uma camada absoluta (coordenadas de
 * documento) onde os corpos caem, quicam e dormem. Fica `aria-hidden` e
 * `pointer-events-none`; a página continua rolando por baixo sem custo quando
 * todos os corpos já dormiram.
 */
export function AgentDropStage({ children }: { children: ReactNode }) {
  const { reduced } = useAgentMotion();
  const [sprites, setSprites] = useState<DropSprite[]>([]);
  const layerRef = useRef<HTMLDivElement>(null);
  const bodiesRef = useRef<DropBody[]>([]);
  const nodesRef = useRef(new Map<string, HTMLDivElement>());
  const obstaclesRef = useRef<DropObstacle[]>([]);
  const boundsRef = useRef<DropBounds>({ width: 0, height: 0 });
  const releasedRef = useRef(false);

  const collectObstacles = useCallback((layer: HTMLDivElement): DropObstacle[] => {
    const scope = layer.parentElement;
    if (!scope) return [];

    const layerRect = layer.getBoundingClientRect();
    const width = layer.clientWidth || window.innerWidth;
    const height = layer.clientHeight || document.documentElement.scrollHeight;
    const obstacles: DropObstacle[] = [];

    for (const element of scope.querySelectorAll<HTMLElement>('[data-agent-collider]')) {
      if (element.closest('[data-agent-drop-layer]')) continue;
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

      boundsRef.current = { width, height };
      obstaclesRef.current = collectObstacles(layer);

      const bodies: DropBody[] = specs.map((spec, index) => {
        const radius = spec.size / 2;
        const base = BASE_RESTITUTION[index % BASE_RESTITUTION.length] ?? 0.52;
        const restitution = Math.min(0.86, Math.max(0.22, base + (Math.random() - 0.5) * 0.1));
        const direction = Math.random() < 0.5 ? -1 : 1;
        const centerX = spec.x - layerRect.left;
        const centerY = spec.y - layerRect.top;

        return {
          id: spec.id,
          size: spec.size,
          radius,
          x: Math.min(Math.max(centerX, radius + 4), maxX - radius),
          y: Math.max(radius + 4, centerY),
          vx: direction * (90 + Math.random() * 220),
          vy: -130 + Math.random() * 170,
          rotation: (Math.random() - 0.5) * 18,
          angularVelocity: direction * (90 + Math.random() * 170),
          restitution,
          restTime: 0,
          asleep: false,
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
    [collectObstacles],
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
      if (!bodies.some((body) => !body.asleep)) {
        apply();
        return;
      }
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const onResize = () => {
      refreshScene(layer);
      for (const body of bodies) {
        body.asleep = false;
        body.restTime = 0;
      }
      start();
    };

    start();
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [reduced, refreshScene, sprites]);

  return (
    <AgentDropContext.Provider value={contextValue}>
      {children}
      <div
        ref={layerRef}
        aria-hidden="true"
        data-agent-drop-layer
        className="pointer-events-none absolute inset-0 z-20 overflow-visible"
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
