/**
 * Catálogo dos ícones pixel-art dos agentes.
 *
 * Os SVGs vivem em `public/agents/` e são sincronizados de `Assets/` por
 * `scripts/sync-agent-icons.mjs`. Aqui ficam só identificadores e caminhos —
 * as cores pertencem à arte original e não são duplicadas em TS.
 */

export const agentIconIds = [
  'assistant',
  'researcher',
  'engineer',
  'reviewer',
  'writer',
  'ops',
  'analyst',
  'support',
  'designer',
  'translator',
  'guardian',
  'mentor',
  'planner',
  'coder',
  'scout',
  'companion',
] as const;

export type AgentIconId = (typeof agentIconIds)[number];

/** Primeiros oito: avatares dos templates de agente do app. */
export const TEAM_ICONS = agentIconIds.slice(0, 8) as readonly AgentIconId[];

/** Outros oito: variações extras que completam a equipe. */
export const EXTRA_ICONS = agentIconIds.slice(8) as readonly AgentIconId[];

/** Ícones do playground completo (8 do time + 4 extras). */
export const PLAYGROUND_ICONS: readonly AgentIconId[] = [
  ...TEAM_ICONS,
  'designer',
  'guardian',
  'planner',
  'coder',
];

/**
 * Tamanhos recomendados: múltiplos de 12px preservam a grade 12×12 do sprite
 * (cada célula continua com um número inteiro de pixels).
 */
export const AGENT_ICON_SIZES = [24, 36, 48, 60, 72, 96] as const;

export function agentIconSrc(id: AgentIconId) {
  return `/agents/${id}.svg`;
}
