/** Brand-adjacent palette, ordered so neighbouring slices stay distinct. */
export const DONUT_COLORS = [
  '#2e6b52',
  '#d9a05f',
  '#4a7c59',
  '#c96f4a',
  '#5b7b8c',
  '#a85751',
  '#7a9e7e',
  '#e3c08d',
  '#8c7a5b',
  '#4a8a6d',
] as const;

export const DONUT_RADIUS = 42;
export const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
