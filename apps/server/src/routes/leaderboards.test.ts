import {
  adventureLeaderboardResponseSchema,
  adventureResponseSchema,
  findAdventurePath,
  getLevel,
  LEVELS,
  levelLeaderboardResponseSchema,
  levelRunLogResponseSchema,
} from "@blockbro/contracts";
import { levelRuns } from "@blockbro/db";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RunVerifier } from "../runs/verifier.js";
import { createGuest, expectError, type Guest, levelRunUpload } from "../test/api.js";
import { createTestApp, type TestApp } from "../test/testApp.js";

async function startAdventure(app: FastifyInstance, guest: Guest): Promise<string> {
  const response = await app.inject({ method: "POST", url: "/v1/adventures", headers: { authorization: guest.authorization } });
  return adventureResponseSchema.parse(response.json()).adventure.id;
}

async function clearDawn(app: FastifyInstance, guest: Guest, ticks: number): Promise<number> {
  const adventureId = await startAdventure(app, guest);
  const response = await app.inject({
    method: "POST",
    url: `/v1/adventures/${adventureId}/level-runs`,
    headers: { authorization: guest.authorization },
    payload: levelRunUpload("dawn", 1, ticks),
  });
  return response.statusCode;
}

/** Plays the shortest path, each level at `ticks`. */
async function completeAdventure(app: FastifyInstance, guest: Guest, ticks: number): Promise<void> {
  const adventureId = await startAdventure(app, guest);
  for (const step of findAdventurePath(LEVELS) ?? []) {
    const response = await app.inject({
      method: "POST",
      url: `/v1/adventures/${adventureId}/level-runs`,
      headers: { authorization: guest.authorization },
      payload: levelRunUpload(step.level, step.exit, Math.max(ticks, Math.ceil((getLevel(step.level)?.target_ticks ?? 0) / 100))),
    });
    expect(response.statusCode, response.body).toBe(201);
  }
}

// Runs of 666 ticks are rejected by the test verifier, standing in for phase 7's replays.
const verifier: RunVerifier = {
  verify: (run) => Promise.resolve(run.claimedTicks === 666 ? { status: "rejected", reason: "replay did not clear" } : { status: "unverified" }),
};

describe("leaderboards", () => {
  let testApp: TestApp;
  let fast: Guest;
  let tied: Guest;
  let slow: Guest;
  let cheat: Guest;

  beforeAll(async () => {
    testApp = await createTestApp({ verifier });
    fast = await createGuest(testApp.app);
    tied = await createGuest(testApp.app);
    slow = await createGuest(testApp.app);
    cheat = await createGuest(testApp.app);
    // Each player's best counts once: fast's 700 beats their own 900.
    expect(await clearDawn(testApp.app, fast, 900)).toBe(201);
    expect(await clearDawn(testApp.app, fast, 700)).toBe(201);
    expect(await clearDawn(testApp.app, tied, 700)).toBe(201);
    expect(await clearDawn(testApp.app, slow, 1200)).toBe(201);
    expect(await clearDawn(testApp.app, cheat, 666)).toBe(422);
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("rank each player's best level run; ties share a place, the earlier listed first", async () => {
    const response = await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/dawn" });
    expect(response.statusCode).toBe(200);
    const board = levelLeaderboardResponseSchema.parse(response.json());
    expect(board.level).toBe("dawn");
    expect(board.total).toBe(3);
    expect(board.me).toBeNull();
    expect(board.entries.map((entry) => [entry.place, entry.player.id, entry.ticks])).toEqual([
      [1, fast.id, 700],
      [1, tied.id, 700],
      [3, slow.id, 1200],
    ]);
    expect(board.entries.every((entry) => entry.status === "unverified")).toBe(true);
  });

  it("leave rejected runs off", async () => {
    const response = await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/dawn", headers: { authorization: cheat.authorization } });
    const board = levelLeaderboardResponseSchema.parse(response.json());
    expect(board.entries.map((entry) => entry.player.id)).not.toContain(cheat.id);
    expect(board.me).toBeNull();
  });

  it("page, and show the signed-in player's entry wherever it is", async () => {
    const response = await testApp.app.inject({
      method: "GET",
      url: "/v1/leaderboards/levels/dawn?limit=1&offset=1",
      headers: { authorization: slow.authorization },
    });
    const board = levelLeaderboardResponseSchema.parse(response.json());
    expect(board.entries.map((entry) => entry.player.id)).toEqual([tied.id]);
    expect(board.total).toBe(3);
    expect(board.me).toMatchObject({ place: 3, ticks: 1200, player: { id: slow.id } });
  });

  it("refuse unknown levels, bad paging and bad tokens", async () => {
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/atlantis" }), 404, "not_found");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/Not-An-Id" }), 400, "bad_request");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/dawn?limit=1000" }), 400, "bad_request");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/dawn?limit=1.5" }), 400, "bad_request");
    expectError(
      await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/dawn", headers: { authorization: "Bearer nope" } }),
      401,
      "unauthorized",
    );
  });

  it("serve a listed level run's log to race as a ghost, but not a rejected one", async () => {
    const board = levelLeaderboardResponseSchema.parse((await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/levels/dawn" })).json());
    const best = board.entries[0];
    const response = await testApp.app.inject({ method: "GET", url: `/v1/level-runs/${best?.runId ?? ""}/log` });
    expect(response.statusCode, response.body).toBe(200);
    const body = levelRunLogResponseSchema.parse(response.json());
    expect(body.levelRun).toEqual({ id: best?.runId, levelId: "dawn", player: best?.player, ticks: 700, status: "unverified" });
    expect(body.log).toBe(levelRunUpload("dawn", 1, 700).log);

    const [rejected] = await testApp.db.select({ id: levelRuns.id }).from(levelRuns).where(eq(levelRuns.playerId, cheat.id));
    expectError(await testApp.app.inject({ method: "GET", url: `/v1/level-runs/${rejected?.id ?? ""}/log` }), 404, "not_found");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/level-runs/0b8a3e8e-5f8e-4c35-9d43-3b6f0b0f5a11/log" }), 404, "not_found");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/level-runs/not-a-run/log" }), 400, "bad_request");
  });

  it("rank completed adventure runs by total time, best per player", async () => {
    await completeAdventure(testApp.app, slow, 900);
    await completeAdventure(testApp.app, fast, 600);
    await completeAdventure(testApp.app, fast, 800);
    const response = await testApp.app.inject({ method: "GET", url: "/v1/leaderboards/adventure", headers: { authorization: fast.authorization } });
    expect(response.statusCode).toBe(200);
    const board = adventureLeaderboardResponseSchema.parse(response.json());
    expect(board.total).toBe(2);
    expect(board.entries.map((entry) => [entry.place, entry.player.id])).toEqual([
      [1, fast.id],
      [2, slow.id],
    ]);
    expect(board.me?.runId).toBe(board.entries[0]?.runId);
    expect(board.entries[0]?.status).toBe("unverified");
  });
});
