import { describe, expect, it } from 'vitest';
import { isReceiptImageFile, matchReceiptItems, parseReceiptTotal } from './receiptOcr';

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

describe('matchReceiptItems', () => {
  const receipt = 'מטרנה מהדרין שלב 1 54.90\nעגבניה 9.17\nסבון כלים טאצ 6.90\nסה"כ 71.97';

  it('matches items named on the receipt, including truncated forms', () => {
    expect(matchReceiptItems(receipt, ['מטרנה שלב 1', 'עגבניות', 'סבון כלים', 'חלב'])).toEqual([
      'מטרנה שלב 1',
      'עגבניות',
      'סבון כלים',
    ]);
  });

  it('does not match when only part of a name appears', () => {
    expect(matchReceiptItems(receipt, ['סבון גוף'])).toEqual([]);
  });
});

describe('isReceiptImageFile', () => {
  it('accepts photos and image files from the device', () => {
    expect(isReceiptImageFile({ name: 'receipt.jpg', type: 'image/jpeg' })).toBe(true);
    expect(isReceiptImageFile({ name: 'receipt.HEIC', type: '' })).toBe(true);
    expect(isReceiptImageFile({ name: 'screenshot.png', type: 'image/png' })).toBe(true);
  });

  it('rejects files the on-device OCR cannot read as an image', () => {
    expect(isReceiptImageFile({ name: 'receipt.pdf', type: 'application/pdf' })).toBe(false);
    expect(isReceiptImageFile({ name: 'notes.txt', type: 'text/plain' })).toBe(false);
  });
});
