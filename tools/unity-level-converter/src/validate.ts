import { PORTAL_COLOURS } from "./extract.ts";
import { type Level, type LevelGraph, type LevelGraphEntry, type Point, SIZE, TILE_PX } from "./level-format.ts";

/**
 * Checks a level against the format's rules and, when given, its entry in the door graph. Returns
 * the problems found; an empty list means the level is valid.
 */
export function validateLevel(level: Level, graphEntry?: LevelGraphEntry): string[] {
  const problems: string[] = [];
  const width = (level.rows[0]?.length ?? 0) * TILE_PX;
  const height = level.rows.length * TILE_PX;
  if (level.rows.length === 0 || width === 0) {
    return ["the level has no rows"];
  }
  level.rows.forEach((row, index) => {
    if (row.length * TILE_PX !== width) {
      problems.push(`row ${String(index)} is ${String(row.length)} tiles long, not ${String(width / TILE_PX)}`);
    }
    if (!/^[#.P]*$/.test(row)) {
      problems.push(`row ${String(index)} has characters other than # . P`);
    }
  });
  // Exactly one spawn: these levels carry `spawn`, so a P tile would be a second one.
  const spawnTiles = level.rows.join("").split("P").length - 1;
  if (spawnTiles > 0) {
    problems.push(`${String(spawnTiles)} P tiles as well as a spawn point`);
  }

  const solidAt = (point: Point): boolean => {
    const row = level.rows[Math.floor(point[1] / TILE_PX)];
    return row?.[Math.floor(point[0] / TILE_PX)] === "#";
  };
  const check = (what: string, at: Point, size: readonly [number, number]): void => {
    if (!Number.isInteger(at[0]) || !Number.isInteger(at[1])) {
      problems.push(`${what} at ${String(at)} is not on whole pixels`);
    }
    const left = at[0] - size[0] / 2;
    const top = at[1] - size[1] / 2;
    if (left < 0 || top < 0 || left + size[0] > width || top + size[1] > height) {
      problems.push(`${what} at ${String(at)} is not inside the grid`);
    }
    if (solidAt(at)) {
      problems.push(`${what} at ${String(at)} has its centre in a solid tile`);
    }
  };

  // The spawn is the feet: the body is above it.
  check("spawn", [level.spawn[0], level.spawn[1] - 1], [0, 0]);
  level.blocks.forEach((at, index) => {
    check(`block ${String(index)}`, at, SIZE.block);
  });
  level.keys.forEach((key, index) => {
    check(`key ${String(index)}`, key.at, SIZE.key);
    if (!Number.isInteger(key.number) || key.number < 1 || key.number > 9) {
      problems.push(`key ${String(index)} has number ${String(key.number)}, not 1–9`);
    }
  });
  const keyNumbers = new Set(level.keys.map((key) => key.number));
  level.doors.forEach((door, index) => {
    check(`door ${String(index)}`, door.at, SIZE.door);
    for (const number of door.keys) {
      if (!keyNumbers.has(number)) {
        problems.push(`door ${String(index)} opens for key ${String(number)}, which the level does not have`);
      }
    }
    if (![1, 2, 3].includes(door.exit)) {
      problems.push(`door ${String(index)} has exit ${String(door.exit)}, not 1–3`);
    } else if (graphEntry !== undefined && door.exit > graphEntry.exits.length) {
      problems.push(`door ${String(index)} uses exit ${String(door.exit)}; the graph has ${String(graphEntry.exits.length)}`);
    }
  });
  level.gates.forEach((gate, index) => {
    check(`gate ${String(index)}`, gate.at, gate.size);
    check(`open gate ${String(index)}`, [gate.at[0] + gate.travel[0], gate.at[1] + gate.travel[1]], gate.size);
  });
  level.buttons.forEach((button, index) => {
    check(`button ${String(index)}`, button.at, SIZE.button);
    for (const gate of button.gates) {
      if (!Number.isInteger(gate) || gate < 0 || gate >= level.gates.length) {
        problems.push(`button ${String(index)} moves gate ${String(gate)}, which does not exist`);
      }
    }
  });
  const pairs = new Map<number, number>();
  level.portals.forEach((portal, index) => {
    check(`portal ${String(index)}`, portal.at, SIZE.portal);
    if (!PORTAL_COLOURS.includes(portal.colour)) {
      problems.push(`portal ${String(index)} has colour ${portal.colour}`);
    }
    pairs.set(portal.pair, (pairs.get(portal.pair) ?? 0) + 1);
  });
  for (const [pair, members] of pairs) {
    if (members !== 2) {
      problems.push(`portal pair ${String(pair)} has ${String(members)} members, not 2`);
    }
  }
  level.powerups.forEach((powerup, index) => {
    check(`power-up ${String(index)}`, powerup.at, SIZE.powerup);
  });
  return problems;
}

/** Checks the graph: every exit leads to a level in it, "end" or nowhere. */
export function validateGraph(graph: LevelGraph): string[] {
  const problems: string[] = [];
  if (!(graph.start in graph.levels)) {
    problems.push(`start level ${graph.start} is not in the graph`);
  }
  for (const [id, entry] of Object.entries(graph.levels)) {
    for (const exit of entry.exits) {
      if (exit !== null && exit !== "end" && !(exit in graph.levels)) {
        problems.push(`${id} leads to ${exit}, which is not a level`);
      }
    }
  }
  return problems;
}
