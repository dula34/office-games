import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  answerRequestSchema,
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
  type HealthResponse,
} from '@office-games/shared';
import type { PlayService } from '../../application/playService.js';
import type { SessionService } from '../../application/sessionService.js';
import type { Clock, SessionRepository } from '../../domain/ports.js';
import { DomainError } from '../../domain/errors.js';
import type { Session } from '../../domain/session.js';
import type { HostAuth } from './hostAuth.js';
import type { LoginThrottle } from './loginThrottle.js';

export interface RouteDeps {
  sessionService: SessionService;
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
    return { player, session: sessionDto(session) };
  });

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/leave', async (request) => {
    const { playerId } = leaveRequestSchema.parse(request.body);
    return sessionDto(await sessionService.leave(request.params.sessionId, playerId));
  });

  app.post<{ Params: SessionParams & { playerId: string } }>(
    '/api/sessions/:sessionId/players/:playerId/remove',
    host,
    async (request) =>
      sessionDto(await sessionService.leave(request.params.sessionId, request.params.playerId)),
  );

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/teams', async (request) => {
    const { playerId, name } = createTeamRequestSchema.parse(request.body);
    return sessionDto(await sessionService.createTeam(request.params.sessionId, playerId, name));
  });

  app.get<{ Params: SessionParams & { playerId: string } }>(
    '/api/sessions/:sessionId/players/:playerId',
    async (request) =>
      timed(await sessionService.getPlayerState(request.params.sessionId, request.params.playerId)),
  );

  app.post<{ Params: SessionParams }>('/api/sessions/:sessionId/team', async (request) => {
    const { playerId, teamId } = chooseTeamRequestSchema.parse(request.body);
    return sessionDto(await sessionService.chooseTeam(request.params.sessionId, playerId, teamId));
  });

  // --- Team play ----------------------------------------------------------------------------

  app.get<{ Params: TeamParams }>(
    '/api/sessions/:sessionId/teams/:teamId/dashboard',
    async (request) =>
      timed(await playService.getTeamDashboard(request.params.sessionId, request.params.teamId)),
  );

  app.get<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId',
    async (request) => {
      const { sessionId, teamId, gameId } = request.params;
      return timed(await playService.getGameState(sessionId, teamId, gameId));
    },
  );

  app.get<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/review',
    async (request) => {
      const { sessionId, teamId, gameId } = request.params;
      return timed(await playService.getGameReview(sessionId, teamId, gameId));
    },
  );

  app.post<{ Params: GameParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/open',
    async (request) => {
      const { sessionId, teamId, gameId } = request.params;
      return timed(await playService.openGame(sessionId, teamId, gameId));
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/open',
    async (request) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      return timed(await playService.openQuestion(sessionId, teamId, gameId, questionId));
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/hint',
    async (request) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      return timed(await playService.revealHint(sessionId, teamId, gameId, questionId));
    },
  );

  app.post<{ Params: QuestionParams }>(
    '/api/sessions/:sessionId/teams/:teamId/games/:gameId/questions/:questionId/answer',
    async (request) => {
      const { sessionId, teamId, gameId, questionId } = request.params;
      const { playerId, answer } = answerRequestSchema.parse(request.body);
      return timed(
        await playService.submitAnswer(sessionId, teamId, gameId, playerId, questionId, answer),
      );
    },
  );

  app.post<{ Params: TeamParams }>(
    '/api/sessions/:sessionId/teams/:teamId/bonus/runs',
    async (request) => {
      const { sessionId, teamId } = request.params;
      const { playerId, score, durationMs } = bonusRunRequestSchema.parse(request.body);
      return timed(
        await playService.submitBonusRun(sessionId, teamId, playerId, score, durationMs),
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

function sessionDto(session: Session) {
  return {
    id: session.id,
    pin: session.pin,
    status: session.status,
    durationMs: session.durationMs,
    maxTeamSize: session.maxTeamSize,
    teamSelection: session.teamSelection,
    teams: session.teams,
    players: session.players,
  };
}
