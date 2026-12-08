import { BACKDROP_KINDS, type BackdropKind, CELL_SIZE, type ExtractedScene } from "./extract.ts";
import type { Box } from "./geometry.ts";
import { type Level, type Point, PX_PER_UNIT, SIZE, TILE_PX } from "./level-format.ts";
import { displayName } from "./names.ts";

/** A box in level pixels: x right, y down. */
interface PxBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** What one conversion found, beyond the level itself. */
export interface LevelReport {
  readonly columns: number;
  readonly rows: number;
  readonly solidTiles: number;
  readonly tileCount: number;
  /** Tiles drawn without a collider over empty cells: they look solid but are not. */
  readonly fakeWallTiles: number;
  /** How far each settled entity moved down (positive) or up (negative), in pixels. */
  readonly settled: Readonly<Record<"door" | "button" | "block" | "key", readonly number[]>>;
  /** Pixels between the spawn feet and the first surface below; undefined over a pit. */
  readonly spawnFall: number | undefined;
  /** Unity collider sizes in pixels, "w×h", for each kind of entity. */
  readonly sizes: Readonly<Record<string, readonly string[]>>;
  readonly backdrop: Readonly<Record<BackdropKind, number>>;
  readonly notes: readonly string[];
}

export interface BuildOptions {
  /**
   * How many exits the door graph gives the level, when it is in the graph. Doors on later slots
   * are dropped (Unity has no scene to load for them), with the keys only those doors take.
   */
  readonly exits?: number | undefined;
}

/** How far a settled entity may be lifted out of a surface it overlaps. */
const LIFT_TOLERANCE_PX = TILE_PX / 2;
const EPSILON = 0.01;

/**
 * Turns an extracted scene into a level: pixels with y down and the origin at the top-left of the
 * solid tiles' bounds, padded with empty tiles until every entity fits.
 *
 * Entities that are dynamic bodies in Unity and fall at runtime are settled: doors and buttons
 * (static in the format) and blocks and keys (so they start resting, not overlapping) drop straight
 * down, with the format's sizes, onto the first surface under their Unity collider. Everything else
 * keeps its Unity collider centre; the spawn is the player collider's bottom centre.
 */
export function buildLevel(
  sceneName: string,
  scene: ExtractedScene,
  options: BuildOptions = {},
): { level: Level; frame: { left: number; top: number }; report: LevelReport } {
  const notes = [...scene.notes];
  const cells = [...scene.solid].map((key) => key.split(",").map(Number));
  const cellXs = cells.map((cell) => cell[0] ?? 0);
  const cellYs = cells.map((cell) => cell[1] ?? 0);
  const minCellX = Math.min(...cellXs);
  const maxCellX = Math.max(...cellXs);
  const minCellY = Math.min(...cellYs);
  const maxCellY = Math.max(...cellYs);
  const frameColumns = maxCellX - minCellX + 1;
  const frameRows = maxCellY - minCellY + 1;
  const frameLeft = scene.cellOrigin[0] + minCellX * CELL_SIZE;
  const frameTop = scene.cellOrigin[1] + (maxCellY + 1) * CELL_SIZE;

  const toPx = (box: Box): PxBox => ({
    left: (box.left - frameLeft) * PX_PER_UNIT,
    right: (box.right - frameLeft) * PX_PER_UNIT,
    top: (frameTop - box.top) * PX_PER_UNIT,
    bottom: (frameTop - box.bottom) * PX_PER_UNIT,
  });
  const solidAt = (column: number, row: number): boolean =>
    scene.solid.has(`${String(minCellX + column)},${String(maxCellY - row)}`);

  /** The top of the highest surface under [left, right] that is not more than the tolerance above `bottom`. */
  const supportTop = (box: PxBox, obstacles: readonly PxBox[]): number | undefined => {
    const reach = box.bottom - LIFT_TOLERANCE_PX;
    let best: number | undefined;
    const firstColumn = Math.floor((box.left + EPSILON) / TILE_PX);
    const lastColumn = Math.floor((box.right - EPSILON) / TILE_PX);
    const firstRow = Math.max(0, Math.ceil(reach / TILE_PX));
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      for (let row = firstRow; row < frameRows; row += 1) {
        if (solidAt(column, row)) {
          best = best === undefined ? row * TILE_PX : Math.min(best, row * TILE_PX);
          break;
        }
      }
    }
    for (const obstacle of obstacles) {
      const overlaps = obstacle.right > box.left + EPSILON && obstacle.left < box.right - EPSILON;
      if (overlaps && obstacle.top >= reach) {
        best = best === undefined ? obstacle.top : Math.min(best, obstacle.top);
      }
    }
    return best;
  };

  const overlapsSolid = (box: PxBox): boolean => {
    for (let column = Math.floor((box.left + EPSILON) / TILE_PX); column * TILE_PX < box.right - EPSILON; column += 1) {
      for (let row = Math.floor((box.top + EPSILON) / TILE_PX); row * TILE_PX < box.bottom - EPSILON; row += 1) {
        if (solidAt(column, row)) {
          return true;
        }
      }
    }
    return false;
  };

  const settled: Record<"door" | "button" | "block" | "key", number[]> = {
    door: [],
    button: [],
    block: [],
    key: [],
  };
  /** The settled bottom edge of an entity, or its own when nothing is under it. */
  const settle = (
    kind: keyof typeof settled,
    box: PxBox,
    obstacles: readonly PxBox[],
  ): number => {
    const support = supportTop(box, obstacles);
    if (support === undefined) {
      notes.push(`${kind} at ${describe(box)} has nothing under it; left where Unity put it`);
      return box.bottom;
    }
    settled[kind].push(support - box.bottom);
    return support;
  };

  const sizes: Record<string, string[]> = {};
  const recordSize = (kind: string, box: PxBox): void => {
    const label = `${(box.right - box.left).toFixed(1)}×${(box.bottom - box.top).toFixed(1)}`;
    const list = sizes[kind] ?? [];
    if (!list.includes(label)) {
      list.push(label);
    }
    sizes[kind] = list;
  };

  // Gates first: they are solid in their closed position and things rest on them.
  const gates = scene.gates.map((gate) => {
    const box = toPx(gate.box);
    recordSize("gate", box);
    return { box, travel: gateTravel(gate.direction) };
  });
  const gateBoxes = gates.map((gate) => gate.box);

  const { exits } = options;
  const keptDoors = scene.doors.filter((door) => exits === undefined || door.exit <= exits);
  const droppedDoors = scene.doors.filter((door) => !keptDoors.includes(door));
  const opened = new Set(keptDoors.flatMap((door) => door.keys));
  const orphaned = new Set(droppedDoors.flatMap((door) => door.keys).filter((number) => !opened.has(number)));
  for (const door of droppedDoors) {
    notes.push(
      `door to exit ${String(door.exit)} at ${describe(toPx(door.box))} dropped: the door graph gives the level ${String(exits)} exits`,
    );
  }
  const keptKeys = scene.keys.filter((key) => !orphaned.has(key.number));
  for (const key of scene.keys.filter((candidate) => orphaned.has(candidate.number))) {
    notes.push(`key ${String(key.number)} at ${describe(toPx(key.box))} dropped: only a dropped door takes it`);
  }

  const doors = keptDoors.map((door) => {
    const box = toPx(door.box);
    recordSize("door", box);
    if (door.trigger !== undefined) {
      recordSize("door trigger", toPx(door.trigger));
    }
    const bottom = settle("door", box, gateBoxes);
    const at: Point = [centreX(box), bottom - SIZE.door[1] / 2];
    return { at, keys: [...door.keys], exit: door.exit };
  });

  const buttons = scene.buttons.map((button) => {
    const base = toPx(button.base);
    recordSize("button base", base);
    if (button.pad !== undefined) {
      recordSize("button pad", toPx(button.pad));
    }
    const bottom = settle("button", base, gateBoxes);
    const at: Point = [centreX(base), bottom - SIZE.button[1] / 2];
    return { at, gates: [...button.gates], box: centredBox(at, SIZE.button) };
  });

  interface Movable {
    readonly kind: "block" | "key";
    readonly box: PxBox;
    readonly number: number;
  }
  const movables: Movable[] = [
    ...scene.blocks.map((block): Movable => ({ kind: "block", box: toPx(block), number: 0 })),
    ...keptKeys.map((key): Movable => ({ kind: "key", box: toPx(key.box), number: key.number })),
  ].sort((first, second) => second.box.bottom - first.box.bottom || first.box.left - second.box.left);
  const resting: PxBox[] = [...gateBoxes, ...buttons.map((button) => button.box)];
  const blocks: Point[] = [];
  const keys: { at: Point; number: number }[] = [];
  for (const movable of movables) {
    recordSize(movable.kind, movable.box);
    const height = movable.kind === "block" ? SIZE.block[1] : SIZE.key[1];
    const bottom = settle(movable.kind, movable.box, resting);
    resting.push({ left: movable.box.left, right: movable.box.right, top: bottom - height, bottom });
    const at: Point = [centreX(movable.box), bottom - height / 2];
    if (movable.kind === "block") {
      blocks.push(at);
    } else {
      keys.push({ at, number: movable.number });
    }
  }

  let spawn: Point = [0, 0];
  let spawnFall: number | undefined;
  if (scene.player === undefined) {
    notes.push("no player: spawn left at 0,0");
  } else {
    const unityPlayer = toPx(scene.player);
    recordSize("player", unityPlayer);
    const player = outOfWalls(unityPlayer, overlapsSolid);
    const moved = centreX(player) - centreX(unityPlayer);
    if (moved !== 0) {
      notes.push(`spawn moved ${Math.abs(moved).toFixed(1)} px ${moved > 0 ? "right" : "left"}, out of the wall the Unity player overlaps`);
    } else if (overlapsSolid(player)) {
      notes.push("the Unity player overlaps solid tiles at the spawn");
    }
    spawn = [centreX(player), player.bottom];
    const floor = supportTop(player, resting);
    spawnFall = floor === undefined ? undefined : floor - player.bottom;
  }

  const portalAt = scene.portals.map((portal) => {
    const box = toPx(portal.box);
    recordSize("portal", box);
    return centre(box);
  });
  const powerups = scene.powerups.map((powerup) => {
    const box = toPx(powerup.box);
    recordSize("power-up", box);
    return centre(box);
  });

  // Pad with empty tiles until every entity's box (gates also when open) is inside the grid.
  const extents: PxBox[] = [
    ...(scene.player === undefined ? [] : [toPx(scene.player)]),
    ...blocks.map((at) => centredBox(at, SIZE.block)),
    ...keys.map((key) => centredBox(key.at, SIZE.key)),
    ...doors.map((door) => centredBox(door.at, SIZE.door)),
    ...buttons.map((button) => button.box),
    ...gates.flatMap((gate) => [gate.box, shift(gate.box, gate.travel)]),
    ...portalAt.map((at) => centredBox(at, SIZE.portal)),
    ...powerups.map((at) => centredBox(at, SIZE.powerup)),
  ];
  const padLeft = Math.max(0, ...extents.map((box) => Math.ceil(-box.left / TILE_PX)));
  const padTop = Math.max(0, ...extents.map((box) => Math.ceil(-box.top / TILE_PX)));
  const padRight = Math.max(0, ...extents.map((box) => Math.ceil(box.right / TILE_PX - frameColumns)));
  const padBottom = Math.max(0, ...extents.map((box) => Math.ceil(box.bottom / TILE_PX - frameRows)));
  const columns = frameColumns + padLeft + padRight;
  const rowCount = frameRows + padTop + padBottom;
  const offsetX = padLeft * TILE_PX;
  const offsetY = padTop * TILE_PX;
  const place = (at: Point): Point => [Math.round(at[0] + offsetX), Math.round(at[1] + offsetY)];

  const rows: string[] = [];
  let fakeWallTiles = 0;
  for (let row = 0; row < rowCount; row += 1) {
    let line = "";
    for (let column = 0; column < columns; column += 1) {
      const frameColumn = column - padLeft;
      const frameRow = row - padTop;
      const solid = solidAt(frameColumn, frameRow);
      line += solid ? "#" : ".";
      const key = `${String(minCellX + frameColumn)},${String(maxCellY - frameRow)}`;
      if (!solid && scene.decoration.has(key)) {
        fakeWallTiles += 1;
      }
    }
    rows.push(line);
  }

  // Stable order: by position (top to bottom, then left to right). Buttons keep pointing at the
  // same gates through the reordering.
  const gateOrder = sortedIndexes(gates.map((gate) => place(centre(gate.box))));
  const gateIndex = new Map(gateOrder.map((original, sorted) => [original, sorted]));
  const portalOrder = sortedIndexes(portalAt.map(place));
  const pairOf = new Map<number, number>();
  let nextPair = 0;
  const portals = portalOrder.map((original) => {
    const partner = scene.portals[original]?.partner;
    let pair = pairOf.get(original);
    if (pair === undefined) {
      pair = nextPair;
      nextPair += 1;
      pairOf.set(original, pair);
      if (partner !== undefined && !pairOf.has(partner)) {
        pairOf.set(partner, pair);
      }
    }
    return {
      at: place(portalAt[original] ?? [0, 0]),
      pair,
      colour: scene.portals[original]?.colour ?? "red",
    };
  });

  const level: Level = {
    format: 1,
    name: displayName(sceneName),
    background: chooseBackground(scene.backdrop),
    rows,
    spawn: place(spawn),
    blocks: sortByPosition(blocks.map(place), (at) => at),
    keys: sortByPosition(
      keys.map((key) => ({ at: place(key.at), number: key.number })),
      (key) => key.at,
    ),
    doors: sortByPosition(
      doors.map((door) => ({ at: place(door.at), keys: door.keys, exit: door.exit })),
      (door) => door.at,
    ).sort((first, second) => first.exit - second.exit),
    buttons: sortByPosition(
      buttons.map((button) => ({
        at: place(button.at),
        gates: button.gates.map((index) => gateIndex.get(index) ?? index).sort((first, second) => first - second),
      })),
      (button) => button.at,
    ),
    gates: gateOrder.map((original) => {
      const gate = gates[original];
      if (gate === undefined) {
        throw new Error("gate index out of range");
      }
      return {
        at: place(centre(gate.box)),
        size: [Math.round(gate.box.right - gate.box.left), Math.round(gate.box.bottom - gate.box.top)],
        travel: gate.travel,
      };
    }),
    portals,
    powerups: sortByPosition(
      powerups.map((at) => ({ at: place(at), kind: "speed" as const })),
      (powerup) => powerup.at,
    ),
  };

  return {
    level,
    frame: { left: frameLeft - padLeft * CELL_SIZE, top: frameTop + padTop * CELL_SIZE },
    report: {
      columns,
      rows: rowCount,
      solidTiles: scene.solid.size,
      tileCount: scene.tileCount,
      fakeWallTiles,
      settled,
      spawnFall,
      sizes,
      backdrop: scene.backdrop,
      notes,
    },
  };
}

/**
 * The box moved sideways by the least amount that takes it out of solid tiles, as Box2D pushes a
 * body out of a wall on its first step; unmoved when it is clear or would have to move more than
 * half its width.
 */
function outOfWalls(box: PxBox, overlapsSolid: (box: PxBox) => boolean): PxBox {
  if (!overlapsSolid(box)) {
    return box;
  }
  const toRight = (Math.floor(box.left / TILE_PX) + 1) * TILE_PX - box.left;
  const toLeft = Math.ceil(box.right / TILE_PX - 1) * TILE_PX - box.right;
  const halfWidth = (box.right - box.left) / 2;
  const shifts = [toRight, toLeft].sort((first, second) => Math.abs(first) - Math.abs(second));
  for (const by of shifts) {
    const moved = shift(box, [by, 0]);
    if (Math.abs(by) <= halfWidth && !overlapsSolid(moved)) {
      return moved;
    }
  }
  return box;
}

/** Unity's gates jump one cell (2.5 units) in their direction: 1 up, 2 right, 3 down, 4 left. */
function gateTravel(direction: number): Point {
  switch (direction) {
    case 1:
      return [0, -TILE_PX];
    case 2:
      return [TILE_PX, 0];
    case 3:
      return [0, TILE_PX];
    case 4:
      return [-TILE_PX, 0];
    default:
      return [0, 0];
  }
}

/**
 * The backdrop seen behind most of the level's empty cells. The skybox only wins when no backdrop
 * sprite is behind the level at all: open sky above a forest still reads as a forest level.
 */
export function chooseBackground(coverage: Readonly<Record<BackdropKind, number>>): BackdropKind {
  let best: BackdropKind = "sky";
  let bestCells = 0;
  for (const kind of BACKDROP_KINDS) {
    if (kind !== "sky" && coverage[kind] > bestCells) {
      best = kind;
      bestCells = coverage[kind];
    }
  }
  return best;
}

function centreX(box: PxBox): number {
  return (box.left + box.right) / 2;
}

function centre(box: PxBox): Point {
  return [(box.left + box.right) / 2, (box.top + box.bottom) / 2];
}

function centredBox(at: Point, size: readonly [number, number]): PxBox {
  return {
    left: at[0] - size[0] / 2,
    right: at[0] + size[0] / 2,
    top: at[1] - size[1] / 2,
    bottom: at[1] + size[1] / 2,
  };
}

function shift(box: PxBox, by: Point): PxBox {
  return { left: box.left + by[0], right: box.right + by[0], top: box.top + by[1], bottom: box.bottom + by[1] };
}

function describe(box: PxBox): string {
  return `${centreX(box).toFixed(0)},${box.bottom.toFixed(0)} px`;
}

function comparePoints(first: Point, second: Point): number {
  return first[1] - second[1] || first[0] - second[0];
}

function sortByPosition<Item>(items: Item[], at: (item: Item) => Point): Item[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((first, second) => comparePoints(at(first.item), at(second.item)) || first.index - second.index)
    .map((entry) => entry.item);
}

function sortedIndexes(points: readonly Point[]): number[] {
  return points
    .map((point, index) => ({ point, index }))
    .sort((first, second) => comparePoints(first.point, second.point) || first.index - second.index)
    .map((entry) => entry.index);
}
