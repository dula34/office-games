#!/bin/sh
# Assembles a self-contained Home Assistant local add-on folder (sources + add-on files).
# Usage: homeassistant/build-addon.sh [target-directory]
#   default target: dist/ha-addon  ->  dist/ha-addon/office_games
#   copy that folder to the Home Assistant /addons share, or pass the mounted share as the target.
set -eu

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ADDON_SOURCE="$PROJECT_DIR/homeassistant/office_games"
TARGET_ROOT="${1:-$PROJECT_DIR/dist/ha-addon}"
ADDON_DIR="$TARGET_ROOT/office_games"

VERSION="$(node -p 'require(process.argv[1]).version' "$PROJECT_DIR/package.json")"

mkdir -p "$ADDON_DIR"
rsync -a --delete --delete-excluded \
  --exclude-from="$PROJECT_DIR/.dockerignore" \
  --exclude=/dist \
  --exclude=/homeassistant \
  --exclude=.DS_Store \
  "$PROJECT_DIR/" "$ADDON_DIR/"

cat "$PROJECT_DIR/Dockerfile" "$ADDON_SOURCE/Dockerfile.addon" > "$ADDON_DIR/Dockerfile"
cp "$ADDON_SOURCE/run.sh" "$ADDON_DIR/addon-run.sh"
cp "$ADDON_SOURCE/DOCS.md" "$ADDON_DIR/DOCS.md"
sed "s/__VERSION__/$VERSION/" "$ADDON_SOURCE/config.yaml" > "$ADDON_DIR/config.yaml"

echo "Add-on $VERSION ready in $ADDON_DIR"
