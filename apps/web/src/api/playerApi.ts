import type {
  AnswerDto,
  BonusStartView,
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
import { usePlayerStore } from '../player/playerStore';
import { request } from './client';

const teamPath = (sessionId: string, teamId: string) =>
  `/api/sessions/${sessionId}/teams/${teamId}`;
const gamePath = (sessionId: string, teamId: string, gameId: string) =>
  `${teamPath(sessionId, teamId)}/games/${gameId}`;

function playerRequest<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const token = usePlayerStore.getState().identity?.token;
  return request<T>(method, path, body, undefined, token ? { 'x-player-token': token } : undefined);
}

export const playerApi = {
  /** Public overview by PIN; used by the join screen to list teams. */
  lobby: (pin: string) =>
    request<WithServerTime<SessionOverviewView>>('GET', `/api/display/${pin}`),

  join: (body: {
    pin: string;
    name: string;
    playerId?: string;
    teamId?: string;
    createTeam?: { name?: string; avatar?: string };
  }) => request<JoinResponse>('POST', '/api/join', body),

  /** The player's own situation: team (if any), lobby teams and capacity. */
  me: (sessionId: string, playerId: string) =>
    playerRequest<WithServerTime<PlayerStateView>>(
      'GET',
      `/api/sessions/${sessionId}/players/${playerId}`,
    ),

  createTeam: (sessionId: string, playerId: string, name?: string, avatar?: string) =>
    playerRequest<SessionDto>('POST', `/api/sessions/${sessionId}/teams`, {
      playerId,
      name,
      avatar,
    }),

  leave: (sessionId: string, playerId: string) =>
    playerRequest<SessionDto>('POST', `/api/sessions/${sessionId}/leave`, { playerId }),

  chooseTeam: (sessionId: string, playerId: string, teamId: string) =>
    playerRequest<SessionDto>('POST', `/api/sessions/${sessionId}/team`, { playerId, teamId }),

  dashboard: (sessionId: string, teamId: string) =>
    playerRequest<WithServerTime<TeamDashboardView>>(
      'GET',
      `${teamPath(sessionId, teamId)}/dashboard`,
    ),

  review: (sessionId: string, teamId: string, gameId: string) =>
    playerRequest<WithServerTime<GameReviewView>>(
      'GET',
      `${gamePath(sessionId, teamId, gameId)}/review`,
    ),

  game: (sessionId: string, teamId: string, gameId: string) =>
    playerRequest<WithServerTime<GameStateView>>('GET', gamePath(sessionId, teamId, gameId)),

  openGame: (sessionId: string, teamId: string, gameId: string) =>
    playerRequest<WithServerTime<GameStateView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/open`,
    ),

  openQuestion: (sessionId: string, teamId: string, gameId: string, questionId: string) =>
    playerRequest<WithServerTime<GameStateView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/open`,
    ),

  revealHint: (sessionId: string, teamId: string, gameId: string, questionId: string) =>
    playerRequest<WithServerTime<GameStateView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/hint`,
    ),

  startBonus: (sessionId: string, teamId: string) =>
    playerRequest<WithServerTime<BonusStartView>>(
      'POST',
      `${teamPath(sessionId, teamId)}/bonus/start`,
    ),

  bonusRun: (
    sessionId: string,
    teamId: string,
    playerId: string,
    run: { runToken: string; score: number; durationMs: number },
  ) =>
    playerRequest<WithServerTime<BonusView>>('POST', `${teamPath(sessionId, teamId)}/bonus/runs`, {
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
    playerRequest<WithServerTime<RevealView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/answer`,
      { playerId, answer },
    ),

  claimAnswer: (
    sessionId: string,
    teamId: string,
    gameId: string,
    questionId: string,
    playerId: string,
  ) =>
    playerRequest<WithServerTime<GameStateView>>(
      'POST',
      `${gamePath(sessionId, teamId, gameId)}/questions/${questionId}/answering`,
      { playerId },
    ),

  releaseAnswer: (sessionId: string, teamId: string, gameId: string, playerId: string) =>
    playerRequest<void>('POST', `${gamePath(sessionId, teamId, gameId)}/answering/release`, {
      playerId,
    }),
};

export const mediaUrl = (media: string) => `/api/media/${media}`;
