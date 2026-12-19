import { describe, expect, it } from 'vitest';
import { greetingForHour } from './greeting';

describe('greetingForHour', () => {
  it('greets by time of day', () => {
    expect(greetingForHour(5)).toBe('בוקר טוב');
    expect(greetingForHour(11)).toBe('בוקר טוב');
    expect(greetingForHour(12)).toBe('צהריים טובים');
    expect(greetingForHour(16)).toBe('צהריים טובים');
    expect(greetingForHour(17)).toBe('ערב טוב');
    expect(greetingForHour(21)).toBe('ערב טוב');
    expect(greetingForHour(22)).toBe('לילה טוב');
    expect(greetingForHour(0)).toBe('לילה טוב');
    expect(greetingForHour(4)).toBe('לילה טוב');
  });
});
