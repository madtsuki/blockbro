#!/usr/bin/env node
// Copy the game's web export (apps/blockbro/export/web/, from `pnpm --filter @blockbro/game
// export:web`) into public/play/, where the /play page loads it. Runs before `dev` and `build`.
//
// public/play/ is gitignored and replaced on every copy, so no file of an older build survives.
// Without an export it is left as it is, and the /play page tells players the game is not ready.

import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const websiteDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The Godot web export. */
export const EXPORT_DIR = resolve(websiteDir, "../blockbro/export/web");

/** Where the website serves it from: /play/index.html. */
export const PLAY_DIR = resolve(websiteDir, "public/play");

/**
 * Replace `target` with a copy of the export in `source`.
 *
 * @param {{ source?: string, target?: string }} [options]
 * @returns {"copied" | "missing"} `missing` when `source` holds no index.html; `target` is then untouched.
 */
export function copyGame({ source = EXPORT_DIR, target = PLAY_DIR } = {}) {
  if (!existsSync(join(source, "index.html"))) {
    return "missing";
  }
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
  return "copied";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (copyGame() === "copied") {
    console.log("copy-game: copied apps/blockbro/export/web/ into public/play/");
  } else {
    const kept = existsSync(join(PLAY_DIR, "index.html")) ? "; keeping the copy already in public/play/" : "";
    console.log(`copy-game: no web export in apps/blockbro/export/web/${kept}`);
  }
}
