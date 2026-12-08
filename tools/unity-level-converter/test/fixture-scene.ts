import { MemoryAssets } from "../src/assets.ts";
import { PREFAB, SCRIPT } from "../src/unity-ids.ts";
import { UnityFile, tileAsset, tilemapFields } from "./unity-builder.ts";

/**
 * A small hand-made scene with one of everything, for the end-to-end tests.
 *
 * The room is 14 × 6 cells of 2.5 units (448 × 192 px): solid walls, floor and ceiling around an
 * empty inside. In pixels the floor's top is at y = 160 and x = Unity x × 12.8.
 */
export const SCENE_NAME = "TestRoom";

export const GROUND_TILE = "11111111111111111111111111111111";
export const PASSABLE_TILE = "22222222222222222222222222222222";
export const CAVE_SPRITE = "33333333333333333333333333333333";

const CLASS_GRID = 156049354;
const CLASS_TILEMAP = 1839735485;
const CLASS_TILEMAP_COLLIDER = 19719996;
const CLASS_SPRITE_RENDERER = 212;
const CLASS_CAPSULE_COLLIDER = 70;
const CLASS_CIRCLE_COLLIDER = 58;
const CLASS_PARTICLE_SYSTEM = 198;

/** The Key prefab: a root with the key script and a 24 × 16 px collider. */
function keyPrefab(): string {
  const file = new UnityFile(1);
  const key = file.object("Key");
  file.script(key, SCRIPT.key.guid, ["keyNumbers: 010000"]);
  file.boxCollider(key, [1.875, 1.25]);
  return file.text();
}

function keyInstance(id: string, parentTransform: string, at: readonly [number, number], extra: readonly string[]): string {
  // The prefab's Transform is its second object (&2) and its script the third (&3).
  const modification = (target: string, path: string, value: string): string[] => [
    `    - target: {fileID: ${target}, guid: ${PREFAB.key.guid}, type: 3}`,
    `      propertyPath: ${path}`,
    `      value: ${value}`,
    "      objectReference: {fileID: 0}",
  ];
  return [
    `--- !u!1001 &${id}`,
    "PrefabInstance:",
    "  m_Modification:",
    `    m_TransformParent: {fileID: ${parentTransform}}`,
    "    m_Modifications:",
    ...modification("2", "m_LocalPosition.x", String(at[0])),
    ...modification("2", "m_LocalPosition.y", String(at[1])),
    ...extra,
    `  m_SourcePrefab: {fileID: 100100000, guid: ${PREFAB.key.guid}, type: 3}`,
  ].join("\n");
}

function particleColour(file: UnityFile, portal: string, rgb: readonly [number, number, number]): void {
  const particles = file.object("Particle System", { parent: portal });
  file.component(particles, CLASS_PARTICLE_SYSTEM, "ParticleSystem", [
    "InitialModule:",
    "  startColor:",
    `    maxColor: {r: ${String(rgb[0])}, g: ${String(rgb[1])}, b: ${String(rgb[2])}, a: 1}`,
  ]);
}

export function fixtureScene(): string {
  const file = new UnityFile();

  const grid = file.object("Grid");
  file.component(grid, CLASS_GRID, "Grid", ["m_CellSize: {x: 2.5, y: 2.5, z: 0}"]);
  const ground = file.object("Ground", { parent: grid });
  const cells: [number, number, number?][] = [];
  for (let column = 0; column < 14; column += 1) {
    cells.push([column, 0], [column, 5]);
  }
  for (let row = 1; row < 5; row += 1) {
    cells.push([0, row], [13, row]);
  }
  cells.push([6, 1, 1]);
  file.component(ground, CLASS_TILEMAP, "Tilemap", tilemapFields(cells, [GROUND_TILE, PASSABLE_TILE]));
  file.component(ground, CLASS_TILEMAP_COLLIDER, "TilemapCollider2D", ["m_IsTrigger: 0", "m_UsedByComposite: 0"]);
  const decoration = file.object("Decoration", { parent: grid });
  file.component(decoration, CLASS_TILEMAP, "Tilemap", tilemapFields([[2, 2], [3, 2]], [GROUND_TILE]));

  const player = file.object("Player", { at: [5, 3.3] });
  file.script(player, SCRIPT.mainPlayer.guid);
  file.component(player, CLASS_CAPSULE_COLLIDER, "CapsuleCollider2D", [
    "m_IsTrigger: 0",
    "m_Offset: {x: 0, y: 0}",
    "m_Size: {x: 1, y: 1.6}",
  ]);

  const block = file.object("Block", { at: [8.75, 4] });
  file.script(block, SCRIPT.block.guid);
  file.boxCollider(block, [2.5, 2.5]);
  const parked = file.object("Parked block", { at: [20, 5], active: false });
  file.script(parked, SCRIPT.block.guid);
  file.boxCollider(parked, [2.5, 2.5]);

  const keys = file.object("Keys", { at: [1.25, 0] });
  file.raw(keyInstance("5000", file.transformOf(keys), [10, 3.5], []));
  file.raw(
    keyInstance("6000", file.transformOf(keys), [28.75, 8], [
      `    - target: {fileID: 3, guid: ${PREFAB.key.guid}, type: 3}`,
      "      propertyPath: keyNumbers.Array.data[0]",
      "      value: 0",
      "      objectReference: {fileID: 0}",
      `    - target: {fileID: 3, guid: ${PREFAB.key.guid}, type: 3}`,
      "      propertyPath: keyNumbers.Array.data[1]",
      "      value: 1",
      "      objectReference: {fileID: 0}",
    ]),
  );

  const door = file.object("Door", { at: [13.75, 3.9] });
  file.script(door, SCRIPT.door.guid, ["doorNumbers: 01"]);
  file.boxCollider(door, [2, 2.6]);
  const secondDoor = file.object("Door (1)", { at: [30, 3.9] });
  file.script(secondDoor, SCRIPT.door.guid, ["doorNumbers: 0001"]);
  file.boxCollider(secondDoor, [2, 2.6]);

  const gate = file.object("Gate", { at: [23.75, 5] });
  const bar = file.object("GateObject", { parent: gate });
  file.script(gate, SCRIPT.gate.guid, [`_gateObject: {fileID: ${bar}}`, "_direction: 1"]);
  file.boxCollider(bar, [2.5, 5]);

  const button = file.object("BlockBroButton", { at: [18.75, 2.75] });
  const base = file.object("Base", { parent: button });
  file.boxCollider(base, [3, 0.5]);
  const pad = file.object("Component", { at: [0, 0.3], parent: button });
  file.boxCollider(pad, [1, 0.5]);
  file.script(button, SCRIPT.button.guid, [
    "_actionComponents:",
    `- {fileID: ${gate}}`,
    `_component: {fileID: ${pad}}`,
    `_base: {fileID: ${base}}`,
  ]);

  const red = file.object("RedPortal", { at: [6.25, 10] });
  const blue = file.object("BluePortal", { at: [31.25, 10] });
  for (const [portal, partner, rgb] of [
    [red, blue, [1, 0, 0]],
    [blue, red, [0, 0.2, 1]],
  ] as const) {
    file.script(portal, SCRIPT.portal.guid, [`portal: {fileID: ${partner}}`]);
    file.boxCollider(portal, [1.5, 1.75], { trigger: true });
    particleColour(file, portal, rgb);
  }

  const timer = file.object("SpeedPU");
  const lolli = file.object("Lolli", { at: [16.25, 10] });
  file.script(lolli, SCRIPT.lolli.guid, [`speedPu: {fileID: ${timer}}`]);
  file.component(lolli, CLASS_CIRCLE_COLLIDER, "CircleCollider2D", [
    "m_IsTrigger: 1",
    "m_Offset: {x: 0, y: 0}",
    "m_Radius: 0.78125",
  ]);
  file.script(timer, SCRIPT.speed.guid, [`lolli: {fileID: ${lolli}}`, "respawnLength: 20", "playerPowerUpLength: 5"]);

  const backdrop = file.object("Backdrop", { at: [17.5, 7.5, 5] });
  file.component(backdrop, CLASS_SPRITE_RENDERER, "SpriteRenderer", [
    `m_Sprite: {fileID: 21300000, guid: ${CAVE_SPRITE}, type: 3}`,
    "m_SortingLayer: 0",
    "m_SortingOrder: -10",
  ]);
  return file.text();
}

export function fixtureAssets(): MemoryAssets {
  return new MemoryAssets({
    [GROUND_TILE]: { path: "Assets/Tiles/Ground.asset", text: tileAsset(1) },
    [PASSABLE_TILE]: { path: "Assets/Tiles/Passable.asset", text: tileAsset(0) },
    [PREFAB.key.guid]: { path: PREFAB.key.path, text: keyPrefab() },
    [CAVE_SPRITE]: {
      path: "Assets/2D Platformer Tileset/Sprites/Beckgrounds/Cave_Background/bg_cave_1.png",
      meta: "TextureImporter:\n  spriteMode: 1\n  spritePixelsToUnits: 100\n  alignment: 0\n",
      size: [4000, 2000],
    },
  });
}
