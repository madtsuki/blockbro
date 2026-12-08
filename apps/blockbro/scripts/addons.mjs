#!/usr/bin/env node
// Install the pinned third-party Godot addons into addons/ (gitignored).
//
// Godot has no package manager, so versions are pinned here by tag and commit and checked after
// cloning. Run after a fresh checkout: `pnpm --filter @blockbro/game addons`.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const ADDONS = [
  {
    name: "gut",
    repo: "https://github.com/bitwes/Gut.git",
    tag: "v9.7.1", // the GUT line for Godot 4.7
    commit: "aeb5d4f3f7f0a6c9b5e178876d6c99b791fda605",
    from: "addons/gut",
  },
];

for (const addon of ADDONS) {
  const target = join(projectDir, "addons", addon.name);
  const marker = join(target, ".pinned-commit");
  if (existsSync(marker) && readFileSync(marker, "utf8").trim() === addon.commit) {
    console.log(`${addon.name} ${addon.tag} already installed`);
    continue;
  }
  const scratch = mkdtempSync(join(tmpdir(), `blockbro-${addon.name}-`));
  try {
    execFileSync(
      "git",
      ["-c", "advice.detachedHead=false", "clone", "--quiet", "--depth", "1", "--branch", addon.tag, addon.repo, scratch],
      { stdio: "inherit" },
    );
    const head = execFileSync("git", ["-C", scratch, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (head !== addon.commit) {
      throw new Error(`${addon.name}: ${addon.tag} is ${head}, expected ${addon.commit}`);
    }
    rmSync(target, { recursive: true, force: true });
    cpSync(join(scratch, addon.from), target, { recursive: true });
    writeFileSync(marker, `${addon.commit}\n`);
    console.log(`${addon.name} ${addon.tag} installed`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
