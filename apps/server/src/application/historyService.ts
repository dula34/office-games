import type {
  HistoryItemView,
  QuestionInsightsView,
  SessionReportView,
} from '@office-games/shared';
import { DomainError } from '../domain/errors.js';
import type { ContentRepository, SessionRepository } from '../domain/ports.js';
import { buildReport, questionStats, summarize } from './sessionReport.js';

/** The host's archive: reports over stored games, plus keeping and deleting them. */
export class HistoryService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly content: ContentRepository,
  ) {}

  async list(): Promise<HistoryItemView[]> {
    const archive = await this.sessions.listArchive();
    return Promise.all(
      archive.map(async (archived) =>
        summarize(
          archived,
          await this.sessions.listProgress(archived.session.id),
          await this.sessions.listBonusRuns(archived.session.id),
        ),
      ),
    );
  }

  async report(sessionId: string): Promise<SessionReportView> {
    const archived = await this.sessions.findArchived(sessionId);
    if (!archived) throw new DomainError('SESSION_NOT_FOUND', `Session ${sessionId} not found`);
    return buildReport({
      archived,
      progress: await this.sessions.listProgress(sessionId),
      runs: await this.sessions.listBonusRuns(sessionId),
      games: await this.content.listGames(),
    });
  }

  /** How every question fared over all stored games. */
  async questionInsights(): Promise<QuestionInsightsView> {
    const archive = await this.sessions.listArchive();
    const resolved = [];
    for (const { session } of archive) {
      for (const progress of await this.sessions.listProgress(session.id)) {
        for (const record of progress.records)
          resolved.push({ questionId: record.questionId, record });
      }
    }
    return {
      sessions: archive.length,
      attempts: resolved.length,
      questions: questionStats(resolved, await this.content.listGames()),
    };
  }

  async setProtected(sessionId: string, value: boolean): Promise<void> {
    if (!(await this.sessions.setProtected(sessionId, value))) {
      throw new DomainError('SESSION_NOT_FOUND', `Session ${sessionId} not found`);
    }
  }

  /** A game that is running cannot be deleted: end it first. */
  async remove(sessionId: string): Promise<void> {
    const archived = await this.sessions.findArchived(sessionId);
    if (!archived) throw new DomainError('SESSION_NOT_FOUND', `Session ${sessionId} not found`);
    if (archived.session.status === 'RUNNING') {
      throw new DomainError('INVALID_SESSION_STATE', 'End the running game before deleting it');
    }
    await this.sessions.deleteById(sessionId);
  }
}
