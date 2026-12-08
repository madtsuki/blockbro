import type { UnityAssets } from "./assets.ts";
import {
  type Box,
  type Matrix2D,
  circleBounds,
  isAxisAligned,
  lossyScale,
  rectBounds,
} from "./geometry.ts";
import type { UnityObject } from "./prefabs.ts";
import { SceneGraph } from "./scene.ts";
import { KNOWN_PREFAB_GUIDS, KNOWN_SCRIPT_GUIDS, PREFAB, SCRIPT } from "./unity-ids.ts";
import {
  type YamlMap,
  asRef,
  getList,
  getMap,
  getNumber,
  getRef,
  getString,
  getVector,
  isMap,
  isNullRef,
  parseUnityYaml,
  readBoolList,
} from "./unity-yaml.ts";

/** The Unity grid cell (one tile), in Unity units. */
export const CELL_SIZE = 2.5;

export const BACKDROP_KINDS = ["forest", "cave", "snow", "mountains", "sky"] as const;
export type BackdropKind = (typeof BACKDROP_KINDS)[number];

export const PORTAL_COLOURS = ["red", "blue", "green", "pink"] as const;
export type PortalColour = (typeof PORTAL_COLOURS)[number];

/** Everything the converter reads from one scene, still in Unity units (y up). */
export interface ExtractedScene {
  /** World position of the bottom-left corner of cell (0, 0) of the solid tile grid. */
  readonly cellOrigin: readonly [number, number];
  /** Solid cells as "x,y" in Unity cell coordinates (y up). */
  readonly solid: ReadonlySet<string>;
  /** Cells drawn by tilemaps without a collider (decoration, fake walls), same coordinates. */
  readonly decoration: ReadonlySet<string>;
  readonly tileCount: number;
  readonly player: Box | undefined;
  readonly blocks: readonly Box[];
  readonly keys: readonly { readonly box: Box; readonly number: number }[];
  readonly doors: readonly {
    readonly box: Box;
    readonly trigger: Box | undefined;
    readonly keys: readonly number[];
    readonly exit: number;
  }[];
  readonly gates: readonly { readonly box: Box; readonly direction: number }[];
  readonly buttons: readonly {
    readonly base: Box;
    readonly pad: Box | undefined;
    readonly gates: readonly number[];
  }[];
  readonly portals: readonly {
    readonly box: Box;
    readonly partner: number | undefined;
    readonly colour: PortalColour;
  }[];
  readonly powerups: readonly {
    readonly box: Box;
    readonly respawnSeconds: number | undefined;
    readonly durationSeconds: number | undefined;
  }[];
  /** For each backdrop kind, how many empty cells of the level show it (see `readBackdrop`). */
  readonly backdrop: Readonly<Record<BackdropKind, number>>;
  /** Things in the scene the level format cannot hold, for the report. */
  readonly notes: readonly string[];
}

const SOLID_COLLIDER_TYPES = new Set(["1", "2"]);

/** Reads one flattened scene. Throws when the terrain cannot be put on a 2.5-unit grid. */
export function extractScene(graph: SceneGraph, assets: UnityAssets): ExtractedScene {
  const notes: string[] = [];
  const note = (message: string): void => {
    if (!notes.includes(message)) {
      notes.push(message);
    }
  };
  const active = (id: string): boolean => {
    if (graph.isActive(id)) {
      return true;
    }
    note(`skipped inactive ${graph.path(id)}`);
    return false;
  };

  const tiles = readTilemaps(graph, assets, note);

  const players = graph.behavioursWithScript(SCRIPT.mainPlayer.guid).filter(({ gameObject }) => active(gameObject));
  if (players.length !== 1) {
    note(`expected one player, found ${String(players.length)}`);
  }
  const playerObject = players[0]?.gameObject;
  const player =
    playerObject === undefined ? undefined : colliderBox(graph, playerObject, "CapsuleCollider2D", false);

  const blocks: Box[] = [];
  for (const { gameObject } of graph.behavioursWithScript(SCRIPT.block.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const box = subtreeColliderBox(graph, gameObject, "BoxCollider2D", false);
    if (box === undefined) {
      note(`block ${graph.path(gameObject)} has no solid box collider; skipped`);
      continue;
    }
    blocks.push(box);
  }

  const keys: { box: Box; number: number }[] = [];
  for (const { gameObject, behaviour } of graph.behavioursWithScript(SCRIPT.key.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const numbers = trueIndexes(readBoolList(behaviour.data.keyNumbers));
    const box = colliderBox(graph, gameObject, "BoxCollider2D", false);
    const first = numbers[0];
    if (first === undefined || box === undefined) {
      note(`key ${graph.path(gameObject)} has no key number or collider; skipped`);
      continue;
    }
    if (numbers.length > 1) {
      note(`key ${graph.path(gameObject)} has several numbers; Unity uses the first (${String(first + 1)})`);
    }
    keys.push({ box, number: first + 1 });
  }

  const doors: { box: Box; trigger: Box | undefined; keys: number[]; exit: number }[] = [];
  for (const { gameObject, behaviour } of graph.behavioursWithScript(SCRIPT.door.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const numbers = trueIndexes(readBoolList(behaviour.data.doorNumbers));
    const box = colliderBox(graph, gameObject, "BoxCollider2D", false);
    if (box === undefined) {
      note(`door ${graph.path(gameObject)} has no collider; skipped`);
      continue;
    }
    if (numbers.length === 0) {
      note(`door ${graph.path(gameObject)} opens for no key; Unity treats it as door 1`);
    }
    doors.push({
      box,
      trigger: subtreeColliderBox(graph, gameObject, "BoxCollider2D", true),
      keys: numbers.map((index) => index + 1),
      exit: (numbers[0] ?? 0) + 1,
    });
  }

  const gateObjects: string[] = [];
  const gates: { box: Box; direction: number }[] = [];
  for (const { gameObject, behaviour } of graph.behavioursWithScript(SCRIPT.gate.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const bar = refGameObject(behaviour.data, "_gateObject") ?? gameObject;
    const box = colliderBox(graph, bar, "BoxCollider2D", false);
    if (box === undefined) {
      note(`gate ${graph.path(gameObject)} has no collider; skipped`);
      continue;
    }
    const direction = getNumber(behaviour.data, "_direction", 0);
    if (direction < 1 || direction > 4) {
      note(`gate ${graph.path(gameObject)} has no direction (${String(direction)}); it never moves`);
    }
    gateObjects.push(gameObject);
    gates.push({ box, direction });
  }

  const buttons: { base: Box; pad: Box | undefined; gates: number[] }[] = [];
  for (const { gameObject, behaviour } of graph.behavioursWithScript(SCRIPT.button.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const baseObject = refGameObject(behaviour.data, "_base");
    const padObject = refGameObject(behaviour.data, "_component");
    const base = baseObject === undefined ? undefined : colliderBox(graph, baseObject, "BoxCollider2D", false);
    if (base === undefined) {
      note(`button ${graph.path(gameObject)} has no base collider; skipped`);
      continue;
    }
    const linked: number[] = [];
    for (const target of getList(behaviour.data, "_actionComponents")) {
      const ref = asRef(target);
      if (ref === undefined || isNullRef(ref)) {
        continue;
      }
      const index = gateObjects.indexOf(ref.fileId);
      if (index === -1) {
        note(`button ${graph.path(gameObject)} drives ${graph.path(ref.fileId)}, which is not a gate`);
      } else if (!linked.includes(index)) {
        linked.push(index);
      }
    }
    if (linked.length === 0) {
      note(`button ${graph.path(gameObject)} drives no gate`);
    }
    buttons.push({
      base,
      pad: padObject === undefined ? undefined : colliderBox(graph, padObject, "BoxCollider2D", false),
      gates: linked,
    });
  }

  const portalObjects: string[] = [];
  const portalLinks: (string | undefined)[] = [];
  const portalBoxes: Box[] = [];
  const portalColours: PortalColour[] = [];
  for (const { gameObject, behaviour } of graph.behavioursWithScript(SCRIPT.portal.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const box = colliderBox(graph, gameObject, "BoxCollider2D", true);
    if (box === undefined) {
      note(`portal ${graph.path(gameObject)} has no trigger; skipped`);
      continue;
    }
    portalObjects.push(gameObject);
    portalLinks.push(refGameObject(behaviour.data, "portal"));
    portalBoxes.push(box);
    portalColours.push(portalColour(graph, gameObject, note));
  }
  const portals = portalBoxes.map((box, index) => {
    const link = portalLinks[index];
    const partner = link === undefined ? -1 : portalObjects.indexOf(link);
    if (partner === -1) {
      note(`portal ${graph.path(portalObjects[index] ?? "0")} leads nowhere`);
    } else if (portalLinks[partner] !== portalObjects[index]) {
      note(`portal ${graph.path(portalObjects[index] ?? "0")} is one-way`);
    }
    return { box, partner: partner === -1 ? undefined : partner, colour: portalColours[index] ?? "red" };
  });

  const powerups: { box: Box; respawnSeconds: number | undefined; durationSeconds: number | undefined }[] = [];
  for (const { gameObject, behaviour } of graph.behavioursWithScript(SCRIPT.lolli.guid)) {
    if (!active(gameObject)) {
      continue;
    }
    const box = colliderBox(graph, gameObject, "CircleCollider2D", true);
    if (box === undefined) {
      note(`power-up ${graph.path(gameObject)} has no trigger; skipped`);
      continue;
    }
    const timerObject = refGameObject(behaviour.data, "speedPu");
    const timer =
      timerObject === undefined
        ? undefined
        : graph
            .behavioursWithScript(SCRIPT.speed.guid)
            .find((candidate) => candidate.gameObject === timerObject)?.behaviour;
    powerups.push({
      box,
      respawnSeconds: timer === undefined ? undefined : getNumber(timer.data, "respawnLength", 0),
      durationSeconds: timer === undefined ? undefined : getNumber(timer.data, "playerPowerUpLength", 0),
    });
  }

  const backdrop = readBackdrop(graph, assets, tiles);
  noteUnrepresented(graph, assets, note);

  return {
    cellOrigin: tiles.cellOrigin,
    solid: tiles.solid,
    decoration: tiles.decoration,
    tileCount: tiles.tileCount,
    player,
    blocks,
    keys,
    doors,
    gates,
    buttons,
    portals,
    powerups,
    backdrop,
    notes,
  };
}

interface TileLayers {
  cellOrigin: [number, number];
  solid: Set<string>;
  decoration: Set<string>;
  tileCount: number;
}

function readTilemaps(graph: SceneGraph, assets: UnityAssets, note: (message: string) => void): TileLayers {
  const colliderTypes = new Map<string, string>();
  const colliderTypeOf = (guid: string): string => {
    let type = colliderTypes.get(guid);
    if (type === undefined) {
      const text = assets.readText(guid);
      const tile = text === undefined ? undefined : parseUnityYaml(text)[0];
      // A Tile's collider type defaults to Sprite (1) when the asset does not say.
      type = tile === undefined ? "1" : (getString(tile.body, "m_ColliderType") ?? "1");
      if (text === undefined) {
        note(`tile asset ${guid} not found; its cells count as solid`);
      }
      colliderTypes.set(guid, type);
    }
    return type;
  };

  interface Layer {
    readonly origin: [number, number];
    readonly cells: { readonly x: number; readonly y: number; readonly tile: string | undefined }[];
    readonly solid: boolean;
    readonly name: string;
  }
  const layers: Layer[] = [];
  for (const id of graph.gameObjectIds()) {
    const tilemap = graph.componentsOfType(id, "Tilemap")[0];
    if (tilemap === undefined || !graph.isActive(id)) {
      continue;
    }
    const cellSize = gridCellSize(graph, id);
    const matrix = graph.worldMatrix(id);
    const [scaleX, scaleY] = lossyScale(matrix);
    if (
      !isAxisAligned(matrix) ||
      Math.abs(scaleX - 1) > 1e-4 ||
      Math.abs(scaleY - 1) > 1e-4 ||
      Math.abs(cellSize[0] - CELL_SIZE) > 1e-6 ||
      Math.abs(cellSize[1] - CELL_SIZE) > 1e-6
    ) {
      throw new Error(
        `tilemap ${graph.path(id)} is rotated, scaled or not on a ${String(CELL_SIZE)}-unit grid`,
      );
    }
    const collider = graph
      .componentsOfType(id, "TilemapCollider2D")
      .find((component) => SceneGraph.isEnabled(component) && getString(component.data, "m_IsTrigger") !== "1");
    const usesComposite = collider !== undefined && getString(collider.data, "m_UsedByComposite") === "1";
    const composite = graph
      .componentsOfType(id, "CompositeCollider2D")
      .find((component) => SceneGraph.isEnabled(component) && getString(component.data, "m_IsTrigger") !== "1");
    const solid = collider !== undefined && (!usesComposite || composite !== undefined);
    const tileAssets = getList(tilemap.data, "m_TileAssetArray").map((entry) =>
      isMap(entry) ? getRef(entry, "m_Data")?.guid : undefined,
    );
    const matrices = getList(tilemap.data, "m_TileMatrixArray");
    const cells: Layer["cells"] = [];
    let rotated = 0;
    for (const entry of getList(tilemap.data, "m_Tiles")) {
      if (!isMap(entry)) {
        continue;
      }
      const cell = getMap(entry, "first");
      const data = getMap(entry, "second");
      if (cell === undefined || data === undefined) {
        continue;
      }
      const matrixIndex = getNumber(data, "m_TileMatrixIndex", 0);
      const tileMatrix = matrices[matrixIndex];
      const tileMatrixData = isMap(tileMatrix) ? getMap(tileMatrix, "m_Data") : undefined;
      if (
        tileMatrixData !== undefined &&
        (getNumber(tileMatrixData, "e00", 1) !== 1 || getNumber(tileMatrixData, "e11", 1) !== 1)
      ) {
        rotated += 1;
      }
      cells.push({
        x: getNumber(cell, "x", 0),
        y: getNumber(cell, "y", 0),
        tile: tileAssets[getNumber(data, "m_TileIndex", 0)],
      });
    }
    if (rotated > 0) {
      note(`${graph.path(id)}: ${String(rotated)} tiles are rotated or flipped (shape assumed square)`);
    }
    layers.push({ origin: [matrix.tx, matrix.ty], cells, solid, name: graph.path(id) });
  }

  const solidLayers = layers.filter((layer) => layer.solid);
  const reference = solidLayers[0];
  if (reference === undefined) {
    throw new Error("the scene has no tilemap with a collider");
  }
  const cellOrigin: [number, number] = [reference.origin[0], reference.origin[1]];
  const solid = new Set<string>();
  const decoration = new Set<string>();
  let tileCount = 0;
  for (const layer of layers) {
    const shiftX = (layer.origin[0] - cellOrigin[0]) / CELL_SIZE;
    const shiftY = (layer.origin[1] - cellOrigin[1]) / CELL_SIZE;
    const aligned =
      Math.abs(shiftX - Math.round(shiftX)) < 1e-4 && Math.abs(shiftY - Math.round(shiftY)) < 1e-4;
    if (!aligned) {
      if (layer.solid) {
        throw new Error(`solid tilemap ${layer.name} is not aligned with ${reference.name}`);
      }
      note(`${layer.name} (${String(layer.cells.length)} tiles, no collider) is off the grid; dropped`);
      tileCount += layer.cells.length;
      continue;
    }
    let walkThrough = 0;
    for (const cell of layer.cells) {
      tileCount += 1;
      const key = `${String(cell.x + Math.round(shiftX))},${String(cell.y + Math.round(shiftY))}`;
      if (layer.solid && (cell.tile === undefined || SOLID_COLLIDER_TYPES.has(colliderTypeOf(cell.tile)))) {
        solid.add(key);
      } else {
        decoration.add(key);
        if (layer.solid) {
          walkThrough += 1;
        }
      }
    }
    if (walkThrough > 0) {
      note(`${layer.name}: ${String(walkThrough)} tiles have no collider shape; dropped as decoration`);
    }
    if (!layer.solid) {
      note(`${layer.name}: ${String(layer.cells.length)} tiles without a collider; dropped as decoration`);
    }
  }
  return { cellOrigin, solid, decoration, tileCount };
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

/** The smallest and largest cell coordinates of a set of "x,y" cells. */
function cellBounds(cells: ReadonlySet<string>): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const key of cells) {
    const [cellX = 0, cellY = 0] = key.split(",").map(Number);
    minX = Math.min(minX, cellX);
    maxX = Math.max(maxX, cellX);
    minY = Math.min(minY, cellY);
    maxY = Math.max(maxY, cellY);
  }
  return { minX, maxX, minY, maxY };
}

function trueIndexes(values: readonly boolean[]): number[] {
  return values.flatMap((value, index) => (value ? [index] : []));
}

function refGameObject(data: YamlMap, key: string): string | undefined {
  const ref = getRef(data, key);
  return ref === undefined || isNullRef(ref) ? undefined : ref.fileId;
}

/** The world box of the first enabled collider of a type on the object itself. */
function colliderBox(graph: SceneGraph, id: string, typeName: string, trigger: boolean): Box | undefined {
  const collider = graph
    .componentsOfType(id, typeName)
    .find(
      (component) =>
        SceneGraph.isEnabled(component) && (getString(component.data, "m_IsTrigger") === "1") === trigger,
    );
  return collider === undefined ? undefined : shapeBox(graph.worldMatrix(id), collider);
}

/** Like `colliderBox`, searching the object and then its active descendants. */
function subtreeColliderBox(graph: SceneGraph, id: string, typeName: string, trigger: boolean): Box | undefined {
  for (const member of graph.subtree(id)) {
    if (!graph.isActive(member)) {
      continue;
    }
    const box = colliderBox(graph, member, typeName, trigger);
    if (box !== undefined) {
      return box;
    }
  }
  return undefined;
}

function shapeBox(matrix: Matrix2D, collider: UnityObject): Box {
  const offset = getVector(collider.data, "m_Offset", [0, 0]);
  if (collider.typeName === "CircleCollider2D") {
    return circleBounds(matrix, offset, getNumber(collider.data, "m_Radius", 0.5));
  }
  return rectBounds(matrix, offset, getVector(collider.data, "m_Size", [1, 1]));
}

/**
 * Portal colour from its particle system's start colour; the prefabs reuse the names RedPortal
 * and BluePortal for the green and pink pair, so names cannot be trusted.
 */
function portalColour(graph: SceneGraph, id: string, note: (message: string) => void): PortalColour {
  for (const member of graph.subtree(id)) {
    const system = graph.componentsOfType(member, "ParticleSystem")[0];
    const colour = system === undefined ? undefined : getMap(getMap(getMap(system.data, "InitialModule") ?? {}, "startColor") ?? {}, "maxColor");
    if (colour === undefined) {
      continue;
    }
    const hue = rgbHue(getNumber(colour, "r", 1), getNumber(colour, "g", 1), getNumber(colour, "b", 1));
    if (hue >= 75 && hue < 180) {
      return "green";
    }
    if (hue >= 180 && hue < 265) {
      return "blue";
    }
    if (hue >= 265 && hue < 335) {
      return "pink";
    }
    return "red";
  }
  note(`portal ${graph.path(id)} has no particle colour; called red`);
  return "red";
}

export function rgbHue(red: number, green: number, blue: number): number {
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  if (delta === 0) {
    return 0;
  }
  let hue: number;
  if (max === red) {
    hue = ((green - blue) / delta) % 6;
  } else if (max === green) {
    hue = (blue - red) / delta + 2;
  } else {
    hue = (red - green) / delta + 4;
  }
  return (hue * 60 + 360) % 360;
}

const BACKDROP_FOLDER = /\/(Cave|Forest|Snow)_Background\//;

interface BackdropSprite {
  readonly box: Box;
  readonly kind: Exclude<BackdropKind, "sky">;
  readonly layer: number;
  readonly order: number;
  readonly depth: number;
}

/**
 * What the player sees behind the level: for every empty cell inside the solid tiles' bounds, the
 * kind of the top-most backdrop sprite over the cell's centre (by sorting layer, then order in
 * layer, then nearest to the camera). Backdrop sprites are the tileset's cave, forest and snow
 * backgrounds; everything in the Mountains_BG prefab counts as mountains. Cells no backdrop sprite
 * covers show the skybox and count as sky.
 */
function readBackdrop(graph: SceneGraph, assets: UnityAssets, tiles: TileLayers): Record<BackdropKind, number> {
  const sprites: BackdropSprite[] = [];
  for (const id of graph.gameObjectIds()) {
    const renderer = graph.componentsOfType(id, "SpriteRenderer").find((component) => SceneGraph.isEnabled(component));
    const sprite = renderer === undefined ? undefined : getRef(renderer.data, "m_Sprite");
    if (renderer === undefined || sprite?.guid === undefined || !graph.isActive(id)) {
      continue;
    }
    const folder = BACKDROP_FOLDER.exec(assets.pathOf(sprite.guid) ?? "")?.[1];
    if (folder === undefined) {
      continue;
    }
    const box = spriteBox(graph.worldMatrix(id), assets, sprite.guid);
    if (box === undefined) {
      continue;
    }
    const mountains = graph.gameObject(id)?.prefabs.includes(PREFAB.mountainsBackground.guid) === true;
    sprites.push({
      box,
      kind: mountains ? "mountains" : folder === "Cave" ? "cave" : folder === "Snow" ? "snow" : "forest",
      layer: getNumber(renderer.data, "m_SortingLayer", 0),
      order: getNumber(renderer.data, "m_SortingOrder", 0),
      depth: -graph.worldZ(id),
    });
  }

  const coverage: Record<BackdropKind, number> = { forest: 0, cave: 0, snow: 0, mountains: 0, sky: 0 };
  const bounds = cellBounds(tiles.solid);
  for (let cellX = bounds.minX; cellX <= bounds.maxX; cellX += 1) {
    for (let cellY = bounds.minY; cellY <= bounds.maxY; cellY += 1) {
      if (tiles.solid.has(`${String(cellX)},${String(cellY)}`)) {
        continue;
      }
      const pointX = tiles.cellOrigin[0] + (cellX + 0.5) * CELL_SIZE;
      const pointY = tiles.cellOrigin[1] + (cellY + 0.5) * CELL_SIZE;
      let top: BackdropSprite | undefined;
      for (const candidate of sprites) {
        const { box } = candidate;
        const covers = pointX >= box.left && pointX <= box.right && pointY >= box.bottom && pointY <= box.top;
        if (covers && (top === undefined || drawsOver(candidate, top))) {
          top = candidate;
        }
      }
      coverage[top?.kind ?? "sky"] += 1;
    }
  }
  return coverage;
}

function drawsOver(first: BackdropSprite, second: BackdropSprite): boolean {
  if (first.layer !== second.layer) {
    return first.layer > second.layer;
  }
  if (first.order !== second.order) {
    return first.order > second.order;
  }
  return first.depth > second.depth;
}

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

function spriteBox(matrix: Matrix2D, assets: UnityAssets, guid: string): Box | undefined {
  const size = assets.imageSize(guid);
  const meta = assets.readMeta(guid);
  if (size === undefined || meta === undefined) {
    return undefined;
  }
  const pixelsPerUnit = Number(/spritePixelsToUnits: ([\d.]+)/.exec(meta)?.[1] ?? "100");
  const alignment = /alignment: (\d+)/.exec(meta)?.[1] ?? "0";
  const custom = /spritePivot: \{x: ([\d.-]+), y: ([\d.-]+)\}/.exec(meta);
  const pivot: [number, number] =
    alignment === "9" && custom !== null ? [Number(custom[1]), Number(custom[2])] : (PIVOTS[alignment] ?? [0.5, 0.5]);
  const width = size[0] / pixelsPerUnit;
  const height = size[1] / pixelsPerUnit;
  return rectBounds(matrix, [(0.5 - pivot[0]) * width, (0.5 - pivot[1]) * height], [width, height]);
}

const PHYSICS_SUFFIXES = ["Collider2D", "Effector2D", "Joint2D"];

/**
 * Notes what the level format cannot hold: objects from unknown prefabs, unknown scripts, and
 * colliders, effectors, joints, rigid bodies and animators on objects that are not part of a known
 * prefab (decoration sprites are only counted).
 */
function noteUnrepresented(graph: SceneGraph, assets: UnityAssets, note: (message: string) => void): void {
  let decorationSprites = 0;
  for (const id of graph.gameObjectIds()) {
    if (!graph.isActive(id)) {
      continue;
    }
    const object = graph.gameObject(id);
    const outermost = object?.prefabs[0];
    if (outermost !== undefined && !KNOWN_PREFAB_GUIDS.has(outermost)) {
      note(`objects from unknown prefab ${assets.pathOf(outermost) ?? outermost}`);
    }
    if (outermost !== undefined && KNOWN_PREFAB_GUIDS.has(outermost)) {
      continue;
    }
    for (const component of graph.components(id)) {
      const type = component.typeName;
      if (type === "MonoBehaviour") {
        const script = getRef(component.data, "m_Script")?.guid ?? "";
        if (!KNOWN_SCRIPT_GUIDS.has(script)) {
          note(`unknown script ${assets.pathOf(script) ?? script} on ${graph.path(id)}`);
        }
      } else if (type === "TilemapCollider2D" || type === "CompositeCollider2D") {
        continue;
      } else if (PHYSICS_SUFFIXES.some((suffix) => type.endsWith(suffix))) {
        note(`${type} on ${graph.path(id)} (not a tilemap): not represented`);
      } else if (type === "Rigidbody2D" || type === "Animator" || type === "Animation") {
        note(`${type} on ${graph.path(id)}: not represented`);
      } else if (type === "SpriteRenderer") {
        decorationSprites += 1;
      }
    }
  }
  if (decorationSprites > 0) {
    note(`${String(decorationSprites)} decoration sprites dropped`);
  }
}
