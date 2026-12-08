#!/usr/bin/env bash
# Fail when a file from the PRIVATE assets repository is tracked here. apps/blockbro/assets/private/
# is copied in from madtsuki/blockbro-assets (docs/PRIVATE_ASSETS.md) and is gitignored; most of it
# is Unity Asset Store art that may ship inside the game but must never be published as files.
set -euo pipefail

found=$(git ls-files -- 'apps/blockbro/assets/private' 'apps/blockbro/assets/private/**' || true)
if [ -n "$found" ]; then
  echo "Private assets are tracked. Remove them from git (they must never be published):" >&2
  echo "$found" >&2
  exit 1
fi
grep -qx 'apps/blockbro/assets/private/' .gitignore || {
  echo ".gitignore must keep apps/blockbro/assets/private/ out of git" >&2
  exit 1
}
echo "private assets ok"
