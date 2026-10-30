import type { HostSessionView, SessionDto, WithServerTime } from '@office-games/shared';
import { request } from './client';

const session = (id: string) => `/api/sessions/${id}`;

export const hostApi = {
  login: (password: string) => request<{ token: string }>('POST', '/api/host/login', { password }),

  create: (token: string, body: { durationMinutes: number; teamNames: string[] }) =>
    request<SessionDto>('POST', '/api/sessions', body, token),

  view: (token: string, sessionId: string) =>
    request<WithServerTime<HostSessionView>>('GET', `${session(sessionId)}/host`, undefined, token),

  action: (token: string, sessionId: string, action: 'start' | 'pause' | 'resume' | 'end') =>
    request<SessionDto>('POST', `${session(sessionId)}/${action}`, undefined, token),

  extend: (token: string, sessionId: string, minutes: number) =>
    request<SessionDto>('POST', `${session(sessionId)}/extend`, { minutes }, token),

  setLeaderboardHidden: (token: string, sessionId: string, hidden: boolean) =>
    request<SessionDto>('POST', `${session(sessionId)}/leaderboard-visibility`, { hidden }, token),

  removePlayer: (token: string, sessionId: string, playerId: string) =>
    request<SessionDto>(
      'POST',
      `${session(sessionId)}/players/${playerId}/remove`,
      undefined,
      token,
    ),
};
