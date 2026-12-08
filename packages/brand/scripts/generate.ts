#!/usr/bin/env node
// Writes everything generated from src/tokens.ts: the website's CSS (generated/tokens.css and
// generated/theme.css), the game's apps/blockbro/data/brand.json, and the game's copy of the
// brand font with its licence (apps/blockbro/assets/fonts/).
//
// Usage: pnpm --filter @blockbro/brand generate
// Runs the TypeScript directly with Node's type stripping (Node 22.18 or later).

import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fromFontPackage, fromRepoRoot } from "../src/files.ts";
import { fontCopies, generatedFiles } from "../src/outputs.ts";

for (const file of generatedFiles()) {
  const target = fromRepoRoot(file.path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, file.contents);
  console.log(`wrote ${file.path}`);
}

for (const copy of fontCopies()) {
  const target = fromRepoRoot(copy.target);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(fromFontPackage(copy.source), target);
  console.log(`copied ${copy.target}`);
}
