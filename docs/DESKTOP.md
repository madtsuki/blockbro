# Desktop builds

BlockBro is web first; the desktop builds are the same game for Windows, macOS and Linux, and the
base for Steam (MIGRATION.md phase 8).

## Building

```sh
pnpm --filter @blockbro/game export:windows   # export/windows/BlockBro.exe
pnpm --filter @blockbro/game export:macos     # export/macos/BlockBro.zip (BlockBro.app inside)
pnpm --filter @blockbro/game export:linux     # export/linux/BlockBro.x86_64
```

Each needs Godot's export templates for 4.7.2 (the editor's **Manage Export Templates**, or
`include-templates` in CI). The game's data is inside each binary (`embed_pck`), so a build is one
file, or one `.app` on macOS.

With `BLOCKBRO_GAME_API_URL` set, the build calls that server; without it, desktop builds play
offline (there is no page origin to send `/api` to). Release builds set it to the production
server, the same value as the itch.io build's `BLOCKBRO_PUBLIC_API_URL`.

## On every pull request

The `web-spike` CI job exports all three, writes their sizes to the job summary, boots the Linux
build headless to the main menu (any script error fails the job), and keeps the builds for a week
as the run's artifact `blockbro-desktop-<commit>`. Download it from the run's page to try a pull
request on a desktop.

## What the first builds leave out

| Gap | Why | When |
| --- | --- | --- |
| Windows icon and version info | Setting them needs `rcedit` (`application/modify_resources` is off) | With the art pass (D2, phase 9): install rcedit in CI, then turn it on |
| Signing and notarization | Needs an Apple Developer ID and a Windows code-signing certificate; unsigned builds warn on first launch (macOS: right-click → Open) | Before a store launch (D8). Steam's own builds need no Windows signing |
| Linux Arm | Few players; Steam Deck is x86_64 | On demand |

The macOS build is universal (Intel and Apple Silicon), the only kind Godot ships templates for;
that needs ETC2/ASTC texture import on (`rendering/textures/vram_compression/import_etc2_astc`)
beside the default S3TC/BPTC. It is signed ad hoc so Gatekeeper treats it as one app; that is not a
Developer ID signature.
