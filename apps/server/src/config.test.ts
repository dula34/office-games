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
});
