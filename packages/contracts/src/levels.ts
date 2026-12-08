import { z } from "zod";
import levelsJson from "./levels.json" with { type: "json" };
import { MAX_LEVEL_RUN_TICKS } from "./limits.js";

/**
 * The level graph. `levels.json` is a copy of the game's `apps/blockbro/data/levels.json`, kept in
 * step by `pnpm --filter @blockbro/contracts sync-levels`; a test fails when the two differ.
 */

/** Where a door leads when it ends the adventure run (Unity's `EndingStatsPage`). */
export const LEVEL_END = "end";

/** Lower snake case, as the Unity scene names were converted (`DarkForest` -> `dark_forest`). */
export const levelIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/, "Level ids are lower snake case")
  .max(64)
  .refine((id) => id !== LEVEL_END, `"${LEVEL_END}" is not a level id`);

/** Where door n leads: a level id, `"end"`, or `null` for a door that leads nowhere. */
export const levelExitSchema = z.union([levelIdSchema, z.literal(LEVEL_END), z.null()]);

const levelFields = {
  name: z.string().min(1).max(64),
  /** `exits[n - 1]` is where door n leads. */
  exits: z.array(levelExitSchema).min(1).max(3),
};

/** A level in the adventure's door graph, with the numbers its XP and time checks come from. */
export const adventureLevelSchema = z.strictObject({
  ...levelFields,
  /** A multiplier with at most two decimals (Unity used 1.5 and 3.5). */
  difficulty: z
    .number()
    .positive()
    .max(100)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "At most two decimals"),
  base_xp: z.number().int().min(0).max(10_000),
  /** The target time in ticks at 60 per second. */
  target_ticks: z.number().int().min(1).max(MAX_LEVEL_RUN_TICKS),
  in_adventure: z.literal(true),
});

/** A level that is built but not in the adventure's door graph: the Unity graph gave it no numbers. */
export const unlistedLevelSchema = z.strictObject({
  ...levelFields,
  difficulty: z.null(),
  base_xp: z.null(),
  target_ticks: z.null(),
  in_adventure: z.literal(false),
});

export const levelSchema = z.discriminatedUnion("in_adventure", [adventureLevelSchema, unlistedLevelSchema]);

export const levelsFileSchema = z
  .strictObject({
    format: z.literal(1),
    start: levelIdSchema,
    levels: z.record(levelIdSchema, levelSchema),
  })
  .superRefine((file, context) => {
    const startLevel = file.levels[file.start];
    if (startLevel === undefined || !startLevel.in_adventure) {
      context.addIssue({ code: "custom", path: ["start"], message: `Start level "${file.start}" is not an adventure level` });
    }
    for (const [id, level] of Object.entries(file.levels)) {
      level.exits.forEach((exit, index) => {
        if (exit === null || exit === LEVEL_END) {
          return;
        }
        const target = file.levels[exit];
        if (target === undefined) {
          context.addIssue({ code: "custom", path: ["levels", id, "exits", index], message: `Door ${index + 1} of "${id}" leads to unknown level "${exit}"` });
        } else if (level.in_adventure && !target.in_adventure) {
          context.addIssue({ code: "custom", path: ["levels", id, "exits", index], message: `Door ${index + 1} of "${id}" leads out of the adventure to "${exit}"` });
        }
      });
    }
    if (startLevel !== undefined && findAdventurePath(file) === undefined) {
      context.addIssue({ code: "custom", path: ["levels"], message: `No door path leads from "${file.start}" to the end` });
    }
  });

export type Level = z.infer<typeof levelSchema>;
export type AdventureLevel = z.infer<typeof adventureLevelSchema>;
export type LevelExit = z.infer<typeof levelExitSchema>;
export type LevelsFile = z.infer<typeof levelsFileSchema>;

/** One step of an adventure run: clear `level` through door `exit` (1-based). */
export interface AdventureStep {
  readonly level: string;
  readonly exit: number;
}

/**
 * The shortest door path from the start to the end, or undefined when there is none. Ties go to
 * the lower door number, so the path is stable.
 */
export function findAdventurePath(file: Pick<LevelsFile, "start" | "levels">): AdventureStep[] | undefined {
  const cameFrom = new Map<string, AdventureStep>();
  const queue: string[] = [file.start];
  const seen = new Set<string>([file.start]);
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head];
    const level = id === undefined ? undefined : file.levels[id];
    if (id === undefined || level === undefined) {
      continue;
    }
    for (const [index, exit] of level.exits.entries()) {
      const step: AdventureStep = { level: id, exit: index + 1 };
      if (exit === LEVEL_END) {
        return [...stepsTo(id, cameFrom), step];
      }
      if (exit !== null && !seen.has(exit)) {
        seen.add(exit);
        cameFrom.set(exit, step);
        queue.push(exit);
      }
    }
  }
  return undefined;
}

function stepsTo(id: string, cameFrom: ReadonlyMap<string, AdventureStep>): AdventureStep[] {
  const steps: AdventureStep[] = [];
  for (let step = cameFrom.get(id); step !== undefined; step = cameFrom.get(step.level)) {
    steps.unshift(step);
  }
  return steps;
}

/** The game's level graph, checked when this module loads. */
export const LEVELS: LevelsFile = levelsFileSchema.parse(levelsJson);

export function getLevel(id: string): Level | undefined {
  return Object.hasOwn(LEVELS.levels, id) ? LEVELS.levels[id] : undefined;
}

/** The level `id` if it is in the adventure (and so has XP and a target time), else undefined. */
export function getAdventureLevel(id: string): AdventureLevel | undefined {
  const level = getLevel(id);
  return level?.in_adventure === true ? level : undefined;
}

/**
 * Where door `exit` (1-based) of `level` leads: a level id, `"end"`, `null` for a door that leads
 * nowhere, or undefined when the level has no such door.
 */
export function exitDestination(level: Level, exit: number): LevelExit | undefined {
  return Number.isInteger(exit) && exit >= 1 ? level.exits[exit - 1] : undefined;
}
