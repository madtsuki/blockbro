import { madtsukiLoginResponseSchema, playerResponseSchema } from "@blockbro/contracts";
import { players } from "@blockbro/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGuest, expectError, testAddress } from "../test/api.js";
import { createTestIssuer, type TestIssuer } from "../test/madtsuki.js";
import { createTestApp, type TestApp } from "../test/testApp.js";

describe("sign-in with madtsuki", () => {
  it("does not exist unless the server is configured for madtsuki", async () => {
    const testApp = await createTestApp();
    try {
      const login = await testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki", payload: { accessToken: "a.b.c" } });
      expectError(login, 404, "not_found");
      const link = await testApp.app.inject({ method: "POST", url: "/v1/players/me/madtsuki", payload: { accessToken: "a.b.c" } });
      expectError(link, 404, "not_found");
    } finally {
      await testApp.close();
    }
  });

  describe("when configured", () => {
    let testApp: TestApp;
    let issuer: TestIssuer;

    beforeAll(async () => {
      issuer = await createTestIssuer();
      testApp = await createTestApp({ madtsuki: issuer.options });
    });

    afterAll(async () => {
      await testApp.close();
    });

    async function signIn(accessToken: string) {
      return testApp.app.inject({ method: "POST", url: "/v1/auth/madtsuki", payload: { accessToken }, remoteAddress: testAddress() });
    }

    async function link(authorization: string, accessToken: string) {
      return testApp.app.inject({
        method: "POST",
        url: "/v1/players/me/madtsuki",
        headers: { authorization },
        payload: { accessToken },
        remoteAddress: testAddress(),
      });
    }

    it("creates a player named after the madtsuki account the first time, then signs it in", async () => {
      const first = await signIn(await issuer.accessToken({ sub: "new-user", name: "  José Ñandú! " }));
      expect(first.statusCode, first.body).toBe(200);
      const created = madtsukiLoginResponseSchema.parse(first.json());
      expect(created.player).toMatchObject({ displayName: "Jose Nandu", madtsukiLinked: true, steamLinked: false, hasRecoveryCode: false });

      const again = madtsukiLoginResponseSchema.parse((await signIn(await issuer.accessToken({ sub: "new-user", name: "Renamed" }))).json());
      expect(again.player.id).toBe(created.player.id);
      expect(again.player.displayName).toBe("Jose Nandu");
      expect(again.token).not.toBe(created.token);
      const me = await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: `Bearer ${again.token}` } });
      expect(me.statusCode).toBe(200);
    });

    it("generates a name when the madtsuki name cannot be used", async () => {
      const body = madtsukiLoginResponseSchema.parse((await signIn(await issuer.accessToken({ sub: "odd-name", name: "✨" }))).json());
      expect(body.player.displayName).toMatch(/^[A-Za-z]+\d{3,4}$/);
    });

    it("answers 401 for a token madtsuki did not issue for BlockBro, and 400 for a malformed one", async () => {
      expectError(await signIn(await issuer.accessToken({ audience: "https://kensai.madtsuki.com" })), 401, "unauthorized");
      expectError(await signIn(await issuer.accessToken({ typ: "JWT" })), 401, "unauthorized");
      expectError(await signIn(await issuer.accessToken({ expiresIn: -120 })), 401, "unauthorized");
      expectError(await signIn(await (await createTestIssuer()).accessToken()), 401, "unauthorized");
      expectError(await signIn("not a jwt"), 400, "bad_request");
    });

    it("links a madtsuki account to a guest, who then signs in with it", async () => {
      const guest = await createGuest(testApp.app);
      const token = await issuer.accessToken({ sub: "linked-user" });
      const linked = await link(guest.authorization, token);
      expect(linked.statusCode, linked.body).toBe(200);
      const body = playerResponseSchema.parse(linked.json());
      expect(body.player).toMatchObject({ id: guest.id, madtsukiLinked: true, hasRecoveryCode: true });

      expect((await link(guest.authorization, token)).statusCode, "linking again is fine").toBe(200);
      const signedIn = madtsukiLoginResponseSchema.parse((await signIn(token)).json());
      expect(signedIn.player.id).toBe(guest.id);
    });

    it("answers 409 rather than merging two players", async () => {
      const owner = await createGuest(testApp.app);
      expect((await link(owner.authorization, await issuer.accessToken({ sub: "taken-user" }))).statusCode).toBe(200);

      const other = await createGuest(testApp.app);
      expectError(await link(other.authorization, await issuer.accessToken({ sub: "taken-user" })), 409, "conflict");
      expectError(await link(owner.authorization, await issuer.accessToken({ sub: "second-user" })), 409, "conflict");

      const rows = await testApp.db.select().from(players).where(eq(players.id, other.id));
      expect(rows[0]?.madtsukiUserId).toBeNull();
    });

    it("needs a signed-in player and a valid token to link", async () => {
      const guest = await createGuest(testApp.app);
      expectError(await link("Bearer nope", await issuer.accessToken()), 401, "unauthorized");
      expectError(await link(guest.authorization, await issuer.accessToken({ audience: "https://other.test" })), 401, "unauthorized");
    });
  });
});
