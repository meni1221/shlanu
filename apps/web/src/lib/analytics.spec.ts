import { describe, expect, it } from 'vitest';
import { analyticsPageForPath } from './analytics';

describe('analyticsPageForPath', () => {
  it('maps known pages to fixed names', () => {
    expect(analyticsPageForPath('/')).toBe('page_landing');
    expect(analyticsPageForPath('/app/budget')).toBe('page_budget');
  });

  it('never counts a URL carrying a token or id', () => {
    expect(analyticsPageForPath('/invite/secret-token')).toBeNull();
    expect(analyticsPageForPath('/app/unknown')).toBeNull();
  });
});
