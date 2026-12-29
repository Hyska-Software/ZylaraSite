'use client';

export type PerformanceChartTone = 'accent' | 'danger' | 'warning' | 'neutral';

export type PerformanceChartPoint = {
  label: string;
  tooltip: string;
};

export type PerformanceLineSeries = {
  label: string;
  values: Array<number | null>;
  tone: PerformanceChartTone;
};

const CHART_WIDTH = 760;
const CHART_HEIGHT = 220;
const PAD_LEFT = 72;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 30;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

const TONE_STROKE: Record<PerformanceChartTone, string> = {
  accent: 'stroke-accent',
  danger: 'stroke-danger',
  warning: 'stroke-warning',
  neutral: 'stroke-foreground-subtle',
};

const TONE_LEGEND: Record<PerformanceChartTone, string> = {
  accent: 'bg-accent',
  danger: 'bg-danger',
  warning: 'bg-warning',
  neutral: 'bg-foreground-subtle',
};

function finiteValue(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : null;
}

export function PerformanceLineChart({
  ariaLabel,
  points,
  series,
  formatValue,
  emptyLabel,
}: {
  ariaLabel: string;
  points: PerformanceChartPoint[];
  series: PerformanceLineSeries[];
  formatValue: (value: number) => string;
  emptyLabel: string;
}) {
  const maxValue = Math.max(
    0,
    ...series.flatMap((item) =>
      item.values
        .slice(0, points.length)
        .map((value) => finiteValue(value) ?? 0),
    ),
  );
  if (points.length === 0 || maxValue <= 0) {
    return (
      <div className="ui-well flex items-center justify-center px-4 py-10 text-xs text-foreground-muted">
        {emptyLabel}
      </div>
    );
  }

  const count = points.length;
  const xAt = (index: number) =>
    PAD_LEFT + (count === 1 ? PLOT_WIDTH / 2 : (index / (count - 1)) * PLOT_WIDTH);
  const yAt = (value: number) => PAD_TOP + PLOT_HEIGHT - (value / maxValue) * PLOT_HEIGHT;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelCount = Math.min(count, 5);
  const labelIndexes = [
    ...new Set(
      Array.from({ length: labelCount }, (_, index) =>
        labelCount === 1 ? 0 : Math.round((index * (count - 1)) / (labelCount - 1)),
      ),
    ),
  ];
  const showPointMarkers = count <= 24;

  return (
    <div className="ui-well px-2 py-3">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-2 text-2xs text-foreground-muted">
        {series.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${TONE_LEGEND[item.tone]}`}
            />
            {item.label}
          </span>
        ))}
      </div>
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
                {formatValue(maxValue * fraction)}
              </text>
            </g>
          );
        })}
        {series.map((item) => {
          const segments: Array<Array<{ x: number; y: number; index: number; value: number }>> = [];
          let current: Array<{ x: number; y: number; index: number; value: number }> = [];
          for (let index = 0; index < count; index += 1) {
            const value = finiteValue(item.values[index]);
            if (value == null) {
              if (current.length > 0) segments.push(current);
              current = [];
              continue;
            }
            current.push({ x: xAt(index), y: yAt(value), index, value });
          }
          if (current.length > 0) segments.push(current);
          const path = segments
            .filter((segment) => segment.length >= 2)
            .map((segment) =>
              segment
                .map(
                  (point, pointIndex) =>
                    `${pointIndex === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`,
                )
                .join(' '),
            )
            .join(' ');
          return (
            <g key={item.label}>
              {path ? (
                <path
                  d={path}
                  fill="none"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={TONE_STROKE[item.tone]}
                />
              ) : null}
              {segments.flatMap((segment) =>
                segment
                  .filter(() => showPointMarkers || segment.length === 1)
                  .map((point) => {
                    const tooltip = points[point.index]?.tooltip ?? '';
                    return (
                      <circle
                        key={`${item.label}-${point.index}`}
                        cx={point.x}
                        cy={point.y}
                        r={segment.length === 1 ? 3 : 2}
                        className={TONE_STROKE[item.tone]}
                        fillOpacity={0}
                        strokeWidth={2}
                      >
                        <title>
                          {`${tooltip} · ${item.label}: ${formatValue(point.value)}`}
                        </title>
                      </circle>
                    );
                  }),
              )}
            </g>
          );
        })}
        {labelIndexes.map((index) => {
          const point = points[index];
          if (!point) return null;
          const isFirst = index === 0;
          const isLast = index === count - 1;
          const x = count === 1 ? xAt(0) : isFirst ? PAD_LEFT : isLast ? PAD_LEFT + PLOT_WIDTH : xAt(index);
          const anchor = count === 1 ? 'middle' : isFirst ? 'start' : isLast ? 'end' : 'middle';
          return (
            <text
              key={`label-${index}`}
              x={x}
              y={CHART_HEIGHT - 8}
              textAnchor={anchor}
              fontSize={11}
              className="fill-foreground-subtle"
            >
              {point.label}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
