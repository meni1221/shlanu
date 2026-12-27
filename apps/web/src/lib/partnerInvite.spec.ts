import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPartnerInvitePending,
  hasPartnerInvitePending,
  markPartnerInvitePending,
} from './partnerInvite';

afterEach(() => vi.unstubAllGlobals());

describe('partnerInvite flag', () => {
  it('marks, reads and clears the pending flag in session storage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    });

    expect(hasPartnerInvitePending()).toBe(false);
    markPartnerInvitePending();
    expect(hasPartnerInvitePending()).toBe(true);
    clearPartnerInvitePending();
    expect(hasPartnerInvitePending()).toBe(false);
  });
});
