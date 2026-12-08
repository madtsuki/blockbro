import { z } from "zod";
import { levelIdSchema } from "../levels.js";
import { countSchema, pageQuerySchema, timestampSchema, uuidSchema } from "./common.js";

/**
 * Leaderboards rank each player's best run: per level by level-run ticks, and overall by
 * adventure-run total ticks. Rejected runs never count. Ties share a place; the earlier run is
 * listed first.
 */
export const leaderboardEntrySchema = z.strictObject({
  place: z.number().int().min(1),
  player: z.strictObject({
    id: uuidSchema,
    displayName: z.string(),
  }),
  ticks: z.number().int().min(1),
  /** The level run (per-level boards) or adventure run (overall board) that set the time. */
  runId: uuidSchema,
  /** `verified` once the server has replayed the run (phase 7). */
  status: z.enum(["unverified", "verified"]),
  achievedAt: timestampSchema,
});

export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;

export const leaderboardQuerySchema = pageQuerySchema;

/** GET /v1/leaderboards/levels/:levelId */
export const levelLeaderboardParamsSchema = z.strictObject({
  levelId: levelIdSchema,
});

export const levelLeaderboardResponseSchema = z.strictObject({
  level: z.string(),
  entries: z.array(leaderboardEntrySchema),
  /** Players on this board. */
  total: countSchema,
  /** The signed-in player's entry, wherever it is; null when signed out or not on the board. */
  me: leaderboardEntrySchema.nullable(),
});

/** GET /v1/leaderboards/adventure */
export const adventureLeaderboardResponseSchema = z.strictObject({
  entries: z.array(leaderboardEntrySchema),
  total: countSchema,
  me: leaderboardEntrySchema.nullable(),
});

/** GET /v1/level-runs/:levelRunId/log */
export const levelRunLogParamsSchema = z.strictObject({
  levelRunId: uuidSchema,
});

/**
 * A level run's log, so the game can race it as a ghost (GDD §9d). Any run a board can list may be
 * fetched by its `runId`; rejected runs are not served. The log holds the inputs, hashes, events
 * and the header (game version, commit, platform), nothing about the player.
 */
export const levelRunLogResponseSchema = z.strictObject({
  levelRun: z.strictObject({
    id: uuidSchema,
    levelId: z.string(),
    player: z.strictObject({
      id: uuidSchema,
      displayName: z.string(),
    }),
    ticks: z.number().int().min(1),
    status: z.enum(["unverified", "verified"]),
  }),
  /** NDJSON, as uploaded. */
  log: z.string(),
});

export type LevelRunLogResponse = z.infer<typeof levelRunLogResponseSchema>;
