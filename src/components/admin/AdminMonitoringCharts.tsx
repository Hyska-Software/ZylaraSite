'use client';

export type MonitoringChartTone = 'accent' | 'danger' | 'neutral';

export type MonitoringChartPoint = {
  label: string;
  tooltip: string;
};

export type MonitoringChartSeries = {
  label: string;
  values: number[];
  tone: MonitoringChartTone;
};

const CHART_WIDTH = 760;
const CHART_HEIGHT = 220;
const PAD_LEFT = 68;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 30;
const PLOT_WIDTH = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

const TONE_FILL: Record<MonitoringChartTone, string> = {
  accent: 'fill-accent',
  danger: 'fill-danger',
  neutral: 'fill-foreground-subtle',
};

const TONE_LEGEND: Record<MonitoringChartTone, string> = {
  accent: 'bg-accent',
  danger: 'bg-danger',
  neutral: 'bg-foreground-subtle',
};

export function MonitoringBarChart({
  ariaLabel,
  points,
  series,
  formatValue,
  emptyLabel,
}: {
  ariaLabel: string;
  points: MonitoringChartPoint[];
  series: MonitoringChartSeries[];
  formatValue: (value: number) => string;
  emptyLabel: string;
}) {
  const maxValue = Math.max(
    0,
    ...series.flatMap((item) => item.values.slice(0, points.length)),
  );
  if (points.length === 0 || maxValue <= 0) {
    return (
      <div className="ui-well flex items-center justify-center px-4 py-10 text-xs text-foreground-muted">
        {emptyLabel}
      </div>
    );
  }

  const groupWidth = PLOT_WIDTH / points.length;
  const usableGroup = groupWidth * 0.76;
  const barWidth = Math.max(1.5, Math.min(18, usableGroup / Math.max(1, series.length) - 1));
  const clusterWidth = barWidth * series.length + Math.max(0, series.length - 1);
  const ticks = [0, 1 / 3, 2 / 3, 1];
  const labelCount = Math.min(points.length, 5);
  const labelIndexes = [
    ...new Set(
      Array.from({ length: labelCount }, (_, index) =>
        labelCount === 1 ? 0 : Math.round((index * (points.length - 1)) / (labelCount - 1)),
      ),
    ),
  ];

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
        {points.map((point, pointIndex) => {
          const clusterStart =
            PAD_LEFT + pointIndex * groupWidth + (groupWidth - clusterWidth) / 2;
          return (
            <g key={`${point.tooltip}-${pointIndex}`}>
              {series.map((item, seriesIndex) => {
                const value = item.values[pointIndex] ?? 0;
                if (value <= 0) return null;
                const height = Math.max(1.5, (value / maxValue) * PLOT_HEIGHT);
                const x = clusterStart + seriesIndex * (barWidth + 1);
                const y = PAD_TOP + PLOT_HEIGHT - height;
                return (
                  <rect
                    key={item.label}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={height}
                    rx={barWidth > 3 ? 1.5 : 0}
                    className={TONE_FILL[item.tone]}
                    fillOpacity={0.85}
                  >
                    <title>
                      {`${point.tooltip} · ${item.label}: ${formatValue(value)}`}
                    </title>
                  </rect>
                );
              })}
            </g>
          );
        })}
        {labelIndexes.map((index) => {
          const point = points[index];
          if (!point) return null;
          const isFirst = index === 0;
          const isLast = index === points.length - 1;
          const center = PAD_LEFT + (index + 0.5) * groupWidth;
          const x = isFirst ? PAD_LEFT : isLast ? PAD_LEFT + PLOT_WIDTH : center;
          const anchor = isFirst ? 'start' : isLast ? 'end' : 'middle';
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
