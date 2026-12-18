import { buildApp } from '../adapters/http/app.js';
import { HostAuth } from '../adapters/http/hostAuth.js';
import { createTestApp } from './testKit.js';

export const HOST_PASSWORD = 'secret';

export function createHttpTestApp(options: { trustProxy?: boolean } = {}) {
  const core = createTestApp();
  const hostAuth = new HostAuth(HOST_PASSWORD);
  const app = buildApp(
    {
      sessionService: core.sessionService,
        historyService: core.historyService,
      playService: core.playService,
      sessions: core.sessions,
      hostAuth,
      clock: core.clock,
    },
    options,
  );

  async function loginHost(): Promise<Record<string, string>> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/host/login',
      payload: { password: HOST_PASSWORD },
    });
    return { authorization: `Bearer ${(response.json() as { token: string }).token}` };
  }

  return { ...core, app, hostAuth, loginHost };
}
