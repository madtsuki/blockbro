import { ENDPOINTS } from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../test/testApp.js";

describe("the route table", () => {
  it("serves every endpoint in the contracts, Steam only with a key", async () => {
    const plain = await createTestApp();
    const withSteam = await createTestApp({ steam: { webApiKey: "key", appId: 480 } });
    try {
      for (const [name, endpoint] of Object.entries(ENDPOINTS)) {
        const route = { method: endpoint.method, url: endpoint.path };
        expect(withSteam.app.hasRoute(route), name).toBe(true);
        expect(plain.app.hasRoute(route), name).toBe(name !== "steamLogin");
      }
    } finally {
      await plain.close();
      await withSteam.close();
    }
  });
});
