import { describe, expect, it } from "vitest";
import { MemoryAssets } from "../src/assets.ts";
import { type ExtractedScene, extractScene, rgbHue } from "../src/extract.ts";
import { PrefabLibrary, flattenDocuments } from "../src/prefabs.ts";
import { SceneGraph } from "../src/scene.ts";
import { PREFAB } from "../src/unity-ids.ts";
import { parseUnityYaml } from "../src/unity-yaml.ts";
import { UnityFile, tileAsset, tilemapFields } from "./unity-builder.ts";

const TILE = "11111111111111111111111111111111";
const FOREST = "44444444444444444444444444444444";
const CAVE = "55555555555555555555555555555555";
const SNOW = "66666666666666666666666666666666";
const BACKGROUNDS = "Assets/2D Platformer Tileset/Sprites/Beckgrounds";

interface GroundOptions {
  readonly collider?: "tilemap" | "composite" | "composite missing" | "none";
  readonly rotation?: number;
  readonly cellSize?: number;
}

/** A Grid with one tilemap: a floor of 4 cells at y 0 and a wall cell at (0, 1). */
function ground(file: UnityFile, options: GroundOptions = {}): void {
  const grid = file.object("Grid");
  file.component(grid, 156049354, "Grid", [`m_CellSize: {x: ${String(options.cellSize ?? 2.5)}, y: 2.5, z: 0}`]);
  const tilemap = file.object("Ground", { parent: grid, rotation: options.rotation ?? 0 });
  file.component(tilemap, 1839735485, "Tilemap", tilemapFields([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1]], [TILE]));
  const collider = options.collider ?? "tilemap";
  if (collider !== "none") {
    file.component(tilemap, 19719996, "TilemapCollider2D", [
      "m_IsTrigger: 0",
      `m_UsedByComposite: ${collider === "tilemap" ? "0" : "1"}`,
    ]);
  }
  if (collider === "composite") {
    file.component(tilemap, 66, "CompositeCollider2D", ["m_IsTrigger: 0"]);
  }
}

function backdrop(file: UnityFile, sprite: string, at: readonly [number, number, number], order: number, parent?: string): void {
  const object = file.object("Backdrop", parent === undefined ? { at } : { at, parent });
  file.component(object, 212, "SpriteRenderer", [
    `m_Sprite: {fileID: 21300000, guid: ${sprite}, type: 3}`,
    "m_SortingLayer: 0",
    `m_SortingOrder: ${String(order)}`,
  ]);
}

const META = "TextureImporter:\n  spritePixelsToUnits: 100\n  alignment: 0\n";

function extract(file: UnityFile, prefabs: Record<string, string> = {}): ExtractedScene {
  const assets = new MemoryAssets({
    [TILE]: { path: "Assets/Tiles/Ground.asset", text: tileAsset(2) },
    [FOREST]: { path: `${BACKGROUNDS}/Forest_Background/bg_forest_1.png`, meta: META, size: [1000, 1000] },
    [CAVE]: { path: `${BACKGROUNDS}/Cave_Background/bg_cave_1.png`, meta: META, size: [400, 1000] },
    [SNOW]: { path: `${BACKGROUNDS}/Snow_Background/bg_snow_4.png`, meta: META, size: [100, 1000] },
    ...Object.fromEntries(
      Object.entries(prefabs).map(([guid, text]) => [guid, { path: `Assets/Prefabs/${guid}.prefab`, text }]),
    ),
  });
  const library = new PrefabLibrary((guid) => assets.readText(guid), () => undefined);
  const flat = flattenDocuments(parseUnityYaml(file.text()), (guid) => library.load(guid), () => undefined);
  return extractScene(new SceneGraph(flat), assets);
}

describe("tilemaps", () => {
  it("reads tiles of a tilemap with a collider as solid", () => {
    const file = new UnityFile();
    ground(file);
    const scene = extract(file);
    expect([...scene.solid].sort()).toEqual(["0,0", "0,1", "1,0", "2,0", "3,0"]);
    expect(scene.cellOrigin).toEqual([0, 0]);
  });

  it("needs the composite collider a tilemap collider feeds", () => {
    const withComposite = new UnityFile();
    ground(withComposite, { collider: "composite" });
    expect(extract(withComposite).solid.size).toBe(5);
    const withoutComposite = new UnityFile();
    ground(withoutComposite, { collider: "composite missing" });
    expect(() => extract(withoutComposite)).toThrow("no tilemap with a collider");
  });

  it("refuses rotated tilemaps and other cell sizes", () => {
    const rotated = new UnityFile();
    ground(rotated, { rotation: 90 });
    expect(() => extract(rotated)).toThrow("rotated, scaled or not on a 2.5-unit grid");
    const small = new UnityFile();
    ground(small, { cellSize: 1 });
    expect(() => extract(small)).toThrow("rotated, scaled or not on a 2.5-unit grid");
  });
});

describe("backdrop", () => {
  it("counts the top-most backdrop sprite behind each empty cell", () => {
    // Empty cells inside the solid bounds (x 0–3, y 0–1): (1, 1), (2, 1) and (3, 1).
    const file = new UnityFile();
    ground(file);
    // Cell centres are at x 3.75, 6.25 and 8.75. The forest (10 units square) covers all three, the
    // cave strip (x 5.5–9.5) the last two, drawn over the forest.
    backdrop(file, FOREST, [5, 2.5, 0], -10);
    backdrop(file, CAVE, [7.5, 2.5, 0], -9);
    expect(extract(file).backdrop).toEqual({ forest: 1, cave: 2, snow: 0, mountains: 0, sky: 0 });
  });

  it("draws the nearer sprite on top when the sorting order is equal", () => {
    const file = new UnityFile();
    ground(file);
    backdrop(file, FOREST, [5, 5, 1], -10);
    backdrop(file, CAVE, [7.5, 2.5, 2], -10);
    expect(extract(file).backdrop).toEqual({ forest: 3, cave: 0, snow: 0, mountains: 0, sky: 0 });
  });

  it("counts the Mountains_BG prefab as mountains and leaves uncovered cells to the sky", () => {
    const prefab = new UnityFile(1);
    backdrop(prefab, SNOW, [0, 0, 0], -10);
    const file = new UnityFile();
    ground(file);
    file.raw(`--- !u!1001 &9000
PrefabInstance:
  m_Modification:
    m_TransformParent: {fileID: 0}
    m_Modifications:
    - target: {fileID: 2, guid: ${PREFAB.mountainsBackground.guid}, type: 3}
      propertyPath: m_LocalPosition.x
      value: 8.75
      objectReference: {fileID: 0}
  m_SourcePrefab: {fileID: 100100000, guid: ${PREFAB.mountainsBackground.guid}, type: 3}`);
    expect(extract(file, { [PREFAB.mountainsBackground.guid]: prefab.text() }).backdrop).toEqual({
      forest: 0,
      cave: 0,
      snow: 0,
      mountains: 1,
      sky: 2,
    });
  });
});

describe("rgbHue", () => {
  it("measures hue in degrees", () => {
    expect(rgbHue(1, 0, 0)).toBe(0);
    expect(rgbHue(0, 1, 0)).toBe(120);
    expect(rgbHue(0, 0, 1)).toBe(240);
    expect(rgbHue(1, 0, 1)).toBe(300);
    expect(rgbHue(0.5, 0.5, 0.5)).toBe(0);
  });
});
