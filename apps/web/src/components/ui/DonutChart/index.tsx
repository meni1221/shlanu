/**
 * A small, dependency-free donut chart.
 *
 * Segments are drawn as stroked SVG circles with dash offsets, so the chart
 * scales cleanly, needs no chart library, and stays readable in RTL: the
 * legend is plain HTML next to the SVG, and the whole figure carries a
 * textual description of the data for screen readers.
 *
 * The segment maths lives in `./donutSegments` and the palette in
 * `./constants`; both are re-exported here, where they always lived.
 */

import { DONUT_CIRCUMFERENCE, DONUT_RADIUS } from './constants';
import { donutSegments } from './donutSegments';
import type { DonutSlice } from './donutSegments';
import './style.scss';

export { DONUT_COLORS } from './constants';
export { donutSegments } from './donutSegments';
export type { DonutSegment, DonutSlice } from './donutSegments';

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
    return <p className="donut-chart__empty">{emptyText}</p>;
  }

  const description = segments
    .map(
      (segment) =>
        `${segment.label}: ${formatValue(segment.value)} (${Math.round(segment.share * 100)}%)`,
    )
    .join(', ');

  return (
    <figure className="donut-chart" aria-label={`${ariaLabel}. ${description}`}>
      <div className="donut-chart__visual" aria-hidden="true">
        <svg viewBox="0 0 100 100" className="donut-chart__svg">
          {segments.map((segment) => (
            <circle
              key={segment.label}
              cx="50"
              cy="50"
              r={DONUT_RADIUS}
              fill="none"
              stroke={segment.color}
              strokeWidth="14"
              strokeDasharray={`${Math.max(segment.share * DONUT_CIRCUMFERENCE - 1.5, 0.5)} ${DONUT_CIRCUMFERENCE}`}
              strokeDashoffset={-segment.start * DONUT_CIRCUMFERENCE}
            />
          ))}
        </svg>
        <div className="donut-chart__center">
          {centerLabel ? <span className="donut-chart__center-label">{centerLabel}</span> : null}
          <span className="text-numeric donut-chart__center-total">{formatValue(total)}</span>
        </div>
      </div>
      <figcaption className="donut-chart__legend">
        <ul className="donut-chart__legend-list">
          {segments.map((segment) => (
            <li key={segment.label} className="donut-chart__legend-item">
              <span
                className="donut-chart__swatch"
                style={{ backgroundColor: segment.color }}
                aria-hidden="true"
              />
              <span className="donut-chart__legend-label">{segment.label}</span>
              <span className="text-numeric donut-chart__legend-value">
                {formatValue(segment.value)}
              </span>
              <span className="text-numeric donut-chart__legend-share">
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
