import { describe, expect, it } from 'vitest';
import { donutSegments } from './donutSegments';

describe('donutSegments', () => {
  it('sorts largest first and computes shares and offsets', () => {
    const segments = donutSegments([
      { label: 'סופר', value: 25 },
      { label: 'מזון', value: 75 },
    ]);
    expect(segments.map((segment) => segment.label)).toEqual(['מזון', 'סופר']);
    expect(segments[0].share).toBeCloseTo(0.75);
    expect(segments[0].start).toBe(0);
    expect(segments[1].start).toBeCloseTo(0.75);
  });

  it('drops non-positive slices and returns empty for no data', () => {
    expect(donutSegments([])).toEqual([]);
    expect(donutSegments([{ label: 'אחר', value: 0 }])).toEqual([]);
    expect(
      donutSegments([
        { label: 'בית', value: 10 },
        { label: 'רכב', value: -5 },
      ]),
    ).toHaveLength(1);
  });

  it('gives every segment a colour', () => {
    const segments = donutSegments(
      Array.from({ length: 12 }, (_, index) => ({
        label: `קטגוריה ${index}`,
        value: index + 1,
      })),
    );
    expect(segments).toHaveLength(12);
    expect(segments.every((segment) => segment.color.length > 0)).toBe(true);
  });
});
