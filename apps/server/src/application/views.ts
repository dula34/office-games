import type { GameProgressStatus, GameType, SessionStatus } from '@office-games/shared';
import type { Answer } from '../domain/question.js';
import type { RankedTeam } from '../domain/leaderboard.js';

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
  outcome: 'ANSWERED' | 'EXPIRED';
  isCorrect: boolean;
  basePoints: number;
  bonusPoints: number;
  points: number;
  givenAnswer: Answer | null;
  correctAnswer: Answer;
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
  remainingMs: number;
  games: GameSummaryView[];
}

export interface SessionOverviewView {
  sessionId: string;
  pin: string;
  status: SessionStatus;
  durationMs: number;
  remainingMs: number;
  teams: { id: string; name: string; memberCount: number }[];
  leaderboard: RankedTeam[];
}
