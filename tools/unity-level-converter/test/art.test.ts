import { describe, expect, it } from "vitest";
import { type LevelArt, SpriteTable, readSortingLayers } from "../src/art.ts";
import { convertScene } from "../src/convert.ts";
import { PrefabLibrary } from "../src/prefabs.ts";
import { CAVE_SPRITE, SCENE_NAME, fixtureAssets, fixtureScene } from "./fixture-scene.ts";

const TAG_MANAGER = [
  "TagManager:",
  "  m_SortingLayers:",
  "  - name: Default",
  "    uniqueID: 0",
  "    locked: 0",
  "  - name: Door",
  "    uniqueID: 42",
  "    locked: 0",
  "",
].join("\n");

function convertWithArt(): { art: LevelArt | undefined; sprites: SpriteTable; warnings: string[] } {
  const assets = fixtureAssets();
  const warnings: string[] = [];
  const warn = (message: string): void => {
    warnings.push(message);
  };
  const library = new PrefabLibrary((guid) => assets.readText(guid), warn);
  const sprites = new SpriteTable(assets);
  const sortingLayers = readSortingLayers(TAG_MANAGER);
  const converted = convertScene(SCENE_NAME, fixtureScene(), assets, library, warn, 1, { sprites, sortingLayers });
  return { art: converted.art, sprites, warnings };
}

describe("readSortingLayers", () => {
  it("lists the sorting layers back to front", () => {
    expect(readSortingLayers(TAG_MANAGER)).toEqual([
      { id: "0", name: "Default" },
      { id: "42", name: "Door" },
    ]);
  });
});

describe("level art", () => {
  const { art, sprites, warnings } = convertWithArt();
  const key = `${CAVE_SPRITE}:21300000`;

  it("is made when asked for", () => {
    expect(art?.format).toBe(1);
    expect(warnings).toEqual([]);
  });

  it("draws the backdrop sprite behind the level's objects", () => {
    expect(art?.sprites).toContain(key);
    const index = art?.sprites.indexOf(key) ?? -1;
    const backdrop = art?.layers.flatMap((layer) => layer.pieces.map((piece) => ({ front: layer.front, piece })));
    const found = backdrop?.find(({ piece }) => piece[0] === index);
    expect(found?.front).toBe(false);
    // 100 pixels to a Unity unit, 12.8 level pixels to a unit, not rotated.
    expect(found?.piece.slice(1, 5)).toEqual([0.128, 0, 0, 0.128]);
  });

  it("gives each sprite its rectangle with y down", () => {
    expect(sprites.used.get(key)).toEqual({ texture: CAVE_SPRITE, rect: [0, 0, 4000, 2000] });
  });

  it("has no sky without a skybox", () => {
    expect(art?.sky).toBeNull();
  });
});
