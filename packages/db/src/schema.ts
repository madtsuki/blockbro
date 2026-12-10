import { ADVENTURE_STATUSES, LEVEL_RUN_STATUSES } from "@blockbro/contracts";
import { sql } from "drizzle-orm";
import { check, doublePrecision, foreignKey, index, integer, pgTable, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * The server's tables (GDD §13). Times are integer ticks at 60 per second and XP is an integer.
 * Every table that holds a player's data has a `player_id` that cascades on delete, so erasing a
 * player erases everything of theirs.
 */

function createdAt() {
  return timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
}

function updatedAt() {
  return timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
}

/**
 * A player: a guest account first (docs/MIGRATION.md D6), optionally linked to Steam and to a
 * madtsuki account.
 */
export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Public on leaderboards. Generated pseudonym until the player picks one. */
  displayName: text("display_name").notNull(),
  /** SHA-256 of the recovery code, which restores the account on another device. */
  recoveryCodeHash: text("recovery_code_hash").unique(),
  /** Set when the player signed in with Steam (desktop builds). */
  steamId: text("steam_id").unique(),
  /** The madtsuki.com user id (the `sub` of its access tokens) when signed in with madtsuki. */
  madtsukiUserId: text("madtsuki_user_id").unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Bearer tokens, one per signed-in device. Only a SHA-256 of each token is stored. */
export const playerTokens = pgTable(
  "player_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: createdAt(),
  },
  (table) => [index("player_tokens_player_id_idx").on(table.playerId)],
);

/** An adventure run: from the start level through the doors chosen to the end (GDD §4). */
export const adventures = pgTable(
  "adventures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    status: text("status", { enum: ADVENTURE_STATUSES }).notNull().default("active"),
    /** The level the next level run must be for; null unless the adventure is active. */
    currentLevel: text("current_level"),
    levelCount: integer("level_count").notNull().default(0),
    totalTicks: integer("total_ticks").notNull().default(0),
    totalXp: integer("total_xp").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: updatedAt(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    // The target of level_runs' owner key below.
    unique("adventures_id_player_id_key").on(table.id, table.playerId),
    index("adventures_player_id_status_idx").on(table.playerId, table.status),
    index("adventures_completed_total_ticks_idx").on(table.totalTicks).where(sql`${table.status} = 'completed'`),
    check("adventures_status_check", sql`${table.status} in ('active', 'completed', 'abandoned')`),
    check("adventures_current_level_check", sql`(${table.status} = 'active') = (${table.currentLevel} is not null)`),
    check("adventures_completed_at_check", sql`(${table.status} = 'completed') = (${table.completedAt} is not null)`),
    check("adventures_totals_check", sql`${table.levelCount} >= 0 and ${table.totalTicks} >= 0 and ${table.totalXp} >= 0`),
  ],
);

/**
 * A level run inside an adventure run, with its run log. Stored `unverified`: the server trusts a
 * time only after replaying its log (docs/MIGRATION.md phase 7); `rejected` runs never count.
 */
export const levelRuns = pgTable(
  "level_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    adventureId: uuid("adventure_id").notNull(),
    /** 1-based order within the adventure run. */
    position: integer("position").notNull(),
    levelId: text("level_id").notNull(),
    /** The door taken, 1-based. */
    exit: integer("exit").notNull(),
    /** Where the door leads: a level id or "end". */
    nextLevel: text("next_level").notNull(),
    ticks: integer("ticks").notNull(),
    xp: integer("xp").notNull(),
    status: text("status", { enum: LEVEL_RUN_STATUSES }).notNull().default("unverified"),
    rejectionReason: text("rejection_reason"),
    /** The run log, NDJSON. */
    log: text("log").notNull(),
    logBytes: integer("log_bytes").notNull(),
    /** From the log's header, so runs can be re-verified when the sim or a level changes. */
    simVersion: integer("sim_version").notNull(),
    gameVersion: text("game_version").notNull(),
    levelHash: text("level_hash").notNull(),
    tuningHash: text("tuning_hash").notNull(),
    createdAt: createdAt(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
  },
  (table) => [
    // A level run belongs to an adventure of the same player: the database refuses a run filed
    // under someone else's adventure even if a query forgets to check.
    foreignKey({
      name: "level_runs_adventure_owner_fk",
      columns: [table.adventureId, table.playerId],
      foreignColumns: [adventures.id, adventures.playerId],
    }).onDelete("cascade"),
    uniqueIndex("level_runs_adventure_id_position_idx").on(table.adventureId, table.position),
    index("level_runs_player_id_idx").on(table.playerId),
    index("level_runs_level_id_ticks_idx").on(table.levelId, table.ticks).where(sql`${table.status} <> 'rejected'`),
    check("level_runs_status_check", sql`${table.status} in ('unverified', 'verified', 'rejected')`),
    check("level_runs_exit_check", sql`${table.exit} between 1 and 3`),
    check("level_runs_values_check", sql`${table.position} >= 1 and ${table.ticks} >= 1 and ${table.xp} >= 0 and ${table.logBytes} >= 0`),
  ],
);

/**
 * A madtsuki.com device sign-in waiting for the player to approve it (OAuth device flow, RFC 8628).
 * The server is madtsuki's OAuth client, so the device code stays here: the game only holds the
 * request id, of which only a SHA-256 is stored. A row is deleted once the sign-in ends.
 */
export const madtsukiDeviceRequests = pgTable(
  "madtsuki_device_requests",
  {
    /** SHA-256 of the request id the game polls with. */
    requestHash: text("request_hash").primaryKey(),
    /** madtsuki.com's device code, sent only to madtsuki.com's token endpoint. */
    deviceCode: text("device_code").notNull(),
    /** Set when the sign-in links the account to this player rather than signing in. */
    playerId: uuid("player_id").references(() => players.id, { onDelete: "cascade" }),
    /** The shortest wait between polls, in seconds, as madtsuki.com asks. */
    intervalSeconds: integer("interval_seconds").notNull(),
    polledAt: timestamp("polled_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index("madtsuki_device_requests_expires_at_idx").on(table.expiresAt),
    check("madtsuki_device_requests_interval_check", sql`${table.intervalSeconds} >= 0`),
  ],
);

/** Token buckets for rate limits, keyed by action and player or IP. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  tokens: doublePrecision("tokens").notNull(),
  updatedAt: updatedAt(),
});

export type PlayerRow = typeof players.$inferSelect;
export type AdventureRow = typeof adventures.$inferSelect;
export type LevelRunRow = typeof levelRuns.$inferSelect;
export type MadtsukiDeviceRequestRow = typeof madtsukiDeviceRequests.$inferSelect;
