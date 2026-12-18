import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { pickAvatar, type QuestionCategory, type SessionStatus } from '@office-games/shared';
import type { BonusRun } from '../../../domain/bonus.js';
import type { AnswerRecord, GameProgress } from '../../../domain/gameProgress.js';
import type { ArchivedSession, SessionRepository } from '../../../domain/ports.js';
import type { Player, Session, Team, TeamSelection } from '../../../domain/session.js';
import { runMigrations } from './migrations.js';

// Loaded via require: Vite strips the `node:` prefix of static imports, which breaks `node:sqlite`.
const { DatabaseSync } = createRequire(import.meta.url)(
  'node:sqlite',
) as typeof import('node:sqlite');
type DatabaseSync = DatabaseSyncType;

interface SessionRow {
  id: string;
  pin: string;
  status: SessionStatus;
  duration_ms: number;
  elapsed_before_run_ms: number;
  running_since: number | null;
  leaderboard_hidden: number;
  max_team_size: number;
  team_selection: TeamSelection;
  question_limit: number;
  game_limits: string;
  decks: string | null;
  categories: string | null;
  enabled_games: string | null;
  join_qr_visible: number;
  bonus_attempts: number;
  created_at: number;
  last_activity_at: number;
  protected: number;
}

interface BonusRunRow {
  team_id: string;
  player_id: string;
  score: number;
  duration_ms: number;
  played_at_active_ms: number;
}

interface ProgressRow {
  team_id: string;
  game_id: string;
  question_ids: string;
  opened_at_active_ms: number | null;
  extra_hints: number;
  records: string;
}

export class SqliteSessionRepository implements SessionRepository {
  private readonly db: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL');
    this.db.exec('PRAGMA foreign_keys = ON');
    runMigrations(this.db);
  }

  close(): void {
    this.db.close();
  }

  async findById(id: string): Promise<Session | null> {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as
      SessionRow | undefined;
    return row ? this.hydrate(row) : null;
  }

  async findByPin(pin: string): Promise<Session | null> {
    const row = this.db.prepare('SELECT * FROM sessions WHERE pin = ?').get(pin) as
      SessionRow | undefined;
    return row ? this.hydrate(row) : null;
  }

  async listRunning(): Promise<Session[]> {
    const rows = this.db
      .prepare("SELECT * FROM sessions WHERE status = 'RUNNING'")
      .all() as unknown as SessionRow[];
    return rows.map((row) => this.hydrate(row));
  }

  async touch(sessionId: string, atMs: number): Promise<void> {
    this.db.prepare('UPDATE sessions SET last_activity_at = ? WHERE id = ?').run(atMs, sessionId);
  }

  async listIdleSince(beforeMs: number): Promise<Session[]> {
    const rows = this.db
      .prepare("SELECT * FROM sessions WHERE status != 'FINISHED' AND last_activity_at < ?")
      .all(beforeMs) as unknown as SessionRow[];
    return rows.map((row) => this.hydrate(row));
  }

  /** Teams, players, progress and bonus runs go with the session (ON DELETE CASCADE). */
  async deleteFinishedBefore(beforeMs: number): Promise<number> {
    const result = this.db
      .prepare(
        "DELETE FROM sessions WHERE status = 'FINISHED' AND protected = 0 AND last_activity_at < ?",
      )
      .run(beforeMs);
    return Number(result.changes);
  }

  async listArchive(): Promise<ArchivedSession[]> {
    const rows = this.db
      .prepare('SELECT * FROM sessions ORDER BY created_at DESC, last_activity_at DESC')
      .all() as unknown as SessionRow[];
    return rows.map((row) => this.archived(row));
  }

  async findArchived(id: string): Promise<ArchivedSession | null> {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as
      SessionRow | undefined;
    return row ? this.archived(row) : null;
  }

  async setProtected(id: string, value: boolean): Promise<boolean> {
    const result = this.db
      .prepare('UPDATE sessions SET protected = ? WHERE id = ?')
      .run(value ? 1 : 0, id);
    return Number(result.changes) > 0;
  }

  async deleteById(id: string): Promise<boolean> {
    const result = this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  async save(session: Session): Promise<void> {
    this.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO sessions (id, pin, status, duration_ms, elapsed_before_run_ms, running_since, leaderboard_hidden,
             max_team_size, team_selection, question_limit, game_limits, decks, categories,
             enabled_games, join_qr_visible, bonus_attempts, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CAST(strftime('%s', 'now') AS INTEGER) * 1000)
           ON CONFLICT(id) DO UPDATE SET
             pin = excluded.pin, status = excluded.status, duration_ms = excluded.duration_ms,
             elapsed_before_run_ms = excluded.elapsed_before_run_ms,
             running_since = excluded.running_since,
             leaderboard_hidden = excluded.leaderboard_hidden,
             max_team_size = excluded.max_team_size,
             team_selection = excluded.team_selection,
             question_limit = excluded.question_limit,
             game_limits = excluded.game_limits,
             decks = excluded.decks,
             categories = excluded.categories,
             enabled_games = excluded.enabled_games,
             join_qr_visible = excluded.join_qr_visible,
             bonus_attempts = excluded.bonus_attempts`,
        )
        .run(
          session.id,
          session.pin,
          session.status,
          session.durationMs ?? 0,
          session.elapsedBeforeRunMs,
          session.runningSince,
          session.leaderboardHidden ? 1 : 0,
          session.maxTeamSize ?? 0,
          session.teamSelection,
          session.questionLimit ?? 0,
          JSON.stringify(session.gameLimits),
          session.decks === null ? null : JSON.stringify(session.decks),
          session.categories === null ? null : JSON.stringify(session.categories),
          session.enabledGames === null ? null : JSON.stringify(session.enabledGames),
          session.joinQrVisible ? 1 : 0,
          session.bonusAttempts,
        );

      this.db.prepare('DELETE FROM teams WHERE session_id = ?').run(session.id);
      this.db.prepare('DELETE FROM players WHERE session_id = ?').run(session.id);

      const insertTeam = this.db.prepare(
        'INSERT INTO teams (session_id, id, name, position, avatar) VALUES (?, ?, ?, ?, ?)',
      );
      session.teams.forEach((team, position) =>
        insertTeam.run(session.id, team.id, team.name, position, team.avatar),
      );

      const insertPlayer = this.db.prepare(
        'INSERT INTO players (session_id, id, name, team_id, position, token) VALUES (?, ?, ?, ?, ?, ?)',
      );
      session.players.forEach((player, position) =>
        insertPlayer.run(
          session.id,
          player.id,
          player.name,
          player.teamId,
          position,
          player.token ?? null,
        ),
      );
    });
  }

  async findProgress(
    sessionId: string,
    teamId: string,
    gameId: string,
  ): Promise<GameProgress | null> {
    const row = this.db
      .prepare('SELECT * FROM progress WHERE session_id = ? AND team_id = ? AND game_id = ?')
      .get(sessionId, teamId, gameId) as ProgressRow | undefined;
    return row ? toProgress(row) : null;
  }

  async listProgress(sessionId: string, teamId?: string): Promise<GameProgress[]> {
    const rows = (teamId === undefined
      ? this.db.prepare('SELECT * FROM progress WHERE session_id = ?').all(sessionId)
      : this.db
          .prepare('SELECT * FROM progress WHERE session_id = ? AND team_id = ?')
          .all(sessionId, teamId)) as unknown as ProgressRow[];
    return rows.map(toProgress);
  }

  async saveProgress(sessionId: string, progress: GameProgress): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO progress (session_id, team_id, game_id, question_ids, opened_at_active_ms, extra_hints, records)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(session_id, team_id, game_id) DO UPDATE SET
           question_ids = excluded.question_ids,
           opened_at_active_ms = excluded.opened_at_active_ms,
           extra_hints = excluded.extra_hints,
           records = excluded.records`,
      )
      .run(
        sessionId,
        progress.teamId,
        progress.gameId,
        JSON.stringify(progress.questionIds),
        progress.openedAtActiveMs,
        progress.extraHints,
        JSON.stringify(progress.records),
      );
  }

  async listBonusRuns(sessionId: string, teamId?: string): Promise<BonusRun[]> {
    const rows = (teamId === undefined
      ? this.db.prepare('SELECT * FROM bonus_runs WHERE session_id = ? ORDER BY id').all(sessionId)
      : this.db
          .prepare('SELECT * FROM bonus_runs WHERE session_id = ? AND team_id = ? ORDER BY id')
          .all(sessionId, teamId)) as unknown as BonusRunRow[];
    return rows.map((row) => ({
      teamId: row.team_id,
      playerId: row.player_id,
      score: row.score,
      durationMs: row.duration_ms,
      playedAtActiveMs: row.played_at_active_ms,
    }));
  }

  async saveBonusRun(sessionId: string, run: BonusRun): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO bonus_runs (session_id, team_id, player_id, score, duration_ms, played_at_active_ms)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(sessionId, run.teamId, run.playerId, run.score, run.durationMs, run.playedAtActiveMs);
  }

  private archived(row: SessionRow): ArchivedSession {
    return {
      session: this.hydrate(row),
      createdAtMs: row.created_at,
      lastActivityMs: row.last_activity_at,
      protected: row.protected === 1,
    };
  }

  private hydrate(row: SessionRow): Session {
    const teams = this.db
      .prepare('SELECT id, name, avatar FROM teams WHERE session_id = ? ORDER BY position')
      .all(row.id) as unknown as Team[];
    const players = (
      this.db
        .prepare(
          'SELECT id, name, team_id, token FROM players WHERE session_id = ? ORDER BY position',
        )
        .all(row.id) as unknown as {
        id: string;
        name: string;
        team_id: string | null;
        token: string | null;
      }[]
    ).map((player): Player => ({
      id: player.id,
      name: player.name,
      teamId: player.team_id,
      ...(player.token ? { token: player.token } : {}),
    }));

    return {
      id: row.id,
      pin: row.pin,
      status: row.status,
      durationMs: row.duration_ms === 0 ? null : row.duration_ms,
      elapsedBeforeRunMs: row.elapsed_before_run_ms,
      runningSince: row.running_since,
      leaderboardHidden: row.leaderboard_hidden === 1,
      joinQrVisible: row.join_qr_visible === 1,
      bonusAttempts: row.bonus_attempts,
      maxTeamSize: row.max_team_size === 0 ? null : row.max_team_size,
      teamSelection: row.team_selection,
      questionLimit: row.question_limit === 0 ? null : row.question_limit,
      gameLimits: JSON.parse(row.game_limits) as Record<string, number>,
      decks: row.decks === null ? null : (JSON.parse(row.decks) as Record<string, string[]>),
      categories:
        row.categories === null ? null : (JSON.parse(row.categories) as QuestionCategory[]),
      enabledGames: row.enabled_games === null ? null : (JSON.parse(row.enabled_games) as string[]),
      teams: teams.map((team, index) => ({
        id: team.id,
        name: team.name,
        // Teams saved before avatars existed get a free picture by position.
        avatar:
          team.avatar ||
          pickAvatar(
            teams.slice(0, index).map((t) => t.avatar),
            undefined,
          ),
      })),
      players,
    };
  }

  private transaction(work: () => void): void {
    this.db.exec('BEGIN');
    try {
      work();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
}

function toProgress(row: ProgressRow): GameProgress {
  return {
    teamId: row.team_id,
    gameId: row.game_id,
    questionIds: JSON.parse(row.question_ids) as string[],
    openedAtActiveMs: row.opened_at_active_ms,
    extraHints: row.extra_hints,
    records: JSON.parse(row.records) as AnswerRecord[],
  };
}
