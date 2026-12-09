# Security

## Reporting a problem

Please don't open a public issue. Report it privately on GitHub instead: the repository's
**Security** tab → **Report a vulnerability**. Only the maintainers see the report.

Useful things to include: what is affected (the game, the server, the website), how to reproduce
it, and what someone could do with it. For a game problem, a run log helps.

We'll reply within a week, and we'll tell you when it's fixed. We're glad to credit you in the
advisory unless you'd rather we didn't.

## What counts

Anything that lets someone:

- put a time, XP or a leaderboard place on the server that its run log doesn't earn (the server
  replays every log before trusting it: [docs/VERIFY.md](docs/VERIFY.md));
- read or change another player's data, or get around erasure by player id;
- run code on the server, or on a player's device through the game or the website;
- get at secrets, tokens or the private assets.

A speedrun trick that works inside the game's rules isn't a security problem. It's a bug report,
or a strategy.

## Supported versions

Only the latest release, which is what the website, itch.io and Steam serve.
