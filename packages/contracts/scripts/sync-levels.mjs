#!/usr/bin/env node
// Copy the game's level graph (apps/blockbro/data/levels.json) into this package (src/levels.json),
// so the server and the website read the same graph the game plays. The copy is checked against
// the Zod schema when src/levels.ts loads, and a test fails while the two files differ.
//
//   pnpm --filter @blockbro/contracts sync-levels           copy the game's file
//   pnpm --filter @blockbro/contracts sync-levels --check   fail if the copy is out of date

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../../../apps/blockbro/data/levels.json", import.meta.url));
const target = fileURLToPath(new URL("../src/levels.json", import.meta.url));
const check = process.argv.includes("--check");

if (!existsSync(source)) {
  console.log("sync-levels: apps/blockbro/data/levels.json does not exist yet; keeping the package's copy");
  process.exit(check ? 0 : 1);
}

const text = readFileSync(source, "utf8");
const parsed = JSON.parse(text);
if (parsed.format !== 1 || typeof parsed.levels !== "object" || parsed.levels === null) {
  console.error("sync-levels: the game's levels.json is not a format 1 level graph");
  process.exit(1);
}

const current = existsSync(target) ? readFileSync(target, "utf8") : "";
if (current === text) {
  console.log(`sync-levels: up to date (${Object.keys(parsed.levels).length} levels)`);
} else if (check) {
  console.error("sync-levels: src/levels.json differs from the game's; run `pnpm --filter @blockbro/contracts sync-levels`");
  process.exit(1);
} else {
  writeFileSync(target, text);
  console.log(`sync-levels: copied ${Object.keys(parsed.levels).length} levels`);
}
