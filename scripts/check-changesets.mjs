// Fail if a changeset names only packages that .changeset/config.json ignores. `changeset version`
// never consumes such a file, so it stays pending forever: the version workflow then keeps opening
// a Release PR instead of tagging the release, and no tag or GitHub release is ever made.
// Usage: node scripts/check-changesets.mjs
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = ".changeset";
const { ignore = [] } = JSON.parse(readFileSync(join(dir, "config.json"), "utf8"));
const ignored = new Set(ignore);

const bad = [];
for (const file of readdirSync(dir)) {
  if (!file.endsWith(".md") || file === "README.md") continue;
  const text = readFileSync(join(dir, file), "utf8").replace(/\r\n/g, "\n");
  const front = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!front) continue;
  const names = [...front[1].matchAll(/^\s*["']?([^"':\s]+)["']?\s*:/gm)].map((m) => m[1]);
  // an empty changeset (`pnpm changeset --empty`) names nothing and is consumed normally
  if (names.length > 0 && names.every((name) => ignored.has(name))) bad.push(`${file} (${names.join(", ")})`);
}

if (bad.length > 0) {
  console.error("These changesets name only ignored packages, so a release would never consume them:");
  for (const line of bad) console.error(`  .changeset/${line}`);
  console.error("Name the app the change ships in (@blockbro/game, @blockbro/server or @blockbro/website),");
  console.error("or use `pnpm changeset --empty` for a change players won't notice.");
  process.exit(1);
}
console.log("changesets: every pending changeset names an app");
