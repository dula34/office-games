import type { Clock } from '../../domain/ports.js';

/** Blocks a client after too many failed host logins within a time window. */
export class LoginThrottle {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly clock: Clock,
    private readonly maxFailures = 5,
    private readonly windowMs = 60_000,
  ) {}

  isBlocked(client: string): boolean {
    return this.recent(client).length >= this.maxFailures;
  }

  recordFailure(client: string): void {
    this.failures.set(client, [...this.recent(client), this.clock.now()]);
  }

  reset(client: string): void {
    this.failures.delete(client);
  }

  private recent(client: string): number[] {
    const cutoff = this.clock.now() - this.windowMs;
    const recent = (this.failures.get(client) ?? []).filter((time) => time > cutoff);
    if (recent.length === 0) this.failures.delete(client);
    return recent;
  }
}
