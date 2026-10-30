import type { GameProgressStatus, GameType, SessionStatus } from './session.js';
import type { AnswerDto } from './protocol.js';

/** Read models returned by the REST API. They never contain a correct answer before reveal. */

export interface PublicQuestionView {
  id: string;
  index: number;
  prompt: string;
  media?: string;
  answerType: 'choice' | 'boolean' | 'number';
  options?: string[];
  timeLimitSec: number;
  opened: boolean;
  /** Remaining question time in session active time; null until the question is opened. */
  remainingMs: number | null;
}

export interface RevealView {
  questionId: string;
  /** The answered question, so clients can show it next to the correct answer. */
  prompt: string;
  media?: string;
  answerType: 'choice' | 'boolean' | 'number';
  options?: string[];
  outcome: 'ANSWERED' | 'EXPIRED';
  isCorrect: boolean;
  basePoints: number;
  bonusPoints: number;
  points: number;
  givenAnswer: AnswerDto | null;
  correctAnswer: AnswerDto;
  explanation: string;
  submittedBy: string | null;
}

export interface GameStateView {
  gameId: string;
  status: GameProgressStatus;
  answered: number;
  total: number;
  points: number;
  question: PublicQuestionView | null;
  lastResult: RevealView | null;
}

export interface GameSummaryView {
  gameId: string;
  type: GameType;
  title: string;
  status: GameProgressStatus;
  answered: number;
  total: number;
  points: number;
}

export interface TeamDashboardView {
  teamId: string;
  teamName: string;
  score: number;
  rank: number;
  sessionStatus: SessionStatus;
  durationMs: number;
  remainingMs: number;
  games: GameSummaryView[];
}

export interface RankedTeamView {
  teamId: string;
  score: number;
  lastScoredAtActiveMs: number | null;
  completedGames: number;
  rank: number;
}

export interface SessionOverviewView {
  sessionId: string;
  pin: string;
  status: SessionStatus;
  durationMs: number;
  remainingMs: number;
  teams: { id: string; name: string; memberCount: number }[];
  leaderboard: RankedTeamView[];
}

export interface PlayerDto {
  id: string;
  name: string;
  teamId: string | null;
}

export interface SessionDto {
  id: string;
  pin: string;
  status: SessionStatus;
  durationMs: number;
  teams: { id: string; name: string }[];
  players: PlayerDto[];
}

export interface JoinResponse {
  player: PlayerDto;
  session: SessionDto;
}

/** Every state response carries the server clock so clients can correct their local offset. */
export type WithServerTime<T> = T & { serverTimeMs: number };
