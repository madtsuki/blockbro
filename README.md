# BlockBro

A puzzle platformer about blocks. Pick them up, throw them, stack them, and climb your way to the
key that opens the next door. Every level is timed, and the fastest runs go on the leaderboard.

BlockBro started as a Unity game. This repository is its rewrite in **Godot 4**, playable in the
browser first and on desktop later.

> **Status:** the rewrite is starting. Nothing is playable here yet. The plan is in
> [docs/MIGRATION.md](docs/MIGRATION.md) and every Unity asset is accounted for in
> [docs/ASSETS.md](docs/ASSETS.md).

## Layout

A Turborepo monorepo managed with pnpm.

| Path | What |
| --- | --- |
| `apps/blockbro` | The game: a Godot 4 project written in GDScript, exported to the web and desktop |
| `apps/server` | The HTTP API: Fastify on Vercel Fluid compute, Postgres through Drizzle |
| `apps/website` | The website: Next.js on Vercel; serves the web build of the game at `/play` |
| `packages/*` | Shared TypeScript: config, API contracts, database schema, design tokens |
| `docs/` | Game design, standards and plans |

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md): setup, reporting bugs, and making a pull request.
[AGENTS.md](AGENTS.md) is the contract for humans and coding agents alike. Everyone here follows
the [code of conduct](CODE_OF_CONDUCT.md); security problems go through [SECURITY.md](SECURITY.md),
never a public issue.

## License

The code is licensed under the [GNU Affero General Public License v3.0](LICENSE). Art and audio
carry their own licences, listed next to the files.
