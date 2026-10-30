import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@office-games/shared';
import { buildApp } from './app.js';

describe('GET /api/health', () => {
  it('returns ok', async () => {
    const app = buildApp();
    const response = await app.inject({ method: 'GET', url: '/api/health' });

    expect(response.statusCode).toBe(200);
    expect(healthResponseSchema.parse(response.json())).toEqual({ status: 'ok' });
  });
});
