import type { SessionService } from '../../application/sessionService.js';
import type { SessionRepository } from '../../domain/ports.js';

/** Periodically applies time-based events (question deadlines, session end) to running sessions. */
export class SessionSweeper {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly sessions: SessionRepository,
    private readonly sessionService: SessionService,
    private readonly intervalMs: number,
    private readonly onError: (error: unknown) => void = console.error,
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), this.intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(): Promise<void> {
    for (const session of await this.sessions.listRunning()) {
      await this.sessionService.sweep(session.id).catch(this.onError);
    }
  }
}
