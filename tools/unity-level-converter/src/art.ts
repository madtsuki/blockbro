import type { UnityAssets } from "./assets.ts";
import { type Matrix2D, compose, fromTransform } from "./geometry.ts";
import { PX_PER_UNIT } from "./level-format.ts";
import { SceneGraph } from "./scene.ts";
import { SCRIPT } from "./unity-ids.ts";
import {
  type YamlMap,
  getList,
  getMap,
  getNumber,
  getRef,
  getString,
  getVector,
  isMap,
  isNullRef,
} from "./unity-yaml.ts";

/**
 * A level's art: what Unity drew for the scene apart from the level's objects (player, blocks,
 * keys, doors, buttons, gates, portals, power-ups), which the game draws itself. Every tile of
 * every tilemap and every sprite renderer becomes a piece, in Unity's draw order.
 *
 * The art itself (textures) is not in this file: sprites are named by `<texture GUID>:<file id>`,
 * and `sprites.json` gives each one's rectangle in its texture. Both are written to the private
 * assets repository (docs/PRIVATE_ASSETS.md), never to the public one.
 */
export interface LevelArt {
  format: 1;
  /** The texture GUID of the skybox's front face, drawn behind everything; null for none. */
  sky: string | null;
  /** Sprite keys; pieces refer to them by index. */
  sprites: string[];
  /** Back to front. */
  layers: ArtLayer[];
}

export interface ArtLayer {
  /** Drawn over the level's objects instead of under them. */
  front: boolean;
  /** Tint, 0-1, when not white. */
  colour?: [number, number, number, number];
  /**
   * `[sprite, a, b, c, d, e, f]`, or `[sprite, e, f]` when a-d are the previous piece's. The
   * transform maps a pixel (u, v) of the sprite's rectangle (v down) to level pixels:
   * x = a·u + c·v + e, y = b·u + d·v + f (Godot's Transform2D with columns (a, b), (c, d), (e, f)).
   */
  pieces: number[][];
}

/** A sprite's rectangle in its texture, in pixels with y down, as `[x, y, width, height]`. */
export interface SpriteRect {
  texture: string;
  rect: [number, number, number, number];
}

/** The level's top-left corner in Unity world units. */
export interface LevelFrame {
  readonly left: number;
  readonly top: number;
}

interface SpriteInfo {
  /** Unity rect: x and y from the texture's bottom-left. */
  readonly rect: readonly [number, number, number, number];
  /** Normalised, from the rect's bottom-left. */
  readonly pivot: readonly [number, number];
  readonly pixelsPerUnit: number;
  readonly textureHeight: number;
}

/** Scripts whose objects (and everything under them) the game draws itself. */
const OBJECT_SCRIPTS = [
  SCRIPT.mainPlayer,
  SCRIPT.block,
  SCRIPT.key,
  SCRIPT.door,
  SCRIPT.button,
  SCRIPT.gate,
  SCRIPT.portal,
  SCRIPT.lolli,
  SCRIPT.speed,
].map((script) => script.guid);

/** Sprites at or above this sorting layer draw over the level's objects. */
const FRONT_FROM_LAYER = "Door";

const PIVOTS: Record<string, [number, number]> = {
  "0": [0.5, 0.5],
  "1": [0, 1],
  "2": [0.5, 1],
  "3": [1, 1],
  "4": [0, 0.5],
  "5": [1, 0.5],
  "6": [0, 0],
  "7": [0.5, 0],
  "8": [1, 0],
};

const SINGLE_SPRITE_FILE_ID = "21300000";

/** Reads sprite rectangles and pivots from texture `.meta` files, caching each texture. */
export class SpriteTable {
  private readonly assets: UnityAssets;
  private readonly textures = new Map<string, Map<string, SpriteInfo> | undefined>();
  /** Every sprite looked up, for sprites.json. */
  readonly used = new Map<string, SpriteRect>();

  constructor(assets: UnityAssets) {
    this.assets = assets;
  }

  sprite(guid: string, fileId: string): SpriteInfo | undefined {
    let table = this.textures.get(guid);
    if (!this.textures.has(guid)) {
      table = this.read(guid);
      this.textures.set(guid, table);
    }
    const info = table?.get(fileId);
    if (info !== undefined) {
      const [left, bottom, width, height] = info.rect;
      this.used.set(`${guid}:${fileId}`, {
        texture: guid,
        rect: [round(left, 3), round(info.textureHeight - bottom - height, 3), round(width, 3), round(height, 3)],
      });
    }
    return info;
  }

  private read(guid: string): Map<string, SpriteInfo> | undefined {
    const meta = this.assets.readMeta(guid)?.replace(/\r\n/g, "\n");
    const size = this.assets.imageSize(guid);
    if (meta === undefined || size === undefined) {
      return undefined;
    }
    const pixelsPerUnit = Number(/spritePixelsToUnits: ([\d.]+)/.exec(meta)?.[1] ?? "100");
    const table = new Map<string, SpriteInfo>();
    const textureHeight = size[1];
    const single = /^\s+spriteMode: 1\s*$/m.test(meta);
    if (single) {
      const alignment = /^ {2}alignment: (\d+)/m.exec(meta)?.[1] ?? "0";
      const custom = /^ {2}spritePivot: \{x: ([\d.e-]+), y: ([\d.e-]+)\}/m.exec(meta);
      const pivot: [number, number] =
        alignment === "9" && custom !== null ? [Number(custom[1]), Number(custom[2])] : (PIVOTS[alignment] ?? [0.5, 0.5]);
      table.set(SINGLE_SPRITE_FILE_ID, { rect: [0, 0, size[0], size[1]], pivot, pixelsPerUnit, textureHeight });
      return table;
    }
    // Multiple sprites: each sheet entry has a name, rect, alignment, pivot and (newer Unity) an
    // internalID; older files map file ids to names in fileIDToRecycleName.
    const recycled = new Map<string, string>();
    for (const match of meta.matchAll(/^ {4}(-?\d+): (.+)$/gm)) {
      const [, id = "", name = ""] = match;
      recycled.set(name.trim(), id);
    }
    for (const match of meta.matchAll(/- first:\s*\n\s+213: (-?\d+)\s*\n\s+second: (.+)/g)) {
      const [, id = "", name = ""] = match;
      recycled.set(name.trim(), id);
    }
    const entries = meta.split(/\n {4}- serializedVersion: \d+\n/).slice(1);
    for (const entry of entries) {
      const name = /^ {6}name: (.+)$/m.exec(entry)?.[1]?.trim();
      const left = /^ {8}x: ([\d.e-]+)$/m.exec(entry)?.[1];
      const bottom = /^ {8}y: ([\d.e-]+)$/m.exec(entry)?.[1];
      const width = /^ {8}width: ([\d.e-]+)$/m.exec(entry)?.[1];
      const height = /^ {8}height: ([\d.e-]+)$/m.exec(entry)?.[1];
      if (name === undefined || left === undefined || bottom === undefined || width === undefined || height === undefined) {
        continue;
      }
      const alignment = /^ {6}alignment: (\d+)$/m.exec(entry)?.[1] ?? "0";
      const custom = /^ {6}pivot: \{x: ([\d.e-]+), y: ([\d.e-]+)\}$/m.exec(entry);
      const pivot: [number, number] =
        alignment === "9" && custom !== null ? [Number(custom[1]), Number(custom[2])] : (PIVOTS[alignment] ?? [0.5, 0.5]);
      const id = /^ {6}internalID: (-?\d+)$/m.exec(entry)?.[1] ?? recycled.get(name);
      if (id === undefined) {
        continue;
      }
      table.set(id, {
        rect: [Number(left), Number(bottom), Number(width), Number(height)],
        pivot,
        pixelsPerUnit,
        textureHeight,
      });
    }
    return table;
  }
}

interface Piece {
  readonly sprite: string;
  readonly transform: readonly number[];
  readonly colour: readonly number[];
  readonly layer: number;
  readonly order: number;
  readonly depth: number;
  /** Scene order, so equal sort keys keep a stable order. */
  readonly index: number;
}

/**
 * The art of one flattened scene. `sortingLayers` lists Unity's sorting layer ids back to front
 * (ProjectSettings/TagManager.asset).
 */
export function extractArt(
  graph: SceneGraph,
  assets: UnityAssets,
  sprites: SpriteTable,
  frame: LevelFrame,
  sortingLayers: readonly { readonly id: string; readonly name: string }[],
  note: (message: string) => void,
): LevelArt {
  const layerIndex = new Map(sortingLayers.map((layer, index) => [layer.id, index]));
  const frontFrom = sortingLayers.findIndex((layer) => layer.name === FRONT_FROM_LAYER);
  const skipped = objectSubtrees(graph);
  const pieces: Piece[] = [];
  let missing = 0;

  const toLevel = (matrix: Matrix2D, info: SpriteInfo): number[] => {
    const scale = PX_PER_UNIT / info.pixelsPerUnit;
    const [, , width, height] = info.rect;
    // Sprite pixel (u, v), v down from the rect's top: Unity local units are
    // ((u - pivotX·w) / ppu, (h - v - pivotY·h) / ppu).
    const localX = (-info.pivot[0] * width) / info.pixelsPerUnit;
    const localY = (height - info.pivot[1] * height) / info.pixelsPerUnit;
    const worldX = matrix.xx * localX + matrix.xy * localY + matrix.tx;
    const worldY = matrix.yx * localX + matrix.yy * localY + matrix.ty;
    return [
      round(matrix.xx * scale, 5),
      round(-matrix.yx * scale, 5),
      round(-matrix.xy * scale, 5),
      round(matrix.yy * scale, 5),
      round((worldX - frame.left) * PX_PER_UNIT, 2),
      round((frame.top - worldY) * PX_PER_UNIT, 2),
    ];
  };

  for (const id of graph.gameObjectIds()) {
    if (!graph.isActive(id) || skipped.has(id)) {
      continue;
    }
    for (const renderer of graph.componentsOfType(id, "SpriteRenderer")) {
      if (!SceneGraph.isEnabled(renderer)) {
        continue;
      }
      const ref = getRef(renderer.data, "m_Sprite");
      if (ref?.guid === undefined || isNullRef(ref)) {
        continue;
      }
      const info = sprites.sprite(ref.guid, ref.fileId);
      if (info === undefined) {
        missing += 1;
        continue;
      }
      let matrix = graph.worldMatrix(id);
      const flipX = getString(renderer.data, "m_FlipX") === "1" ? -1 : 1;
      const flipY = getString(renderer.data, "m_FlipY") === "1" ? -1 : 1;
      if (flipX !== 1 || flipY !== 1) {
        matrix = compose(matrix, { xx: flipX, xy: 0, yx: 0, yy: flipY, tx: 0, ty: 0 });
      }
      pieces.push({
        sprite: `${ref.guid}:${ref.fileId}`,
        transform: toLevel(matrix, info),
        colour: colourOf(renderer.data, "m_Color"),
        layer: layerIndex.get(getString(renderer.data, "m_SortingLayerID") ?? "0") ?? 0,
        order: getNumber(renderer.data, "m_SortingOrder", 0),
        depth: -graph.worldZ(id),
        index: pieces.length,
      });
    }

    const tilemap = graph.componentsOfType(id, "Tilemap")[0];
    const tilemapRenderer = graph.componentsOfType(id, "TilemapRenderer")[0];
    if (tilemap === undefined || tilemapRenderer === undefined || !SceneGraph.isEnabled(tilemapRenderer)) {
      continue;
    }
    const cellSize = gridCellSize(graph, id);
    const anchor = getVector(tilemap.data, "m_TileAnchor", [0.5, 0.5]);
    const world = graph.worldMatrix(id);
    const tilemapColour = colourOf(tilemap.data, "m_Color");
    const spriteRefs = getList(tilemap.data, "m_TileSpriteArray").map((entry) =>
      isMap(entry) ? getRef(entry, "m_Data") : undefined,
    );
    const colours = getList(tilemap.data, "m_TileColorArray").map((entry) =>
      isMap(entry) ? colourOf(entry, "m_Data") : [1, 1, 1, 1],
    );
    const matrices = getList(tilemap.data, "m_TileMatrixArray").map((entry) => {
      const data = isMap(entry) ? getMap(entry, "m_Data") : undefined;
      return data === undefined
        ? undefined
        : {
            xx: getNumber(data, "e00", 1),
            xy: getNumber(data, "e01", 0),
            yx: getNumber(data, "e10", 0),
            yy: getNumber(data, "e11", 1),
            tx: getNumber(data, "e03", 0),
            ty: getNumber(data, "e13", 0),
          };
    });
    const layer = layerIndex.get(getString(tilemapRenderer.data, "m_SortingLayerID") ?? "0") ?? 0;
    const order = getNumber(tilemapRenderer.data, "m_SortingOrder", 0);
    const depth = -graph.worldZ(id);
    for (const entry of getList(tilemap.data, "m_Tiles")) {
      if (!isMap(entry)) {
        continue;
      }
      const cell = getMap(entry, "first");
      const data = getMap(entry, "second");
      if (cell === undefined || data === undefined) {
        continue;
      }
      const ref = spriteRefs[getNumber(data, "m_TileSpriteIndex", 0)];
      if (ref?.guid === undefined || isNullRef(ref)) {
        continue;
      }
      const info = sprites.sprite(ref.guid, ref.fileId);
      if (info === undefined) {
        missing += 1;
        continue;
      }
      const cellX = (getNumber(cell, "x", 0) + (anchor[0] ?? 0.5)) * cellSize[0];
      const cellY = (getNumber(cell, "y", 0) + (anchor[1] ?? 0.5)) * cellSize[1];
      const tileMatrix = matrices[getNumber(data, "m_TileMatrixIndex", 0)];
      let matrix = compose(world, fromTransform([cellX, cellY, 0], [0, 0, 0, 1], [1, 1, 1]));
      if (tileMatrix !== undefined) {
        matrix = compose(matrix, tileMatrix);
      }
      const tint = colours[getNumber(data, "m_TileColorIndex", 0)] ?? [1, 1, 1, 1];
      pieces.push({
        sprite: `${ref.guid}:${ref.fileId}`,
        transform: toLevel(matrix, info),
        colour: tilemapColour.map((value, channel) => round(value * (tint[channel] ?? 1), 4)),
        layer,
        order,
        depth,
        index: pieces.length,
      });
    }
  }
  if (missing > 0) {
    note(`${String(missing)} sprites have no texture or slice in the project; not drawn`);
  }

  pieces.sort(
    (first, second) =>
      first.layer - second.layer ||
      first.order - second.order ||
      first.depth - second.depth ||
      first.index - second.index,
  );
  const spriteKeys: string[] = [];
  const spriteIndex = new Map<string, number>();
  const layers: ArtLayer[] = [];
  let current: ArtLayer | undefined;
  let basis: readonly number[] | undefined;
  for (const piece of pieces) {
    const front = frontFrom >= 0 && piece.layer >= frontFrom;
    const colour = piece.colour.every((value) => value === 1) ? undefined : (piece.colour as number[]);
    if (current?.front !== front || !sameColour(current.colour, colour)) {
      current = { front, ...(colour === undefined ? {} : { colour: [...colour] as [number, number, number, number] }), pieces: [] };
      layers.push(current);
      basis = undefined;
    }
    let index = spriteIndex.get(piece.sprite);
    if (index === undefined) {
      index = spriteKeys.length;
      spriteKeys.push(piece.sprite);
      spriteIndex.set(piece.sprite, index);
    }
    // Columns of the 2x3 matrix: where the sprite's x and y axes go, then its origin.
    const [xx = 1, xy = 0, yx = 0, yy = 1, ox = 0, oy = 0] = piece.transform;
    if (basis?.[0] === xx && basis[1] === xy && basis[2] === yx && basis[3] === yy) {
      current.pieces.push([index, ox, oy]);
    } else {
      current.pieces.push([index, xx, xy, yx, yy, ox, oy]);
      basis = [xx, xy, yx, yy];
    }
  }
  return { format: 1, sky: skyTexture(graph, assets), sprites: spriteKeys, layers };
}

/** Objects the game draws itself: everything under an object with a level-object script. */
function objectSubtrees(graph: SceneGraph): Set<string> {
  const skipped = new Set<string>();
  for (const script of OBJECT_SCRIPTS) {
    for (const { gameObject } of graph.behavioursWithScript(script)) {
      for (const id of graph.subtree(gameObject)) {
        skipped.add(id);
      }
    }
  }
  return skipped;
}

/** The skybox material's front face (`_FrontTex`), which a 2D camera looking along +z shows. */
function skyTexture(graph: SceneGraph, assets: UnityAssets): string | null {
  for (const object of graph.objects.values()) {
    if (object.typeName !== "RenderSettings") {
      continue;
    }
    const material = getRef(object.data, "m_SkyboxMaterial");
    const text = material?.guid === undefined ? undefined : assets.readText(material.guid);
    const front = text === undefined ? null : /- _FrontTex:\s*\n\s+m_Texture: \{fileID: \d+, guid: ([0-9a-f]{32})/.exec(text);
    return front?.[1] ?? null;
  }
  return null;
}

function gridCellSize(graph: SceneGraph, id: string): [number, number] {
  let current: string | undefined = id;
  while (current !== undefined) {
    const grid = graph.componentsOfType(current, "Grid")[0];
    if (grid !== undefined) {
      const [width = 1, height = 1] = getVector(grid.data, "m_CellSize", [1, 1]);
      return [width, height];
    }
    current = graph.parentOf(current);
  }
  return [1, 1];
}

function colourOf(map: YamlMap, key: string): number[] {
  const colour = getMap(map, key);
  if (colour === undefined) {
    return [1, 1, 1, 1];
  }
  return ["r", "g", "b", "a"].map((channel) => round(getNumber(colour, channel, 1), 4));
}

function sameColour(first: readonly number[] | undefined, second: readonly number[] | undefined): boolean {
  if (first === undefined || second === undefined) {
    return first === second;
  }
  return first.every((value, index) => value === second[index]);
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Sorting layer ids back to front, from ProjectSettings/TagManager.asset. */
export function readSortingLayers(tagManager: string): { id: string; name: string }[] {
  const layers: { id: string; name: string }[] = [];
  const section = tagManager.split("m_SortingLayers:")[1] ?? "";
  for (const match of section.matchAll(/- name: (.+)\n\s+uniqueID: (\d+)/g)) {
    const [, name = "", id = "0"] = match;
    layers.push({ id, name: name.trim() });
  }
  return layers;
}
