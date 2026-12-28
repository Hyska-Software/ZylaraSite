/**
 * Helpers puros da aba "Análise de uso" do console ZylaraAI.
 *
 * Períodos, buckets e rótulos seguem UTC — o mesmo contrato de
 * `GET /v1/account/usage/summary` (`groupBy=day|hour`). Nada aqui depende de
 * `window` nem de React.
 */

import { MICROS_PER_USD, totalUsageTokens } from '@/lib/zylara/format';
import type { ZylaraUsageGroup } from '@/lib/zylara/types';

export type AnalyticsPeriodPreset = '24h' | '7d' | '30d' | '90d' | 'all' | 'custom';

export type UsageBucket = 'hour' | 'day';

export type UsageMetric = 'cost' | 'tokens';

export type AnalyticsRange = {
  from?: string;
  to?: string;
};

export const DEFAULT_ANALYTICS_PERIOD: AnalyticsPeriodPreset = '7d';

/** Máximo de buckets preenchidos na série para não montar um SVG gigante. */
export const MAX_SERIES_BUCKETS = 800;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function presetHours(period: Exclude<AnalyticsPeriodPreset, 'all' | 'custom'>): number {
  switch (period) {
    case '24h':
      return 24;
    case '7d':
      return 24 * 7;
    case '30d':
      return 24 * 30;
    case '90d':
      return 24 * 90;
  }
}

export function analyticsRange(
  period: AnalyticsPeriodPreset,
  custom: AnalyticsRange = {},
  now: Date = new Date(),
): AnalyticsRange {
  if (period === 'all') return {};
  if (period === 'custom') {
    const from = custom.from?.trim() || undefined;
    const to = custom.to?.trim() || undefined;
    return {
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    };
  }
  return { from: new Date(now.getTime() - presetHours(period) * HOUR_MS).toISOString() };
}

/** Datas personalizadas são `YYYY-MM-DD`; comparação lexical equivale à cronológica. */
export function isInvalidCustomRange(
  period: AnalyticsPeriodPreset,
  custom: AnalyticsRange,
): boolean {
  if (period !== 'custom') return false;
  const from = custom.from?.trim() ?? '';
  const to = custom.to?.trim() ?? '';
  return Boolean(from && to && from > to);
}

function parseTime(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isDateOnly(value: string | undefined): boolean {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

/**
 * Bucket escolhido para a série temporal: horário em janelas curtas (24h, 7d
 * ou personalizado com até 7 dias) e diário nos demais períodos.
 */
export function bucketForRange(
  period: AnalyticsPeriodPreset,
  range: AnalyticsRange,
  now: Date = new Date(),
): UsageBucket {
  if (period === '24h' || period === '7d') return 'hour';
  if (period !== 'custom') return 'day';

  const from = parseTime(range.from);
  const to = parseTime(range.to);
  if (from != null && to != null) {
    return to - from <= 7 * DAY_MS ? 'hour' : 'day';
  }
  if (from != null) {
    return now.getTime() - from <= 7 * DAY_MS ? 'hour' : 'day';
  }
  return 'day';
}

function bucketStart(ms: number, bucket: UsageBucket): number {
  const size = bucket === 'hour' ? HOUR_MS : DAY_MS;
  return Math.floor(ms / size) * size;
}

function bucketKey(ms: number, bucket: UsageBucket): string {
  const iso = new Date(ms).toISOString();
  return bucket === 'hour' ? `${iso.slice(0, 13)}:00:00Z` : iso.slice(0, 10);
}

function zeroGroup(key: string): ZylaraUsageGroup {
  return {
    key,
    requests: 0,
    failedRequests: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0,
    costMicros: 0,
  };
}

function parseBucketKey(key: string, bucket: UsageBucket): number | null {
  if (!key) return null;
  return parseTime(bucket === 'hour' ? key : `${key}T00:00:00Z`);
}

/**
 * Ordena os grupos e preenche buckets ausentes com zero entre o início e o fim
 * do intervalo. Se o intervalo for grande demais (ou não houver dados/bordas
 * válidas), devolve apenas os grupos ordenados.
 */
export function fillUsageSeries(
  groups: ZylaraUsageGroup[],
  bucket: UsageBucket,
  range: AnalyticsRange,
  now: Date = new Date(),
): ZylaraUsageGroup[] {
  const sorted = [...groups].sort((a, b) => a.key.localeCompare(b.key));
  if (sorted.length === 0) return [];

  const size = bucket === 'hour' ? HOUR_MS : DAY_MS;
  const fromMs = parseTime(range.from);
  const toRaw = range.to;
  const toMs = parseTime(toRaw);

  let startMs: number | null = fromMs != null ? bucketStart(fromMs, bucket) : null;
  let endMs: number | null;

  if (toMs != null) {
    if (isDateOnly(toRaw)) {
      // `to` data pura é inclusivo no dia inteiro (a API soma 1 dia e usa <).
      if (bucket === 'day') {
        endMs = bucketStart(toMs, 'day');
      } else {
        endMs = bucketStart(toMs, 'hour') + DAY_MS - HOUR_MS;
      }
    } else {
      endMs = bucketStart(Math.max(toMs - 1, 0), bucket);
    }
  } else {
    endMs = bucketStart(now.getTime(), bucket);
  }

  if (startMs == null) {
    const firstGroup = sorted[0];
    if (!firstGroup) return sorted;
    const first = parseBucketKey(firstGroup.key, bucket);
    if (first == null) return sorted;
    startMs = first;
  }
  if (endMs == null || endMs < startMs) return sorted;

  const count = Math.floor((endMs - startMs) / size) + 1;
  if (count < 1 || count > MAX_SERIES_BUCKETS) return sorted;

  const byKey = new Map(sorted.map((group) => [group.key, group]));
  const filled: ZylaraUsageGroup[] = [];
  for (let index = 0; index < count; index += 1) {
    const key = bucketKey(startMs + index * size, bucket);
    filled.push(byKey.get(key) ?? zeroGroup(key));
  }
  return filled;
}

export function usageMetricValue(group: ZylaraUsageGroup, metric: UsageMetric): number {
  if (metric === 'tokens') return totalUsageTokens(group);
  return Math.max(0, group.costMicros);
}

export function sortUsageGroups(
  groups: ZylaraUsageGroup[],
  metric: UsageMetric,
): ZylaraUsageGroup[] {
  return [...groups].sort((a, b) => {
    const diff = usageMetricValue(b, metric) - usageMetricValue(a, metric);
    return diff !== 0 ? diff : a.key.localeCompare(b.key);
  });
}

export function formatUsageBucketLabel(
  key: string,
  bucket: UsageBucket,
  locale: string,
): { short: string; long: string } {
  const ms = parseBucketKey(key, bucket);
  if (ms == null) return { short: key, long: key };
  const date = new Date(ms);
  try {
    if (bucket === 'hour') {
      const short = new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'UTC',
      }).format(date);
      const long = `${new Intl.DateTimeFormat(locale, {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'UTC',
      }).format(date)} UTC`;
      return { short, long };
    }
    const short = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'UTC',
    }).format(date);
    const long = `${new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)} UTC`;
    return { short, long };
  } catch {
    return { short: key, long: key };
  }
}

/** Rótulo curto para eixos do gráfico (valores monetários em micro-USD). */
export function formatUsageCompact(
  value: number,
  metric: UsageMetric,
  locale: string,
): string {
  if (!Number.isFinite(value)) return '—';
  try {
    if (metric === 'cost') {
      const usd = value / MICROS_PER_USD;
      if (usd > 0 && usd < 0.01) {
        return new Intl.NumberFormat(locale, {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
          maximumFractionDigits: 6,
        }).format(usd);
      }
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: 'USD',
        notation: 'compact',
        maximumFractionDigits: 2,
      }).format(usd);
    }
    return new Intl.NumberFormat(locale, {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return metric === 'cost' ? `$${(value / MICROS_PER_USD).toFixed(2)}` : String(value);
  }
}
