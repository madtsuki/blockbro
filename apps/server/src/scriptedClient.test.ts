import {
  adventureLeaderboardResponseSchema,
  adventureResponseSchema,
  createPlayerResponseSchema,
  findAdventurePath,
  getAdventureLevel,
  healthResponseSchema,
  LEVEL_END,
  LEVELS,
  levelLeaderboardResponseSchema,
  listAdventuresResponseSchema,
  playerResponseSchema,
  publicPlayerResponseSchema,
  uploadLevelRunResponseSchema,
  xpForLevelRun,
} from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { playerLevelForXp } from "./domain/playerLevel.js";
import { ApiClient } from "./test/apiClient.js";
import { runLog } from "./test/api.js";
import { createTestApp } from "./test/testApp.js";

// docs/MIGRATION.md phase 4, done when "a scripted client completes an adventure run through the
// API": a guest signs up, starts an adventure run, uploads a cleared level run for each door on a
// path from the start to the end, and finds the run on the leaderboards and in their profile.
// Only HTTP and the contracts, as the game will use them.
describe("a scripted client", () => {
  it("completes an adventure run through the API", async () => {
    const testApp = await createTestApp();
    try {
      const client = new ApiClient(testApp.app);
      expect(await client.call("health", healthResponseSchema)).toEqual({ status: "ok", signIn: { steam: false, madtsuki: false } });

      const signUp = await client.call("createPlayer", createPlayerResponseSchema);
      client.signIn(signUp.token);
      const playerId = signUp.player.id;

      const { adventure } = await client.call("startAdventure", adventureResponseSchema);
      expect(adventure.currentLevel).toBe(LEVELS.start);

      const path = findAdventurePath(LEVELS);
      expect(path, "the level graph has a path to the end").toBeDefined();
      let totalTicks = 0;
      let totalXp = 0;
      for (const [index, step] of (path ?? []).entries()) {
        const level = getAdventureLevel(step.level);
        if (level === undefined) {
          throw new Error(`${step.level} is not an adventure level`);
        }
        // A little slower than the target, so XP is earned by the formula, not the floor.
        const ticks = level.target_ticks + 30;
        totalTicks += ticks;
        totalXp += xpForLevelRun(level, ticks);
        const uploaded = await client.call("uploadLevelRun", uploadLevelRunResponseSchema, {
          params: { adventureId: adventure.id },
          body: { level: step.level, exit: step.exit, ticks, log: runLog({ level: step.level, endTick: ticks }) },
        });
        expect(uploaded.levelRun).toMatchObject({ position: index + 1, level: step.level, exit: step.exit, status: "unverified" });
        const leadsTo = level.exits[step.exit - 1];
        expect(uploaded.adventure.currentLevel).toBe(leadsTo === LEVEL_END ? null : leadsTo);
      }

      const finished = await client.call("getAdventure", adventureResponseSchema, { params: { adventureId: adventure.id } });
      expect(finished.adventure).toMatchObject({ status: "completed", levelCount: path?.length, totalTicks, totalXp });
      const { adventures } = await client.call("listAdventures", listAdventuresResponseSchema, { query: { status: "completed" } });
      expect(adventures.map((summary) => summary.id)).toEqual([adventure.id]);

      const overall = await client.call("adventureLeaderboard", adventureLeaderboardResponseSchema);
      expect(overall.me).toMatchObject({ place: 1, ticks: totalTicks, runId: adventure.id, player: { id: playerId } });
      const firstLevel = await client.call("levelLeaderboard", levelLeaderboardResponseSchema, { params: { levelId: LEVELS.start } });
      expect(firstLevel.me?.player.id).toBe(playerId);

      const { player } = await client.call("getMe", playerResponseSchema);
      expect(player).toMatchObject({ xp: totalXp, ...playerLevelForXp(totalXp) });
      expect(player.stats).toMatchObject({ adventuresCompleted: 1, bestAdventureTicks: totalTicks, lastAdventureXp: totalXp });
      const profile = await client.call("getPlayer", publicPlayerResponseSchema, { params: { playerId } });
      expect(profile.player.xp).toBe(totalXp);

      await client.callEmpty("deleteMe");
      client.signOut();
      const afterwards = await client.call("adventureLeaderboard", adventureLeaderboardResponseSchema);
      expect(afterwards.total).toBe(0);
    } finally {
      await testApp.close();
    }
  });
});
