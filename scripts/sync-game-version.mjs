#!/usr/bin/env node
// Copy @blockbro/game's version (apps/blockbro/package.json, bumped by `changeset version`) into
// the Godot project's `config/version`, which the title screen, the pause menu and every run log
// show. Runs as part of `pnpm version-packages` (docs/RELEASE.md).

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * `project` with its `config/version` set to `version`.
 *
 * @param {string} project the text of project.godot
 * @param {string} version
 * @returns {string}
 */
export function withVersion(project, version) {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`not a version: ${version}`);
  }
  const line = /^config\/version=".*"$/m;
  if (!line.test(project)) {
    throw new Error("project.godot has no config/version line");
  }
  return project.replace(line, `config/version="${version}"`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const projectPath = resolve(root, "apps/blockbro/project.godot");
  const { version } = JSON.parse(readFileSync(resolve(root, "apps/blockbro/package.json"), "utf8"));
  writeFileSync(projectPath, withVersion(readFileSync(projectPath, "utf8"), version));
  console.log(`sync-game-version: project.godot config/version = ${version}`);
}
