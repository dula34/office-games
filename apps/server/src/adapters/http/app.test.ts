import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@office-games/shared';
import { createHttpTestApp } from '../../testing/httpTestKit.js';

describe('health and auth', () => {
  it('returns ok on /api/health', async () => {
    const { app } = createHttpTestApp();
    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(healthResponseSchema.parse(response.json())).toEqual({ status: 'ok' });
  });

  it('rejects a wrong host password', async () => {
    const { app } = createHttpTestApp();
    const response = await app.inject({
      method: 'POST',
      url: '/api/host/login',
      payload: { password: 'nope' },
    });

    expect(response.statusCode).toBe(401);
  });

  it('protects host routes', async () => {
    const { app } = createHttpTestApp();
    const response = await app.inject({
      method: 'POST',
      url: '/api/sessions',
      payload: { durationMinutes: 60, teamNames: ['A'] },
    });

    expect(response.statusCode).toBe(401);
  });

  it('validates request bodies', async () => {
    const { app, loginHost } = createHttpTestApp();
    const response = await app.inject({
      method: 'POST',
      url: '/api/sessions',
      headers: await loginHost(),
      payload: { durationMinutes: 0, teamNames: [] },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ error: 'INVALID_REQUEST' });
  });
});
