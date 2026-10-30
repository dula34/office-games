import { useEffect, useState } from 'react';

const TICK_MS = 250;

/** Remaining ms of a server countdown. It only ticks while `running` (the session is not paused). */
export function remainingNow(
  remainingMs: number,
  receivedAt: number,
  running: boolean,
  now: number,
): number {
  return running ? Math.max(0, remainingMs - (now - receivedAt)) : remainingMs;
}

export function useCountdown(
  remainingMs: number | null,
  receivedAt: number,
  running: boolean,
): number | null {
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (remainingMs === null || !running) return;
    setNow(performance.now());
    const timer = window.setInterval(() => setNow(performance.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [remainingMs, receivedAt, running]);

  return remainingMs === null ? null : remainingNow(remainingMs, receivedAt, running, now);
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
