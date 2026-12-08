#!/usr/bin/env node
// Copy the website's pictures into public/art/, where lib/art.ts finds them. Runs before `dev` and
// `build`, after copy-game.mjs.
//
// The pictures come from the PRIVATE assets repository (docs/PRIVATE_ASSETS.md): `pnpm --filter
// @blockbro/game private-assets` puts them in apps/blockbro/assets/private/website/. They are made
// from Asset Store art, so public/art/ is gitignored and must never be committed. Without them
// (forks, CI) public/art/ is left as it is, and the site draws its stand-in pictures.

import { cpSync, existsSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const websiteDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The pictures, as the private assets install them. */
export const ART_SOURCE = resolve(websiteDir, "../blockbro/assets/private/website");

/** Where the website serves them from: /art/<file>. */
export const ART_DIR = resolve(websiteDir, "public/art");

/** Files of the folder the site does not serve. */
const SKIPPED = new Set([".gdignore"]);

/**
 * Replace `target` with a copy of the pictures in `source`.
 *
 * @param {{ source?: string, target?: string }} [options]
 * @returns {"copied" | "missing"} `missing` when `source` has no manifest.json; `target` is then untouched.
 */
export function copyArt({ source = ART_SOURCE, target = ART_DIR } = {}) {
  if (!existsSync(join(source, "manifest.json"))) {
    return "missing";
  }
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true, filter: (path) => !SKIPPED.has(basename(path)) });
  return "copied";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (copyArt() === "copied") {
    console.log("copy-art: copied the private assets' website pictures into public/art/");
  } else {
    const kept = existsSync(join(ART_DIR, "manifest.json")) ? "; keeping the copy already in public/art/" : "";
    console.log(`copy-art: no private assets installed, so the site draws its stand-ins${kept}`);
  }
}
