/**
 * Física dos agentes que caem do hero e colidem com componentes da página.
 *
 * Corpos circulares em coordenadas de documento (relativas à camada de queda),
 * obstáculos retangulares axis-aligned (os cards/superfícies marcados com
 * `data-agent-collider`) e o chão do documento. A colisão círculo × retângulo
 * usa o ponto mais próximo; o corpo pode quicar na tampa, escorregar e cair
 * pela borda, e dorme depois de ficar apoiado e calmo por alguns instantes.
 */

export type DropBody = {
  id: string;
  size: number;
  radius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  angularVelocity: number;
  restitution: number;
  restTime: number;
  asleep: boolean;
};

export type DropObstacle = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type DropBounds = { width: number; height: number };

const MAX_STEP = 1 / 120;
const MAX_SPEED = 1500;
const REST_SPEED = 42;
const BOUNCE_CUTOFF = 48;
const SLEEP_DELAY = 0.55;
const GRAVITY = 1450;
const AIR_DAMPING = 0.22;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/**
 * Resolve a colisão de um corpo com um retângulo. Retorna `true` quando o
 * corpo está apoiado na tampa do retângulo (normal para cima), o que permite
 * acumular o tempo de repouso.
 */
function resolveObstacle(body: DropBody, rect: DropObstacle, dt: number) {
  const { radius } = body;
  const nearestX = clamp(body.x, rect.left, rect.right);
  const nearestY = clamp(body.y, rect.top, rect.bottom);
  const dx = body.x - nearestX;
  const dy = body.y - nearestY;
  const distanceSq = dx * dx + dy * dy;

  if (distanceSq >= radius * radius) return false;

  let nx: number;
  let ny: number;

  if (distanceSq > 0.0001) {
    const distance = Math.sqrt(distanceSq);
    nx = dx / distance;
    ny = dy / distance;
    body.x = nearestX + nx * radius;
    body.y = nearestY + ny * radius;
  } else {
    // Centro dentro do retângulo: empurra pela face mais próxima.
    const toLeft = body.x - rect.left;
    const toRight = rect.right - body.x;
    const toTop = body.y - rect.top;
    const toBottom = rect.bottom - body.y;
    const nearest = Math.min(toLeft, toRight, toTop, toBottom);

    if (nearest === toLeft) {
      nx = -1;
      ny = 0;
      body.x = rect.left - radius;
    } else if (nearest === toRight) {
      nx = 1;
      ny = 0;
      body.x = rect.right + radius;
    } else if (nearest === toTop) {
      nx = 0;
      ny = -1;
      body.y = rect.top - radius;
    } else {
      nx = 0;
      ny = 1;
      body.y = rect.bottom + radius;
    }
  }

  const tangentX = -ny;
  const tangentY = nx;
  const normalVelocity = body.vx * nx + body.vy * ny;
  let tangentVelocity = body.vx * tangentX + body.vy * tangentY;
  const topSurface = ny < -0.55;

  if (normalVelocity < 0) {
    const bounced = -normalVelocity * body.restitution;
    const nextNormalVelocity = bounced > BOUNCE_CUTOFF ? bounced : 0;
    const friction = Math.exp(-(topSurface ? 3.6 : 1.2) * dt);

    tangentVelocity *= friction;
    body.vx = nx * nextNormalVelocity + tangentX * tangentVelocity;
    body.vy = ny * nextNormalVelocity + tangentY * tangentVelocity;
    body.angularVelocity =
      body.angularVelocity * Math.exp(-(topSurface ? 9 : 1.5) * dt) +
      tangentVelocity * 0.0015;

    return topSurface;
  }

  if (topSurface) {
    tangentVelocity *= Math.exp(-4.5 * dt);
    body.vx = tangentX * tangentVelocity;
    body.vy = tangentY * tangentVelocity;
    body.angularVelocity *= Math.exp(-9 * dt);
    return true;
  }

  return false;
}

/** Paredes laterais, topo e chão do documento. */
function resolveBounds(body: DropBody, bounds: DropBounds, dt: number) {
  const { radius } = body;
  const maxX = Math.max(radius, bounds.width - radius);
  const maxY = Math.max(radius, bounds.height - radius);
  let supported = false;

  if (body.x < radius) {
    body.x = radius;
    if (body.vx < 0) {
      const bounced = -body.vx * body.restitution;
      body.vx = bounced > BOUNCE_CUTOFF ? bounced : 0;
    }
    body.angularVelocity *= Math.exp(-4 * dt);
  } else if (body.x > maxX) {
    body.x = maxX;
    if (body.vx > 0) {
      const bounced = body.vx * body.restitution;
      body.vx = bounced > BOUNCE_CUTOFF ? -bounced : 0;
    }
    body.angularVelocity *= Math.exp(-4 * dt);
  }

  if (body.y < radius) {
    body.y = radius;
    if (body.vy < 0) {
      const bounced = -body.vy * body.restitution;
      body.vy = bounced > BOUNCE_CUTOFF ? bounced : 0;
    }
  }

  if (body.y > maxY) {
    body.y = maxY;
    if (body.vy > 0) {
      const bounced = body.vy * body.restitution * 0.85;
      body.vy = bounced > BOUNCE_CUTOFF ? -bounced : 0;
    }
    body.vx *= Math.exp(-5 * dt);
    body.angularVelocity *= Math.exp(-9 * dt);
    if (Math.abs(body.vx) < 2) body.vx = 0;
    supported = true;
  }

  return supported;
}

/**
 * Avança a simulação. Retorna `true` enquanto houver pelo menos um corpo
 * acordado; quando todos dormem, o chamador pode encerrar o `rAF` — a camada
 * fica no documento e continua rolando junto com a página sem custo.
 */
export function stepDropBodies(
  bodies: DropBody[],
  bounds: DropBounds,
  obstacles: DropObstacle[],
  deltaSeconds: number,
): boolean {
  const total = clamp(deltaSeconds, 0, 0.05);
  if (total <= 0 || bounds.width <= 0 || bounds.height <= 0) {
    return bodies.some((body) => !body.asleep);
  }

  const steps = Math.max(1, Math.ceil(total / MAX_STEP));
  const dt = total / steps;

  for (let step = 0; step < steps; step += 1) {
    for (const body of bodies) {
      if (body.asleep) continue;

      body.vy += GRAVITY * dt;
      const airDamp = Math.exp(-AIR_DAMPING * dt);
      body.vx *= airDamp;
      body.vy *= airDamp;

      const speed = Math.hypot(body.vx, body.vy);
      if (speed > MAX_SPEED) {
        const factor = MAX_SPEED / speed;
        body.vx *= factor;
        body.vy *= factor;
      }

      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.rotation += body.angularVelocity * dt;

      let supported = false;
      for (const rect of obstacles) {
        if (resolveObstacle(body, rect, dt)) supported = true;
      }
      if (resolveBounds(body, bounds, dt)) supported = true;

      const calm = Math.hypot(body.vx, body.vy);
      if (supported && calm < REST_SPEED) {
        body.restTime += dt;
        if (body.restTime >= SLEEP_DELAY) {
          body.asleep = true;
          body.vx = 0;
          body.vy = 0;
          body.angularVelocity = 0;
        }
      } else {
        body.restTime = 0;
      }
    }
  }

  return bodies.some((body) => !body.asleep);
}
