import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGuest, expectError, testAddress } from "../test/api.js";
import { createTestApp, type TestApp } from "../test/testApp.js";
import { addressBucket, RATE_LIMITS, type RateLimitTable } from "./rateLimit.js";

describe("addressBucket", () => {
  it("keeps IPv4 and unwraps IPv4-mapped IPv6", () => {
    expect(addressBucket("203.0.113.7")).toBe("203.0.113.7");
    expect(addressBucket("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("groups IPv6 by its /64", () => {
    expect(addressBucket("2001:db8:aa:bb:1:2:3:4")).toBe("2001:db8:aa:bb::/64");
    expect(addressBucket("2001:0db8:00aa:00bb::9")).toBe("2001:db8:aa:bb::/64");
    expect(addressBucket("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(addressBucket("::1")).toBe("0:0:0:0::/64");
  });
});

describe("rate limits", () => {
  const tight: RateLimitTable = {
    ...RATE_LIMITS,
    createPlayer: { perIp: { capacity: 2, refillPerSecond: 1 / 3600 } },
    startAdventure: { perPlayer: { capacity: 1, refillPerSecond: 1 / 60 }, perIp: { capacity: 100, refillPerSecond: 1 } },
  };
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ rateLimits: tight });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("limit sign-ups per address and say when to retry", async () => {
    const address = testAddress();
    for (let count = 0; count < 2; count += 1) {
      expect((await testApp.app.inject({ method: "POST", url: "/v1/players", remoteAddress: address })).statusCode).toBe(201);
    }
    const limited = await testApp.app.inject({ method: "POST", url: "/v1/players", remoteAddress: address });
    expectError(limited, 429, "rate_limited");
    expect(Number(limited.headers["retry-after"])).toBeGreaterThan(3600);
    // Another address has its own bucket.
    expect((await testApp.app.inject({ method: "POST", url: "/v1/players", remoteAddress: testAddress() })).statusCode).toBe(201);
  });

  it("limit writes per player, wherever the player connects from", async () => {
    const guest = await createGuest(testApp.app);
    const headers = { authorization: guest.authorization };
    expect((await testApp.app.inject({ method: "POST", url: "/v1/adventures", headers, remoteAddress: testAddress() })).statusCode).toBe(201);
    const limited = await testApp.app.inject({ method: "POST", url: "/v1/adventures", headers, remoteAddress: testAddress() });
    expectError(limited, 429, "rate_limited");
    expect(Number(limited.headers["retry-after"])).toBeGreaterThanOrEqual(60);
    // Another player is not held back.
    const other = await createGuest(testApp.app);
    expect((await testApp.app.inject({ method: "POST", url: "/v1/adventures", headers: { authorization: other.authorization } })).statusCode).toBe(201);
  });

  it("read the client address from X-Forwarded-For, as Vercel sends it", async () => {
    const forwarded = "198.51.100.23";
    for (let count = 0; count < 2; count += 1) {
      const response = await testApp.app.inject({ method: "POST", url: "/v1/players", headers: { "x-forwarded-for": forwarded } });
      expect(response.statusCode).toBe(201);
    }
    const limited = await testApp.app.inject({ method: "POST", url: "/v1/players", headers: { "x-forwarded-for": forwarded } });
    expectError(limited, 429, "rate_limited");
  });
});
