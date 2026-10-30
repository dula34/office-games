import { fileURLToPath } from 'node:url';

export interface ServerConfig {
  port: number;
  hostPassword: string;
  publicUrl: string;
  databaseFile: string;
  contentDirectory: string;
  mediaDirectory: string;
  sweepIntervalMs: number;
}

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
  };
}
