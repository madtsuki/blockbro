#!/usr/bin/env node
// Format or lint this project's GDScript with the GDQuest GDScript-formatter.
//
// Usage: node scripts/format.mjs            format in place
//        node scripts/format.mjs --check    fail if any file would change
//        node scripts/format.mjs --lint     fail on any lint finding
// The binary comes from $GDSCRIPT_FORMATTER, else `gdscript-formatter` on PATH. Version: see
// FORMATTER_VERSION in the CI workflow.

import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const formatter = process.env.GDSCRIPT_FORMATTER || "gdscript-formatter";
const mode = process.argv[2] ?? "--write";

// Folders with our GDScript. addons/ holds third-party code and is never formatted or linted.
const targets = ["src", "tests", "tools"];
const exclude = ["-x", "addons"];

let args;
if (mode === "--lint") {
  args = ["lint", "--max-line-length", "100", ...targets];
} else if (mode === "--check") {
  args = ["--check", ...exclude, ...targets];
} else {
  args = [...exclude, ...targets];
}

const result = spawnSync(formatter, args, { cwd: projectDir, encoding: "utf8" });
if (result.error) {
  console.error(`Could not start ${formatter}: ${result.error.message}. Set GDSCRIPT_FORMATTER.`);
  process.exit(1);
}
process.stdout.write(result.stdout ?? "");
process.stderr.write(result.stderr ?? "");

// Lint findings print as `path:line:rule:severity: description`; any finding fails.
if (mode === "--lint" && /:\d+:[a-z-]+:/m.test(result.stdout ?? "")) {
  process.exit(1);
}
process.exit(result.status ?? 1);
