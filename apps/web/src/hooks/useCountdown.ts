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

/** Elapsed ms of a server clock that counts up; it only ticks while `running`. */
export function useElapsed(elapsedMs: number, receivedAt: number, running: boolean): number {
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (!running) return;
    setNow(performance.now());
    const timer = window.setInterval(() => setNow(performance.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [elapsedMs, receivedAt, running]);

  return running ? elapsedMs + Math.max(0, now - receivedAt) : elapsedMs;
}

export interface SessionClock {
  /** True for a session with a time limit (counts down); false counts the elapsed time up. */
  limited: boolean;
  ms: number;
}

/** The big clock of a session: time left when there is a limit, elapsed time when there is none. */
export function useSessionClock(
  remainingMs: number | null,
  elapsedMs: number,
  receivedAt: number,
  running: boolean,
): SessionClock {
  const left = useCountdown(remainingMs, receivedAt, running);
  const elapsed = useElapsed(elapsedMs, receivedAt, running);
  return remainingMs === null
    ? { limited: false, ms: elapsed }
    : { limited: true, ms: left ?? remainingMs };
}
