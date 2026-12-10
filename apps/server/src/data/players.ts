import type { PlayerStats } from "@blockbro/contracts";
import { adventures, levelRuns, players, playerTokens, type Database, type PlayerRow } from "@blockbro/db";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { countRows, sumOf, toSafeInteger } from "./integers.js";

/**
 * Player lookups that come before a player is signed in (sign-up, recovery, Steam) and public
 * profiles. A signed-in player's own data goes through PlayerScope.
 */

export interface NewGuest {
  readonly displayName: string;
  readonly recoveryCodeHash: string;
  readonly tokenHash: string;
}

/** A guest account (docs/MIGRATION.md D6) and its first token. */
export async function createGuest(db: Database, guest: NewGuest): Promise<PlayerRow> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .insert(players)
      .values({ displayName: guest.displayName, recoveryCodeHash: guest.recoveryCodeHash })
      .returning();
    const player = rows[0];
    if (player === undefined) {
      throw new Error("insert into players returned no row");
    }
    await tx.insert(playerTokens).values({ playerId: player.id, tokenHash: guest.tokenHash });
    return player;
  });
}

export async function findPlayerByRecoveryCodeHash(db: Database, recoveryCodeHash: string): Promise<PlayerRow | undefined> {
  const rows = await db.select().from(players).where(eq(players.recoveryCodeHash, recoveryCodeHash)).limit(1);
  return rows[0];
}

/** The player linked to a Steam account, created with `displayName` the first time. */
export async function signInSteamPlayer(db: Database, steamId: string, displayName: string): Promise<PlayerRow> {
  await db.insert(players).values({ displayName, steamId }).onConflictDoNothing({ target: players.steamId });
  const rows = await db.select().from(players).where(eq(players.steamId, steamId)).limit(1);
  const player = rows[0];
  if (player === undefined) {
    throw new Error("Steam player missing after insert");
  }
  return player;
}

/** The player linked to a madtsuki.com account, created with `displayName` the first time. */
export async function signInMadtsukiPlayer(db: Database, madtsukiUserId: string, displayName: string): Promise<PlayerRow> {
  await db.insert(players).values({ displayName, madtsukiUserId }).onConflictDoNothing({ target: players.madtsukiUserId });
  const rows = await db.select().from(players).where(eq(players.madtsukiUserId, madtsukiUserId)).limit(1);
  const player = rows[0];
  if (player === undefined) {
    throw new Error("madtsuki player missing after insert");
  }
  return player;
}

/** Public: anyone may look a player up by id. */
export async function findPlayer(db: Database, playerId: string): Promise<PlayerRow | undefined> {
  const rows = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
  return rows[0];
}

export interface PlayerProgress {
  /** Banked from completed adventure runs. */
  readonly xp: number;
  readonly stats: PlayerStats;
}

const COMPLETED = sql`${adventures.status} = 'completed'`;

/** XP and stats, derived from the player's adventure and level runs on every read. */
export async function playerProgress(db: Database, playerId: string): Promise<PlayerProgress> {
  const [adventureRows, lastCompleted, levelRunRows] = await Promise.all([
    db
      .select({
        started: countRows(),
        completed: countRows(COMPLETED),
        bestTicks: sql<number | null>`min(${adventures.totalTicks}) filter (where ${COMPLETED})`.mapWith(toSafeInteger),
        totalTicks: sumOf(adventures.totalTicks, COMPLETED),
        xp: sumOf(adventures.totalXp, COMPLETED),
      })
      .from(adventures)
      .where(eq(adventures.playerId, playerId)),
    db
      .select({ xp: adventures.totalXp })
      .from(adventures)
      .where(and(eq(adventures.playerId, playerId), eq(adventures.status, "completed")))
      .orderBy(desc(adventures.completedAt))
      .limit(1),
    db
      .select({
        uploaded: countRows(),
        levelsCleared: sql<number>`count(distinct ${levelRuns.levelId})`.mapWith(toSafeInteger),
      })
      .from(levelRuns)
      .where(and(eq(levelRuns.playerId, playerId), ne(levelRuns.status, "rejected"))),
  ]);
  const totals = adventureRows[0];
  const runs = levelRunRows[0];
  return {
    xp: totals?.xp ?? 0,
    stats: {
      adventuresStarted: totals?.started ?? 0,
      adventuresCompleted: totals?.completed ?? 0,
      bestAdventureTicks: totals?.bestTicks ?? null,
      totalAdventureTicks: totals?.totalTicks ?? 0,
      lastAdventureXp: lastCompleted[0]?.xp ?? null,
      levelRunsUploaded: runs?.uploaded ?? 0,
      levelsCleared: runs?.levelsCleared ?? 0,
    },
  };
}
