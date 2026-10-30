export interface ServerConfig {
  port: number;
  hostPassword: string;
  publicUrl: string;
  databaseFile: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT ?? 3000),
    hostPassword: env.HOST_PASSWORD ?? 'change-me',
    publicUrl: env.PUBLIC_URL ?? 'http://localhost:5173',
    databaseFile: env.DATABASE_FILE ?? './data/office-games.sqlite',
  };
}
