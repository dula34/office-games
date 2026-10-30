import { fileURLToPath } from 'node:url';

export interface ServerConfig {
  port: number;
  hostPassword: string;
  publicUrl: string;
  databaseFile: string;
  contentDirectory: string;
  mediaDirectory: string;
  sweepIntervalMs: number;
  /** Games without any activity for this long are ended; 0 turns it off. */
  inactiveSessionMs: number;
  /** Finished games are deleted after this long; 0 keeps them forever. */
  finishedRetentionMs: number;
  cleanupIntervalMs: number;
  /** Built web app directory; served only when it exists. */
  webDirectory: string;
  logLevel: string;
  production: boolean;
  /** Read the client IP from X-Forwarded-For; enable only when a trusted proxy is the sole way in. */
  trustProxy: boolean;
}

const HOUR_MS = 3_600_000;

const repoRoot = (relative: string): string =>
  fileURLToPath(new URL(`../../../${relative}`, import.meta.url));

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT ?? 3000),
    hostPassword: env.HOST_PASSWORD ?? 'change-me',
    publicUrl: env.PUBLIC_URL ?? 'http://localhost:5173',
    databaseFile: env.DATABASE_FILE ?? repoRoot('data/office-games.sqlite'),
    contentDirectory: env.CONTENT_DIR ?? repoRoot('content/games'),
    mediaDirectory: env.MEDIA_DIR ?? repoRoot('content/media'),
    sweepIntervalMs: Number(env.SWEEP_INTERVAL_MS ?? 1000),
    inactiveSessionMs: Number(env.INACTIVE_SESSION_HOURS ?? 12) * HOUR_MS,
    finishedRetentionMs: Number(env.FINISHED_RETENTION_DAYS ?? 30) * 24 * HOUR_MS,
    cleanupIntervalMs: Number(env.CLEANUP_INTERVAL_MS ?? 10 * 60_000),
    webDirectory: env.WEB_DIR ?? repoRoot('apps/web/dist'),
    logLevel: env.LOG_LEVEL ?? (env.NODE_ENV === 'production' ? 'info' : 'warn'),
    production: env.NODE_ENV === 'production',
    trustProxy: env.TRUST_PROXY === 'true',
  };
}

const MIN_PRODUCTION_PASSWORD_LENGTH = 8;

/** Refuses to start in production with a missing, default or trivially short host password. */
export function assertSafeConfig(config: ServerConfig): void {
  if (!config.production) return;
  if (
    config.hostPassword === 'change-me' ||
    config.hostPassword.length < MIN_PRODUCTION_PASSWORD_LENGTH
  ) {
    throw new Error(
      `HOST_PASSWORD must be set to a custom value of at least ${MIN_PRODUCTION_PASSWORD_LENGTH} characters in production`,
    );
  }
}
