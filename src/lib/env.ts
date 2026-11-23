/**
 * Leitura de variáveis de ambiente.
 *
 * O site é publicado sem nenhuma variável obrigatória: cada recurso opcional
 * (SSO, conta, respostas com IA) pergunta primeiro se a configuração existe e
 * degrada sozinho quando não existe. Este módulo centraliza a normalização para
 * que `''`, `'undefined'` e espaços em branco contem como "não configurado" —
 * é o que acontece de verdade quando alguém copia `.env.example` sem preencher.
 */

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return undefined;
  return trimmed;
}

/** Variável opcional: `undefined` quando vazia ou ausente. */
export function readEnv(name: string): string | undefined {
  return clean(process.env[name]);
}

/** Variável obrigatória para um recurso; erro claro quando falta. */
export function requireEnv(name: string): string {
  const value = readEnv(name);
  if (!value) throw new Error(`[env] ${name} não está definida; o recurso não pode ser usado.`);
  return value;
}

/** `true` em produção. Usado para recusar segredos de desenvolvimento. */
export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/** `1`/`true`/`yes` — para flags de ambiente que ligam um comportamento. */
export function readFlag(name: string): boolean {
  const value = readEnv(name)?.toLowerCase();
  return value === '1' || value === 'true' || value === 'yes';
}

/** Número inteiro positivo com fallback. */
export function readNumber(name: string, fallback: number): number {
  const value = Number(readEnv(name));
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
