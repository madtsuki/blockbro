import { describe, expect, it } from "vitest";
import type { Level, LevelGraphEntry } from "../src/level-format.ts";
import { validateGraph, validateLevel } from "../src/validate.ts";

/** A valid 8 × 4 tile level (256 × 128 px) with one of everything. */
function level(overrides: Partial<Level> = {}): Level {
  return {
    format: 1,
    name: "Check",
    background: "forest",
    rows: ["########", "#......#", "#......#", "########"],
    spawn: [48, 96],
    blocks: [[80, 80]],
    keys: [{ at: [112, 88], number: 2 }],
    doors: [{ at: [144, 64], keys: [2], exit: 1 }],
    buttons: [{ at: [176, 92], gates: [0] }],
    gates: [{ at: [208, 64], size: [16, 64], travel: [0, -32] }],
    portals: [
      { at: [48, 64], pair: 0, colour: "red" },
      { at: [200, 64], pair: 0, colour: "blue" },
    ],
    powerups: [{ at: [128, 48], kind: "speed" }],
    ...overrides,
  };
}

const ENTRY: LevelGraphEntry = {
  name: "Check",
  exits: ["end"],
  difficulty: 1,
  base_xp: 1,
  target_ticks: 60,
  in_adventure: true,
};

describe("validateLevel", () => {
  it("accepts a valid level", () => {
    expect(validateLevel(level(), ENTRY)).toEqual([]);
  });

  it("finds uneven rows and stray characters", () => {
    expect(validateLevel(level({ rows: ["########", "#......", "#..x...#", "########"] }))).toEqual([
      "row 1 is 7 tiles long, not 8",
      "row 2 has characters other than # . P",
    ]);
  });

  it("finds a spawn tile next to a spawn point, and a spawn inside a wall", () => {
    expect(validateLevel(level({ rows: ["########", "#..P...#", "#......#", "########"] }))).toEqual([
      "1 P tiles as well as a spawn point",
    ]);
    expect(validateLevel(level({ spawn: [16, 64] }))).toEqual(["spawn at 16,63 has its centre in a solid tile"]);
  });

  it("finds entities outside the grid, inside walls or off whole pixels", () => {
    expect(validateLevel(level({ blocks: [[250, 80]] }))).toEqual([
      "block 0 at 250,80 is not inside the grid",
      "block 0 at 250,80 has its centre in a solid tile",
    ]);
    expect(validateLevel(level({ blocks: [[80, 112]] }))).toEqual(["block 0 at 80,112 has its centre in a solid tile"]);
    expect(validateLevel(level({ blocks: [[80.5, 80]] }))).toEqual(["block 0 at 80.5,80 is not on whole pixels"]);
    expect(
      validateLevel(level({ gates: [{ at: [208, 64], size: [16, 64], travel: [0, -64] }] })),
    ).toEqual(["open gate 0 at 208,0 is not inside the grid", "open gate 0 at 208,0 has its centre in a solid tile"]);
  });

  it("finds keys, doors and buttons that do not fit together", () => {
    expect(
      validateLevel(
        level({
          keys: [{ at: [112, 88], number: 10 }],
          doors: [{ at: [144, 64], keys: [2], exit: 2 }],
          buttons: [{ at: [176, 92], gates: [1] }],
        }),
        ENTRY,
      ),
    ).toEqual([
      "key 0 has number 10, not 1–9",
      "door 0 opens for key 2, which the level does not have",
      "door 0 uses exit 2; the graph has 1",
      "button 0 moves gate 1, which does not exist",
    ]);
  });

  it("finds portal pairs that do not have two members", () => {
    expect(
      validateLevel(
        level({
          portals: [
            { at: [48, 64], pair: 0, colour: "red" },
            { at: [200, 64], pair: 1, colour: "blue" },
          ],
        }),
      ),
    ).toEqual(["portal pair 0 has 1 members, not 2", "portal pair 1 has 1 members, not 2"]);
  });
});

describe("validateGraph", () => {
  it("finds exits to levels that do not exist", () => {
    expect(
      validateGraph({ format: 1, start: "dawn", levels: { dawn: { ...ENTRY, exits: ["mirage", "end", null] } } }),
    ).toEqual(["dawn leads to mirage, which is not a level"]);
    expect(validateGraph({ format: 1, start: "nowhere", levels: {} })).toEqual(["start level nowhere is not in the graph"]);
  });
});
