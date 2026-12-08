# Changesets

Every player-visible change ships with a changeset: run `pnpm changeset`, pick the package that
changed (`@blockbro/game`, `@blockbro/server` or `@blockbro/website`), choose patch or minor, and
describe the change the way a player reads release notes. A pull request that changes nothing a
player would notice adds an empty one (`pnpm changeset --empty`).

Merged changesets collect in a "Release" pull request that bumps the versions and writes each
package's `CHANGELOG.md`.

Write for players: "Thrown blocks land where the arc preview shows", not "fix throw impulse in
carry.gd". If a change re-records solution replays, say why in the commit, not here.
