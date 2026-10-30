import { describe, expect, it } from 'vitest';
import { formatClock, remainingNow } from './useCountdown';

describe('remainingNow', () => {
  it('counts down while running', () => {
    expect(remainingNow(30_000, 1_000, true, 11_000)).toBe(20_000);
  });

  it('never goes below zero', () => {
    expect(remainingNow(5_000, 0, true, 60_000)).toBe(0);
  });

  it('stays frozen while paused', () => {
    expect(remainingNow(30_000, 1_000, false, 90_000)).toBe(30_000);
  });
});

describe('formatClock', () => {
  it('formats minutes and seconds, rounding up', () => {
    expect(formatClock(34 * 60_000 + 12_000)).toBe('34:12');
    expect(formatClock(59_001)).toBe('1:00');
    expect(formatClock(0)).toBe('0:00');
  });
});
