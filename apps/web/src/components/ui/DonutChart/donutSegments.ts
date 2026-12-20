import { DONUT_COLORS } from './constants';

export interface DonutSlice {
  label: string;
  value: number;
}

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
  const positive = slices.filter((slice) => slice.value > 0).sort((a, b) => b.value - a.value);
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
