import { existsSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { CryptoIdGenerator } from './adapters/cryptoIdGenerator.js';
import { CryptoRandomizer } from './adapters/cryptoRandomizer.js';
import { JsonContentRepository } from './adapters/content/jsonContentRepository.js';
import { findMissingMedia } from './adapters/content/mediaValidation.js';
import { buildApp } from './adapters/http/app.js';
import { HostAuth } from './adapters/http/hostAuth.js';
import { SqliteSessionRepository } from './adapters/persistence/sqlite/sqliteSessionRepository.js';
import { CleanupScheduler } from './adapters/scheduler/cleanupScheduler.js';
import { SessionSweeper } from './adapters/scheduler/sessionSweeper.js';
import { SystemClock } from './adapters/systemClock.js';
import { WebSocketHub } from './adapters/ws/webSocketHub.js';
import { HistoryService } from './application/historyService.js';
import { PlayService } from './application/playService.js';
import { SessionCleanup } from './application/sessionCleanup.js';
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
  const content = await JsonContentRepository.load(config.contentDirectory);
  const missingMedia = await findMissingMedia(await content.listGames(), config.mediaDirectory);
  if (missingMedia.length > 0) {
    throw new Error(`Content references missing media:\n${missingMedia.join('\n')}`);
  }
  const lifecycle = new SessionLifecycle({
    sessions,
    content,
    clock,
    events: hub,
    ids: new CryptoIdGenerator(),
    random: new CryptoRandomizer(),
  });
  const sessionService = new SessionService(lifecycle, { publicUrl: config.publicUrl });

  const app = buildApp(
    {
      sessionService,
      historyService: new HistoryService(sessions, content),
      playService: new PlayService(lifecycle),
      sessions,
      hostAuth: new HostAuth(config.hostPassword),
      clock,
    },
    {
      mediaDirectory: config.mediaDirectory,
      logLevel: config.logLevel,
      trustProxy: config.trustProxy,
      ...(existsSync(config.webDirectory) && { webDirectory: config.webDirectory }),
    },
  );
  await hub.attach(app);

  const sweeper = new SessionSweeper(sessions, sessionService, config.sweepIntervalMs);
  const cleanup = new CleanupScheduler(
    new SessionCleanup(sessions, sessionService, clock, {
      inactiveAfterMs: config.inactiveSessionMs,
      retainFinishedMs: config.finishedRetentionMs,
    }),
    config.cleanupIntervalMs,
  );

  return {
    app,
    start: async () => {
      await app.listen({ port: config.port, host: '0.0.0.0' });
      sweeper.start();
      cleanup.start();
      const address = app.server.address();
      return typeof address === 'object' && address ? address.port : config.port;
    },
    stop: async () => {
      sweeper.stop();
      cleanup.stop();
      hub.closeAll();
      await app.close();
      sessions.close();
    },
  };
}
