import type { SessionCleanup } from '../../application/sessionCleanup.js';

/** Runs the cleanup once at startup (to catch up after downtime) and then periodically. */
export class CleanupScheduler {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly cleanup: SessionCleanup,
    private readonly intervalMs: number,
    private readonly onError: (error: unknown) => void = console.error,
  ) {}

  start(): void {
    if (this.timer) return;
    const run = () => void this.cleanup.run().catch(this.onError);
    run();
    this.timer = setInterval(run, this.intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
