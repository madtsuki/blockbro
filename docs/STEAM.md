# Steam

BlockBro uses its existing Steam app, **2506350**. On Steam the desktop build (DESKTOP.md) signs the
player in as their Steam account and sets achievements. Everywhere else the same build plays as on
the web: a guest account, and achievements kept on the device only.

## How the game reaches Steam

Steam comes from [GodotSteam](https://codeberg.org/godotsteam/godotsteam)'s export templates, which
are Godot's templates with GodotSteam built in as the `Steam` singleton. The plain templates in
DESKTOP.md have no singleton, so the `Steamworks` autoload (`src/autoload/steamworks.gd`) does
nothing in them. It calls GodotSteam by name (`call`, `connect`), so the project needs no GodotSteam
add-on to compile and runs on any engine.

| | |
| --- | --- |
| GodotSteam | 4.24, for Godot 4.7.2 and Steamworks SDK 1.65 |
| Templates | `godotsteam-g472-s165-gs424-templates.tar.xz` |
| sha256 | `195f7af8ff81f66d174c6d8cadce6fc2063838ae907fbc6999696884f9995df9` |

GodotSteam moved from GitHub to Codeberg, but the templates archive (293 MiB) is too big for
Codeberg, so its 4.24 release links to the copy on
[GitHub](https://github.com/GodotSteam/GodotSteam/releases/tag/v4.24), which GodotSteam calls
temporary. The [steam workflow](#uploading-to-steam) keeps the archive in its cache once fetched;
if GitHub's copy goes, set the `GODOTSTEAM_TEMPLATES_URL` variable to wherever it lives. The sha256
is checked either way. The archive also carries the Steam API libraries that must ship beside the
game (`steam_api64.dll`, `libsteam_api.so`; the macOS template has its own inside the app).

To build one by hand, point an export at a GodotSteam template:

```sh
BLOCKBRO_RELEASE_TEMPLATE=<template file> pnpm --filter @blockbro/game export:linux
```

When the game starts, `steamInitEx(2506350, true)` starts Steam, with GodotSteam running Steam's
callbacks every frame. Given the app id, GodotSteam sets Steam's app id itself, so no
`steam_appid.txt` is needed. If Steam is not running, or the player does not own the game, the game
goes on without it.

## Signing in

On a device with no BlockBro account yet, the game asks Steam for a web API ticket for the identity
`blockbro` (`GetAuthTicketForWebApi`) and sends it to `POST /v1/auth/steam`. The server asks Steam
who the ticket belongs to and signs in the player linked to that Steam account, making one the first
time. There is no recovery code for these accounts: Steam is the way back in.

If the server has no Steam key (the path answers 404), refuses the ticket, or Steam does not answer
within 15 seconds, the game makes a guest account as on the web. A device that already has an
account keeps it; joining a guest account to a Steam account later is not built.

The server needs:

| Variable | Value |
| --- | --- |
| `STEAM_WEB_API_KEY` | A **publisher** Web API key (Steamworks → Users & Permissions → Manage Groups → your group → Web API key). A user key cannot check tickets |
| `STEAM_APP_ID` | Leave unset for 2506350 |

## Achievements

Earned in `src/flow/achievements.gd` from what happens in play, kept in the device's settings, and
set on Steam when it runs. Achievements earned without Steam (on the web, or before Steam started)
are set the next time the game starts with Steam.

Create each in Steamworks (App Admin → Stats & Achievements → Achievements) with this API name,
then publish the changes. An API name here that Steamworks does not have is silently not set.

| API name | Name | Description |
| --- | --- | --- |
| `ACH_FIRST_CLEAR` | Out of Dawn | Clear your first level. |
| `ACH_THE_END` | The End | Finish an adventure run. |
| `ACH_UNDER_TARGET` | Ahead of Time | Clear a level faster than its target time. |
| `ACH_EVERY_LEVEL` | Cartographer | Clear every level of the adventure at least once. |
| `ACH_PORTAL` | Thinking with Doors | Go through a portal. |
| `ACH_POWERUP` | Boosted | Take a power-up. |
| `ACH_BEAT_GHOST` | Ghostbuster | Beat your own best time on a level. |

Icons (achieved and unachieved, 64×64 JPG) come with the art pass (phase 9).

## What CI checks and what it does not

The tests drive the autoload through a stand-in for the singleton
(`tests/helpers/fake_steam.gd`): starting, the ticket, the fallback to a guest, and achievements. No
CI job runs real Steam, so before release check by hand, with the Steam client signed in to an
account that owns the game:

1. Run a Steam build from the `beta` branch (Steam → BlockBro → Properties → Betas). The log says
   nothing about Steam when it started; `steam: not running` means it did not.
2. On a device with no account (delete the account file the game keeps in its user folder), the
   server log shows `POST /v1/auth/steam` answering 200, and the same Steam account gets the same
   player on every device.
3. Clear the first level: **Out of Dawn** pops up in the Steam overlay.

## Uploading to Steam

[steam.yml](../.github/workflows/steam.yml) builds and uploads when a release lands (merging
**Version packages** changes the game's `CHANGELOG.md`; RELEASE.md), and by hand from the Actions
tab (**steam** → **Run workflow**). It:

1. fetches GodotSteam's templates and checks their sha256;
2. exports Windows, macOS and Linux with them, the Steam API library beside each binary;
3. boots the Linux build headless: with no Steam client it must print `steam: not running`, which
   shows GodotSteam is in the build and the game carries on without Steam;
4. uploads the three depots with SteamCMD and sets the build live on the `beta` branch (by hand you
   can choose `none`). Making a build the default for players stays a click in Steamworks
   (SteamPipe → Builds).

Without the settings below it stops after step 3, without failing, so the templates can be tried
first; a pull request that changes the workflow also runs it up to step 3 and never uploads. To set it up, once:

1. **A build account.** A Steam account used only for uploads, added in Steamworks → Users &
   Permissions with only *Edit App Metadata* and *Publish App Changes To Steam* for BlockBro.
2. **Its saved session.** On any computer, install
   [SteamCMD](https://developer.valvesoftware.com/wiki/SteamCMD), run
   `steamcmd +login <build account> +quit`, and enter the password and the Steam Guard code. Then
   encode `config/config.vdf` from SteamCMD's folder (`base64 -w0 config/config.vdf` on Linux,
   `base64 -i config/config.vdf` on macOS). The session expires after a while of not being used, or
   when the password changes; when the upload says it cannot sign in, do this step again.
3. **GitHub** → Settings → Secrets and variables → Actions: secrets `STEAM_USERNAME` (the build
   account) and `STEAM_CONFIG_VDF` (the encoded file); variables `STEAM_DEPOT_WINDOWS`,
   `STEAM_DEPOT_MACOS` and `STEAM_DEPOT_LINUX` (Steamworks → SteamPipe → Depots: one depot per
   system, each set to that operating system in its depot settings). The builds call the server at
   `BLOCKBRO_PUBLIC_API_URL`, the variable the itch.io build already uses.
4. **Steamworks.** SteamPipe → Builds needs a `beta` branch; Installation → General needs a launch
   option per system: `BlockBro.exe` (Windows), `BlockBro.app` (macOS), `BlockBro.x86_64` (Linux).

Not yet checked against the real archive or Steam: the archive's layout (the workflow finds each
template by name and lists the archive's files when it cannot), and the upload itself. The first
run by hand shows both.
