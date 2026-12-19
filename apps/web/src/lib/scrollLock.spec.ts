import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockScroll, unlockScroll } from './scrollLock';

const bodyStyle = () =>
  ({
    position: '',
    top: '',
    left: '',
    right: '',
    width: '',
    overflow: '',
  }) as Record<string, string>;

let body: { style: Record<string, string> };
let documentElement: { style: { overscrollBehavior: string } };
let scrollTo: ReturnType<typeof vi.fn>;

beforeEach(() => {
  body = { style: bodyStyle() };
  documentElement = { style: { overscrollBehavior: '' } };
  scrollTo = vi.fn();
  vi.stubGlobal('document', { body, documentElement });
  vi.stubGlobal('window', { scrollY: 320, scrollTo });
});

afterEach(() => {
  // Drain any lock a failing assertion left behind.
  unlockScroll();
  unlockScroll();
  vi.unstubAllGlobals();
});

describe('scrollLock', () => {
  it('pins the body at the current scroll offset', () => {
    lockScroll();
    expect(body.style.position).toBe('fixed');
    expect(body.style.top).toBe('-320px');
    expect(body.style.overflow).toBe('hidden');
    expect(documentElement.style.overscrollBehavior).toBe('none');
  });

  it('restores styles and scroll position on unlock', () => {
    lockScroll();
    unlockScroll();
    expect(body.style.position).toBe('');
    expect(body.style.top).toBe('');
    expect(body.style.overflow).toBe('');
    expect(documentElement.style.overscrollBehavior).toBe('');
    expect(scrollTo).toHaveBeenCalledWith({ top: 320, behavior: 'instant' });
  });

  it('stays locked until every nested popup closes', () => {
    lockScroll();
    lockScroll();
    unlockScroll();
    expect(body.style.position).toBe('fixed');
    expect(scrollTo).not.toHaveBeenCalled();
    unlockScroll();
    expect(body.style.position).toBe('');
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('ignores an unlock with no matching lock', () => {
    unlockScroll();
    expect(body.style.position).toBe('');
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
