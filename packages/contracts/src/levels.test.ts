import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { exitDestination, findAdventurePath, getLevel, LEVEL_END, LEVELS, levelsFileSchema } from "./levels.js";

const COPY = fileURLToPath(new URL("./levels.json", import.meta.url));
const GAME_FILE = fileURLToPath(new URL("../../../apps/blockbro/data/levels.json", import.meta.url));

function level(exits: (string | null)[], inAdventure = true) {
  return { name: "Test", exits, difficulty: 1, base_xp: 100, target_ticks: 600, in_adventure: inAdventure };
}

describe("the level graph", () => {
  it("starts at Dawn and reaches the end", () => {
    expect(LEVELS.start).toBe("dawn");
    expect(getLevel("dawn")?.name).toBe("Dawn");
    const path = findAdventurePath(LEVELS);
    expect(path?.[0]?.level).toBe("dawn");
    expect(path?.at(-1)?.level).toBe("the_end");
  });

  it("keeps the Unity graph's doors, ids and target times", () => {
    expect(getLevel("dawn")?.exits).toEqual(["mirage", "origins"]);
    expect(getLevel("dark_forest")?.exits).toEqual(["the_end", "the_end"]);
    expect(getLevel("the_end")?.exits).toEqual([LEVEL_END, LEVEL_END]);
    expect(getLevel("nexus")?.exits).toEqual(["skyward_ascent", "stackopolis", null]);
    // 14028.13 ms at 60 ticks per second, rounded.
    expect(getLevel("mirage")?.target_ticks).toBe(842);
    expect(getLevel("crystaline")?.difficulty).toBe(3.5);
  });

  it("is stored with sorted keys and no Unity author field", () => {
    const text = readFileSync(COPY, "utf8");
    expect(text).not.toContain("author");
    const sorted = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(sorted)
        : value !== null && typeof value === "object"
          ? Object.fromEntries(
              Object.entries(value)
                .sort(([left], [right]) => left.localeCompare(right))
                .map(([key, inner]) => [key, sorted(inner)]),
            )
          : value;
    const parsed: unknown = JSON.parse(text);
    expect(text).toBe(`${JSON.stringify(sorted(parsed), null, 2)}\n`);
  });

  it.skipIf(!existsSync(GAME_FILE))("is the same file as the game's (run sync-levels)", () => {
    expect(readFileSync(COPY, "utf8")).toBe(readFileSync(GAME_FILE, "utf8"));
  });

  it("looks up doors by their 1-based number", () => {
    const dawn = getLevel("dawn");
    expect(dawn).toBeDefined();
    if (dawn !== undefined) {
      expect(exitDestination(dawn, 1)).toBe("mirage");
      expect(exitDestination(dawn, 2)).toBe("origins");
      expect(exitDestination(dawn, 3)).toBeUndefined();
      expect(exitDestination(dawn, 0)).toBeUndefined();
    }
    expect(getLevel("toString")).toBeUndefined();
  });
});

describe("levelsFileSchema", () => {
  it("accepts levels outside the adventure and doors that lead nowhere", () => {
    const file = {
      format: 1,
      start: "first",
      levels: { first: level(["last", null]), last: level([LEVEL_END]), caves: level([null], false) },
    };
    expect(levelsFileSchema.safeParse(file).success).toBe(true);
  });

  it("refuses doors to unknown levels or out of the adventure", () => {
    const unknown = { format: 1, start: "first", levels: { first: level(["nowhere", LEVEL_END]) } };
    expect(levelsFileSchema.safeParse(unknown).success).toBe(false);
    const outside = { format: 1, start: "first", levels: { first: level(["caves", LEVEL_END]), caves: level([LEVEL_END], false) } };
    expect(levelsFileSchema.safeParse(outside).success).toBe(false);
  });

  it("refuses a graph with no way to the end", () => {
    const loop = { format: 1, start: "first", levels: { first: level(["second"]), second: level(["first"]) } };
    expect(levelsFileSchema.safeParse(loop).success).toBe(false);
  });

  it("refuses ids that are not lower snake case, extra fields and fractional ticks", () => {
    expect(levelsFileSchema.safeParse({ format: 1, start: "Dawn", levels: { Dawn: level([LEVEL_END]) } }).success).toBe(false);
    const withAuthor = { format: 1, start: "first", levels: { first: { ...level([LEVEL_END]), author: "someone" } } };
    expect(levelsFileSchema.safeParse(withAuthor).success).toBe(false);
    const fractional = { format: 1, start: "first", levels: { first: { ...level([LEVEL_END]), target_ticks: 600.5 } } };
    expect(levelsFileSchema.safeParse(fractional).success).toBe(false);
  });
});

describe("findAdventurePath", () => {
  it("takes the fewest levels and prefers lower door numbers", () => {
    const file = {
      start: "first",
      levels: { first: level(["long", "short"]), long: level(["short"]), short: level([LEVEL_END]) },
    };
    expect(findAdventurePath(file)).toEqual([
      { level: "first", exit: 2 },
      { level: "short", exit: 1 },
    ]);
  });
});
