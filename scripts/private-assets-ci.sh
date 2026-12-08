#!/usr/bin/env bash
# Release builds in CI: install the original art and audio from the PRIVATE repository
# (docs/PRIVATE_ASSETS.md) with a read-only deploy key held in the BLOCKBRO_ASSETS_DEPLOY_KEY
# secret. Without the secret (forks, or before the key exists) this says so and the build draws its
# stand-in art. Only for builds that ship to players: never in workflows that upload artifacts,
# which anyone can download from a public repository.
set -euo pipefail

if [ -z "${BLOCKBRO_ASSETS_DEPLOY_KEY:-}" ]; then
  echo "private assets: no BLOCKBRO_ASSETS_DEPLOY_KEY secret; building with the stand-in art"
  exit 0
fi
repo=$(node -p "require('./apps/blockbro/private-assets.json').repo")
key=$(mktemp)
trap 'rm -f "$key"' EXIT
printf '%s\n' "$BLOCKBRO_ASSETS_DEPLOY_KEY" > "$key"
chmod 600 "$key"
export GIT_SSH_COMMAND="ssh -i $key -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
BLOCKBRO_ASSETS_URL="git@github.com:${repo}.git" pnpm --filter @blockbro/game private-assets --require
