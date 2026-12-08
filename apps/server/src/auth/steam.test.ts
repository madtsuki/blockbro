import { describe, expect, it } from "vitest";
import { listen } from "../test/listen.js";
import { authenticateTicket, parseSteamAuthBody, SteamTicketError } from "./steam.js";

// Ported from the Unity-era API's src/auth/steam.test.ts.

describe("parseSteamAuthBody", () => {
  it("returns the steam id from a successful ticket response", () => {
    const steamId = parseSteamAuthBody(`{"response":{"params":{"result":"OK","steamid":"76561198000000000"}}}`);
    expect(steamId).toBe("76561198000000000");
  });

  it("rejects a steam error payload", () => {
    expect(() => parseSteamAuthBody(`{"response":{"error":{"errorcode":101,"errordesc":"Invalid ticket"}}}`)).toThrow(/101/);
    expect(() => parseSteamAuthBody(`{"response":{"error":{"errorcode":101,"errordesc":"Invalid ticket"}}}`)).toThrow(SteamTicketError);
  });

  it("rejects publisher-banned accounts and bodies of the wrong shape", () => {
    expect(() =>
      parseSteamAuthBody(`{"response":{"params":{"result":"OK","steamid":"76561198000000000","publisherbanned":true}}}`),
    ).toThrow(/banned/);
    expect(() => parseSteamAuthBody(`{"response":"nope"}`)).toThrow();
  });
});

describe("authenticateTicket", () => {
  it("calls AuthenticateUserTicket and returns the steam id", async () => {
    const { url, close } = await listen((request, response) => {
      expect(request.url?.startsWith("/ISteamUserAuth/AuthenticateUserTicket/v1/")).toBe(true);
      const query = new URL(request.url ?? "", "http://localhost").searchParams;
      expect(query.get("ticket")).toBe("ABC123");
      expect(query.get("identity")).toBe("blockbro");
      response.end(`{"response":{"params":{"result":"OK","steamid":"76561198000000000"}}}`);
    });

    try {
      const steamId = await authenticateTicket("ABC123", "key", 2506350, url);
      expect(steamId).toBe("76561198000000000");
    } finally {
      await close();
    }
  });
});
