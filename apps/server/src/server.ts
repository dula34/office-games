import type { FastifyInstance } from 'fastify';
import { CryptoIdGenerator } from './adapters/cryptoIdGenerator.js';
import { JsonContentRepository } from './adapters/content/jsonContentRepository.js';
import { buildApp } from './adapters/http/app.js';
import { HostAuth } from './adapters/http/hostAuth.js';
import { SqliteSessionRepository } from './adapters/persistence/sqlite/sqliteSessionRepository.js';
import { SystemClock } from './adapters/systemClock.js';
import { PlayService } from './application/playService.js';
import { SessionLifecycle } from './application/sessionLifecycle.js';
import { SessionService } from './application/sessionService.js';
import type { ServerConfig } from './config.js';
import type { EventBus } from './domain/ports.js';

export interface Server {
  app: FastifyInstance;
  start(): Promise<void>;
  stop(): Promise<void>;
}

const noEvents: EventBus = { publish: () => undefined };

/** Composition root: wires adapters into the application services. */
export async function createServer(config: ServerConfig): Promise<Server> {
  const sessions = new SqliteSessionRepository(config.databaseFile);
  const clock = new SystemClock();
  const lifecycle = new SessionLifecycle({
    sessions,
    content: await JsonContentRepository.load(config.contentDirectory),
    clock,
    events: noEvents,
    ids: new CryptoIdGenerator(),
  });

  const app = buildApp({
    sessionService: new SessionService(lifecycle),
    playService: new PlayService(lifecycle),
    sessions,
    hostAuth: new HostAuth(config.hostPassword),
    clock,
  });

  return {
    app,
    start: async () => {
      await app.listen({ port: config.port, host: '0.0.0.0' });
    },
    stop: async () => {
      await app.close();
      sessions.close();
    },
  };
}
