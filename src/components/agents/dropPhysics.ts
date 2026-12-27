/**
 * Física dos agentes que caem do hero e colidem com componentes da página.
 *
 * Corpos circulares em coordenadas de documento (relativas à camada de queda),
 * obstáculos retangulares axis-aligned (os cards/superfícies marcados com
 * `data-agent-collider`) e o chão do documento. A colisão círculo × retângulo
 * usa o ponto mais próximo; o corpo pode quicar na tampa, escorregar e cair
 * pela borda, e dorme depois de ficar apoiado e calmo por alguns instantes.
 * Cada corpo também pode atravessar alguns colisores (`skipCollisions`) antes
 * de finalmente pousar em um elemento mais abaixo. Os corpos colidem entre si
 * (círculo × círculo) e podem ser arrastados pelo ponteiro: o arrasto comum
 * respeita todas as colisões; puxando com força suficiente o ícone atravessa
 * colisores, e ao ser solto dentro de um deles volta para a tampa do colisor
 * atual.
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
  /** Obstáculos que o corpo ainda pode atravessar antes de pousar em um deles. */
  skipCollisions: number;
  /** Índice do obstáculo sendo atravessado agora (-1 quando não há). */
  ghostIndex: number;
  /** true enquanto o usuário arrasta o corpo com o ponteiro. */
  dragging: boolean;
  /** Centro-alvo do arrasto em coordenadas de documento. */
  dragX: number;
  dragY: number;
  /** true quando o arrasto acumulou força suficiente para atravessar colisores. */
  dragBreak: boolean;
};

export type DropObstacle = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type DropBounds = { width: number; height: number };

const MAX_STEP = 1 / 120;
const MAX_VX = 520;
const MAX_VY = 760;
const DRAG_STIFFNESS = 20;
const DRAG_MAX_SPEED = 1400;
/** Tensão (cursor longe do corpo) a partir da qual o arrasto "faz força" e atravessa colisores. */
const DRAG_BREAK_DISTANCE = 72;
const REST_SPEED = 34;
const BOUNCE_CUTOFF = 40;
const SLEEP_DELAY = 0.7;
const GRAVITY = 720;
const AIR_DAMPING = 0.22;
const BODY_RESTITUTION = 0.22;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** Deslocamento vertical (positivo para baixo) em queda livre, com o mesmo arrasto e teto da simulação. */
function verticalOffset(vy0: number, time: number) {
  const steps = Math.max(1, Math.ceil(time / MAX_STEP));
  const dt = time / steps;
  let vy = vy0;
  let offset = 0;

  for (let step = 0; step < steps; step += 1) {
    vy = clamp((vy + GRAVITY * dt) * Math.exp(-AIR_DAMPING * dt), -MAX_VY, MAX_VY);
    offset += vy * dt;
  }

  return offset;
}

/**
 * Calcula a velocidade inicial de um lançamento em arco de `from` até `target`.
 *
 * O tempo de voo é encontrado simulando a queda vertical com a mesma gravidade,
 * arrasto e teto de velocidade do passo físico; na horizontal, o arrasto é
 * compensado para o corpo chegar à coluna do alvo. O resultado é uma direção
 * natural (para cima e rumo ao alvo), não um empurrão lateral aleatório.
 */
export function solveDropLaunch(
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  launchUp: number,
): { vx: number; vy: number } {
  const vy = -Math.max(0, launchUp);
  const dy = Math.max(0, targetY - fromY);
  let low = 0;
  let high = 2;

  while (high < 32 && verticalOffset(vy, high) < dy) {
    low = high;
    high *= 2;
  }

  for (let iteration = 0; iteration < 24; iteration += 1) {
    const mid = (low + high) / 2;
    if (verticalOffset(vy, mid) < dy) low = mid;
    else high = mid;
  }

  const time = Math.max(0.6, (low + high) / 2);
  const damping = 1 - Math.exp(-AIR_DAMPING * time);
  const dx = targetX - fromX;
  const vx = damping > 0.05 ? (dx * AIR_DAMPING) / damping : dx / time;

  return { vx: clamp(vx, -MAX_VX, MAX_VX), vy };
}

/** Teste puro de sobreposição círculo × retângulo, usado ao atravessar colisores. */
function overlapsObstacle(body: DropBody, rect: DropObstacle) {
  const nearestX = clamp(body.x, rect.left, rect.right);
  const nearestY = clamp(body.y, rect.top, rect.bottom);
  const dx = body.x - nearestX;
  const dy = body.y - nearestY;
  return dx * dx + dy * dy < body.radius * body.radius;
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
 * Resolve um corpo contra o cenário: obstáculos (com o saldo de travessias) e
 * os limites do documento. Retorna `true` quando ele está apoiado.
 */
function resolveBodyAgainstScene(
  body: DropBody,
  bounds: DropBounds,
  obstacles: DropObstacle[],
  dt: number,
) {
  let supported = false;

  for (let index = 0; index < obstacles.length; index += 1) {
    const rect = obstacles[index];
    if (!rect) continue;

    if (body.ghostIndex === index) {
      // Atravessa o mesmo colisor até sair completamente dele.
      if (!overlapsObstacle(body, rect)) body.ghostIndex = -1;
      continue;
    }
    if (body.ghostIndex !== -1) continue;

    if (body.skipCollisions > 0 && overlapsObstacle(body, rect)) {
      body.skipCollisions -= 1;
      body.ghostIndex = index;
      continue;
    }

    if (resolveObstacle(body, rect, dt)) supported = true;
  }

  if (resolveBounds(body, bounds, dt)) supported = true;
  return supported;
}

/**
 * Devolve o corpo para cima do colisor que ele sobrepõe no momento da soltura.
 * Usado quando o usuário solta um ícone arrastado com força no meio de um card:
 * em vez de ficar preso dentro ou ser expulso pela lateral, ele volta para a
 * tampa do colisor atual. Retorna `true` quando havia um colisor.
 */
export function liftBodyToColliderTop(body: DropBody, obstacles: DropObstacle[]): boolean {
  let best: DropObstacle | null = null;
  let bestOverlap = 0;
  let bestTopDistance = Infinity;

  for (const rect of obstacles) {
    const nearestX = clamp(body.x, rect.left, rect.right);
    const nearestY = clamp(body.y, rect.top, rect.bottom);
    const dx = body.x - nearestX;
    const dy = body.y - nearestY;
    const distanceSq = dx * dx + dy * dy;
    if (distanceSq >= body.radius * body.radius) continue;

    const overlap = body.radius - Math.sqrt(distanceSq);
    const topDistance = Math.abs(body.y - (rect.top - body.radius));
    if (
      overlap > bestOverlap + 0.001 ||
      (Math.abs(overlap - bestOverlap) <= 0.001 && topDistance < bestTopDistance)
    ) {
      best = rect;
      bestOverlap = overlap;
      bestTopDistance = topDistance;
    }
  }

  if (!best) return false;

  const minX = best.left + body.radius;
  const maxX = Math.max(minX, best.right - body.radius);
  body.x = clamp(body.x, minX, maxX);
  body.y = best.top - body.radius;
  body.vx = 0;
  body.vy = 0;
  body.angularVelocity = 0;
  body.restTime = 0;
  body.asleep = false;
  body.ghostIndex = -1;
  return true;
}

/**
 * Colisão círculo × círculo entre dois ícones, com correção posicional e
 * impulso. Retorna quais corpos ficaram apoiados sobre o outro (para permitir
 * que pilhas de ícones também durmam).
 */
function resolveBodyPair(a: DropBody, b: DropBody) {
  if (a.asleep && b.asleep && !a.dragging && !b.dragging) return null;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDistance = a.radius + b.radius;
  const distanceSq = dx * dx + dy * dy;
  if (distanceSq >= minDistance * minDistance) return null;

  let nx: number;
  let ny: number;
  let distance: number;

  if (distanceSq > 0.000001) {
    distance = Math.sqrt(distanceSq);
    nx = dx / distance;
    ny = dy / distance;
  } else {
    // Centros exatamente coincidentes: separa em uma direção determinística.
    distance = 0;
    nx = a.id < b.id ? 1 : -1;
    ny = 0;
  }

  const overlap = minDistance - distance;
  const normalVelocity = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  // Contato fraco de um corpo acordado com um ícone dormindo não o acorda:
  // o dorminhoco vira apoio estático e só desperta com arrasto, impacto ou
  // sobreposição grande.
  const strongContact =
    a.dragging || b.dragging || overlap > 4 || normalVelocity < -REST_SPEED;
  const activeA = !a.asleep || a.dragging || strongContact;
  const activeB = !b.asleep || b.dragging || strongContact;
  if (!activeA && !activeB) return null;

  const weightA = activeA ? (a.dragging ? 0.2 : 1) : 0;
  const weightB = activeB ? (b.dragging ? 0.2 : 1) : 0;
  const totalWeight = weightA + weightB;
  if (totalWeight > 0) {
    a.x -= nx * overlap * (weightA / totalWeight);
    a.y -= ny * overlap * (weightA / totalWeight);
    b.x += nx * overlap * (weightB / totalWeight);
    b.y += ny * overlap * (weightB / totalWeight);
  }

  if (activeA && a.asleep) {
    a.asleep = false;
    a.restTime = 0;
  }
  if (activeB && b.asleep) {
    b.asleep = false;
    b.restTime = 0;
  }

  if (normalVelocity < 0) {
    const massA = a.radius * a.radius;
    const massB = b.radius * b.radius;
    const invMassA = activeA ? 1 / massA : 0;
    const invMassB = activeB ? 1 / massB : 0;
    const totalInvMass = invMassA + invMassB;

    if (totalInvMass > 0) {
      const impulse = (-(1 + BODY_RESTITUTION) * normalVelocity) / totalInvMass;
      a.vx -= impulse * invMassA * nx;
      a.vy -= impulse * invMassA * ny;
      b.vx += impulse * invMassB * nx;
      b.vy += impulse * invMassB * ny;
    }

    // Acomodação fraca não reinicia o relógio de repouso; impacto forte sim.
    if (-normalVelocity > REST_SPEED) {
      a.restTime = 0;
      b.restTime = 0;
    }
  }

  // Qualquer contato com componente vertical para cima já sustenta o corpo
  // (inclusive o encaixe entre dois ícones abaixo, típico de pilhas densas).
  return { aSupported: ny > 0.25, bSupported: ny < -0.25 };
}

/**
 * Avança a simulação. Retorna `true` enquanto houver pelo menos um corpo
 * acordado ou sendo arrastado; quando todos dormem, o chamador pode encerrar o
 * `rAF` — a camada fica no documento e continua rolando junto com a página sem
 * custo.
 */
export function stepDropBodies(
  bodies: DropBody[],
  bounds: DropBounds,
  obstacles: DropObstacle[],
  deltaSeconds: number,
): boolean {
  const total = clamp(deltaSeconds, 0, 0.05);
  if (total <= 0 || bounds.width <= 0 || bounds.height <= 0) {
    return bodies.some((body) => !body.asleep || body.dragging);
  }

  const steps = Math.max(1, Math.ceil(total / MAX_STEP));
  const dt = total / steps;

  for (let step = 0; step < steps; step += 1) {
    for (const body of bodies) {
      if (body.asleep && !body.dragging) continue;

      if (body.dragging) {
        // Arrasto: o corpo persegue o ponteiro sem gravidade, mas as colisões
        // continuam sendo resolvidas logo abaixo.
        const dx = body.dragX - body.x;
        const dy = body.dragY - body.y;
        const distance = Math.hypot(dx, dy);
        // Força = tensão entre o ponteiro e o corpo; ao saturar o arrasto, o
        // ícone quebra a colisão e atravessa o colisor até soltar.
        if (!body.dragBreak && distance >= DRAG_BREAK_DISTANCE) body.dragBreak = true;
        const speed = Math.min(DRAG_MAX_SPEED, distance * DRAG_STIFFNESS);
        if (distance > 0.001) {
          body.vx = (dx / distance) * speed;
          body.vy = (dy / distance) * speed;
        } else {
          body.vx = 0;
          body.vy = 0;
        }
        body.angularVelocity *= Math.exp(-8 * dt);
      } else {
        body.vy += GRAVITY * dt;
        const airDamp = Math.exp(-AIR_DAMPING * dt);
        body.vx *= airDamp;
        body.vy *= airDamp;
        body.vx = clamp(body.vx, -MAX_VX, MAX_VX);
        body.vy = clamp(body.vy, -MAX_VY, MAX_VY);
      }

      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.rotation += body.angularVelocity * dt;
    }

    // Várias passadas: separa os ícones entre si e acomoda todos contra os
    // colisores e limites do documento; pilhas densas precisam de mais de uma.
    const supported = new Array<boolean>(bodies.length).fill(false);
    for (let iteration = 0; iteration < 4; iteration += 1) {
      for (let i = 0; i < bodies.length; i += 1) {
        const a = bodies[i];
        if (!a) continue;
        for (let j = i + 1; j < bodies.length; j += 1) {
          const b = bodies[j];
          if (!b) continue;
          const contact = resolveBodyPair(a, b);
          if (!contact) continue;
          if (contact.aSupported) supported[i] = true;
          if (contact.bSupported) supported[j] = true;
        }
      }

      for (let index = 0; index < bodies.length; index += 1) {
        const body = bodies[index];
        if (!body || (body.asleep && !body.dragging)) continue;
        // Arrasto com força: atravessa colisores, mas ainda respeita os limites
        // do documento e a colisão com os outros ícones.
        const againstScene =
          body.dragging && body.dragBreak
            ? resolveBounds(body, bounds, dt)
            : resolveBodyAgainstScene(body, bounds, obstacles, dt);
        if (againstScene) supported[index] = true;
      }
    }

    for (let index = 0; index < bodies.length; index += 1) {
      const body = bodies[index];
      if (!body || body.dragging || body.asleep) continue;

      const calm = Math.hypot(body.vx, body.vy);
      // Quase parado também conta como repouso: corpos encaixados em pilhas
      // densas podem não tocar o chão nem um apoio com normal vertical.
      const resting = supported[index] || calm < REST_SPEED * 0.5;
      if (resting && calm < REST_SPEED) {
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

  return bodies.some((body) => !body.asleep || body.dragging);
}
