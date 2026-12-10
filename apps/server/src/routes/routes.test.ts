import { ENDPOINTS } from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { createTestIssuer } from "../test/madtsuki.js";
import { createTestApp } from "../test/testApp.js";

const OPTIONAL = new Set(["steamLogin", "startMadtsukiDevice", "pollMadtsukiDevice"]);

describe("the route table", () => {
  it("serves every endpoint in the contracts, Steam and madtsuki only when configured", async () => {
    const plain = await createTestApp();
    const withSteam = await createTestApp({
      steam: { webApiKey: "key", appId: 480 },
      madtsuki: (await createTestIssuer()).options,
    });
    try {
      for (const [name, endpoint] of Object.entries(ENDPOINTS)) {
        const route = { method: endpoint.method, url: endpoint.path };
        expect(withSteam.app.hasRoute(route), name).toBe(true);
        expect(plain.app.hasRoute(route), name).toBe(!OPTIONAL.has(name));
      }
    } finally {
      await plain.close();
      await withSteam.close();
    }
  });
});
