/**
 * Física 2D mínima para o playground dos agentes.
 *
 * Corpos circulares em coordenadas de pixel relativas ao campo; a integração
 * usa passos fixos (no máximo 1/60 s) para colisões estáveis mesmo com quedas
 * de frame. Nada aqui toca no DOM — o componente escreve os transforms.
 */

export type PhysicsBody = {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  anchorX: number;
  anchorY: number;
  rotation: number;
  angularVelocity: number;
  dragging: boolean;
};

export type PhysicsBounds = { width: number; height: number };

export type PointerForce = {
  x: number;
  y: number;
  radius: number;
  strength: number;
};

export type StepOptions = {
  /** Aceleração da gravidade em px/s². */
  gravity: number;
  /** Amortecimento viscoso por segundo (ex.: 0.4). */
  damping: number;
  /** Coeficiente de restituição em paredes e colisões (0–1). */
  restitution: number;
  /** Atrito horizontal no chão, por segundo. */
  floorFriction: number;
  pointer?: PointerForce | null;
};

const MAX_STEP = 1 / 60;
const MAX_SPEED = 1800;
const REST_SPEED = 22;

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function clampBodyToBounds(body: PhysicsBody, bounds: PhysicsBounds) {
  const maxX = Math.max(body.radius, bounds.width - body.radius);
  const maxY = Math.max(body.radius, bounds.height - body.radius);
  body.x = clamp(body.x, body.radius, maxX);
  body.y = clamp(body.y, body.radius, maxY);
}

/**
 * Distribui os corpos em linhas centralizadas, com âncoras dentro dos limites.
 * As posições são determinísticas (sem `Math.random`), então SSR e cliente
 * desenham o mesmo estado inicial.
 */
export function layoutBodies(
  ids: readonly string[],
  bounds: PhysicsBounds,
  radius: number,
): PhysicsBody[] {
  if (ids.length === 0) return [];

  const width = Math.max(bounds.width, radius * 2);
  const height = Math.max(bounds.height, radius * 2);
  const innerWidth = Math.max(width - radius * 2, 1);
  const innerHeight = Math.max(height - radius * 2, 1);
  const columns = Math.max(2, Math.min(ids.length, Math.floor(width / (radius * 2.6))));
  const rows = Math.ceil(ids.length / columns);

  const bodies: PhysicsBody[] = [];

  for (let row = 0; row < rows; row += 1) {
    const start = row * columns;
    const count = row === rows - 1 ? ids.length - start : Math.min(columns, ids.length - start);
    const y =
      rows === 1
        ? height / 2
        : radius + innerHeight * (0.18 + 0.64 * (row / (rows - 1)));

    for (let column = 0; column < count; column += 1) {
      const id = ids[start + column];
      if (!id) continue;
      const x =
        count === 1
          ? width / 2
          : radius + innerWidth * (0.08 + 0.84 * (column / (count - 1)));
      bodies.push({
        id,
        x,
        y,
        vx: 0,
        vy: 0,
        radius,
        anchorX: x,
        anchorY: y,
        rotation: 0,
        angularVelocity: 0,
        dragging: false,
      });
    }
  }

  return bodies;
}

export function createBodies(
  ids: readonly string[],
  bounds: PhysicsBounds,
  radius: number,
): PhysicsBody[] {
  return layoutBodies(ids, bounds, radius);
}

/** Atualiza as âncoras (ex.: após um resize) sem teleportar os corpos. */
export function syncAnchors(
  bodies: PhysicsBody[],
  ids: readonly string[],
  bounds: PhysicsBounds,
  radius: number,
) {
  const layout = layoutBodies(ids, bounds, radius);
  const byId = new Map(layout.map((body) => [body.id, body]));
  for (const body of bodies) {
    const anchor = byId.get(body.id);
    if (anchor) {
      body.anchorX = anchor.anchorX;
      body.anchorY = anchor.anchorY;
    }
    body.radius = radius;
    clampBodyToBounds(body, bounds);
  }
}

export function resetBodiesToAnchors(bodies: PhysicsBody[]) {
  for (const body of bodies) {
    body.x = body.anchorX;
    body.y = body.anchorY;
    body.vx = 0;
    body.vy = 0;
    body.rotation = 0;
    body.angularVelocity = 0;
    body.dragging = false;
  }
}

function resolveWalls(
  body: PhysicsBody,
  bounds: PhysicsBounds,
  restitution: number,
  floorDamp: number,
) {
  const { radius } = body;

  if (body.x - radius < 0) {
    body.x = radius;
    if (body.vx < 0) body.vx = -body.vx * restitution;
    body.angularVelocity *= 0.82;
  } else if (body.x + radius > bounds.width) {
    body.x = Math.max(radius, bounds.width - radius);
    if (body.vx > 0) body.vx = -body.vx * restitution;
    body.angularVelocity *= 0.82;
  }

  if (body.y - radius < 0) {
    body.y = radius;
    if (body.vy < 0) body.vy = -body.vy * restitution;
  } else if (body.y + radius > bounds.height) {
    body.y = Math.max(radius, bounds.height - radius);
    if (body.vy > 0) {
      body.vy = body.vy < REST_SPEED ? 0 : -body.vy * restitution;
      body.vx *= floorDamp;
      body.angularVelocity *= floorDamp;
      if (Math.abs(body.vx) < 4) body.vx = 0;
    }
  }
}

function resolvePairs(bodies: PhysicsBody[], restitution: number) {
  for (let i = 0; i < bodies.length; i += 1) {
    const a = bodies[i];
    if (!a) continue;

    for (let j = i + 1; j < bodies.length; j += 1) {
      const b = bodies[j];
      if (!b) continue;

      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const minDistance = a.radius + b.radius;
      let distance = Math.hypot(dx, dy);

      if (distance >= minDistance) continue;

      if (distance < 0.0001) {
        // Dois corpos exatamente sobrepostos: usa uma normal determinística.
        const angle = ((i + 1) * 1.7 + (j + 1) * 0.9) % (Math.PI * 2);
        dx = Math.cos(angle);
        dy = Math.sin(angle);
        distance = 1;
      }

      const nx = dx / distance;
      const ny = dy / distance;
      const overlap = minDistance - distance;
      const invMassA = a.dragging ? 0 : 1 / (a.radius * a.radius);
      const invMassB = b.dragging ? 0 : 1 / (b.radius * b.radius);
      const invSum = invMassA + invMassB;
      if (invSum === 0) continue;

      const correction = overlap / invSum;
      a.x -= nx * correction * invMassA;
      a.y -= ny * correction * invMassA;
      b.x += nx * correction * invMassB;
      b.y += ny * correction * invMassB;

      const relativeNormalVelocity =
        (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;

      if (relativeNormalVelocity < 0) {
        const impulse = (-(1 + restitution) * relativeNormalVelocity) / invSum;
        a.vx -= impulse * nx * invMassA;
        a.vy -= impulse * ny * invMassA;
        b.vx += impulse * nx * invMassB;
        b.vy += impulse * ny * invMassB;

        const spin = impulse * 0.0007;
        a.angularVelocity -= spin;
        b.angularVelocity += spin;
      }
    }
  }
}

function substep(
  bodies: PhysicsBody[],
  bounds: PhysicsBounds,
  dt: number,
  options: StepOptions,
) {
  const { gravity, damping, restitution, floorFriction, pointer } = options;
  const damp = Math.exp(-damping * dt);
  const floorDamp = Math.exp(-floorFriction * dt);

  for (const body of bodies) {
    if (body.dragging) continue;

    body.vy += gravity * dt;

    if (pointer) {
      const dx = body.x - pointer.x;
      const dy = body.y - pointer.y;
      const reach = pointer.radius + body.radius;
      const distanceSq = dx * dx + dy * dy;

      if (distanceSq > 0.0001 && distanceSq < reach * reach) {
        const distance = Math.sqrt(distanceSq);
        const push = (1 - distance / reach) * pointer.strength * dt;
        body.vx += (dx / distance) * push;
        body.vy += (dy / distance) * push;
      }
    }

    body.vx *= damp;
    body.vy *= damp;
    body.angularVelocity *= damp;

    const speed = Math.hypot(body.vx, body.vy);
    if (speed > MAX_SPEED) {
      const factor = MAX_SPEED / speed;
      body.vx *= factor;
      body.vy *= factor;
    }

    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.rotation += body.angularVelocity * dt;

    resolveWalls(body, bounds, restitution, floorDamp);
  }

  resolvePairs(bodies, restitution);

  for (const body of bodies) clampBodyToBounds(body, bounds);
}

/** Avança a simulação em `deltaSeconds` (limitado a 50 ms por chamada). */
export function stepBodies(
  bodies: PhysicsBody[],
  bounds: PhysicsBounds,
  deltaSeconds: number,
  options: StepOptions,
) {
  const total = clamp(deltaSeconds, 0, 0.05);
  if (total <= 0 || bounds.width <= 0 || bounds.height <= 0) return;

  const steps = Math.max(1, Math.ceil(total / MAX_STEP));
  const dt = total / steps;

  for (let step = 0; step < steps; step += 1) {
    substep(bodies, bounds, dt, options);
  }
}
