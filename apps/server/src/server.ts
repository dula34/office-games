import type { FastifyInstance } from 'fastify';
import { CryptoIdGenerator } from './adapters/cryptoIdGenerator.js';
import { JsonContentRepository } from './adapters/content/jsonContentRepository.js';
import { buildApp } from './adapters/http/app.js';
import { HostAuth } from './adapters/http/hostAuth.js';
import { SqliteSessionRepository } from './adapters/persistence/sqlite/sqliteSessionRepository.js';
import { SessionSweeper } from './adapters/scheduler/sessionSweeper.js';
import { SystemClock } from './adapters/systemClock.js';
import { WebSocketHub } from './adapters/ws/webSocketHub.js';
import { PlayService } from './application/playService.js';
import { SessionLifecycle } from './application/sessionLifecycle.js';
import { SessionService } from './application/sessionService.js';
import type { ServerConfig } from './config.js';

export interface Server {
  app: FastifyInstance;
  /** Starts listening and returns the bound port (useful with port 0). */
  start(): Promise<number>;
  stop(): Promise<void>;
}

/** Composition root: wires adapters into the application services. */
export async function createServer(config: ServerConfig): Promise<Server> {
  const sessions = new SqliteSessionRepository(config.databaseFile);
  const clock = new SystemClock();
  const hub = new WebSocketHub();
  const lifecycle = new SessionLifecycle({
    sessions,
    content: await JsonContentRepository.load(config.contentDirectory),
    clock,
    events: hub,
    ids: new CryptoIdGenerator(),
  });
  const sessionService = new SessionService(lifecycle);

  const app = buildApp({
    sessionService,
    playService: new PlayService(lifecycle),
    sessions,
    hostAuth: new HostAuth(config.hostPassword),
    clock,
  });
  await hub.attach(app);

  const sweeper = new SessionSweeper(sessions, sessionService, config.sweepIntervalMs);

  return {
    app,
    start: async () => {
      await app.listen({ port: config.port, host: '0.0.0.0' });
      sweeper.start();
      const address = app.server.address();
      return typeof address === 'object' && address ? address.port : config.port;
    },
    stop: async () => {
      sweeper.stop();
      hub.closeAll();
      await app.close();
      sessions.close();
    },
  };
}
