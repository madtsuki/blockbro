import { describe, expect, it } from "vitest";
import { type ConvertedLevel, convertScene } from "../src/convert.ts";
import { PrefabLibrary } from "../src/prefabs.ts";
import { validateLevel } from "../src/validate.ts";
import { SCENE_NAME, fixtureAssets, fixtureScene } from "./fixture-scene.ts";

function convert(exits?: number): { converted: ConvertedLevel; warnings: string[] } {
  const assets = fixtureAssets();
  const warnings: string[] = [];
  const warn = (message: string): void => {
    warnings.push(message);
  };
  const library = new PrefabLibrary((guid) => assets.readText(guid), warn);
  return { converted: convertScene(SCENE_NAME, fixtureScene(), assets, library, warn, exits), warnings };
}

describe("convertScene", () => {
  const { converted, warnings } = convert(1);
  const { level, report } = converted;

  it("names the level after the scene", () => {
    expect(converted.id).toBe("test_room");
    expect(level.name).toBe("Test Room");
    expect(warnings).toEqual([]);
  });

  it("keeps only tiles with a collider shape on a collider tilemap", () => {
    expect(level.rows).toEqual([
      "##############",
      "#............#",
      "#............#",
      "#............#",
      "#............#",
      "##############",
    ]);
    expect(report.fakeWallTiles).toBe(3);
  });

  it("puts the spawn at the player's feet", () => {
    expect(level.spawn).toEqual([64, 160]);
    expect(report.spawnFall).toBe(0);
  });

  it("settles blocks, keys, doors and buttons onto the floor", () => {
    expect(level.blocks).toEqual([[112, 144]]);
    expect(level.keys).toEqual([{ at: [144, 152], number: 1 }]);
    expect(level.doors).toEqual([{ at: [176, 128], keys: [1], exit: 1 }]);
    expect(level.buttons).toEqual([{ at: [240, 156], gates: [0] }]);
    expect(report.settled.block.map((distance) => Number(distance.toFixed(2)))).toEqual([3.2]);
  });

  it("links buttons to gates that open one tile in their direction", () => {
    expect(level.gates).toEqual([{ at: [304, 128], size: [32, 64], travel: [0, -32] }]);
  });

  it("pairs portals and reads their colour from the particles", () => {
    expect(level.portals).toEqual([
      { at: [80, 64], pair: 0, colour: "red" },
      { at: [400, 64], pair: 0, colour: "blue" },
    ]);
  });

  it("reads the speed power-up and the backdrop", () => {
    expect(level.powerups).toEqual([{ at: [208, 64], kind: "speed" }]);
    expect(level.background).toBe("cave");
  });

  it("drops a door the graph has no exit for, with the key only it takes", () => {
    expect(report.notes).toContain(
      "door to exit 2 at 384,159 px dropped: the door graph gives the level 1 exits",
    );
    expect(report.notes.some((note) => note.startsWith("key 2 at "))).toBe(true);
    expect(report.notes).toContain("skipped inactive Parked block");
  });

  it("writes a valid level", () => {
    expect(validateLevel(level, { name: "Test Room", exits: ["end"], difficulty: 1, base_xp: 1, target_ticks: 60, in_adventure: true })).toEqual([]);
  });

  it("keeps every door of a level outside the graph", () => {
    const outside = convert().converted.level;
    expect(outside.doors.map((door) => door.exit)).toEqual([1, 2]);
    expect(outside.keys.map((key) => key.number).sort()).toEqual([1, 2]);
  });
});
