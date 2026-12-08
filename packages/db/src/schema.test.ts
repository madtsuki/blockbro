import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { generateDrizzleJson } from "drizzle-kit/api";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import * as schema from "./schema.js";
import { adventures, levelRuns, players } from "./schema.js";
import { createTestDatabase, MIGRATIONS_FOLDER, type TestDatabase } from "./testing.js";

const journalSchema = z.object({ entries: z.array(z.object({ idx: z.number(), tag: z.string() })) });

describe("migrations", () => {
  it("are up to date with schema.ts (run `pnpm --filter @blockbro/db generate` after a change)", () => {
    const journal = journalSchema.parse(JSON.parse(readFileSync(join(MIGRATIONS_FOLDER, "meta", "_journal.json"), "utf8")));
    const latest = journal.entries.at(-1);
    expect(latest).toBeDefined();
    const snapshotFile = join(MIGRATIONS_FOLDER, "meta", `${String(latest?.idx ?? 0).padStart(4, "0")}_snapshot.json`);
    const comparedSchema = z.object({ tables: z.unknown(), enums: z.unknown(), schemas: z.unknown(), sequences: z.unknown() });
    const stored = comparedSchema.parse(JSON.parse(readFileSync(snapshotFile, "utf8")));
    const current = comparedSchema.parse(generateDrizzleJson({ ...schema }));
    expect(current).toEqual(stored);
  });
});

describe("the schema on Postgres", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.close();
  });

  async function newPlayer() {
    const [player] = await database.db.insert(players).values({ displayName: "PixelNova042" }).returning();
    if (player === undefined) {
      throw new Error("no player row");
    }
    return player;
  }

  it("keeps an active adventure's current level and a completed one's date", async () => {
    const player = await newPlayer();
    await expect(database.db.insert(adventures).values({ playerId: player.id, currentLevel: null })).rejects.toThrow();
    await expect(
      database.db.insert(adventures).values({ playerId: player.id, status: "completed", currentLevel: null }),
    ).rejects.toThrow();
    const [adventure] = await database.db.insert(adventures).values({ playerId: player.id, currentLevel: "dawn" }).returning();
    expect(adventure?.status).toBe("active");
  });

  it("refuses statuses and doors outside their sets", async () => {
    const player = await newPlayer();
    await expect(database.db.execute(sql`insert into adventures (player_id, status) values (${player.id}, 'won')`)).rejects.toThrow();
    const [adventure] = await database.db.insert(adventures).values({ playerId: player.id, currentLevel: "dawn" }).returning();
    const run = {
      playerId: player.id,
      adventureId: adventure?.id ?? "",
      position: 1,
      levelId: "dawn",
      exit: 4,
      nextLevel: "mirage",
      ticks: 600,
      xp: 100,
      log: "",
      logBytes: 0,
      simVersion: 1,
      gameVersion: "0.1.0",
      levelHash: "0123456789abcdef",
      tuningHash: "0123456789abcdef",
    };
    await expect(database.db.insert(levelRuns).values(run)).rejects.toThrow();
    await database.db.insert(levelRuns).values({ ...run, exit: 1 });
    // One level run per position in an adventure.
    await expect(database.db.insert(levelRuns).values({ ...run, exit: 2 })).rejects.toThrow();
  });

  it("refuses a level run filed under another player's adventure", async () => {
    const owner = await newPlayer();
    const intruder = await newPlayer();
    const [adventure] = await database.db.insert(adventures).values({ playerId: owner.id, currentLevel: "dawn" }).returning();
    const run = {
      adventureId: adventure?.id ?? "",
      position: 1,
      levelId: "dawn",
      exit: 1,
      nextLevel: "mirage",
      ticks: 600,
      xp: 100,
      log: "",
      logBytes: 0,
      simVersion: 1,
      gameVersion: "0.1.0",
      levelHash: "0123456789abcdef",
      tuningHash: "0123456789abcdef",
    };
    await expect(database.db.insert(levelRuns).values({ ...run, playerId: intruder.id })).rejects.toThrow();
    await database.db.insert(levelRuns).values({ ...run, playerId: owner.id });
  });

  it("erases everything of a player's when the player is deleted", async () => {
    const player = await newPlayer();
    await database.db.insert(adventures).values({ playerId: player.id, currentLevel: "dawn" });
    await database.db.delete(players).where(eq(players.id, player.id));
    const left = await database.db.select().from(adventures).where(eq(adventures.playerId, player.id));
    expect(left).toEqual([]);
  });
});
