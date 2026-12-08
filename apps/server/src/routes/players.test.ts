import {
  createPlayerResponseSchema,
  playerResponseSchema,
  publicPlayerResponseSchema,
  recoverPlayerResponseSchema,
  recoveryCodeResponseSchema,
} from "@blockbro/contracts";
import { players } from "@blockbro/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGuest, expectError, testAddress } from "../test/api.js";
import { createTestApp, type TestApp } from "../test/testApp.js";

describe("players", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("creates a guest with a token and a recovery code, storing only their hashes", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/v1/players", remoteAddress: testAddress() });
    expect(response.statusCode).toBe(201);
    const body = createPlayerResponseSchema.parse(response.json());
    expect(body.player).toMatchObject({ xp: 0, level: 1, levelStartXp: 0, levelEndXp: 1500, hasRecoveryCode: true, steamLinked: false });
    expect(body.player.stats).toEqual({
      adventuresStarted: 0,
      adventuresCompleted: 0,
      bestAdventureTicks: null,
      totalAdventureTicks: 0,
      lastAdventureXp: null,
      levelRunsUploaded: 0,
      levelsCleared: 0,
    });
    const [row] = await testApp.db.select().from(players).where(eq(players.id, body.player.id));
    expect(row?.recoveryCodeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row?.recoveryCodeHash).not.toContain(body.recoveryCode.replaceAll("-", ""));

    const me = await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: `Bearer ${body.token}` } });
    expect(playerResponseSchema.parse(me.json()).player.id).toBe(body.player.id);
  });

  it("needs a token for the player's own profile", async () => {
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/players/me" }), 401, "unauthorized");
  });

  it("renames the player with the display name rules", async () => {
    const guest = await createGuest(testApp.app);
    const headers = { authorization: guest.authorization };
    const renamed = await testApp.app.inject({ method: "PATCH", url: "/v1/players/me", headers, payload: { displayName: "  Block   Runner " } });
    expect(renamed.statusCode).toBe(200);
    expect(playerResponseSchema.parse(renamed.json()).player.displayName).toBe("Block Runner");
    expectError(await testApp.app.inject({ method: "PATCH", url: "/v1/players/me", headers, payload: { displayName: "ab" } }), 400, "bad_request");
    expectError(await testApp.app.inject({ method: "PATCH", url: "/v1/players/me", headers, payload: { displayName: "Admin Bro" } }), 400, "bad_request");
    expectError(
      await testApp.app.inject({ method: "PATCH", url: "/v1/players/me", headers, payload: { displayName: "Fine Name", xp: 1 } }),
      400,
      "bad_request",
    );
  });

  it("recovers an account on another device from its code, however it is typed", async () => {
    const guest = await createGuest(testApp.app);
    const typed = guest.recoveryCode.replaceAll("-", " ").toLowerCase();
    const response = await testApp.app.inject({ method: "POST", url: "/v1/players/recover", payload: { recoveryCode: typed }, remoteAddress: testAddress() });
    expect(response.statusCode).toBe(200);
    const body = recoverPlayerResponseSchema.parse(response.json());
    expect(body.player.id).toBe(guest.id);
    expect(body.token).not.toBe(guest.token);
    // Both devices stay signed in.
    for (const token of [guest.token, body.token]) {
      const me = await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: `Bearer ${token}` } });
      expect(me.statusCode).toBe(200);
    }
  });

  it("refuses an unknown or malformed recovery code", async () => {
    const unknown = await testApp.app.inject({
      method: "POST",
      url: "/v1/players/recover",
      payload: { recoveryCode: "00000-00000-00000-00000" },
      remoteAddress: testAddress(),
    });
    expectError(unknown, 401, "unauthorized");
    const malformed = await testApp.app.inject({ method: "POST", url: "/v1/players/recover", payload: { recoveryCode: "nope" }, remoteAddress: testAddress() });
    expectError(malformed, 400, "bad_request");
  });

  it("replaces the recovery code; the old one stops working", async () => {
    const guest = await createGuest(testApp.app);
    const response = await testApp.app.inject({ method: "POST", url: "/v1/players/me/recovery-code", headers: { authorization: guest.authorization } });
    expect(response.statusCode).toBe(200);
    const { recoveryCode } = recoveryCodeResponseSchema.parse(response.json());
    expect(recoveryCode).not.toBe(guest.recoveryCode);
    const old = await testApp.app.inject({ method: "POST", url: "/v1/players/recover", payload: { recoveryCode: guest.recoveryCode }, remoteAddress: testAddress() });
    expectError(old, 401, "unauthorized");
    const fresh = await testApp.app.inject({ method: "POST", url: "/v1/players/recover", payload: { recoveryCode }, remoteAddress: testAddress() });
    expect(fresh.statusCode).toBe(200);
  });

  it("shows anyone a public profile without account details", async () => {
    const guest = await createGuest(testApp.app);
    const response = await testApp.app.inject({ method: "GET", url: `/v1/players/${guest.id}` });
    expect(response.statusCode).toBe(200);
    const body = publicPlayerResponseSchema.parse(response.json());
    expect(body.player.id).toBe(guest.id);
    expect(response.json()).not.toHaveProperty("player.hasRecoveryCode");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/players/00000000-0000-4000-8000-000000000000" }), 404, "not_found");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/players/42" }), 400, "bad_request");
  });

  it("erases the player and signs out every device", async () => {
    const guest = await createGuest(testApp.app);
    const deleted = await testApp.app.inject({ method: "DELETE", url: "/v1/players/me", headers: { authorization: guest.authorization } });
    expect(deleted.statusCode).toBe(204);
    expect(deleted.body).toBe("");
    expectError(await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: guest.authorization } }), 401, "unauthorized");
    expectError(await testApp.app.inject({ method: "GET", url: `/v1/players/${guest.id}` }), 404, "not_found");
  });
});
