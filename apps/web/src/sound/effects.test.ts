import { describe, expect, it, vi } from 'vitest';
import { EFFECTS, playTones } from './effects';

function fakeContext() {
  const oscillators: { frequency: { value: number }; start: ReturnType<typeof vi.fn> }[] = [];
  const context = {
    currentTime: 10,
    destination: {},
    createOscillator: () => {
      const oscillator = {
        type: 'sine',
        frequency: { value: 0 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(oscillator);
      return oscillator;
    },
    createGain: () => ({
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }),
  };
  return { context: context as unknown as AudioContext, oscillators };
}

describe('playTones', () => {
  it('starts one oscillator per tone at its offset from now', () => {
    const { context, oscillators } = fakeContext();

    playTones(context, EFFECTS.correct);

    expect(oscillators).toHaveLength(EFFECTS.correct.length);
    expect(oscillators.map((o) => o.frequency.value)).toEqual(
      EFFECTS.correct.map((tone) => tone.frequency),
    );
    expect(oscillators[1]?.start).toHaveBeenCalledWith(10 + (EFFECTS.correct[1]?.at ?? 0));
  });
});
