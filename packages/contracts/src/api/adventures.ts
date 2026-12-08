import { z } from "zod";
import { countSchema, ticksSchema, timestampSchema, uuidSchema } from "./common.js";

/** An adventure run goes from the start level through the doors chosen to the end. */
export const ADVENTURE_STATUSES = ["active", "completed", "abandoned"] as const;
export type AdventureStatus = (typeof ADVENTURE_STATUSES)[number];

/**
 * A level run's standing. Uploads are `unverified` until the server replays their logs
 * (docs/MIGRATION.md phase 7); `rejected` runs never count.
 */
export const LEVEL_RUN_STATUSES = ["unverified", "verified", "rejected"] as const;
export type LevelRunStatus = (typeof LEVEL_RUN_STATUSES)[number];

export const levelRunSchema = z.strictObject({
  id: uuidSchema,
  adventureId: uuidSchema,
  /** 1 for the first level of the adventure run, then 2, 3, ... */
  position: z.number().int().min(1),
  level: z.string(),
  /** The door taken, 1-based. */
  exit: z.number().int().min(1).max(3),
  /** Where that door leads: a level id or `"end"`. */
  nextLevel: z.string(),
  ticks: ticksSchema,
  xp: countSchema,
  status: z.enum(LEVEL_RUN_STATUSES),
  createdAt: timestampSchema,
});

export const adventureSummarySchema = z.strictObject({
  id: uuidSchema,
  status: z.enum(ADVENTURE_STATUSES),
  /** The level the next upload must be for; null once the run is completed or abandoned. */
  currentLevel: z.string().nullable(),
  levelCount: countSchema,
  totalTicks: countSchema,
  totalXp: countSchema,
  startedAt: timestampSchema,
  completedAt: timestampSchema.nullable(),
});

export const adventureSchema = z.strictObject({
  ...adventureSummarySchema.shape,
  /** In the order they were played. */
  levelRuns: z.array(levelRunSchema),
});

export type LevelRun = z.infer<typeof levelRunSchema>;
export type AdventureSummary = z.infer<typeof adventureSummarySchema>;
export type Adventure = z.infer<typeof adventureSchema>;

/** POST /v1/adventures (no body) and GET /v1/adventures/:adventureId */
export const adventureResponseSchema = z.strictObject({
  adventure: adventureSchema,
});

/** GET /v1/adventures?status=active */
export const listAdventuresQuerySchema = z.object({
  status: z.enum(ADVENTURE_STATUSES).optional(),
});

export const listAdventuresResponseSchema = z.strictObject({
  /** Newest first, at most 50. */
  adventures: z.array(adventureSummarySchema),
});

export const adventureParamsSchema = z.strictObject({
  adventureId: uuidSchema,
});

/** POST /v1/adventures/:adventureId/level-runs */
export const uploadLevelRunRequestSchema = z.strictObject({
  /** The level cleared; must be the adventure run's current level. */
  level: z.string().min(1).max(64),
  /** The door taken, 1-based: `exits[exit - 1]` in the level graph. */
  exit: z.number().int().min(1).max(3),
  /** The claimed time. At most the log's end tick. */
  ticks: ticksSchema,
  /** The run log as NDJSON text, header first and end last. The server caps its size. */
  log: z.string().min(1),
});

export const uploadLevelRunResponseSchema = z.strictObject({
  levelRun: levelRunSchema,
  adventure: adventureSchema,
});
