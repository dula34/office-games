import type { QuestionCategory } from './session.js';

/** Extra time on top of the question time limits: reading answers, moving between games. */
export const PLAY_TIME_RESERVE = 0.15;

/** What a game offers per topic: how many questions and the sum of their time limits (seconds). */
export interface GameTimeProfile {
  categoryCounts: Partial<Record<QuestionCategory, number>>;
  categorySeconds: Partial<Record<QuestionCategory, number>>;
}

/**
 * Time limits a team needs for one game in the chosen topics when it plays `wanted` questions
 * (null = all). Questions are drawn at random, so the topic average per question is used.
 */
export function estimateGameSeconds(
  game: GameTimeProfile,
  topics: readonly QuestionCategory[],
  wanted: number | null,
): number {
  const pool = topics.reduce((sum, topic) => sum + (game.categoryCounts[topic] ?? 0), 0);
  if (pool === 0) return 0;
  const seconds = topics.reduce((sum, topic) => sum + (game.categorySeconds[topic] ?? 0), 0);
  const count = Math.max(1, Math.min(wanted ?? pool, pool));
  return (seconds / pool) * count;
}

/** The shortest session duration that fits every question's time limit plus the reserve. */
export function requiredMinutes(totalSeconds: number): number {
  return Math.ceil((totalSeconds * (1 + PLAY_TIME_RESERVE)) / 60);
}
