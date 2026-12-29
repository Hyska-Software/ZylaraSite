'use client';

import { formatCredits, formatTokens, totalUsageTokens } from '@/lib/zylara/format';
import {
  formatUsageBucketLabel,
  formatUsageCompact,
  sortUsageGroups,
  usageMetricValue,
  type UsageBucket,
  type UsageMetric,
} from '@/lib/zylara/analytics';
import type { ZylaraUsageGroup } from '@/lib/zylara/types';

const CHART_WIDTH = 760;
const CHART_HEIGHT = 230;
const PAD_LEFT = 76;
const PAD_RIGHT = 12;
const PAD_TOP = 14;
const PAD_BOTTOM = 30;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

export function UsageEmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="ui-well flex flex-col items-center justify-center gap-1.5 px-4 py-10 text-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-5 text-foreground-subtle"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4" strokeLinecap="round" />
        <circle cx="12" cy="16" r="0.75" fill="currentColor" stroke="none" />
      </svg>
      <p className="text-sm font-medium text-foreground">{title}</p>
      {body ? <p className="max-w-md text-xs leading-relaxed text-foreground-muted">{body}</p> : null}
    </div>
  );
}

function formatMetricValue(value: number, metric: UsageMetric, locale: string): string {
  return metric === 'cost' ? formatCredits(value, locale) : formatTokens(value, locale);
}

export function UsageTimeSeriesChart({
  groups,
  bucket,
  metric,
  locale,
  ariaLabel,
  emptyTitle,
  emptyBody,
}: {
  groups: ZylaraUsageGroup[];
  bucket: UsageBucket;
  metric: UsageMetric;
  locale: string;
  ariaLabel: string;
  emptyTitle: string;
  emptyBody?: string;
}) {
  const values = groups.map((group) => usageMetricValue(group, metric));
  const maxValue = Math.max(0, ...values);
  if (groups.length === 0 || maxValue <= 0) {
    return <UsageEmptyState title={emptyTitle} body={emptyBody} />;
  }

  const slot = PLOT_WIDTH / groups.length;
  const gap = groups.length > 120 ? 0.35 : groups.length > 48 ? 0.8 : 2;
  const barWidth = Math.max(1, slot - gap);
  const ticks = [1, 2 / 3, 1 / 3, 0];
  const labelCount = Math.min(groups.length, 5);
  const labelIndexes = Array.from({ length: labelCount }, (_, index) =>
    labelCount === 1 ? 0 : Math.round((index * (groups.length - 1)) / (labelCount - 1)),
  );
  const uniqueLabelIndexes = [...new Set(labelIndexes)];

  return (
    <div className="ui-well px-2 py-3">
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <title>{ariaLabel}</title>
        {ticks.map((fraction) => {
          const y = PAD_TOP + (1 - fraction) * PLOT_HEIGHT;
          return (
            <g key={fraction}>
              <line
                x1={PAD_LEFT}
                x2={PAD_LEFT + PLOT_WIDTH}
                y1={y}
                y2={y}
                className="stroke-border"
                strokeWidth={1}
              />
              <text
                x={PAD_LEFT - 8}
                y={y + 4}
                textAnchor="end"
                fontSize={11}
                className="fill-foreground-subtle"
              >
                {formatUsageCompact(maxValue * fraction, metric, locale)}
              </text>
            </g>
          );
        })}

        {groups.map((group, index) => {
          const value = values[index] ?? 0;
          if (value <= 0) return null;
          const height = Math.max(1.5, (value / maxValue) * PLOT_HEIGHT);
          const x = PAD_LEFT + index * slot + (slot - barWidth) / 2;
          const y = PAD_TOP + PLOT_HEIGHT - height;
          const label = formatUsageBucketLabel(group.key, bucket, locale);
          return (
            <rect
              key={group.key}
              x={x}
              y={y}
              width={barWidth}
              height={height}
              rx={barWidth > 3 ? 1.5 : 0}
              className="fill-accent"
              fillOpacity={0.82}
            >
              <title>{`${label.long}: ${formatMetricValue(value, metric, locale)}`}</title>
            </rect>
          );
        })}

        {uniqueLabelIndexes.map((index) => {
          const group = groups[index];
          if (!group) return null;
          const label = formatUsageBucketLabel(group.key, bucket, locale);
          const isFirst = index === 0;
          const isLast = index === groups.length - 1;
          const center = PAD_LEFT + (index + 0.5) * slot;
          const x = isFirst ? PAD_LEFT : isLast ? PAD_LEFT + PLOT_WIDTH : center;
          const anchor = isFirst ? 'start' : isLast ? 'end' : 'middle';
          return (
            <text
              key={`label-${group.key}`}
              x={x}
              y={CHART_HEIGHT - 8}
              textAnchor={anchor}
              fontSize={11}
              className="fill-foreground-subtle"
            >
              {label.short}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export function UsageBreakdownList({
  groups,
  metric,
  locale,
  labelFor,
  emptyTitle,
  emptyBody,
  labels,
}: {
  groups: ZylaraUsageGroup[];
  metric: UsageMetric;
  locale: string;
  labelFor: (key: string) => string;
  emptyTitle: string;
  emptyBody?: string;
  labels: { requests: string; tokens: string };
}) {
  if (groups.length === 0) {
    return <UsageEmptyState title={emptyTitle} body={emptyBody} />;
  }

  const sorted = sortUsageGroups(groups, metric);
  const total = sorted.reduce((sum, group) => sum + usageMetricValue(group, metric), 0);

  return (
    <ol className="flex max-h-96 flex-col gap-3 overflow-y-auto pr-1">
      {sorted.map((group) => {
        const label = labelFor(group.key);
        const value = usageMetricValue(group, metric);
        const share = total > 0 ? value / total : 0;
        const width = value > 0 && total > 0 ? Math.max(2, Math.round(share * 100)) : 0;
        const primary = formatMetricValue(value, metric, locale);
        const meta = `${formatTokens(group.requests, locale)} ${labels.requests} · ${formatTokens(
          totalUsageTokens(group),
          locale,
        )} ${labels.tokens} · ${formatCredits(group.costMicroCredits, locale)}`;
        return (
          <li key={group.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span
                className="min-w-0 truncate text-xs font-medium text-foreground"
                title={label}
              >
                {label}
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                {primary}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-hover">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${width}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-3 text-2xs text-foreground-subtle">
              <span className="min-w-0 truncate">{meta}</span>
              <span className="shrink-0 tabular-nums">
                {new Intl.NumberFormat(locale, {
                  style: 'percent',
                  maximumFractionDigits: 0,
                }).format(share)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
