import { describe, expect, it } from 'vitest';
import { assertSafeConfig, loadConfig } from './config.js';

describe('assertSafeConfig', () => {
  it('accepts the default password outside production', () => {
    expect(() => assertSafeConfig(loadConfig({}))).not.toThrow();
  });

  it('refuses a missing, default or short host password in production', () => {
    expect(() => assertSafeConfig(loadConfig({ NODE_ENV: 'production' }))).toThrow(/HOST_PASSWORD/);
    expect(() =>
      assertSafeConfig(loadConfig({ NODE_ENV: 'production', HOST_PASSWORD: 'short' })),
    ).toThrow(/HOST_PASSWORD/);
  });

  it('accepts a strong password in production', () => {
    expect(() =>
      assertSafeConfig(loadConfig({ NODE_ENV: 'production', HOST_PASSWORD: 'a-long-secret' })),
    ).not.toThrow();
  });

  it('logs more in production than in development', () => {
    expect(loadConfig({ NODE_ENV: 'production' }).logLevel).toBe('info');
    expect(loadConfig({}).logLevel).toBe('warn');
  });

  it('ends idle games after 12 hours and deletes finished ones after 30 days by default', () => {
    const config = loadConfig({});

    expect(config.inactiveSessionMs).toBe(12 * 3_600_000);
    expect(config.finishedRetentionMs).toBe(30 * 24 * 3_600_000);
  });

  it('lets the cleanup be tuned or switched off', () => {
    const config = loadConfig({ INACTIVE_SESSION_HOURS: '0', FINISHED_RETENTION_DAYS: '7' });

    expect(config.inactiveSessionMs).toBe(0);
    expect(config.finishedRetentionMs).toBe(7 * 24 * 3_600_000);
  });

  it('trusts proxy headers only when asked to', () => {
    expect(loadConfig({}).trustProxy).toBe(false);
    expect(loadConfig({ TRUST_PROXY: 'true' }).trustProxy).toBe(true);
  });
});
