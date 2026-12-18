import type { DatabaseSync } from 'node:sqlite';

/** Each entry upgrades the schema by one version; never edit an entry that has shipped. */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    pin TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    elapsed_before_run_ms INTEGER NOT NULL,
    running_since INTEGER
  );
  CREATE TABLE teams (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (session_id, id)
  );
  CREATE TABLE players (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    team_id TEXT,
    position INTEGER NOT NULL,
    PRIMARY KEY (session_id, id)
  );
  CREATE TABLE progress (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    team_id TEXT NOT NULL,
    game_id TEXT NOT NULL,
    question_ids TEXT NOT NULL,
    opened_at_active_ms INTEGER,
    records TEXT NOT NULL,
    PRIMARY KEY (session_id, team_id, game_id)
  );
  `,
  `ALTER TABLE sessions ADD COLUMN leaderboard_hidden INTEGER NOT NULL DEFAULT 0;`,
  `
  ALTER TABLE sessions ADD COLUMN max_team_size INTEGER NOT NULL DEFAULT 4;
  ALTER TABLE sessions ADD COLUMN team_selection TEXT NOT NULL DEFAULT 'PLAYERS';
  `,
  // 0 in duration_ms, max_team_size and question_limit means "no limit".
  `
  ALTER TABLE sessions ADD COLUMN question_limit INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE sessions ADD COLUMN game_limits TEXT NOT NULL DEFAULT '{}';
  ALTER TABLE sessions ADD COLUMN decks TEXT;
  `,
  `ALTER TABLE sessions ADD COLUMN categories TEXT;`,
  `ALTER TABLE sessions ADD COLUMN enabled_games TEXT;`,
  `ALTER TABLE sessions ADD COLUMN join_qr_visible INTEGER NOT NULL DEFAULT 0;`,
  `
  ALTER TABLE sessions ADD COLUMN bonus_attempts INTEGER NOT NULL DEFAULT 10;
  CREATE TABLE bonus_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    team_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    score INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    played_at_active_ms INTEGER NOT NULL
  );
  CREATE INDEX bonus_runs_session ON bonus_runs (session_id, team_id);
  `,
  `ALTER TABLE progress ADD COLUMN extra_hints INTEGER NOT NULL DEFAULT 0;`,
  // Existing sessions start their idle clock at the upgrade, so none is cleaned up by surprise.
  `
  ALTER TABLE sessions ADD COLUMN last_activity_at INTEGER NOT NULL DEFAULT 0;
  UPDATE sessions SET last_activity_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000;
  CREATE INDEX sessions_activity ON sessions (status, last_activity_at);
  `,
  `ALTER TABLE players ADD COLUMN token TEXT;`,
  `ALTER TABLE teams ADD COLUMN avatar TEXT NOT NULL DEFAULT '';`,
  // History: when a game was created, and games the host keeps out of the automatic cleanup.
  `
  ALTER TABLE sessions ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
  UPDATE sessions SET created_at = last_activity_at;
  ALTER TABLE sessions ADD COLUMN protected INTEGER NOT NULL DEFAULT 0;
  `,
];

export function runMigrations(db: DatabaseSync): void {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let version = row.user_version; version < MIGRATIONS.length; version++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[version] as string);
      db.exec(`PRAGMA user_version = ${version + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}
