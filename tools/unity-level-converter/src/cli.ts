import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { convertProject } from "./convert.ts";
import { formatJson } from "./format-json.ts";

const USAGE = `Usage: convert --unity <BlockBro-old checkout> --out <apps/blockbro> [--check] [--report <file>]
               [--art <blockbro-assets checkout>]

Converts every scene in Assets/Scenes/AdventureMode into <out>/levels/<id>.json and the door graph
into <out>/data/levels.json.

  --check          write nothing; fail if a file would change
  --report <file>  also write what each conversion found (sizes, settling, notes) as JSON
  --art <dir>      also write each level's art to <dir>/game/levels/<id>.json, the sprites it uses
                   to <dir>/game/sprites.json and their textures to <dir>/game/textures.json.
                   <dir> is the PRIVATE assets repository: never point it into this repository`;

function main(argv: readonly string[]): number {
  const { values } = parseArgs({
    args: argv.filter((arg) => arg !== "--"),
    options: {
      unity: { type: "string" },
      out: { type: "string" },
      check: { type: "boolean", default: false },
      report: { type: "string" },
      art: { type: "string" },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help || values.unity === undefined || values.out === undefined) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  // pnpm runs package scripts from the package folder; relative paths mean the caller's folder.
  const base = process.env.INIT_CWD ?? process.cwd();
  const unityRoot = resolve(base, values.unity);
  const outRoot = resolve(base, values.out);

  const artRoot = values.art === undefined ? undefined : resolve(base, values.art);
  if (artRoot !== undefined && existsSync(join(artRoot, "pnpm-workspace.yaml"))) {
    console.error(`--art ${artRoot} is the public repository; give the private assets checkout`);
    return 2;
  }
  const project = convertProject(unityRoot, artRoot !== undefined);
  const files = new Map<string, string>();
  for (const converted of project.levels) {
    files.set(join(outRoot, "levels", `${converted.id}.json`), formatJson(converted.level));
  }
  files.set(join(outRoot, "data", "levels.json"), formatJson(project.graph));
  if (artRoot !== undefined) {
    for (const converted of project.levels) {
      if (converted.art !== undefined) {
        files.set(join(artRoot, "game", "levels", `${converted.id}.json`), `${JSON.stringify(converted.art)}\n`);
      }
    }
    files.set(join(artRoot, "game", "sprites.json"), formatJson(project.sprites ?? {}));
    files.set(join(artRoot, "game", "textures.json"), formatJson(project.textures ?? {}));
  }

  let changed = 0;
  for (const [path, text] of files) {
    let current: string | undefined;
    try {
      current = readFileSync(path, "utf8");
    } catch {
      current = undefined;
    }
    if (current === text) {
      continue;
    }
    changed += 1;
    if (values.check) {
      console.error(`would change: ${path}`);
    } else {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }

  for (const converted of project.levels) {
    const { level, report } = converted;
    console.log(
      `${converted.id.padEnd(15)} ${String(report.columns).padStart(3)}×${String(report.rows).padEnd(3)} ` +
        `blocks ${String(level.blocks.length)}, keys ${String(level.keys.length)}, doors ${String(level.doors.length)}, ` +
        `buttons ${String(level.buttons.length)}, gates ${String(level.gates.length)}, ` +
        `portals ${String(level.portals.length)}, power-ups ${String(level.powerups.length)}, ${level.background}`,
    );
  }
  for (const warning of project.warnings) {
    console.warn(`warning: ${warning}`);
  }
  if (values.report !== undefined) {
    const reportPath = resolve(base, values.report);
    const report = Object.fromEntries(project.levels.map((converted) => [converted.id, converted.report]));
    writeFileSync(reportPath, formatJson(report, new Set()));
    console.log(`report: ${reportPath}`);
  }
  for (const problem of project.problems) {
    console.error(`problem: ${problem}`);
  }
  const verb = values.check ? "out of date" : "written";
  console.log(`${String(project.levels.length)} levels, ${String(changed)} files ${verb}`);
  if (project.problems.length > 0) {
    return 1;
  }
  return values.check && changed > 0 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
