import { adventures, levelRuns } from "@blockbro/db";
import { createTestDatabase, type TestDatabase } from "@blockbro/db/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { insertPlayer } from "../test/fixtures.js";
import { PlayerScope, type NewLevelRun } from "./playerScope.js";

function levelRunFor(adventureId: string): NewLevelRun {
  return {
    adventureId,
    position: 1,
    levelId: "dawn",
    exit: 1,
    nextLevel: "mirage",
    ticks: 600,
    xp: 100,
    log: "{}",
    logBytes: 2,
    simVersion: 1,
    gameVersion: "0.1.0",
    levelHash: "0123456789abcdef",
    tuningHash: "0123456789abcdef",
  };
}

// The Unity-era API found sessions by id alone, so any signed-in player could add scenes to, or
// read, anyone's session. Each case below holds another player's id and must find nothing.
describe("PlayerScope", () => {
  let database: TestDatabase;
  let mine: PlayerScope;
  let theirs: PlayerScope;
  let theirAdventureId: string;

  beforeAll(async () => {
    database = await createTestDatabase();
    mine = new PlayerScope(database.db, (await insertPlayer(database.db, "PixelNova042")).id);
    theirs = new PlayerScope(database.db, (await insertPlayer(database.db, "BoltComet777")).id);
    await mine.startAdventure("dawn");
    const theirAdventure = await theirs.startAdventure("dawn");
    theirAdventureId = theirAdventure.id;
    await theirs.insertLevelRun(levelRunFor(theirAdventureId));
  });

  afterAll(async () => {
    await database.close();
  });

  it("reads only the player's own adventures", async () => {
    expect(await mine.adventure(theirAdventureId)).toBeUndefined();
    expect(await mine.levelRuns(theirAdventureId)).toEqual([]);
    const listed = await mine.adventures(undefined, 50);
    expect(listed.map((adventure) => adventure.playerId)).toEqual([mine.playerId]);
    expect(await mine.countActiveAdventures()).toBe(1);
  });

  it("locks only the player's own adventures", async () => {
    const locked = await mine.transaction((scope) => scope.lockAdventure(theirAdventureId));
    expect(locked).toBeUndefined();
  });

  it("writes only to the player's own adventures", async () => {
    expect(await mine.abandonAdventure(theirAdventureId)).toBe(false);
    const update = await mine.updateAdventure(theirAdventureId, {
      status: "completed",
      currentLevel: null,
      levelCount: 99,
      totalTicks: 1,
      totalXp: 1_000_000,
      completedAt: new Date(),
    });
    expect(update).toBeUndefined();
    const [stored] = await database.db.select().from(adventures).where(eq(adventures.id, theirAdventureId));
    expect(stored).toMatchObject({ status: "active", levelCount: 0, totalXp: 0 });
  });

  it("cannot file a level run under another player's adventure", async () => {
    await expect(mine.insertLevelRun({ ...levelRunFor(theirAdventureId), position: 2 })).rejects.toThrow();
    const runs = await database.db.select().from(levelRuns).where(eq(levelRuns.adventureId, theirAdventureId));
    expect(runs.map((run) => run.playerId)).toEqual([theirs.playerId]);
  });

  it("still serves the owner", async () => {
    expect((await theirs.adventure(theirAdventureId))?.id).toBe(theirAdventureId);
    expect(await theirs.levelRuns(theirAdventureId)).toHaveLength(1);
    expect(await theirs.abandonAdventure(theirAdventureId)).toBe(true);
    expect(await theirs.abandonAdventure(theirAdventureId)).toBe(false);
  });
});
