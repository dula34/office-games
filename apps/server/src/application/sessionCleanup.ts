import type { Clock, SessionRepository } from '../domain/ports.js';
import type { SessionService } from './sessionService.js';

export interface CleanupPolicy {
  /** Games without activity for this long are ended; 0 turns it off. */
  inactiveAfterMs: number;
  /** Finished games are deleted after this long; 0 keeps them forever. */
  retainFinishedMs: number;
}

export interface CleanupResult {
  ended: number;
  deleted: number;
}

/** Ends forgotten games and removes old finished ones, so nothing runs or piles up forever. */
export class SessionCleanup {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly sessionService: SessionService,
    private readonly clock: Clock,
    private readonly policy: CleanupPolicy,
    private readonly onError: (error: unknown) => void = console.error,
  ) {}

  async run(): Promise<CleanupResult> {
    const now = this.clock.now();
    let ended = 0;
    let deleted = 0;

    if (this.policy.inactiveAfterMs > 0) {
      for (const session of await this.sessions.listIdleSince(now - this.policy.inactiveAfterMs)) {
        // Ending also closes open questions and tells connected screens.
        await this.sessionService.end(session.id).then(() => ended++, this.onError);
      }
    }
    if (this.policy.retainFinishedMs > 0) {
      deleted = await this.sessions.deleteFinishedBefore(now - this.policy.retainFinishedMs);
    }
    return { ended, deleted };
  }
}
