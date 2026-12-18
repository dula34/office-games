#!/bin/sh
# Maps the add-on options from /data/options.json to the server's environment variables.
set -eu

# /data holds the Supervisor's options.json (and, before 0.5.0, the database). The database now lives
# in the add-on config folder (/addon_configs/<id>_office_games on the host), like other add-ons.
DATA_DIR="${ADDON_DATA_DIR:-/data}"
CONFIG_DIR="${ADDON_CONFIG_DIR:-/config}"
OPTIONS_FILE="$DATA_DIR/options.json"
DATABASE_NAME=office-games.sqlite

option() {
  node -e '
    const options = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
    const value = options[process.argv[2]];
    process.stdout.write(value === undefined || value === null ? "" : String(value));
  ' "$OPTIONS_FILE" "$1"
}

# One-time move of the database from /data to the config folder; the old files are kept as .migrated.
migrate_database() {
  [ -f "$DATA_DIR/$DATABASE_NAME" ] || return 0
  [ -e "$CONFIG_DIR/$DATABASE_NAME" ] && return 0
  echo "Moving the database from $DATA_DIR to $CONFIG_DIR"
  mkdir -p "$CONFIG_DIR"
  for suffix in "" -wal -shm; do
    [ -f "$DATA_DIR/$DATABASE_NAME$suffix" ] && cp "$DATA_DIR/$DATABASE_NAME$suffix" "$CONFIG_DIR/$DATABASE_NAME$suffix"
  done
  for suffix in "" -wal -shm; do
    [ -f "$DATA_DIR/$DATABASE_NAME$suffix" ] && mv "$DATA_DIR/$DATABASE_NAME$suffix" "$DATA_DIR/$DATABASE_NAME$suffix.migrated"
  done
  return 0
}

migrate_database

HOST_PASSWORD="$(option host_password)"
PUBLIC_URL="$(option public_url)"
TRUST_PROXY="$(option trust_proxy)"
INACTIVE_SESSION_HOURS="$(option inactive_session_hours)"
FINISHED_RETENTION_DAYS="$(option finished_retention_days)"
DATABASE_FILE="$CONFIG_DIR/$DATABASE_NAME"
export DATABASE_FILE HOST_PASSWORD PUBLIC_URL TRUST_PROXY INACTIVE_SESSION_HOURS FINISHED_RETENTION_DAYS

exec "$@"
