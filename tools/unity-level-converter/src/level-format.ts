import type { BackdropKind, PortalColour } from "./extract.ts";

/** The level file format (format 1), one JSON file per level. Positions are integer pixels. */
export type Point = [number, number];

export interface Level {
  format: 1;
  name: string;
  background: BackdropKind;
  rows: string[];
  /** The player's feet: the bottom centre of its collider. */
  spawn: Point;
  blocks: Point[];
  keys: { at: Point; number: number }[];
  doors: { at: Point; keys: number[]; exit: number }[];
  buttons: { at: Point; gates: number[] }[];
  gates: { at: Point; size: Point; travel: Point }[];
  portals: { at: Point; pair: number; colour: PortalColour }[];
  powerups: { at: Point; kind: "speed" }[];
}

/** One tile in pixels, and Unity units to pixels (a 2.5-unit Unity cell is one tile). */
export const TILE_PX = 32;
export const PX_PER_UNIT = 12.8;

/** Entity sizes of the format, in pixels. */
export const SIZE = {
  block: [32, 32],
  key: [24, 16],
  door: [32, 64],
  button: [32, 8],
  portal: [32, 64],
  powerup: [20, 20],
} as const satisfies Record<string, readonly [number, number]>;

/** The door graph, `data/levels.json`. */
export interface LevelGraph {
  format: 1;
  start: string;
  levels: Record<string, LevelGraphEntry>;
}

export interface LevelGraphEntry {
  name: string;
  /** `exits[n - 1]` is where door `exit: n` leads: a level id, "end" or null. */
  exits: (string | null)[];
  difficulty: number | null;
  base_xp: number | null;
  target_ticks: number | null;
  in_adventure: boolean;
}
