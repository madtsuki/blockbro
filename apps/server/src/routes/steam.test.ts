import { steamLoginResponseSchema } from "@blockbro/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expectError, testAddress } from "../test/api.js";
import { listen } from "../test/listen.js";
import { createTestApp, type TestApp } from "../test/testApp.js";

const STEAM_ID = "76561198000000001";

describe("POST /v1/auth/steam", () => {
  it("does not exist without a Steam Web API key", async () => {
    const testApp = await createTestApp();
    try {
      const response = await testApp.app.inject({ method: "POST", url: "/v1/auth/steam", payload: { ticket: "abcd" } });
      expectError(response, 404, "not_found");
    } finally {
      await testApp.close();
    }
  });

  describe("with a key", () => {
    let testApp: TestApp;
    let steam: { url: string; close: () => Promise<void> };

    beforeAll(async () => {
      // A stand-in for ISteamUserAuth/AuthenticateUserTicket: ticket "0k" is good, "dead" refused,
      // "500" is Steam having a bad day.
      steam = await listen((request, response) => {
        const ticket = new URL(request.url ?? "", "http://localhost").searchParams.get("ticket");
        if (ticket === "500") {
          response.statusCode = 500;
          response.end("busy");
          return;
        }
        response.setHeader("content-type", "application/json");
        response.end(
          ticket === "0abc"
            ? JSON.stringify({ response: { params: { result: "OK", steamid: STEAM_ID } } })
            : JSON.stringify({ response: { error: { errorcode: 101, errordesc: "Invalid ticket" } } }),
        );
      });
      testApp = await createTestApp({ steam: { webApiKey: "test-key", appId: 480, apiBaseUrl: steam.url } });
    });

    afterAll(async () => {
      await testApp.close();
      await steam.close();
    });

    async function signIn(ticket: string) {
      return testApp.app.inject({ method: "POST", url: "/v1/auth/steam", payload: { ticket }, remoteAddress: testAddress() });
    }

    it("signs in the Steam account's player, creating it the first time", async () => {
      const first = await signIn("0abc");
      expect(first.statusCode, first.body).toBe(200);
      const created = steamLoginResponseSchema.parse(first.json());
      expect(created.player).toMatchObject({ steamLinked: true, hasRecoveryCode: false });

      const second = steamLoginResponseSchema.parse((await signIn("0abc")).json());
      expect(second.player.id).toBe(created.player.id);
      expect(second.token).not.toBe(created.token);
      const me = await testApp.app.inject({ method: "GET", url: "/v1/players/me", headers: { authorization: `Bearer ${second.token}` } });
      expect(me.statusCode).toBe(200);
    });

    it("answers 401 when Steam refuses the ticket and 502 when Steam cannot be asked", async () => {
      expectError(await signIn("dead"), 401, "unauthorized");
      expectError(await signIn("500"), 502, "internal");
      expectError(await signIn("not hex"), 400, "bad_request");
    });
  });
});
