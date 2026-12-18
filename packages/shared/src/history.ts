import { z } from 'zod';
import type { AnswerType } from './views.js';
import type { QuestionCategory, SessionStatus } from './session.js';

/** One game in the archive list. */
export interface HistoryItemView {
  sessionId: string;
  pin: string;
  status: SessionStatus;
  createdAtMs: number;
  lastActivityMs: number;
  /** Configured session length; null means there was no timer. */
  durationMs: number | null;
  /** How long the game really ran. */
  playedMs: number;
  teamCount: number;
  playerCount: number;
  winner: { teamName: string; teamAvatar: string; score: number } | null;
  answered: number;
  accuracyPct: number;
  /** Protected games are skipped by the automatic cleanup. */
  protected: boolean;
}

export interface QuestionStatView {
  questionId: string;
  gameId: string;
  gameTitle: string;
  prompt: string;
  category: QuestionCategory | null;
  answerType: AnswerType;
  /** Picture or melody file of the question, when it has one. */
  media: string | null;
  /** The offered options of a choice question (empty for other types). */
  options: string[];
  /** The right answer as text; for a boolean question 'true' or 'false'. */
  correctAnswer: string;
  /** How many times the question was resolved (teams, or teams over all games). */
  attempts: number;
  correct: number;
  wrong: number;
  expired: number;
  correctPct: number;
}

export interface PlayerReportView {
  playerId: string;
  name: string;
  teamName: string;
  teamAvatar: string;
  /** Answers this player submitted for the team. */
  submitted: number;
  correct: number;
  wrong: number;
  accuracyPct: number;
  points: number;
  /** Points earned as speed bonus. */
  speedBonus: number;
  bestStreak: number;
}

export interface TeamGameReportView {
  gameId: string;
  gameTitle: string;
  correct: number;
  total: number;
  points: number;
}

export interface TeamReportView {
  teamId: string;
  name: string;
  avatar: string;
  rank: number;
  score: number;
  bonusPoints: number;
  answered: number;
  correct: number;
  wrong: number;
  expired: number;
  accuracyPct: number;
  bestStreak: number;
  members: number;
  games: TeamGameReportView[];
}

export interface GameReportView {
  gameId: string;
  gameTitle: string;
  attempts: number;
  correctPct: number;
  points: number;
}

export interface BonusReportView {
  teamName: string;
  teamAvatar: string;
  attempts: number;
  /** Obstacles over all attempts (what the points are based on). */
  totalScore: number;
  bestScore: number;
  bestPlayerName: string | null;
}

export type ReportHighlightKind =
  | 'CLOSE_RACE'
  | 'LEAD_CHANGES'
  | 'LONGEST_STREAK'
  | 'MOST_ACCURATE'
  | 'PERFECT_GAME'
  | 'BIGGEST_SPEED_BONUS'
  | 'BEST_BONUS_RUN'
  | 'MVP_PLAYER'
  | 'HARDEST_QUESTION'
  | 'EASIEST_QUESTION'
  | 'MOST_MISSED';

export interface ReportHighlightView {
  kind: ReportHighlightKind;
  teamName: string | null;
  teamAvatar: string | null;
  playerName: string | null;
  /** A game title or a question the highlight is about. */
  detail: string | null;
  value: number;
}

/** What the big screen shows once the game is over. */
export interface FinalStatsView {
  answered: number;
  accuracyPct: number;
  highlights: ReportHighlightView[];
}

export interface SessionReportView {
  summary: HistoryItemView;
  teams: TeamReportView[];
  players: PlayerReportView[];
  games: GameReportView[];
  /** Every question that was answered, hardest first. */
  questions: QuestionStatView[];
  bonus: BonusReportView[];
  highlights: ReportHighlightView[];
}

/** Questions over every game still in the archive. */
export interface QuestionInsightsView {
  sessions: number;
  attempts: number;
  questions: QuestionStatView[];
}

export const protectRequestSchema = z.object({ protected: z.boolean() });
export type ProtectRequest = z.infer<typeof protectRequestSchema>;
