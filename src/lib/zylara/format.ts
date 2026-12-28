/**
 * Helpers puros de formatação/entrada do console ZylaraAI. Sem React, sem
 * `window`: datas e valores seguem o idioma da rota e o dinheiro é sempre
 * inteiro em micro-USD (1 USD = 1.000.000).
 */

export const MICROS_PER_USD = 1_000_000;
/** Teto do servidor (`MAX_LIMIT_MICRO_USD` no zylara-api). */
export const MAX_LIMIT_MICROS = 100_000_000_000;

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

/**
 * Converte um valor digitado em dólar para micro-USD. Aceita `12.34`,
 * `12,34`, `1,234.56`, `1.234,56` e prefixos `US$`/`$`; vazio/inválido/negativo
 * retorna `null`.
 */
export function parseUsdInputToMicros(raw: string): number | null {
  let value = raw
    .trim()
    .replace(/US\$/gi, '')
    .replace(/\$/g, '')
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
  const micros = Math.round(numeric * MICROS_PER_USD);
  return Number.isSafeInteger(micros) ? micros : null;
}

export function microsToUsdInput(micros: number): string {
  return (micros / MICROS_PER_USD).toFixed(6).replace(/\.?0+$/, '');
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
