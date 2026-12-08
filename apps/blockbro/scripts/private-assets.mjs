#!/usr/bin/env node
// Copy the original art, animation and audio from the PRIVATE repository madtsuki/blockbro-assets
// into assets/private/ (gitignored), at the commit pinned in private-assets.json
// (docs/PRIVATE_ASSETS.md). Those files must never be committed here: this repository is public,
// and most of the art is licensed to ship inside the game only.
//
// Without access to the private repository (a fork, CI without the deploy key) this prints why and
// exits 0: the game then draws its stand-in art. `--require` makes that an error instead.
//
// Sources, first match wins:
//   $BLOCKBRO_ASSETS_DIR  a local checkout of blockbro-assets; its game/ is copied as it is (for
//                         working on the art), with a warning when it is not at the pinned commit
//   $BLOCKBRO_ASSETS_URL  where to clone from (CI uses an ssh URL with a deploy key)
//   otherwise             https://github.com/<repo>.git with your own git credentials

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pin = JSON.parse(readFileSync(join(projectDir, "private-assets.json"), "utf8"));
const target = join(projectDir, "assets", "private");
const marker = join(target, ".pinned-commit");
const required = process.argv.includes("--require");

// Never let git open a sign-in window or wait for a password: no access means no assets.
const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" };

function git(args, options = {}) {
  return execFileSync("git", ["-c", "credential.interactive=never", ...args], {
    encoding: "utf8",
    env: gitEnv,
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  }).trim();
}

function install(sourceGame, commit) {
  if (!existsSync(join(sourceGame, "manifest.json"))) {
    throw new Error(`${sourceGame} has no manifest.json: run tools/prepare.py in blockbro-assets`);
  }
  rmSync(target, { recursive: true, force: true });
  cpSync(sourceGame, target, { recursive: true });
  writeFileSync(marker, `${commit}\n`);
}

function unavailable(reason) {
  const message = `private assets not installed (${reason}); the game draws its stand-in art`;
  if (required) {
    console.error(`private-assets: ${message}`);
    process.exit(1);
  }
  console.log(`private-assets: ${message}`);
  process.exit(0);
}

const localDir = process.env.BLOCKBRO_ASSETS_DIR?.trim();
if (localDir) {
  const source = resolve(localDir);
  let head = "unknown";
  try {
    head = git(["-C", source, "rev-parse", "HEAD"]);
  } catch {
    // Not a git checkout: copy it anyway.
  }
  install(join(source, pin.folder), head);
  const note = head === pin.commit ? "" : ` (not the pinned ${pin.commit.slice(0, 7)}: update private-assets.json when done)`;
  console.log(`private-assets: copied ${pin.folder}/ from ${source} at ${head.slice(0, 7)}${note}`);
  process.exit(0);
}

if (existsSync(marker) && readFileSync(marker, "utf8").trim() === pin.commit) {
  console.log(`private-assets: ${pin.commit.slice(0, 7)} already installed`);
  process.exit(0);
}

const url = process.env.BLOCKBRO_ASSETS_URL?.trim() || `https://github.com/${pin.repo}.git`;
const scratch = mkdtempSync(join(tmpdir(), "blockbro-assets-"));
try {
  // Only game/ is needed: a blobless, sparse clone skips the large originals in unity/.
  const clone = ["clone", "--quiet", "--filter=blob:none", "--no-checkout", "--sparse", url, scratch];
  // Your stored git credentials first; then, over https, the GitHub CLI's sign-in if you have one.
  const viaGh = ["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"];
  let helper = [];
  try {
    git(clone);
  } catch {
    rmSync(scratch, { recursive: true, force: true });
    try {
      if (!url.startsWith("https://")) {
        throw new Error("not https");
      }
      git([...viaGh, ...clone]);
      helper = viaGh;
    } catch {
      unavailable(`cannot read ${pin.repo}`);
    }
  }
  git([...helper, "-C", scratch, "sparse-checkout", "set", pin.folder]);
  git([...helper, "-C", scratch, "-c", "advice.detachedHead=false", "checkout", "--quiet", pin.commit]);
  install(join(scratch, pin.folder), pin.commit);
  console.log(`private-assets: ${pin.commit.slice(0, 7)} installed`);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
