import { BONUS_POINTS_PER_OBSTACLE } from '@office-games/shared';
import { DomainError } from './errors.js';
import { isCompleted, type GameProgress } from './gameProgress.js';

/** One attempt at the bonus game by a team. */
export interface BonusRun {
  teamId: string;
  playerId: string;
  /** Obstacles passed. */
  score: number;
  durationMs: number;
  playedAtActiveMs: number;
}

/** The game cannot be played faster than this per obstacle; faster claims are rejected. */
export const MIN_MS_PER_OBSTACLE = 700;

export function bestScore(runs: BonusRun[]): number {
  return runs.reduce((best, run) => Math.max(best, run.score), 0);
}

export function totalScore(runs: BonusRun[]): number {
  return runs.reduce((sum, run) => sum + run.score, 0);
}

/** Every obstacle of every attempt counts; the best attempt is only the team's record. */
export function bonusPoints(runs: BonusRun[]): number {
  return totalScore(runs) * BONUS_POINTS_PER_OBSTACLE;
}

/** The bonus unlocks once the team completed every game that is part of the session. */
export function isBonusUnlocked(activeGameIds: string[], teamProgress: GameProgress[]): boolean {
  return (
    activeGameIds.length > 0 &&
    activeGameIds.every((gameId) =>
      teamProgress.some((progress) => progress.gameId === gameId && isCompleted(progress)),
    )
  );
}

export function validateRun(score: number, durationMs: number): void {
  if (score > 0 && durationMs < score * MIN_MS_PER_OBSTACLE) {
    throw new DomainError('INVALID_ARGUMENT', 'The reported bonus score is not plausible');
  }
}
