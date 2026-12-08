#!/usr/bin/env node
// Fail when a Markdown file links to a repo path that does not exist.
// Checks relative links and #anchors to headings in the same repo; skips http(s) and mailto links.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.md"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\n")
  .filter((file) => file.length > 0 && existsSync(join(root, file)));

const linkPattern = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const fencePattern = /```[\s\S]*?```/g;

function slugify(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}

const anchorCache = new Map();
function anchorsOf(file) {
  if (!anchorCache.has(file)) {
    const text = readFileSync(file, "utf8").replace(fencePattern, "");
    const anchors = new Set();
    for (const line of text.split("\n")) {
      const match = /^#{1,6}\s+(.*)$/.exec(line);
      if (match) {
        anchors.add(slugify(match[1]));
      }
    }
    anchorCache.set(file, anchors);
  }
  return anchorCache.get(file);
}

const problems = [];
for (const file of files) {
  const absolute = join(root, file);
  const text = readFileSync(absolute, "utf8").replace(fencePattern, "");
  for (const match of text.matchAll(linkPattern)) {
    const target = match[1];
    if (/^(https?:|mailto:)/.test(target)) {
      continue;
    }
    const [pathPart, anchor] = target.split("#");
    const resolved = pathPart ? normalize(join(dirname(absolute), decodeURI(pathPart))) : absolute;
    if (!existsSync(resolved)) {
      problems.push(`${file}: ${target} (missing file)`);
      continue;
    }
    if (anchor && statSync(resolved).isFile() && resolved.endsWith(".md")) {
      if (!anchorsOf(resolved).has(anchor)) {
        problems.push(`${file}: ${target} (missing heading)`);
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`Broken links:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`links ok (${files.length} files)`);
