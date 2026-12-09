# Contributing to BlockBro

Thanks for helping. Bug reports, playtest notes, levels, code and docs are all welcome.

[AGENTS.md](AGENTS.md) is the contract for everyone who changes this repository, people and coding
agents alike: read it before your first pull request. Game rules live in
[docs/GDD.md](docs/GDD.md), and the order the work happens in is
[docs/MIGRATION.md](docs/MIGRATION.md).

## Reporting

- **A bug or a playtest note:** open an issue with the bug or playtest form. Attach the run log if
  you have one: every report should be reproducible from its log (AGENTS.md §1).
- **A security problem:** never in a public issue. See [SECURITY.md](SECURITY.md).
- **Behaviour that breaks the code of conduct:** see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Setting up

You need Node 22, pnpm and Godot 4.7.2. Then:

```sh
pnpm install
pnpm setup:game
```

[apps/blockbro/README.md](apps/blockbro/README.md#setup) has the details, including the GDScript
formatter. The server and website have their own setup in [docs/DEPLOY.md](docs/DEPLOY.md).

**The original art is private.** Most of it is licensed to ship inside the game but not to be
published as files, so it lives in a private repository
([docs/PRIVATE_ASSETS.md](docs/PRIVATE_ASSETS.md)). Without access, setup skips it and the game
draws stand-in art and plays no music. Everything else works the same, including times and replays,
because the art never reaches the simulation.

## Making a change

1. One concern per pull request. A change to `apps/blockbro/src/sim/` goes in its own pull request
   where it can.
2. Follow the rules for the area you touch: AGENTS.md and [.agents/rules/](.agents/rules). For
   Godot code also [docs/standards/GODOT.md](docs/standards/GODOT.md).
3. Check it before you push: `pnpm lint`, `pnpm typecheck`, `pnpm test`, and for the game
   `pnpm --filter @blockbro/game format:check` and `pnpm --filter @blockbro/game test`.
4. Add a changeset with `pnpm changeset`, written for players
   ([.changeset/README.md](.changeset/README.md)). A change players won't notice gets an empty one
   (`pnpm changeset --empty`).
5. Open the pull request and fill in its template. CI runs the tests, the solution replays and the
   checks on every pull request.

## Art, audio and fonts

Everything committed here must be ours or openly licensed, with a `LICENSE.md` in its folder
([.agents/rules/assets.md](.agents/rules/assets.md)). Never commit Unity Asset Store content or
anything from `apps/blockbro/assets/private/`.

## Licence

The code is under the [GNU Affero General Public License v3.0](LICENSE). By opening a pull request
you agree that your contribution is licensed under it. Art and audio carry the licence named in
their folder's `LICENSE.md`.
