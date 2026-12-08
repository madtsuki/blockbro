import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { formatJson } from "../src/format-json.ts";
import { levelId } from "../src/names.ts";
import { validateGraph, validateLevel } from "../src/validate.ts";

/**
 * Checks the converted levels committed in apps/blockbro: the format's rules, the door graph, and
 * the object counts of the Unity inventory in docs/ASSETS.md.
 */
const REPO = fileURLToPath(new URL("../../../", import.meta.url));
const LEVELS = `${REPO}apps/blockbro/levels/`;

const point = z.tuple([z.number(), z.number()]);
const LevelFile = z.strictObject({
  format: z.literal(1),
  name: z.string(),
  background: z.enum(["forest", "cave", "snow", "mountains", "sky"]),
  rows: z.array(z.string()),
  spawn: point,
  blocks: z.array(point),
  keys: z.array(z.strictObject({ at: point, number: z.number() })),
  doors: z.array(z.strictObject({ at: point, keys: z.array(z.number()), exit: z.number() })),
  buttons: z.array(z.strictObject({ at: point, gates: z.array(z.number()) })),
  gates: z.array(z.strictObject({ at: point, size: point, travel: point })),
  portals: z.array(z.strictObject({ at: point, pair: z.number(), colour: z.enum(["red", "blue", "green", "pink"]) })),
  powerups: z.array(z.strictObject({ at: point, kind: z.literal("speed") })),
});
type LevelFile = z.infer<typeof LevelFile>;

const GraphFile = z.strictObject({
  format: z.literal(1),
  start: z.string(),
  levels: z.record(
    z.string(),
    z.strictObject({
      name: z.string(),
      exits: z.array(z.string().nullable()),
      difficulty: z.number().nullable(),
      base_xp: z.number().nullable(),
      target_ticks: z.number().nullable(),
      in_adventure: z.boolean(),
    }),
  ),
});

const graphText = readFileSync(`${REPO}apps/blockbro/data/levels.json`, "utf8");
const graph = GraphFile.parse(JSON.parse(graphText));
/** Hand-made rooms in levels/ that are not converted from Unity (the game's own tests check them). */
const ROOMS = new Set(["playground", "sandbox"]);
const levelTexts = new Map(
  readdirSync(LEVELS)
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.slice(0, -".json".length))
    .filter((id) => !ROOMS.has(id))
    .map((id) => [id, readFileSync(`${LEVELS}${id}.json`, "utf8")]),
);
const levels = new Map([...levelTexts].map(([id, text]) => [id, LevelFile.parse(JSON.parse(text))]));

interface InventoryRow {
  readonly id: string;
  readonly inGraph: boolean;
  readonly exits: readonly (string | null)[];
  readonly blocks: number;
  readonly objects: string;
  readonly difficulty: number | undefined;
  readonly targetMs: number | undefined;
}

/** The "## Levels" table of docs/ASSETS.md. */
function inventory(): InventoryRow[] {
  const text = readFileSync(`${REPO}docs/ASSETS.md`, "utf8");
  const section = text.slice(text.indexOf("\n## Levels\n"), text.indexOf("\n## ", text.indexOf("\n## Levels\n") + 1));
  const rows = section.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| Level") && !line.startsWith("| ---"));
  return rows.map((line) => {
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    const [scene = "", inGraph = "", , doors = "", , blocks = "", objects = "", difficulty = "", target = ""] = cells;
    return {
      id: levelId(scene),
      inGraph: inGraph === "yes",
      exits:
        doors === "-"
          ? []
          : doors.split(" / ").map((door) => (door === "None" ? null : door === "EndingStatsPage" ? "end" : levelId(door))),
      blocks: Number(blocks),
      objects,
      difficulty: difficulty === "-" ? undefined : Number(difficulty),
      targetMs: target === "-" ? undefined : Number(target),
    };
  });
}

/** How many of a kind the inventory lists, as in "button x2, gate x2". */
function listed(objects: string, kind: string): number {
  const escaped = kind.replace(/[()/]/g, "\\$&");
  return Number(new RegExp(`${escaped} x(\\d+)`).exec(objects)?.[1] ?? 0);
}

function portalPairs(level: LevelFile, colours: readonly string[]): number {
  const byPair = new Map<number, string[]>();
  for (const portal of level.portals) {
    byPair.set(portal.pair, [...(byPair.get(portal.pair) ?? []), portal.colour]);
  }
  return [...byPair.values()].filter((members) => members.every((colour) => colours.includes(colour))).length;
}

describe("generated levels", () => {
  it("has a file for every level of the graph and nothing else", () => {
    expect([...levels.keys()].sort()).toEqual(Object.keys(graph.levels).sort());
    expect(graph.start).toBe("dawn");
    expect(validateGraph(graph)).toEqual([]);
  });

  it("writes the graph without author fields, as the converter formats it", () => {
    expect(graphText).not.toContain("author");
    expect(formatJson(graph)).toBe(graphText);
  });

  it.each([...levels.keys()])("%s follows the level format", (id) => {
    const level = levels.get(id);
    if (level === undefined) {
      throw new Error(`${id} did not load`);
    }
    expect(validateLevel(level, graph.levels[id])).toEqual([]);
    expect(formatJson(level)).toBe(levelTexts.get(id));
  });

  it.each(inventory())("$id has the objects docs/ASSETS.md lists", (row) => {
    const level = levels.get(row.id);
    const entry = graph.levels[row.id];
    if (level === undefined || entry === undefined) {
      throw new Error(`${row.id} is not converted`);
    }
    expect({
      blocks: level.blocks.length,
      buttons: level.buttons.length,
      gates: level.gates.length,
      redBluePairs: portalPairs(level, ["red", "blue"]),
      greenPinkPairs: portalPairs(level, ["green", "pink"]),
      portals: level.portals.length,
      powerups: level.powerups.length,
    }).toEqual({
      blocks: row.blocks,
      buttons: listed(row.objects, "button"),
      gates: listed(row.objects, "gate"),
      redBluePairs: listed(row.objects, "portal pair (red/blue)"),
      greenPinkPairs: listed(row.objects, "portal pair (green/pink)"),
      portals: 2 * (listed(row.objects, "portal pair (red/blue)") + listed(row.objects, "portal pair (green/pink)")),
      powerups: listed(row.objects, "speed power-up"),
    });
    expect(entry.in_adventure).toBe(row.inGraph);
    if (row.inGraph) {
      expect(entry.exits).toEqual(row.exits);
      expect(entry.difficulty).toBe(row.difficulty);
      expect(entry.target_ticks).toBe(Math.round(((row.targetMs ?? 0) * 60) / 1000));
    }
  });
});
