#!/bin/sh
# Tag each versioned app's version and push the new tags:
#   game-v1.2.3     apps/blockbro/package.json  (release.yml publishes the GitHub release)
#   server-v1.2.3   apps/server/package.json    (marks what was deployed; no GitHub release)
#   website-v1.2.3  apps/website/package.json   (marks what was deployed; no GitHub release)
# Each tag goes on the commit that last changed that app's version (the Release PR's commit), not on
# HEAD, so a tag pushed late still marks what was released. A version that already has its tag is
# skipped, and so is 0.0.0 (never released). Needs the full history. Run by the
# "version" workflow after a "Release" PR merges, or by hand after `pnpm release:version` on main.
set -eu
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean"; exit 1; }
for entry in game:blockbro server:server website:website; do
  prefix=${entry%%:*}
  app=${entry#*:}
  version=$(node -p "require('./apps/$app/package.json').version")
  [ "$version" != "0.0.0" ] || continue
  tag="$prefix-v$version"
  if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
    echo "tag $tag already exists; nothing to do"
    continue
  fi
  commit=$(git log -1 --format=%H -G'"version":' -- "apps/$app/package.json")
  [ -n "$commit" ] || commit=HEAD
  git tag -a "$tag" -m "BlockBro $prefix $version" "$commit"
  git push origin "$tag"
  echo "pushed $tag"
done
