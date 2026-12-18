import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  answerRequestSchema,
  answeringRequestSchema,
  bonusRunRequestSchema,
  chooseTeamRequestSchema,
  createTeamRequestSchema,
  createSessionRequestSchema,
  extendRequestSchema,
  healthResponseSchema,
  hostLoginRequestSchema,
  joinRequestSchema,
  leaveRequestSchema,
  joinQrVisibilityRequestSchema,
  leaderboardVisibilityRequestSchema,
  moveTeamRequestSchema,
  protectRequestSchema,
  type HealthResponse,
} from '@office-games/shared';
import type { HistoryService } from '../../application/historyService.js';
import type { PlayService } from '../../application/playService.js';
import type { SessionService } from '../../application/sessionService.js';
import type { Clock, SessionRepository } from '../../domain/ports.js';
import { DomainError } from '../../domain/errors.js';
import type { Player, Session } from '../../domain/session.js';
import type { HostAuth } from './hostAuth.js';
import type { LoginThrottle } from './loginThrottle.js';

export interface RouteDeps {
  sessionService: SessionService;
  historyService: HistoryService;
  playService: PlayService;
  sessions: SessionRepository;
  hostAuth: HostAuth;
  loginThrottle: LoginThrottle;
  clock: Clock;
}

interface SessionParams {
  sessionId: string;
}
interface TeamParams extends SessionParams {
  teamId: string;
}
interface GameParams extends TeamParams {
  gameId: string;
}
interface QuestionParams extends GameParams {
  questionId: string;
}

export function registerRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { sessionService, playService, hostAuth, loginThrottle, clock } = deps;

  /** Every state response carries the server clock so clients can correct their local offset. */
  const timed = <T extends object>(data: T) => ({ serverTimeMs: clock.now(), ...data });

  const requireHost = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!hostAuth.verify(request.headers.authorization)) {
      return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Host login required' });
    }
  };
  const host = { preHandler: requireHost };

  const authenticatePlayer = async (
    sessionId: string,
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<Player | null> => {
    const raw = request.headers['x-player-token'];
    const token = Array.isArray(raw) ? raw[0] : raw;
    if (!token) {
      await reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Player token required' });
      return null;
    }
    const session = await deps.sessions.findById(sessionId);
    if (!session) {
      throw new DomainError('SESSION_NOT_FOUND', `Session ${sessionId} not found`);
    }
    const player = session.players.find((candidate) => matchesToken(candidate.token, token));
    if (!player) {
      await reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Invalid player token' });
      return null;
    }
    return player;
  };

  const requirePlayer = async (
    sessionId: string,
    playerId: string,
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<Player | null> => {
    const player = await authenticatePlayer(sessionId, request, reply);
    if (!player) return null;
    if (player.id !== playerId) {
      await reply
        .status(403)
        .send({ error: 'PLAYER_MISMATCH', message: 'Token does not match the requested player' });
      return null;
    }
    return player;
  };

  const requireTeamMember = async (
    sessionId: string,
    teamId: string,
    request: FastifyRequest,
    reply: FastifyReply,
    expectedPlayerId?: string,
  ): Promise<Player | null> => {
    const player = await authenticatePlayer(sessionId, request, reply);
    if (!player) return null;
    if (player.teamId !== teamId || (expectedPlayerId && player.id !== expectedPlayerId)) {
      await reply
        .status(403)
        .send({ error: 'PLAYER_NOT_IN_TEAM', message: `Player is not in team ${teamId}` });
      return null;
    }
    return player;
  };

  app.get('/api/health', async (): Promise<HealthResponse> =>
    healthResponseSchema.parse({ status: 'ok' }),
  );

  // --- Host ---------------------------------------------------------------------------------

  app.post('/api/host/login', async (request, reply) => {
    if (loginThrottle.isBlocked(request.ip)) {
      return reply
        .status(429)
        .send({ error: 'TOO_MANY_ATTEMPTS', message: 'Too many failed logins, try again later' });
    }
    const { password } = hostLoginRequestSchema.parse(request.body);
    const token = hostAuth.login(password);
    if (!token) {
      loginThrottle.recordFailure(request.ip);
      return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Wrong password' });
    }
    loginThrottle.reset(request.ip);
    return { token };
  });

  app.get('/api/host/history', host, async () => ({
    items: await deps.historyService.list(),
  }));

  app.get('/api/host/history/questions', host, async () => deps.historyService.questionInsights());

  app.get<{ Params: SessionParams }>('/api/host/history/:sessionId', host, async (request) =>
    deps.historyService.report(request.params.sessionId),
  );

  app.put<{ Params: SessionParams }>(
    '/api/host/history/:sessionId/protected',
    host,
    async (request, reply) => {
      const { protected: value } = protectRequestSchema.parse(request.body);
      await deps.historyService.setProtected(request.params.sessionId, value);
      return reply.status(204).send();
    },
  );

  app.delete<{ Params: SessionParams }>(
    '/api/host/history/:sessionId',
    host,
    async (request, reply) => {
      await deps.historyService.remove(request.params.sessionId);
      return reply.status(204).send();
    },
  );

  app.post('/api/sessions', host, async (request, reply) => {
    const session = await sessionService.createSession(
      createSessionRequestSchema.parse(request.body),
    );
    return reply.status(201).send(sessionDto(session));
  });

  app.get<{ Params: SessionParams }>('/api/sessions/:sessionId/overview', host, async (request) =>
    timed(await sessionService.getOverview(request.params.sessionId)),
  );

  app.get('/api/games', host, async () => sessionService.getGamesInfo());

  app.get<{ Params: SessionParams }>('/api/sessions/:sessionId/host', host, async (request) =>
    timed(await sessionService.getHostView(request.params.sessionId)),
  );

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/join-qr', host, async (request) => {
    const { visible } = joinQrVisibilityRequestSchema.parse(request.body);
    return timed(
      sessionDto(await sessionService.setJoinQrVisible(request.params.sessionId, visible)),
    );
  });

  app.post<{ Params: SessionParams }>(
    '/api/sessions/:sessionId/leaderboard-visibility',
    host,
    async (request) => {
      const { hidden } = leaderboardVisibilityRequestSchema.parse(request.body);
      return timed(
        sessionDto(await sessionService.setLeaderboardHidden(request.params.sessionId, hidden)),
      );
    },
  );

  for (const action of ['start', 'pause', 'resume', 'end'] as const) {
    app.post<{ Params: SessionParams }>(
      `/api/sessions/:sessionId/${action}`,
      host,
      async (request) => timed(sessionDto(await sessionService[action](request.params.sessionId))),
    );
  }

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/extend', host, async (request) => {
    const { minutes } = extendRequestSchema.parse(request.body);
    return timed(sessionDto(await sessionService.extend(request.params.sessionId, minutes)));
  });

  app.post<{ Params: SessionParams & { playerId: string } }>(
    '/api/sessions/:sessionId/players/:playerId/team',
    host,
    async (request) => {
      const { teamId } = moveTeamRequestSchema.parse(request.body);
      const { sessionId, playerId } = request.params;
      return sessionDto(await sessionService.chooseTeam(sessionId, playerId, teamId, true));
    },
  );

  // --- Players ------------------------------------------------------------------------------

  app.post('/api/join', async (request) => {
    const { session, player } = await sessionService.joinSession(
      joinRequestSchema.parse(request.body),
    );
    return {
      player: publicPlayer(player),
      playerToken: player.token ?? '',
      session: sessionDto(session),
    };
  });

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/leave', async (request, reply) => {
    const { playerId } = leaveRequestSchema.parse(request.body);
    if (!(await requirePlayer(request.params.sessionId, playerId, request, reply))) return;
    return sessionDto(await sessionService.leave(request.params.sessionId, playerId));
  });

  app.post<{ Params: SessionParams & { playerId: string } }>(
    '/api/sessions/:sessionId/players/:playerId/remove',
    host,
    async (request) =>
      sessionDto(await sessionService.leave(request.params.sessionId, request.params.playerId)),
  );

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/teams', async (request, reply) => {
    const { playerId, name, avatar } = createTeamRequestSchema.parse(request.body);
    if (!(await requirePlayer(request.params.sessionId, playerId, request, reply))) return;
    return sessionDto(
      await sessionService.createTeam(request.params.sessionId, playerId, name, avatar),
    );
  });

  app.get<{ Params: SessionParams & { playerId: string } }>(
    '/api/sessions/:sessionId/players/:playerId',
    async (request, reply) => {
      if (
        !(await requirePlayer(request.params.sessionId, request.params.playerId, request, reply))
      ) {
        return;
      }
      return timed(
        await sessionService.getPlayerState(request.params.sessionId, request.params.playerId),
      );
    },
  );

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/team', async (request, reply) => {
    const { playerId, teamId } = chooseTeamRequestSchema.parse(request.body);
    if (!(await requirePlayer(request.params.sessionId, playerId, request, reply))) return;
    return sessionDto(await sessionService.chooseTeam(request.params.sessionId, playerId, teamId));
  });

  // --- Team play ----------------------------------------------------------------------------

  app.get<{ Params: TeamParams }>(
    '/api/sessions/:sessionId/teams/:teamId/dashboard',
    async (request, reply) => {
      if (
        !(await requireTeamMember(request.params.sessionId, request.params.teamId, request, reply))
      ) {
        return;
      }
      return timed(
        await playService.getTeamDashboard(request.params.sessionId, request.params.teamId),
      );
    },
  );

  app.get<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId',
    async (request, reply) => {
      const { sessionId, teamId, gameId } = request.params;
      if (!(await requireTeamMember(sessionId, teamId, request, reply))) return;
      return timed(await playService.getGameState(sessionId, teamId, gameId));
    },
  );

  app.get<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/review',
    async (request, reply) => {
      const { sessionId, teamId, gameId } = request.params;
      if (!(await requireTeamMember(sessionId, teamId, request, reply))) return;
      return timed(await playService.getGameReview(sessionId, teamId, gameId));
    },
  );

  app.post<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/open',
    async (request, reply) => {
      const { sessionId, teamId, gameId } = request.params;
      if (!(await requireTeamMember(sessionId, teamId, request, reply))) return;
      return timed(await playService.openGame(sessionId, teamId, gameId));
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/open',
    async (request, reply) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      if (!(await requireTeamMember(sessionId, teamId, request, reply))) return;
      return timed(await playService.openQuestion(sessionId, teamId, gameId, questionId));
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/hint',
    async (request, reply) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      if (!(await requireTeamMember(sessionId, teamId, request, reply))) return;
      return timed(await playService.revealHint(sessionId, teamId, gameId, questionId));
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/answer',
    async (request, reply) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      const { playerId, answer } = answerRequestSchema.parse(request.body);
      if (!(await requireTeamMember(sessionId, teamId, request, reply, playerId))) return;
      return timed(
        await playService.submitAnswer(sessionId, teamId, gameId, playerId, questionId, answer),
      );
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/answering',
    async (request, reply) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      const { playerId } = answeringRequestSchema.parse(request.body);
      if (!(await requireTeamMember(sessionId, teamId, request, reply, playerId))) return;
      return timed(await playService.claimAnswer(sessionId, teamId, gameId, playerId, questionId));
    },
  );

  app.post<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/answering/release',
    async (request, reply) => {
      const { sessionId, teamId, gameId } = request.params;
      const { playerId } = answeringRequestSchema.parse(request.body);
      if (!(await requireTeamMember(sessionId, teamId, request, reply, playerId))) return;
      await playService.releaseAnswer(sessionId, teamId, gameId, playerId);
      return reply.code(204).send();
    },
  );

  app.post<{ Params: TeamParams }>(
    '/api/sessions/:sessionId/teams/:teamId/bonus/start',
    async (request, reply) => {
      const { sessionId, teamId } = request.params;
      const player = await requireTeamMember(sessionId, teamId, request, reply);
      if (!player) return;
      return timed(await playService.startBonusRun(sessionId, teamId, player.id));
    },
  );

  app.post<{ Params: TeamParams }>(
    '/api/sessions/:sessionId/teams/:teamId/bonus/runs',
    async (request, reply) => {
      const { sessionId, teamId } = request.params;
      const { playerId, runToken, score, durationMs } = bonusRunRequestSchema.parse(request.body);
      if (!(await requireTeamMember(sessionId, teamId, request, reply, playerId))) return;
      return timed(
        await playService.submitBonusRun(sessionId, teamId, playerId, score, durationMs, runToken),
      );
    },
  );

  // --- Big screen ---------------------------------------------------------------------------

  app.get<{ Params: { pin: string } }>('/api/display/:pin', async (request) => {
    const session = await deps.sessions.findByPin(request.params.pin);
    if (!session)
      throw new DomainError('SESSION_NOT_FOUND', `No session with PIN ${request.params.pin}`);
    return timed(await sessionService.getDisplayOverview(session.id));
  });
}

function matchesToken(expected: string | undefined, given: string): boolean {
  if (!expected) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function publicPlayer(player: Player) {
  return { id: player.id, name: player.name, teamId: player.teamId };
}

function sessionDto(session: Session) {
  return {
    id: session.id,
    pin: session.pin,
    status: session.status,
    durationMs: session.durationMs,
    maxTeamSize: session.maxTeamSize,
    teamSelection: session.teamSelection,
    teams: session.teams,
    players: session.players.map(publicPlayer),
  };
}
