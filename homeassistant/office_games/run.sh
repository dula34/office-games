#!/bin/sh
# Maps the add-on options from /data/options.json to the server's environment variables.
set -eu

OPTIONS_FILE=/data/options.json

option() {
  node -e '
    const options = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
    const value = options[process.argv[2]];
    process.stdout.write(value === undefined || value === null ? "" : String(value));
  ' "$OPTIONS_FILE" "$1"
}

HOST_PASSWORD="$(option host_password)"
PUBLIC_URL="$(option public_url)"
TRUST_PROXY="$(option trust_proxy)"
INACTIVE_SESSION_HOURS="$(option inactive_session_hours)"
FINISHED_RETENTION_DAYS="$(option finished_retention_days)"
export HOST_PASSWORD PUBLIC_URL TRUST_PROXY INACTIVE_SESSION_HOURS FINISHED_RETENTION_DAYS

exec "$@"
