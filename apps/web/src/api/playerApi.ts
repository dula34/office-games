import type {
  AnswerDto,
  GameReviewView,
  GameStateView,
  JoinResponse,
  PlayerStateView,
  RevealView,
  SessionDto,
  SessionOverviewView,
  BonusView,
  TeamDashboardView,
  WithServerTime,
} from '@office-games/shared';
import { request } from './client';

const teamPath = (sessionId: string, teamId: string) =>
  `/api/sessions/${sessionId}/teams/${teamId}`;
const gamePath = (sessionId: string, teamId: string, gameId: string) =>
  `${teamPath(sessionId, teamId)}/games/${gameId}`;

export const playerApi = {
  /** Public overview by PIN; used by the join screen to list teams. */
  lobby: (pin: string) =>
    request<WithServerTime<SessionOverviewView>>('GET', `/api/display/${pin}`),

  join: (body: {
    pin: string;
    name: string;
    playerId?: string;
    teamId?: string;
    createTeam?: { name?: string };
  }) => request<JoinResponse>('POST', '/api/join', body),

  /** The player's own situation: team (if any), lobby teams and capacity. */
  me: (sessionId: string, playerId: string) =>
    request<WithServerTime<PlayerStateView>>(
      'GET',
      `/api/sessions/${sessionId}/players/${playerId}`,
    ),

  createTeam: (sessionId: string, playerId: string, name?: string) =>
    request<SessionDto>('POST', `/api/sessions/${sessionId}/teams`, { playerId, name }),

  leave: (sessionId: string, playerId: string) =>
    request<SessionDto>('POST', `/api/sessions/${sessionId}/leave`, { playerId }),

  chooseTeam: (sessionId: string, playerId: string, teamId: string) =>
    request<SessionDto>('POST', `/api/sessions/${sessionId}/team`, { playerId, teamId }),

  dashboard: (sessionId: string, teamId: string) =>
    request<WithServerTime<TeamDashboardView>>('GET', `${teamPath(sessionId, teamId)}/dashboard`),

  review: (sessionId: string, teamId: string, gameId: string) =>
    request<WithServerTime<GameReviewView>>('GET', `${gamePath(sessionId, teamId, gameId)}/review`),

  game: (sessionId: string, teamId: string, gameId: string) =>
    request<WithServerTime<GameStateView>>('GET', gamePath(sessionId, teamId, gameId)),

  openGame: (sessionId: string, teamId: string, gameId: string) =>
    request<WithServerTime<GameStateView>>('POST', `${gamePath(sessionId, teamId, gameId)}/open`),

  openQuestion: (sessionId: string, teamId: string, gameId: string, questionId: string) =>
    request<WithServerTime<GameStateView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/open`,
    ),

  revealHint: (sessionId: string, teamId: string, gameId: string, questionId: string) =>
    request<WithServerTime<GameStateView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/hint`,
    ),

  bonusRun: (
    sessionId: string,
    teamId: string,
    playerId: string,
    run: { score: number; durationMs: number },
  ) =>
    request<WithServerTime<BonusView>>('POST', `${teamPath(sessionId, teamId)}/bonus/runs`, {
      playerId,
      ...run,
    }),

  answer: (
    sessionId: string,
    teamId: string,
    gameId: string,
    questionId: string,
    playerId: string,
    answer: AnswerDto,
  ) =>
    request<WithServerTime<RevealView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/answer`,
      { playerId, answer },
    ),
};

export const mediaUrl = (media: string) => `/api/media/${media}`;
