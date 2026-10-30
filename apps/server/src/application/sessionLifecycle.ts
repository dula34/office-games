import type { BonusRun } from '../domain/bonus.js';
import { DomainError } from '../domain/errors.js';
import {
  closeOpenQuestion,
  currentQuestionId,
  expireIfDue,
  type GameProgress,
} from '../domain/gameProgress.js';
import type {
  Clock,
  ContentRepository,
  EventBus,
  IdGenerator,
  Randomizer,
  SessionRepository,
} from '../domain/ports.js';
import { elapsedActiveMs, syncSession, type Session } from '../domain/session.js';
import { KeyedLock } from './keyedLock.js';

export interface AppDeps {
  sessions: SessionRepository;
  content: ContentRepository;
  clock: Clock;
  events: EventBus;
  ids: IdGenerator;
  random: Randomizer;
}

/** Loads sessions with expired time applied and keeps open questions consistent with it. */
export class SessionLifecycle {
  private readonly lock = new KeyedLock();

  constructor(readonly deps: AppDeps) {}

  withSession<T>(sessionId: string, work: (session: Session) => Promise<T>): Promise<T> {
    return this.lock.run(sessionId, async () => work(await this.loadFresh(sessionId)));
  }

  async saveSession(session: Session): Promise<void> {
    await this.deps.sessions.save(session);
    await this.deps.sessions.touch(session.id, this.deps.clock.now());
    this.deps.events.publish({
      type: 'session.changed',
      sessionId: session.id,
      payload: { status: session.status },
    });
  }

  async saveProgress(sessionId: string, progress: GameProgress): Promise<void> {
    await this.deps.sessions.saveProgress(sessionId, progress);
    await this.deps.sessions.touch(sessionId, this.deps.clock.now());
    this.deps.events.publish({
      type: 'progress.changed',
      sessionId,
      payload: { teamId: progress.teamId, gameId: progress.gameId },
    });
  }

  async saveBonusRun(sessionId: string, run: BonusRun): Promise<void> {
    await this.deps.sessions.saveBonusRun(sessionId, run);
    await this.deps.sessions.touch(sessionId, this.deps.clock.now());
    this.deps.events.publish({
      type: 'progress.changed',
      sessionId,
      payload: { teamId: run.teamId, gameId: 'bonus' },
    });
  }

  /** Resolves questions whose deadline has passed; optionally limited to one team. */
  async sweepExpiredQuestions(session: Session, teamId?: string): Promise<void> {
    if (session.status !== 'RUNNING') return;
    await this.resolveOpenQuestions(session, teamId, false);
  }

  /** Closes every open question with 0 points; used when the session ends. */
  async closeAllOpenQuestions(session: Session): Promise<void> {
    await this.resolveOpenQuestions(session, undefined, true);
  }

  private async loadFresh(sessionId: string): Promise<Session> {
    const stored = await this.deps.sessions.findById(sessionId);
    if (!stored) throw new DomainError('SESSION_NOT_FOUND', `Session ${sessionId} not found`);

    const synced = syncSession(stored, this.deps.clock.now());
    if (synced === stored) return stored;

    await this.saveSession(synced);
    await this.closeAllOpenQuestions(synced);
    return synced;
  }

  private async resolveOpenQuestions(
    session: Session,
    teamId: string | undefined,
    sessionEnded: boolean,
  ): Promise<void> {
    const activeMs = elapsedActiveMs(session, this.deps.clock.now());
    const allProgress = await this.deps.sessions.listProgress(session.id, teamId);

    for (const progress of allProgress) {
      if (progress.openedAtActiveMs === null) continue;
      const game = await this.deps.content.findGame(progress.gameId);
      const question = game?.questions.find((q) => q.id === currentQuestionId(progress));
      if (!question) continue;

      const resolution =
        expireIfDue(progress, question, activeMs) ??
        (sessionEnded ? closeOpenQuestion(progress, activeMs) : null);
      if (resolution) await this.saveProgress(session.id, resolution.progress);
    }
  }
}
