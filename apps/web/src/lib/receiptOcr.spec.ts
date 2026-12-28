import { describe, expect, it } from 'vitest';
import { parseReceiptTotal } from './receiptOcr';

describe('parseReceiptTotal', () => {
  it('prefers the line naming the total', () => {
    expect(parseReceiptTotal('מטרנה 54.90\nסה"כ לתשלום 155.40\nמזומן 200.00')).toBe(155.4);
  });

  it('falls back to the largest amount', () => {
    expect(parseReceiptTotal('חלב 7.90\nלחם 12.50')).toBe(12.5);
  });

  it('returns null without amounts', () => {
    expect(parseReceiptTotal('תודה שקניתם')).toBeNull();
  });
});
