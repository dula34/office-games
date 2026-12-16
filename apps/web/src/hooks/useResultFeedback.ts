import { useEffect, useRef } from 'react';
import type { RevealView } from '@office-games/shared';
import { playEffect, vibrate, type EffectKind } from '../sound/effects';
import { useSoundStore } from '../sound/soundStore';

export const STREAK_FROM = 3;

function effectFor(reveal: RevealView, streak: number): EffectKind {
  if (reveal.outcome === 'ANSWERED' && reveal.isCorrect) {
    return streak >= STREAK_FROM ? 'streak' : 'correct';
  }
  return 'wrong';
}

/**
 * Plays a sound and vibrates when a new result shows up while the player is on the screen.
 * A result that was already there when the screen opened stays silent; `loaded` tells the hook
 * that the first state has arrived, so a result fetched a moment after opening counts as old.
 */
export function useResultFeedback(
  reveal: RevealView | null,
  streak: number,
  loaded: boolean,
): void {
  const enabled = useSoundStore((state) => state.enabled);
  const seen = useRef<string | null | undefined>(undefined);
  const id = reveal?.questionId ?? null;

  useEffect(() => {
    if (!loaded) return;
    const previous = seen.current;
    seen.current = id;
    if (previous === undefined || id === null || id === previous || !reveal || !enabled) return;
    const kind = effectFor(reveal, streak);
    playEffect(kind);
    vibrate(kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loaded]);
}
