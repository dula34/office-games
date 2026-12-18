import type {
  GameProgressStatus,
  GameType,
  QuestionCategory,
  SessionStatus,
  TeamSelection,
} from './session.js';
import type { AnswerDto } from './protocol.js';
import type { FinalStatsView } from './history.js';

/** Read models returned by the REST API. They never contain a correct answer before reveal. */

export type AnswerType = 'choice' | 'boolean' | 'number' | 'order' | 'pairs' | 'line';

/** The two columns of a matching question; the right column is already shuffled. */
export interface PairsView {
  left: string[];
  right: string[];
}

export interface PublicQuestionView {
  id: string;
  index: number;
  category: QuestionCategory | null;
  prompt: string;
  media?: string;
  answerType: AnswerType;
  /** Choices of a choice question, or the items of an ordering question in display order. */
  options?: string[];
  /** Code lines of a "find the line" question. */
  lines?: string[];
  /** Language id of a code listing, so the UI can name it. */
  language?: string;
  pairs?: PairsView;
  /** Hints revealed so far (progressive-hint questions only). */
  hints?: string[];
  hintsTotal?: number;
  timeLimitSec: number;
  opened: boolean;
  /** Remaining question time in session active time; null until the question is opened. */
  remainingMs: number | null;
}

export interface RevealView {
  questionId: string;
  category: QuestionCategory | null;
  /** The answered question, so clients can show it next to the correct answer. */
  prompt: string;
  media?: string;
  answerType: AnswerType;
  options?: string[];
  lines?: string[];
  language?: string;
  pairs?: PairsView;
  /** Every hint of a progressive-hint question, shown after the question is resolved. */
  hints?: string[];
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

/** One resolved question of a team, in the order the team played it. */
export interface ReviewItemView extends RevealView {
  index: number;
  /** Nickname of the teammate who answered; null for an expired question or a player who left. */
  submittedByName: string | null;
}

export interface GameReviewView {
  gameId: string;
  title: string;
  total: number;
  points: number;
  items: ReviewItemView[];
}

export interface GameStateView {
  gameId: string;
  status: GameProgressStatus;
  answered: number;
  total: number;
  points: number;
  question: PublicQuestionView | null;
  lastResult: RevealView | null;
  /** Correct answers in a row at the end of this game, for the celebration. */
  streak: number;
  /** The teammate who is composing an answer right now; others wait for them. */
  answering: AnsweringView | null;
}

export interface AnsweringView {
  playerId: string;
  playerName: string;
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

export type BonusStatus = 'DISABLED' | 'LOCKED' | 'AVAILABLE' | 'EXHAUSTED';

/** The bonus game: unlocked once a team has completed every game of the session. */
export interface BonusView {
  status: BonusStatus;
  attemptsMax: number;
  attemptsUsed: number;
  bestScore: number;
  /** Points of all attempts together (already part of the team score). */
  points: number;
}

export interface MemberStatsView {
  id: string;
  name: string;
  answered: number;
  correct: number;
  wrong: number;
  points: number;
}

/** How a team is doing: answers by outcome, how far through its questions, and per member. */
export interface TeamStatsView {
  answered: number;
  correct: number;
  wrong: number;
  /** Questions that timed out without an answer. */
  expired: number;
  totalQuestions: number;
  /** Resolved questions (answered or expired) as a share of all of the team's questions. */
  progressPct: number;
  members: MemberStatsView[];
}

export interface TeamDashboardView {
  teamId: string;
  teamName: string;
  teamAvatar: string;
  /** Everyone currently in the team, so players can see who they play with. */
  members: { id: string; name: string }[];
  score: number;
  rank: number;
  sessionStatus: SessionStatus;
  /** Null when the session has no time limit. */
  durationMs: number | null;
  remainingMs: number | null;
  /** Active time since the start, for sessions without a limit. */
  elapsedMs: number;
  games: GameSummaryView[];
  bonus: BonusView;
  stats: TeamStatsView;
}

export interface RankedTeamView {
  teamId: string;
  stats: Omit<TeamStatsView, 'members'>;
  score: number;
  lastScoredAtActiveMs: number | null;
  completedGames: number;
  rank: number;
}

/** A notable moment the big screen celebrates; ordered by `atActiveMs`, newest first. */
export type HighlightKind =
  'LEAD_CHANGE' | 'STREAK' | 'PERFECT_GAME' | 'GAME_COMPLETED' | 'BONUS_RUN';

export interface HighlightView {
  kind: HighlightKind;
  teamId: string;
  teamName: string;
  teamAvatar: string;
  /** Empty for events that belong to no game (lead change, bonus run). */
  gameTitle: string;
  /** Streak length, game points or bonus score; 0 for a lead change. */
  value: number;
  /** The team that lost the lead (LEAD_CHANGE only). */
  otherTeamName: string | null;
  /** Session active time of the event. */
  atActiveMs: number;
}

export type AwardKind = 'MVP' | 'LIGHTNING' | 'STREAK' | 'ACCURACY';

/** A live prize: the player (or team streak) that currently leads one category. */
export interface AwardView {
  kind: AwardKind;
  /** The player; the best team streak names no player. */
  playerName: string | null;
  teamId: string;
  teamName: string;
  teamAvatar: string;
  /** Correct answers, bonus points, streak length or accuracy in percent. */
  value: number;
}

/** A team as players and screens see it while forming and playing. */
export interface TeamSummaryView {
  id: string;
  name: string;
  avatar: string;
  memberCount: number;
  /** Player names, in join order. */
  members: string[];
}

export interface SessionOverviewView {
  sessionId: string;
  pin: string;
  /** Absolute URL players open (or scan) to join this session. */
  joinUrl: string;
  /** Null when teams have no size limit. */
  maxTeamSize: number | null;
  teamSelection: TeamSelection;
  /** Players who joined but have no team yet (teams are formed when the game starts). */
  unassignedCount: number;
  status: SessionStatus;
  durationMs: number | null;
  remainingMs: number | null;
  elapsedMs: number;
  gameCount: number;
  answeredTotal: number;
  /** True while the big screen hides scores and order (public view only). */
  leaderboardHidden: boolean;
  /** True while the big screen should keep the join QR code visible during the game. */
  joinQrVisible: boolean;
  teams: TeamSummaryView[];
  leaderboard: RankedTeamView[];
  highlights: HighlightView[];
  awards: AwardView[];
  /** Closing statistics; null until the game is finished. */
  finale: FinalStatsView | null;
}

export interface HostTeamView {
  id: string;
  name: string;
  avatar: string;
  memberCount: number;
  score: number;
  completedGames: number;
  answered: number;
  /** Title of the game with an open question right now, if any. */
  currentGameTitle: string | null;
}

/** What the host can choose from: every game and how many questions it has. */
export interface GameInfoView {
  id: string;
  type: GameType;
  title: string;
  questionCount: number;
  /** Questions per topic, so the host can see what a topic selection leaves. */
  categoryCounts: Partial<Record<QuestionCategory, number>>;
  /** Sum of the question time limits per topic, for the minimum session duration. */
  categorySeconds: Partial<Record<QuestionCategory, number>>;
}

export interface QuestionPlanView {
  gameId: string;
  title: string;
  available: number;
  /** How many questions each team plays in this game. */
  selected: number;
}

export interface HostSessionView extends SessionOverviewView {
  questionPlan: QuestionPlanView[];
  players: PlayerDto[];
  teamProgress: HostTeamView[];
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
  durationMs: number | null;
  maxTeamSize: number | null;
  teamSelection: TeamSelection;
  teams: { id: string; name: string; avatar: string }[];
  players: PlayerDto[];
}

/** What a single player needs to know before and after the teams are formed. */
export interface PlayerStateView {
  player: PlayerDto;
  status: SessionStatus;
  maxTeamSize: number | null;
  teamSelection: TeamSelection;
  teams: TeamSummaryView[];
}

export interface BonusStartView {
  runToken: string;
}

export interface JoinResponse {
  player: PlayerDto;
  playerToken: string;
  session: SessionDto;
}

/** Every state response carries the server clock so clients can correct their local offset. */
export type WithServerTime<T> = T & { serverTimeMs: number };
