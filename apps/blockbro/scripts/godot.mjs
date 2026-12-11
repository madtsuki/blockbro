#!/usr/bin/env node
// Run Godot headless against this project and fail on errors in its output.
//
// Headless Godot 4.4-4.7 can exit 0 after a script error, so the exit code alone is not trusted
// (docs/standards/GODOT.md, "Tools"). Output lines matching ERROR_PATTERNS fail the run.
//
// Usage: node scripts/godot.mjs <import|test|check-sim|cli|run|website-art|art-review|export-...> [-- args]
// website-art and art-review render pictures, so they run with a window instead of headless.
// The Godot binary comes from $GODOT_BIN, else `godot` on PATH.
//
// The export-* commands build a preset of export_presets.cfg into export/ (EXPORTS below). With
// $BLOCKBRO_GAME_API_URL set, the player builds call that server (`blockbro/api/base_url`): for
// hosts that do not forward /api to the server, such as itch.io, and for desktop builds. With
// $BLOCKBRO_RELEASE_TEMPLATE set, the export uses that file as its release template, such as
// GodotSteam's for Steam builds (docs/STEAM.md). project.godot and export_presets.cfg are put back
// afterwards.

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const godotBin = process.env.GODOT_BIN || "godot";
// Builds go to export/ inside the project; export/.gdignore keeps Godot from importing them.
// `player`: a build players run, which may have the server URL baked in.
const EXPORTS = {
  "export-web": { preset: "Web", out: "export/web/index.html", player: true },
  // The run verifier for apps/server (docs/VERIFY.md): a headless Linux build and its .pck.
  "export-verifier": { preset: "Verifier", out: "export/verifier/blockbro-verifier.x86_64", player: false },
  // Desktop builds (docs/DESKTOP.md).
  "export-windows": { preset: "Windows Desktop", out: "export/windows/BlockBro.exe", player: true },
  "export-macos": { preset: "macOS", out: "export/macos/BlockBro.zip", player: true },
  "export-linux": { preset: "Linux", out: "export/linux/BlockBro.x86_64", player: true },
};

const ERROR_PATTERNS = [/SCRIPT ERROR/, /Parse Error/, /^\s*ERROR:/, /USER ERROR/];

const [command, ...rest] = process.argv.slice(2);
const extra = rest[0] === "--" ? rest.slice(1) : rest;

const commands = {
  import: ["--import"],
  test: ["--script", "res://addons/gut/gut_cmdln.gd", "-gexit", ...extra],
  "check-sim": ["--script", "res://tools/check_sim.gd"],
  cli: ["--script", "res://tools/cli.gd", "--", ...extra],
  "website-art": ["--script", "res://tools/website_art.gd", "--", ...extra],
  "art-review": ["--script", "res://tools/art_review.gd", "--", ...extra],
  run: [...extra],
  ...Object.fromEntries(
    Object.entries(EXPORTS).map(([name, { preset, out }]) => [name, ["--export-release", preset, resolve(projectDir, out)]]),
  ),
};

if (!(command in commands)) {
  console.error(`usage: godot.mjs <${Object.keys(commands).join("|")}> [-- args]`);
  process.exit(2);
}

const projectFile = resolve(projectDir, "project.godot");
const presetsFile = resolve(projectDir, "export_presets.cfg");
let originalProject;
let originalPresets;
const build = EXPORTS[command];
if (build !== undefined) {
  mkdirSync(dirname(resolve(projectDir, build.out)), { recursive: true });
  writeFileSync(resolve(projectDir, "export/.gdignore"), "");
}
if (build?.player) {
  const apiUrl = process.env.BLOCKBRO_GAME_API_URL?.trim();
  if (apiUrl) {
    if (!/^https?:\/\/[^\s"]+$/.test(apiUrl)) {
      console.error(`BLOCKBRO_GAME_API_URL must be an http(s) URL: ${apiUrl}`);
      process.exit(2);
    }
    originalProject = readFileSync(projectFile, "utf8");
    const setting = /^api\/base_url=".*"$/m;
    if (!setting.test(originalProject)) {
      console.error("project.godot has no [blockbro] api/base_url line to set");
      process.exit(2);
    }
    writeFileSync(projectFile, originalProject.replace(setting, `api/base_url="${apiUrl.replace(/\/+$/, "")}"`));
    console.log(`${command}: the build calls ${apiUrl}`);
  }
}

if (build !== undefined) {
  const template = process.env.BLOCKBRO_RELEASE_TEMPLATE?.trim();
  if (template) {
    const presets = readFileSync(presetsFile, "utf8");
    const updated = setReleaseTemplate(presets, build.preset, resolve(template));
    if (updated === undefined) {
      console.error(`export_presets.cfg: preset "${build.preset}" has no custom_template/release line`);
      restoreProject();
      process.exit(2);
    }
    originalPresets = presets;
    writeFileSync(presetsFile, updated);
    console.log(`${command}: release template ${template}`);
  }
}

// The CLI's output is JSON for agents, so it skips the engine's version header.
const header = command === "cli" ? ["--no-header"] : [];
const display = command === "website-art" || command === "art-review" ? [] : ["--headless"];
const args = [...display, ...header, "--path", projectDir, ...commands[command]];
const child = spawn(godotBin, args, { stdio: ["ignore", "pipe", "pipe"] });

const errors = [];
function watch(stream, sink) {
  let buffered = "";
  stream.on("data", (chunk) => {
    sink.write(chunk);
    buffered += chunk.toString("utf8");
    const lines = buffered.split("\n");
    buffered = lines.pop() ?? "";
    for (const line of lines) {
      if (ERROR_PATTERNS.some((pattern) => pattern.test(line))) {
        errors.push(line.trim());
      }
    }
  });
  stream.on("end", () => {
    if (ERROR_PATTERNS.some((pattern) => pattern.test(buffered))) {
      errors.push(buffered.trim());
    }
  });
}
watch(child.stdout, process.stdout);
watch(child.stderr, process.stderr);

child.on("error", (error) => {
  restoreProject();
  console.error(`Could not start Godot (${godotBin}): ${error.message}. Set GODOT_BIN.`);
  process.exit(1);
});

function restoreProject() {
  if (originalProject !== undefined) {
    writeFileSync(projectFile, originalProject);
  }
  if (originalPresets !== undefined) {
    writeFileSync(presetsFile, originalPresets);
  }
}

// `[preset.N.options]` of the preset named `preset`, with its release template set to `path`.
function setReleaseTemplate(text, preset, path) {
  const sections = text.split(/^(?=\[)/m);
  const header = sections.find((section) => section.startsWith("[preset.") && section.includes(`\nname="${preset}"\n`));
  const id = header?.match(/^\[preset\.(\d+)\]/)?.[1];
  const index = sections.findIndex((section) => section.startsWith(`[preset.${id}.options]`));
  const line = /^custom_template\/release=".*"$/m;
  if (id === undefined || index < 0 || !line.test(sections[index])) {
    return undefined;
  }
  sections[index] = sections[index].replace(line, `custom_template/release=${JSON.stringify(path)}`);
  return sections.join("");
}

child.on("close", (code) => {
  restoreProject();
  if (errors.length > 0) {
    console.error(`\nGodot reported ${errors.length} error line(s):\n${errors.join("\n")}`);
    process.exit(1);
  }
  process.exit(code ?? 1);
});
