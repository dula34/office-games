import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../testing/testKit.js';
import { createHttpTestApp } from '../../testing/httpTestKit.js';
import { LoginThrottle } from './loginThrottle.js';

describe('LoginThrottle', () => {
  it('blocks a client after repeated failures and recovers after the window', () => {
    const clock = new FakeClock(0);
    const throttle = new LoginThrottle(clock, 3, 60_000);

    for (let i = 0; i < 3; i++) throttle.recordFailure('a');

    expect(throttle.isBlocked('a')).toBe(true);
    expect(throttle.isBlocked('b')).toBe(false);
    clock.advance(60_001);
    expect(throttle.isBlocked('a')).toBe(false);
  });

  it('forgets failures after a successful login', () => {
    const throttle = new LoginThrottle(new FakeClock(0), 2, 60_000);
    throttle.recordFailure('a');
    throttle.reset('a');
    throttle.recordFailure('a');

    expect(throttle.isBlocked('a')).toBe(false);
  });
});

describe('host login throttling', () => {
  it('answers 429 after five wrong passwords, even for the right one', async () => {
    const { app } = createHttpTestApp();
    const login = (password: string) =>
      app.inject({ method: 'POST', url: '/api/host/login', payload: { password } });

    for (let i = 0; i < 5; i++) expect((await login('wrong')).statusCode).toBe(401);

    expect((await login('wrong')).statusCode).toBe(429);
    expect((await login('secret')).statusCode).toBe(429);
  });
});
