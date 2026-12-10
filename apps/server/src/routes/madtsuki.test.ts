import { madtsukiDeviceResponseSchema, madtsukiPollResponseSchema, type MadtsukiPollResponse } from "@blockbro/contracts";
import { madtsukiDeviceRequests, players } from "@blockbro/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashSecret } from "../auth/tokens.js";
import { createGuest, expectError, testAddress } from "../test/api.js";
import { startFakeMadtsuki, TEST_CLIENT_ID, TEST_CLIENT_SECRET, type FakeMadtsuki } from "../test/madtsuki.js";
import { createTestApp, type TestApp } from "../test/testApp.js";

describe("sign-in with madtsuki", () => {
  it("does not exist unless the server has a madtsuki client", async () => {
    const testApp = await createTestApp();
    try {
      expectError(await testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki/device" }), 404, "not_found");
      const poll = await testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki/device/poll", payload: { requestId: "a".repeat(43) } });
      expectError(poll, 404, "not_found");
      const health = await testApp.app.inject({ method: "GET", url: "/health" });
      expect(health.json()).toMatchObject({ signIn: { madtsuki: false } });
    } finally {
      await testApp.close();
    }
  });

  describe("when configured", () => {
    let testApp: TestApp;
    let madtsuki: FakeMadtsuki;

    beforeAll(async () => {
      madtsuki = await startFakeMadtsuki();
      testApp = await createTestApp({ madtsuki: madtsuki.options });
    });

    afterAll(async () => {
      await testApp.close();
      await madtsuki.close();
    });

    beforeEach(() => {
      madtsuki.requests.length = 0;
      madtsuki.device.answer = undefined;
    });

    /** Starts a device sign-in, linking when `authorization` is given. */
    async function start(authorization?: string) {
      const response = await testApp.app.inject({
        method: "POST",
        url: "/v1/auth/madtsuki/device",
        ...(authorization === undefined ? {} : { headers: { authorization } }),
        remoteAddress: testAddress(),
      });
      expect(response.statusCode, response.body).toBe(200);
      const body = madtsukiDeviceResponseSchema.parse(response.json());
      const asked = madtsuki.requests.find((request) => request.path === "/api/auth/device/code");
      return { ...body, deviceCode: `device-${body.userCode.replace("CODE-", "")}`, asked, raw: response.body };
    }

    async function pollResponse(requestId: string, authorization?: string) {
      return testApp.app.inject({
        method: "POST",
        url: "/v1/auth/madtsuki/device/poll",
        payload: { requestId },
        ...(authorization === undefined ? {} : { headers: { authorization } }),
        remoteAddress: testAddress(),
      });
    }

    async function poll(requestId: string, authorization?: string): Promise<MadtsukiPollResponse> {
      const response = await pollResponse(requestId, authorization);
      expect(response.statusCode, response.body).toBe(200);
      return madtsukiPollResponseSchema.parse(response.json());
    }

    async function storedRequests() {
      return testApp.db.select().from(madtsukiDeviceRequests);
    }

    it("advertises madtsuki sign-in in the health check", async () => {
      const health = await testApp.app.inject({ method: "GET", url: "/health" });
      expect(health.json()).toEqual({ status: "ok", signIn: { steam: false, madtsuki: true } });
    });

    it("asks madtsuki.com for a code as BlockBro's client and keeps the device code to itself", async () => {
      const started = await start();
      expect(madtsukiDeviceResponseSchema.parse(JSON.parse(started.raw))).toEqual({
        userCode: started.userCode,
        verificationUri: "https://madtsuki.test/device",
        verificationUriComplete: `https://madtsuki.test/device?user_code=${started.userCode}`,
        interval: 0,
        expiresIn: 1800,
        requestId: started.requestId,
      });
      expect(started.userCode).toMatch(/^CODE-\d+$/);
      expect(started.raw).not.toContain(started.deviceCode);
      expect(started.asked?.form).toEqual({ scope: "openid profile", resource: "https://blockbro.madtsuki.com" });
      const basic = `Basic ${Buffer.from(`${TEST_CLIENT_ID}:${TEST_CLIENT_SECRET}`).toString("base64")}`;
      expect(started.asked?.authorization).toBe(basic);

      const [row] = (await storedRequests()).filter((stored) => stored.deviceCode === started.deviceCode);
      expect(row?.requestHash).toBe(hashSecret(started.requestId));
      expect(row?.playerId).toBeNull();
    });

    it("polls until the player approves, then signs in a player named after the account", async () => {
      const started = await start();
      expect(await poll(started.requestId)).toEqual({ status: "pending", interval: 0 });
      const polled = madtsuki.requests.find((request) => request.path === "/api/auth/oauth2/token");
      expect(polled?.form).toEqual({ grant_type: "urn:ietf:params:oauth:grant-type:device_code", device_code: started.deviceCode });
      expect(polled?.authorization).toMatch(/^Basic /);

      await madtsuki.approve(started.deviceCode, { sub: "new-user", name: "  José Ñandú! " });
      const done = await poll(started.requestId);
      if (done.status !== "signed_in") throw new Error(`expected signed_in, got ${done.status}`);
      expect(done.player).toMatchObject({ displayName: "Jose Nandu", madtsukiLinked: true, steamLinked: false, hasRecoveryCode: false });
      const me = await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: `Bearer ${done.token}` } });
      expect(me.statusCode).toBe(200);

      expect((await storedRequests()).some((row) => row.deviceCode === started.deviceCode), "forgotten once used").toBe(false);
      expectError(await pollResponse(started.requestId), 404, "not_found");

      const again = await start();
      await madtsuki.approve(again.deviceCode, { sub: "new-user", name: "Renamed" });
      const second = await poll(again.requestId);
      if (second.status !== "signed_in") throw new Error(`expected signed_in, got ${second.status}`);
      expect(second.player.id).toBe(done.player.id);
      expect(second.player.displayName).toBe("Jose Nandu");
      expect(second.token).not.toBe(done.token);
    });

    it("generates a name when the madtsuki name cannot be used", async () => {
      const started = await start();
      await madtsuki.approve(started.deviceCode, { sub: "odd-name", name: "✨" });
      const done = await poll(started.requestId);
      if (done.status !== "signed_in") throw new Error(`expected signed_in, got ${done.status}`);
      expect(done.player.displayName).toMatch(/^[A-Za-z]+\d{3,4}$/);
    });

    it("passes on slow_down, declines and expiry, and forgets a request that ended", async () => {
      const slow = await start();
      madtsuki.tokens.set(slow.deviceCode, [{ status: 400, body: { error: "slow_down" } }]);
      expect(await poll(slow.requestId)).toEqual({ status: "slow_down", interval: 5 });
      expect(await poll(slow.requestId), "too soon: madtsuki.com is not asked").toEqual({ status: "slow_down", interval: 10 });
      expect(madtsuki.requests.filter((request) => request.form.device_code === slow.deviceCode)).toHaveLength(1);

      const declined = await start();
      madtsuki.tokens.set(declined.deviceCode, [{ status: 400, body: { error: "access_denied" } }]);
      expect(await poll(declined.requestId)).toEqual({ status: "denied" });
      expectError(await pollResponse(declined.requestId), 404, "not_found");

      for (const error of ["expired_token", "invalid_grant"]) {
        const expired = await start();
        madtsuki.tokens.set(expired.deviceCode, [{ status: 400, body: { error } }]);
        expect(await poll(expired.requestId), error).toEqual({ status: "expired" });
        expectError(await pollResponse(expired.requestId), 404, "not_found");
      }
    });

    it("answers expired without asking madtsuki.com once the code has run out", async () => {
      const started = await start();
      await testApp.db
        .update(madtsukiDeviceRequests)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(madtsukiDeviceRequests.requestHash, hashSecret(started.requestId)));
      expect(await poll(started.requestId)).toEqual({ status: "expired" });
      expect(madtsuki.requests.some((request) => request.path === "/api/auth/oauth2/token")).toBe(false);
    });

    it("answers 502 when madtsuki.com refuses BlockBro's client or is down, and keeps the request", async () => {
      madtsuki.device.answer = { status: 401, body: { error: "invalid_client" } };
      expectError(await testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki/device", remoteAddress: testAddress() }), 502, "internal");
      madtsuki.device.answer = { status: 200, body: { user_code: "no device code" } };
      expectError(await testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki/device", remoteAddress: testAddress() }), 502, "internal");
      madtsuki.device.answer = undefined;

      const started = await start();
      madtsuki.tokens.set(started.deviceCode, [{ status: 500, body: { error: "server_error" } }]);
      expectError(await pollResponse(started.requestId), 502, "internal");
      expect((await storedRequests()).some((row) => row.deviceCode === started.deviceCode)).toBe(true);
    });

    it("answers 502 for a token that fails the check, since BlockBro's settings do not match madtsuki's", async () => {
      const started = await start();
      await madtsuki.approve(started.deviceCode, { audience: "https://kensai.madtsuki.com" });
      expectError(await pollResponse(started.requestId), 502, "internal");
      const other = await start();
      await madtsuki.approve(other.deviceCode, { azp: "another-client" });
      expectError(await pollResponse(other.requestId), 502, "internal");
    });

    it("refuses a malformed or unknown request id", async () => {
      expectError(await pollResponse("short"), 400, "bad_request");
      expectError(await pollResponse("b".repeat(43)), 404, "not_found");
    });

    it("links a madtsuki account to a guest, who then signs in with it", async () => {
      const guest = await createGuest(testApp.app);
      const started = await start(guest.authorization);
      const [row] = (await storedRequests()).filter((stored) => stored.deviceCode === started.deviceCode);
      expect(row?.playerId).toBe(guest.id);

      expectError(await pollResponse(started.requestId), 404, "not_found");
      const stranger = await createGuest(testApp.app);
      expectError(await pollResponse(started.requestId, stranger.authorization), 404, "not_found");

      expect(await poll(started.requestId, guest.authorization)).toEqual({ status: "pending", interval: 0 });
      await madtsuki.approve(started.deviceCode, { sub: "linked-user" });
      const linked = await poll(started.requestId, guest.authorization);
      if (linked.status !== "linked") throw new Error(`expected linked, got ${linked.status}`);
      expect(linked.player).toMatchObject({ id: guest.id, madtsukiLinked: true, hasRecoveryCode: true });

      const signIn = await start();
      await madtsuki.approve(signIn.deviceCode, { sub: "linked-user" });
      const signedIn = await poll(signIn.requestId);
      if (signedIn.status !== "signed_in") throw new Error(`expected signed_in, got ${signedIn.status}`);
      expect(signedIn.player.id).toBe(guest.id);
    });

    it("answers 409 rather than merging two players", async () => {
      async function link(authorization: string, sub: string) {
        const started = await start(authorization);
        await madtsuki.approve(started.deviceCode, { sub });
        return pollResponse(started.requestId, authorization);
      }
      const owner = await createGuest(testApp.app);
      expect((await link(owner.authorization, "taken-user")).statusCode).toBe(200);

      const other = await createGuest(testApp.app);
      expectError(await link(other.authorization, "taken-user"), 409, "conflict");
      expectError(await link(owner.authorization, "second-user"), 409, "conflict");

      const rows = await testApp.db.select().from(players).where(eq(players.id, other.id));
      expect(rows[0]?.madtsukiUserId).toBeNull();
    });

    it("answers 401 for a bad bearer token", async () => {
      expectError(await testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki/device", headers: { authorization: "Bearer nope" } }), 401, "unauthorized");
    });

    it("forgets a linking request when its player is deleted", async () => {
      const guest = await createGuest(testApp.app);
      const started = await start(guest.authorization);
      const deleted = await testApp.app.inject({ method: "DELETE", url: "/v1/players/me", headers: { authorization: guest.authorization } });
      expect(deleted.statusCode).toBe(204);
      expect((await storedRequests()).some((row) => row.deviceCode === started.deviceCode)).toBe(false);
    });
  });
});
