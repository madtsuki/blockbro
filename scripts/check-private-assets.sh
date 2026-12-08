#!/usr/bin/env bash
# Fail when a file from the PRIVATE assets repository is tracked here. apps/blockbro/assets/private/
# is copied in from madtsuki/blockbro-assets (docs/PRIVATE_ASSETS.md), and apps/website/public/art/
# from there; both are gitignored. Most of it is Unity Asset Store art that may ship inside the game
# but must never be published as files.
set -euo pipefail

for folder in apps/blockbro/assets/private apps/website/public/art; do
  found=$(git ls-files -- "$folder" "$folder/**" || true)
  if [ -n "$found" ]; then
    echo "Private assets are tracked. Remove them from git (they must never be published):" >&2
    echo "$found" >&2
    exit 1
  fi
  grep -qx "$folder/" .gitignore || {
    echo ".gitignore must keep $folder/ out of git" >&2
    exit 1
  }
done
echo "private assets ok"
