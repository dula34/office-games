import type { GameProgressStatus } from '@office-games/shared';
import { DomainError } from './errors.js';
import type { Answer, Game, Question } from './question.js';
import { scoreAnswer } from './scoring.js';

export interface AnswerRecord {
  questionId: string;
  outcome: 'ANSWERED' | 'EXPIRED';
  answer: Answer | null;
  isCorrect: boolean;
  basePoints: number;
  bonusPoints: number;
  points: number;
  submittedBy: string | null;
  resolvedAtActiveMs: number;
}

/** All times are session active time (see Session), so pausing freezes question timers. */
export interface GameProgress {
  teamId: string;
  gameId: string;
  questionIds: string[];
  openedAtActiveMs: number | null;
  /** Hints revealed beyond the first one on the open question (progressive-hint questions). */
  extraHints: number;
  records: AnswerRecord[];
}

export interface Resolution {
  progress: GameProgress;
  record: AnswerRecord;
}

/** Starts a team's run through a game; `questionIds` is the team's own order (default: game order). */
export function createProgress(
  teamId: string,
  game: Game,
  questionIds: string[] = game.questions.map((question) => question.id),
): GameProgress {
  return {
    teamId,
    gameId: game.id,
    questionIds,
    openedAtActiveMs: null,
    extraHints: 0,
    records: [],
  };
}

export function isCompleted(progress: GameProgress): boolean {
  return progress.records.length >= progress.questionIds.length;
}

export function progressStatus(progress: GameProgress): GameProgressStatus {
  if (isCompleted(progress)) return 'COMPLETED';
  if (progress.records.length === 0 && progress.openedAtActiveMs === null) return 'NOT_STARTED';
  return 'IN_PROGRESS';
}

export function currentQuestionId(progress: GameProgress): string | null {
  return progress.questionIds[progress.records.length] ?? null;
}

export function progressPoints(progress: GameProgress): number {
  return progress.records.reduce((sum, record) => sum + record.points, 0);
}

/** How many of the latest answers in a row were correct (0 after a wrong or missed one). */
export function trailingCorrect(progress: GameProgress): number {
  let streak = 0;
  for (let i = progress.records.length - 1; i >= 0 && progress.records[i]?.isCorrect; i--) streak++;
  return streak;
}

export function lastScoredAtActiveMs(progress: GameProgress): number | null {
  const scored = progress.records.filter((record) => record.points > 0);
  return scored.length === 0
    ? null
    : Math.max(...scored.map((record) => record.resolvedAtActiveMs));
}

export function questionDeadlineMs(progress: GameProgress, question: Question): number | null {
  return progress.openedAtActiveMs === null
    ? null
    : progress.openedAtActiveMs + question.timeLimitSec * 1000;
}

/** Starts the timer of the current question. Re-opening an already open question is a no-op. */
export function openQuestion(progress: GameProgress, activeMs: number): GameProgress {
  if (isCompleted(progress)) {
    throw new DomainError('GAME_COMPLETED', `Game ${progress.gameId} is already completed`);
  }
  if (progress.openedAtActiveMs !== null) return progress;
  return { ...progress, openedAtActiveMs: activeMs };
}

/** Reveals the next hint of the open question; the team earns less for it. */
export function revealHint(progress: GameProgress, question: Question): GameProgress {
  requireOpenQuestion(progress, question);
  const total = question.answerType === 'choice' ? (question.hints?.length ?? 0) : 0;
  if (total < 2) {
    throw new DomainError('INVALID_ARGUMENT', `Question ${question.id} has no hints`);
  }
  if (progress.extraHints >= total - 1) return progress;
  return { ...progress, extraHints: progress.extraHints + 1 };
}

export function submitAnswer(
  progress: GameProgress,
  question: Question,
  answer: Answer,
  playerId: string,
  activeMs: number,
): Resolution {
  requireOpenQuestion(progress, question);
  const deadline = questionDeadlineMs(progress, question) as number;
  if (activeMs >= deadline) return expire(progress, activeMs);

  const score = scoreAnswer(question, answer, deadline - activeMs, progress.extraHints);
  return append(progress, {
    questionId: question.id,
    outcome: 'ANSWERED',
    answer,
    isCorrect: score.isCorrect,
    basePoints: score.basePoints,
    bonusPoints: score.bonusPoints,
    points: score.points,
    submittedBy: playerId,
    resolvedAtActiveMs: activeMs,
  });
}

/** Closes the open question with 0 points when its deadline has passed. */
export function expireIfDue(
  progress: GameProgress,
  question: Question,
  activeMs: number,
): Resolution | null {
  if (progress.openedAtActiveMs === null || currentQuestionId(progress) !== question.id)
    return null;
  const deadline = questionDeadlineMs(progress, question) as number;
  return activeMs >= deadline ? expire(progress, activeMs) : null;
}

/** Closes the open question with 0 points because the session ended. */
export function closeOpenQuestion(progress: GameProgress, activeMs: number): Resolution | null {
  if (progress.openedAtActiveMs === null || isCompleted(progress)) return null;
  return expire(progress, activeMs);
}

function expire(progress: GameProgress, activeMs: number): Resolution {
  return append(progress, {
    questionId: currentQuestionId(progress) as string,
    outcome: 'EXPIRED',
    answer: null,
    isCorrect: false,
    basePoints: 0,
    bonusPoints: 0,
    points: 0,
    submittedBy: null,
    resolvedAtActiveMs: activeMs,
  });
}

function append(progress: GameProgress, record: AnswerRecord): Resolution {
  return {
    record,
    progress: {
      ...progress,
      openedAtActiveMs: null,
      extraHints: 0,
      records: [...progress.records, record],
    },
  };
}

function requireOpenQuestion(progress: GameProgress, question: Question): void {
  if (isCompleted(progress)) {
    throw new DomainError('GAME_COMPLETED', `Game ${progress.gameId} is already completed`);
  }
  if (currentQuestionId(progress) !== question.id) {
    throw new DomainError(
      'QUESTION_MISMATCH',
      `Question ${question.id} is not the current question`,
    );
  }
  if (progress.openedAtActiveMs === null) {
    throw new DomainError('QUESTION_NOT_OPEN', `Question ${question.id} has not been opened`);
  }
}
