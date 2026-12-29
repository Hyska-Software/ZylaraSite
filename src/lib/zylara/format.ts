/**
 * Helpers puros de formatação/entrada do console ZylaraAI. Sem React, sem
 * `window`: datas e valores seguem o idioma da rota. A cota é sempre inteira
 * em micro-créditos (1 crédito = 1.000.000 micro-créditos; 1.000 créditos =
 * US$ 0,93 de uso). Valores de custo do provedor no admin continuam em
 * micro-USD (1 USD = 1.000.000).
 */

export const MICROS_PER_USD = 1_000_000;
export const MICRO_PER_CREDIT = 1_000_000;
/** Teto do servidor (`MAX_LIMIT_CREDITS` no zylara-api). */
export const MAX_LIMIT_CREDITS = 100_000_000;
export const MAX_LIMIT_MICRO_CREDITS = MAX_LIMIT_CREDITS * MICRO_PER_CREDIT;
export const DEFAULT_LOW_BALANCE_THRESHOLD_CREDITS = 1_000;
export const DEFAULT_LOW_BALANCE_THRESHOLD_MICRO_CREDITS =
  DEFAULT_LOW_BALANCE_THRESHOLD_CREDITS * MICRO_PER_CREDIT;

/** Formata micro-créditos como créditos, com precisão adaptativa. */
export function formatCredits(
  microCredits: number | null | undefined,
  locale: string,
  options: { signed?: boolean } = {},
): string {
  if (microCredits == null || !Number.isFinite(microCredits)) return '—';
  const credits = microCredits / MICRO_PER_CREDIT;
  const abs = Math.abs(credits);
  const maximumFractionDigits = abs === 0 ? 0 : abs < 1 ? 6 : abs < 100 ? 4 : 2;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
    signDisplay: options.signed ? 'exceptZero' : 'auto',
  }).format(credits);
}

export function formatUsdCents(cents: number | null | undefined, locale: string): string {
  if (cents == null || !Number.isFinite(cents)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Converte um valor digitado em créditos para micro-créditos. Aceita `12.34`,
 * `12,34`, `1,234.56`, `1.234,56` e sufixo opcional `créditos`/`credits`;
 * vazio/inválido/negativo retorna `null`.
 */
export function parseCreditsInputToMicros(raw: string): number | null {
  let value = raw
    .trim()
    .replace(/(créditos|creditos|credits)\s*$/i, '')
    .replace(/\s+/g, '');
  if (!value) return null;
  const lastComma = value.lastIndexOf(',');
  const lastDot = value.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    value =
      lastComma > lastDot
        ? value.replace(/\./g, '').replace(',', '.')
        : value.replace(/,/g, '');
  } else if (lastComma >= 0) {
    value = value.replace(',', '.');
  }
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  const micros = Math.round(numeric * MICRO_PER_CREDIT);
  return Number.isSafeInteger(micros) ? micros : null;
}

/** Valor de input sem separador de milhar nem zeros à direita. */
export function microCreditsToInput(microCredits: number): string {
  return (microCredits / MICRO_PER_CREDIT).toFixed(6).replace(/\.?0+$/, '');
}

export type UsagePeriodPreset = '7d' | '30d' | '90d' | 'all';

export function formatUsdMicros(
  micros: number | null | undefined,
  locale: string,
  options: { signed?: boolean } = {},
): string {
  if (micros == null || !Number.isFinite(micros)) return '—';
  const abs = Math.abs(micros);
  const fractionDigits = abs > 0 && abs < 10_000 ? 6 : 2;
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
    signDisplay: options.signed ? 'exceptZero' : 'auto',
  });
  return formatter.format(micros / MICROS_PER_USD);
}

export function formatUsdFromCents(cents: number, locale: string): string {
  if (!Number.isFinite(cents)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatTokens(count: number, locale: string): string {
  if (!Number.isFinite(count)) return '—';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(count);
}

export function formatDate(
  value: string | null | undefined,
  locale: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return '—';
  }
}

export function totalUsageTokens(tokens: {
  inputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
}): number {
  return (
    Math.max(0, tokens.inputTokens) +
    Math.max(0, tokens.cacheReadTokens) +
    Math.max(0, tokens.cacheWriteTokens) +
    Math.max(0, tokens.outputTokens)
  );
}

/** Limite inferior ISO para os presets de período (`all` não tem limite). */
export function usagePresetRange(
  preset: UsagePeriodPreset,
  now: Date = new Date(),
): { from?: string } {
  if (preset === 'all') return {};
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
  return { from: new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString() };
}

export const UPSTREAM_PROVIDER_IDS = [
  'openai',
  'anthropic',
  'google',
  'deepseek',
  'moonshot',
] as const;

const UPSTREAM_LABELS: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  deepseek: 'DeepSeek',
  moonshot: 'Moonshot (Kimi)',
};

export function upstreamProviderLabel(id: string | null | undefined): string {
  if (!id) return '—';
  return UPSTREAM_LABELS[id] ?? id;
}
