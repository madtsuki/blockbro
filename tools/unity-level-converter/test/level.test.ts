import { describe, expect, it } from "vitest";
import type { ExtractedScene } from "../src/extract.ts";
import type { Box } from "../src/geometry.ts";
import { buildLevel, chooseBackground } from "../src/level.ts";

/** A Unity box from its centre and size, in units. */
function box(centreX: number, centreY: number, width: number, height: number): Box {
  return { left: centreX - width / 2, right: centreX + width / 2, bottom: centreY - height / 2, top: centreY + height / 2 };
}

/**
 * A room 10 cells wide and 5 high (320 × 160 px) with a floor whose top is at Unity y 2.5
 * (128 px down), and a one-cell step at cells 7–8 (its top at y 5, 96 px down).
 */
function room(overrides: Partial<ExtractedScene> = {}): ExtractedScene {
  const solid = new Set<string>();
  for (let column = 0; column < 10; column += 1) {
    solid.add(`${String(column)},0`);
    solid.add(`${String(column)},4`);
  }
  for (let row = 1; row < 4; row += 1) {
    solid.add(`0,${String(row)}`);
    solid.add(`9,${String(row)}`);
  }
  solid.add("7,1");
  solid.add("8,1");
  return {
    cellOrigin: [0, 0],
    solid,
    decoration: new Set(),
    tileCount: solid.size,
    player: box(5, 3.3, 1, 1.6),
    blocks: [],
    keys: [],
    doors: [],
    gates: [],
    buttons: [],
    portals: [],
    powerups: [],
    backdrop: { forest: 0, cave: 0, snow: 0, mountains: 0, sky: 0 },
    notes: [],
    ...overrides,
  };
}

describe("buildLevel", () => {
  it("stacks falling blocks, lowest first", () => {
    const { level, report } = buildLevel(
      "Stack",
      room({ blocks: [box(5, 9, 2.2, 2.2), box(5, 5, 2.2, 2.2)] }),
    );
    expect(level.blocks).toEqual([
      [64, 80],
      [64, 112],
    ]);
    expect(report.settled.block.map((distance) => Math.round(distance))).toEqual([18, 37]);
  });

  it("rests blocks on a closed gate and on steps", () => {
    const { level } = buildLevel(
      "Gate",
      room({
        gates: [{ box: box(3.75, 3.75, 2.5, 0.5), direction: 2 }],
        blocks: [box(3.75, 8, 2.5, 2.5), box(20, 8, 2.5, 2.5)],
      }),
    );
    expect(level.gates).toEqual([{ at: [48, 112], size: [32, 6], travel: [32, 0] }]);
    expect(level.blocks).toEqual([
      [256, 80],
      [48, 93],
    ]);
  });

  it("lifts an entity that sinks a little into the floor", () => {
    const { level, report } = buildLevel("Lift", room({ keys: [{ box: box(12.5, 2.6, 1.875, 1.25), number: 3 }] }));
    expect(level.keys).toEqual([{ at: [160, 120], number: 3 }]);
    expect(report.settled.key.map((distance) => Number(distance.toFixed(2)))).toEqual([-6.72]);
  });

  it("leaves an entity with nothing under it where it is", () => {
    const { level, report } = buildLevel("Void", room({ blocks: [box(30, 5, 2.5, 2.5)] }));
    expect(level.blocks).toEqual([[384, 96]]);
    expect(report.notes).toContain("block at 384,112 px has nothing under it; left where Unity put it");
    // Padded on the right so the block fits.
    expect(level.rows[0]).toBe("##########...");
  });

  it("moves the spawn out of a wall the player overlaps", () => {
    const { level, report } = buildLevel("Wall", room({ player: box(2.7, 3.3, 1, 1.6) }));
    expect(level.spawn).toEqual([38, 128]);
    expect(report.notes[0]).toMatch(/^spawn moved 3\.8 px right/);
  });

  it("orders doors by exit and keeps button links through gate sorting", () => {
    const { level } = buildLevel(
      "Order",
      room({
        doors: [
          { box: box(15, 3.8, 2, 2.6), trigger: undefined, keys: [2], exit: 2 },
          { box: box(5, 3.8, 2, 2.6), trigger: undefined, keys: [1, 3], exit: 1 },
        ],
        keys: [
          { box: box(8, 3, 1.875, 1.25), number: 1 },
          { box: box(9, 3, 1.875, 1.25), number: 2 },
          { box: box(10, 3, 1.875, 1.25), number: 3 },
        ],
        gates: [
          { box: box(12.5, 7, 0.5, 2.5), direction: 1 },
          { box: box(5, 7, 0.5, 2.5), direction: 3 },
        ],
        buttons: [{ base: box(15, 2.75, 3, 0.5), pad: undefined, gates: [0] }],
      }),
    );
    expect(level.doors.map((door) => [door.exit, door.keys])).toEqual([
      [1, [1, 3]],
      [2, [2]],
    ]);
    expect(level.gates.map((gate) => gate.at)).toEqual([
      [64, 70],
      [160, 70],
    ]);
    expect(level.buttons).toEqual([{ at: [192, 124], gates: [1] }]);
  });

  it("numbers portal pairs by first appearance", () => {
    const portal = (centreX: number, centreY: number, partner: number): ExtractedScene["portals"][number] => ({
      box: box(centreX, centreY, 1.5, 1.75),
      partner,
      colour: "green",
    });
    const { level } = buildLevel(
      "Portals",
      room({ portals: [portal(20, 4, 2), portal(5, 8, 3), portal(10, 4, 0), portal(15, 4, 1)] }),
    );
    expect(level.portals.map((entry) => [entry.at, entry.pair])).toEqual([
      [[64, 58], 0],
      [[128, 109], 1],
      [[192, 109], 0],
      [[256, 109], 1],
    ]);
  });
});

describe("chooseBackground", () => {
  it("takes the backdrop behind most cells, and sky only when there is none", () => {
    expect(chooseBackground({ forest: 3, cave: 5, snow: 0, mountains: 0, sky: 100 })).toBe("cave");
    expect(chooseBackground({ forest: 0, cave: 0, snow: 0, mountains: 0, sky: 100 })).toBe("sky");
  });
});
