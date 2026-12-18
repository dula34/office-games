import type {
  GameInfoView,
  HistoryItemView,
  QuestionInsightsView,
  SessionReportView,
  QuestionCategory,
  HostSessionView,
  SessionDto,
  TeamSelection,
  WithServerTime,
} from '@office-games/shared';
import { request } from './client';

const session = (id: string) => `/api/sessions/${id}`;

export const hostApi = {
  login: (password: string) => request<{ token: string }>('POST', '/api/host/login', { password }),

  games: (token: string) => request<GameInfoView[]>('GET', '/api/games', undefined, token),

  create: (
    token: string,
    body: {
      durationMinutes: number | null;
      maxTeamSize: number | null;
      teamSelection: TeamSelection;
      questionLimit: number | null;
      gameLimits: Record<string, number>;
      /** Omitted means all topics. */
      categories?: QuestionCategory[];
      /** Omitted means all games. */
      gameIds?: string[];
      /** Keep the join QR code on the big screen during the game. */
      joinQrVisible?: boolean;
      /** Bonus game attempts per team; 0 turns the bonus off. */
      bonusAttempts?: number;
    },
  ) => request<SessionDto>('POST', '/api/sessions', body, token),

  view: (token: string, sessionId: string) =>
    request<WithServerTime<HostSessionView>>('GET', `${session(sessionId)}/host`, undefined, token),

  action: (token: string, sessionId: string, action: 'start' | 'pause' | 'resume' | 'end') =>
    request<SessionDto>('POST', `${session(sessionId)}/${action}`, undefined, token),

  extend: (token: string, sessionId: string, minutes: number) =>
    request<SessionDto>('POST', `${session(sessionId)}/extend`, { minutes }, token),

  setJoinQrVisible: (token: string, sessionId: string, visible: boolean) =>
    request<SessionDto>('POST', `${session(sessionId)}/join-qr`, { visible }, token),

  setLeaderboardHidden: (token: string, sessionId: string, hidden: boolean) =>
    request<SessionDto>('POST', `${session(sessionId)}/leaderboard-visibility`, { hidden }, token),

  movePlayer: (token: string, sessionId: string, playerId: string, teamId: string) =>
    request<SessionDto>(
      'POST',
      `${session(sessionId)}/players/${playerId}/team`,
      { teamId },
      token,
    ),

  history: (token: string) =>
    request<{ items: HistoryItemView[] }>('GET', '/api/host/history', undefined, token),

  historyReport: (token: string, sessionId: string) =>
    request<SessionReportView>('GET', `/api/host/history/${sessionId}`, undefined, token),

  questionInsights: (token: string) =>
    request<QuestionInsightsView>('GET', '/api/host/history/questions', undefined, token),

  setProtected: (token: string, sessionId: string, value: boolean) =>
    request<null>('PUT', `/api/host/history/${sessionId}/protected`, { protected: value }, token),

  deleteGame: (token: string, sessionId: string) =>
    request<null>('DELETE', `/api/host/history/${sessionId}`, undefined, token),

  removePlayer: (token: string, sessionId: string, playerId: string) =>
    request<SessionDto>(
      'POST',
      `${session(sessionId)}/players/${playerId}/remove`,
      undefined,
      token,
    ),
};
