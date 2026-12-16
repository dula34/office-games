import { renderHook } from '@testing-library/react';
import type { RevealView } from '@office-games/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playEffect, vibrate } from '../sound/effects';
import { useSoundStore } from '../sound/soundStore';
import { useResultFeedback } from './useResultFeedback';

vi.mock('../sound/effects', () => ({
  playEffect: vi.fn(),
  vibrate: vi.fn(),
  unlockAudio: vi.fn(),
}));

function reveal(questionId: string, isCorrect: boolean): RevealView {
  return {
    questionId,
    isCorrect,
    outcome: 'ANSWERED',
  } as RevealView;
}

describe('useResultFeedback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSoundStore.setState({ enabled: true });
  });

  it('stays silent for a result that was already there', () => {
    renderHook(() => useResultFeedback(reveal('q1', true), 1, true));

    expect(playEffect).not.toHaveBeenCalled();
  });

  it('plays the matching effect when a new result arrives', () => {
    const { rerender } = renderHook(({ r, s, l }) => useResultFeedback(r, s, l), {
      initialProps: { r: null as RevealView | null, s: 0, l: true },
    });

    rerender({ r: reveal('q1', true), s: 1, l: true });
    rerender({ r: reveal('q2', true), s: 3, l: true });
    rerender({ r: reveal('q3', false), s: 0, l: true });

    expect(vi.mocked(playEffect).mock.calls.map(([kind]) => kind)).toEqual([
      'correct',
      'streak',
      'wrong',
    ]);
    expect(vibrate).toHaveBeenCalledTimes(3);
  });

  it('treats a result that arrives with the first loaded state as old', () => {
    const { rerender } = renderHook(({ r, l }) => useResultFeedback(r, 0, l), {
      initialProps: { r: null as RevealView | null, l: false },
    });

    rerender({ r: reveal('q9', true), l: true });

    expect(playEffect).not.toHaveBeenCalled();
  });

  it('plays nothing while sound is off', () => {
    useSoundStore.setState({ enabled: false });
    const { rerender } = renderHook(({ r }) => useResultFeedback(r, 0, true), {
      initialProps: { r: null as RevealView | null },
    });

    rerender({ r: reveal('q1', true) });

    expect(playEffect).not.toHaveBeenCalled();
  });
});
