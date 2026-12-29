import { describe, expect, it } from 'vitest';
import { basketTapAction } from './permission';

describe('basketTapAction', () => {
  it('checks prices right away when location is already granted', () => {
    expect(basketTapAction('granted')).toBe('check');
  });

  it('explains and asks when permission was never decided', () => {
    expect(basketTapAction('prompt')).toBe('ask');
  });

  it('explains and asks when the browser cannot report the permission', () => {
    expect(basketTapAction('unknown')).toBe('ask');
  });

  it('shows how to unblock instead of silently failing when denied', () => {
    expect(basketTapAction('denied')).toBe('blocked');
  });
});
