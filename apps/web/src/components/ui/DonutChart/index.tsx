/**
 * A small, dependency-free donut chart.
 *
 * Segments are drawn as stroked SVG circles with dash offsets, so the chart
 * scales cleanly, needs no chart library, and stays readable in RTL: the
 * legend is plain HTML next to the SVG, and the whole figure carries a
 * textual description of the data for screen readers.
 */

export interface DonutSlice {
  label: string;
  value: number;
}

/** Brand-adjacent palette, ordered so neighbouring slices stay distinct. */
export const DONUT_COLORS = [
  '#21483c',
  '#d9a05f',
  '#4a7c59',
  '#c96f4a',
  '#5b7b8c',
  '#a85751',
  '#7a9e7e',
  '#e3c08d',
  '#8c7a5b',
  '#3e6b5c',
] as const;

export interface DonutSegment extends DonutSlice {
  color: string;
  /** Share of the total, 0–1. */
  share: number;
  /** Where the slice starts, as a share of the circle, 0–1. */
  start: number;
}

/**
 * Turns raw slices into drawable segments: non-positive values drop out,
 * the rest sort largest-first and each gets a palette colour and its
 * starting offset around the circle.
 */
export const donutSegments = (slices: DonutSlice[]): DonutSegment[] => {
  const positive = slices
    .filter((slice) => slice.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = positive.reduce((sum, slice) => sum + slice.value, 0);
  if (total <= 0) return [];

  let start = 0;
  return positive.map((slice, index) => {
    const share = slice.value / total;
    const segment: DonutSegment = {
      ...slice,
      color: DONUT_COLORS[index % DONUT_COLORS.length],
      share,
      start,
    };
    start += share;
    return segment;
  });
};

interface DonutChartProps {
  slices: DonutSlice[];
  /** Accessible name for the chart, e.g. "התפלגות הוצאות לפי קטגוריה". */
  ariaLabel: string;
  /** Formats a slice value for the legend and the centre total. */
  formatValue: (value: number) => string;
  /** Shown in the middle of the donut, above the total. */
  centerLabel?: string;
  /** Rendered instead of the chart when there is nothing to draw. */
  emptyText: string;
}

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const DonutChart = ({
  slices,
  ariaLabel,
  formatValue,
  centerLabel,
  emptyText,
}: DonutChartProps) => {
  const segments = donutSegments(slices);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  if (segments.length === 0) {
    return <p className="text-sm text-ink-secondary">{emptyText}</p>;
  }

  const description = segments
    .map(
      (segment) =>
        `${segment.label}: ${formatValue(segment.value)} (${Math.round(segment.share * 100)}%)`,
    )
    .join(', ');

  return (
    <figure className="flex items-center gap-4" aria-label={`${ariaLabel}. ${description}`}>
      <div className="relative h-28 w-28 shrink-0" aria-hidden="true">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          {segments.map((segment) => (
            <circle
              key={segment.label}
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke={segment.color}
              strokeWidth="14"
              strokeDasharray={`${Math.max(segment.share * CIRCUMFERENCE - 1.5, 0.5)} ${CIRCUMFERENCE}`}
              strokeDashoffset={-segment.start * CIRCUMFERENCE}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {centerLabel ? (
            <span className="text-[11px] text-ink-secondary">{centerLabel}</span>
          ) : null}
          <span className="text-numeric text-sm font-semibold text-ink">
            {formatValue(total)}
          </span>
        </div>
      </div>
      <figcaption className="min-w-0 flex-1">
        <ul className="space-y-1 text-sm">
          {segments.map((segment) => (
            <li key={segment.label} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: segment.color }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-ink">{segment.label}</span>
              <span className="text-numeric text-ink-secondary">
                {formatValue(segment.value)}
              </span>
              <span className="text-numeric w-10 text-left text-ink-secondary">
                {Math.round(segment.share * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
};

export default DonutChart;
