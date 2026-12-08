import {
  adventureResponseSchema,
  findAdventurePath,
  getAdventureLevel,
  LEVELS,
  listAdventuresResponseSchema,
  MAX_ACTIVE_ADVENTURES,
  playerResponseSchema,
  uploadLevelRunResponseSchema,
  xpForLevelRun,
} from "@blockbro/contracts";
import { levelRuns } from "@blockbro/db";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RunVerifier } from "../runs/verifier.js";
import { createGuest, expectError, type Guest, levelRunUpload, runLog } from "../test/api.js";
import { createTestApp, type TestApp } from "../test/testApp.js";

async function startAdventure(app: FastifyInstance, guest: Guest) {
  const response = await app.inject({ method: "POST", url: "/v1/adventures", headers: { authorization: guest.authorization } });
  expect(response.statusCode, response.body).toBe(201);
  return adventureResponseSchema.parse(response.json()).adventure;
}

function upload(app: FastifyInstance, guest: Guest, adventureId: string, payload: object) {
  return app.inject({ method: "POST", url: `/v1/adventures/${adventureId}/level-runs`, headers: { authorization: guest.authorization }, payload });
}

const DAWN = getAdventureLevel("dawn");

describe("adventure runs", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ runLogMaxBytes: 4096 });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("start at the level graph's start", async () => {
    const guest = await createGuest(testApp.app);
    const adventure = await startAdventure(testApp.app, guest);
    expect(adventure).toMatchObject({ status: "active", currentLevel: LEVELS.start, levelCount: 0, totalTicks: 0, levelRuns: [] });
  });

  it("allow three going at once", async () => {
    const guest = await createGuest(testApp.app);
    for (let count = 0; count < MAX_ACTIVE_ADVENTURES; count += 1) {
      await startAdventure(testApp.app, guest);
    }
    const fourth = await testApp.app.inject({ method: "POST", url: "/v1/adventures", headers: { authorization: guest.authorization } });
    expectError(fourth, 409, "conflict");
  });

  it("list newest first, by status", async () => {
    const guest = await createGuest(testApp.app);
    const first = await startAdventure(testApp.app, guest);
    const second = await startAdventure(testApp.app, guest);
    const abandoned = await testApp.app.inject({ method: "DELETE", url: `/v1/adventures/${first.id}`, headers: { authorization: guest.authorization } });
    expect(abandoned.statusCode).toBe(204);

    const all = await testApp.app.inject({ method: "GET", url: "/v1/adventures", headers: { authorization: guest.authorization } });
    expect(listAdventuresResponseSchema.parse(all.json()).adventures.map((adventure) => adventure.id)).toEqual([second.id, first.id]);
    const active = await testApp.app.inject({ method: "GET", url: "/v1/adventures?status=active", headers: { authorization: guest.authorization } });
    expect(listAdventuresResponseSchema.parse(active.json()).adventures.map((adventure) => adventure.id)).toEqual([second.id]);
    expectError(
      await testApp.app.inject({ method: "GET", url: "/v1/adventures?status=won", headers: { authorization: guest.authorization } }),
      400,
      "bad_request",
    );
  });

  it("abandon once, and only the player's own", async () => {
    const owner = await createGuest(testApp.app);
    const other = await createGuest(testApp.app);
    const adventure = await startAdventure(testApp.app, owner);
    const url = `/v1/adventures/${adventure.id}`;
    expectError(await testApp.app.inject({ method: "DELETE", url, headers: { authorization: other.authorization } }), 404, "not_found");
    expectError(await testApp.app.inject({ method: "GET", url, headers: { authorization: other.authorization } }), 404, "not_found");
    expect((await testApp.app.inject({ method: "DELETE", url, headers: { authorization: owner.authorization } })).statusCode).toBe(204);
    expectError(await testApp.app.inject({ method: "DELETE", url, headers: { authorization: owner.authorization } }), 409, "conflict");
    const fetched = await testApp.app.inject({ method: "GET", url, headers: { authorization: owner.authorization } });
    expect(adventureResponseSchema.parse(fetched.json()).adventure).toMatchObject({ status: "abandoned", currentLevel: null });
  });

  it("take a cleared level, follow its door and bank its XP in the run", async () => {
    const guest = await createGuest(testApp.app);
    const adventure = await startAdventure(testApp.app, guest);
    const response = await upload(testApp.app, guest, adventure.id, levelRunUpload("dawn", 2, 640));
    expect(response.statusCode, response.body).toBe(201);
    const body = uploadLevelRunResponseSchema.parse(response.json());
    const xp = DAWN === undefined ? -1 : xpForLevelRun(DAWN, 640);
    expect(body.levelRun).toMatchObject({ position: 1, level: "dawn", exit: 2, nextLevel: "origins", ticks: 640, xp, status: "unverified" });
    expect(body.adventure).toMatchObject({ status: "active", currentLevel: "origins", levelCount: 1, totalTicks: 640, totalXp: xp });
    expect(body.adventure.levelRuns).toEqual([body.levelRun]);

    const [stored] = await testApp.db.select().from(levelRuns).where(eq(levelRuns.id, body.levelRun.id));
    expect(stored).toMatchObject({ simVersion: 1, gameVersion: "0.1.0", levelHash: "fedcba9876543210", tuningHash: "0123456789abcdef" });
    expect(stored?.log).toBe(levelRunUpload("dawn", 2, 640).log);
  });

  it("refuse uploads that do not fit the run's state", async () => {
    const owner = await createGuest(testApp.app);
    const other = await createGuest(testApp.app);
    const adventure = await startAdventure(testApp.app, owner);
    expectError(await upload(testApp.app, owner, adventure.id, levelRunUpload("mirage", 1, 900)), 409, "conflict");
    expectError(await upload(testApp.app, other, adventure.id, levelRunUpload("dawn", 1, 640)), 404, "not_found");
    await testApp.app.inject({ method: "DELETE", url: `/v1/adventures/${adventure.id}`, headers: { authorization: owner.authorization } });
    expectError(await upload(testApp.app, owner, adventure.id, levelRunUpload("dawn", 1, 640)), 409, "conflict");
  });

  it("refuse uploads that break the contract or the log", async () => {
    const guest = await createGuest(testApp.app);
    const { id } = await startAdventure(testApp.app, guest);
    const good = levelRunUpload("dawn", 1, 640);
    const cases: [string, object, number, string][] = [
      ["ticks as a string", { ...good, ticks: "640" }, 400, "bad_request"],
      ["ticks with a decimal comma", { ...good, ticks: "12345,6" }, 400, "bad_request"],
      ["ticks as a float", { ...good, ticks: 640.5 }, 400, "bad_request"],
      ["no such door", { ...good, exit: 3 }, 400, "bad_request"],
      ["a door that leads nowhere", levelRunUpload("nexus", 3, 900), 400, "bad_request"],
      ["an unknown level", levelRunUpload("atlantis", 1, 900), 400, "bad_request"],
      ["a log of another level", { ...good, log: runLog({ level: "mirage", endTick: 640 }) }, 400, "bad_request"],
      ["a log that did not clear", { ...good, log: runLog({ level: "dawn", endTick: 640, result: "quit" }) }, 400, "bad_request"],
      ["a time longer than the log", { ...good, ticks: 641 }, 400, "bad_request"],
      ["an impossibly fast time", levelRunUpload("dawn", 1, 5), 400, "bad_request"],
      ["a log that is not NDJSON", { ...good, log: "hello" }, 400, "bad_request"],
      ["a log over the cap", { ...good, log: `${good.log}${" ".repeat(4096)}` }, 413, "payload_too_large"],
    ];
    for (const [, payload, status, code] of cases) {
      const response = await upload(testApp.app, guest, id, payload);
      expect(response.statusCode, `${JSON.stringify(payload).slice(0, 80)}: ${response.body}`).toBe(status);
      expect(response.json()).toMatchObject({ error: { code } });
    }
    const after = await testApp.app.inject({ method: "GET", url: `/v1/adventures/${id}`, headers: { authorization: guest.authorization } });
    expect(adventureResponseSchema.parse(after.json()).adventure).toMatchObject({ currentLevel: "dawn", levelCount: 0, levelRuns: [] });
  });

  it("end at the end, bank the XP on the player and refuse more uploads", async () => {
    const guest = await createGuest(testApp.app);
    const { id } = await startAdventure(testApp.app, guest);
    const path = findAdventurePath(LEVELS) ?? [];
    let expectedXp = 0;
    let expectedTicks = 0;
    for (const step of path) {
      const level = getAdventureLevel(step.level);
      const ticks = level?.target_ticks ?? 600;
      expectedXp += level === undefined ? 0 : xpForLevelRun(level, ticks);
      expectedTicks += ticks;
      const response = await upload(testApp.app, guest, id, levelRunUpload(step.level, step.exit, ticks));
      expect(response.statusCode, response.body).toBe(201);
    }
    const done = await testApp.app.inject({ method: "GET", url: `/v1/adventures/${id}`, headers: { authorization: guest.authorization } });
    const adventure = adventureResponseSchema.parse(done.json()).adventure;
    expect(adventure).toMatchObject({ status: "completed", currentLevel: null, levelCount: path.length, totalTicks: expectedTicks, totalXp: expectedXp });
    expect(adventure.completedAt).not.toBeNull();
    expectError(await upload(testApp.app, guest, id, levelRunUpload("dawn", 1, 640)), 409, "conflict");

    const me = await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: guest.authorization } });
    const { player } = playerResponseSchema.parse(me.json());
    expect(player.xp).toBe(expectedXp);
    expect(player.stats).toMatchObject({
      adventuresStarted: 1,
      adventuresCompleted: 1,
      bestAdventureTicks: expectedTicks,
      totalAdventureTicks: expectedTicks,
      lastAdventureXp: expectedXp,
      levelRunsUploaded: path.length,
      levelsCleared: path.length,
    });
  });
});

describe("the verifier seam", () => {
  it("keeps a rejected run with its reason, leaves the adventure where it was and answers 422", async () => {
    const verifier: RunVerifier = {
      verify: (run) => Promise.resolve(run.claimedTicks < 700 ? { status: "rejected", reason: "replay ended at tick 812" } : { status: "verified" }),
    };
    const testApp = await createTestApp({ verifier });
    try {
      const guest = await createGuest(testApp.app);
      const { id } = await startAdventure(testApp.app, guest);
      const rejected = await upload(testApp.app, guest, id, levelRunUpload("dawn", 1, 640));
      expect(expectError(rejected, 422, "run_rejected")).toContain("replay ended at tick 812");
      const [stored] = await testApp.db.select().from(levelRuns).where(eq(levelRuns.adventureId, id));
      expect(stored).toMatchObject({ status: "rejected", rejectionReason: "replay ended at tick 812", xp: 0, position: 1 });

      const verified = await upload(testApp.app, guest, id, levelRunUpload("dawn", 1, 812));
      expect(verified.statusCode, verified.body).toBe(201);
      const body = uploadLevelRunResponseSchema.parse(verified.json());
      expect(body.levelRun).toMatchObject({ status: "verified", position: 2 });
      expect(body.adventure).toMatchObject({ currentLevel: "mirage", levelCount: 1, totalTicks: 812 });
      expect(body.adventure.levelRuns.map((run) => run.status)).toEqual(["rejected", "verified"]);
    } finally {
      await testApp.close();
    }
  });
});

describe("a run the verifier could not judge", () => {
  it("is stored unverified and still advances the adventure", async () => {
    const verifier: RunVerifier = {
      verify: () => Promise.resolve({ status: "unverified", reason: "the verifier failed: timed out" }),
    };
    const testApp = await createTestApp({ verifier });
    try {
      const guest = await createGuest(testApp.app);
      const { id } = await startAdventure(testApp.app, guest);
      const response = await upload(testApp.app, guest, id, levelRunUpload("dawn", 1, 812));
      expect(response.statusCode, response.body).toBe(201);
      const body = uploadLevelRunResponseSchema.parse(response.json());
      expect(body.levelRun).toMatchObject({ status: "unverified" });
      expect(body.adventure).toMatchObject({ currentLevel: "mirage", levelCount: 1 });
      const [stored] = await testApp.db.select().from(levelRuns).where(eq(levelRuns.adventureId, id));
      expect(stored).toMatchObject({ status: "unverified", rejectionReason: null });
    } finally {
      await testApp.close();
    }
  });
});
