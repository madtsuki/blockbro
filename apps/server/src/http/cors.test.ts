import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "../test/testApp.js";
import { isOriginAllowed, parseAllowedOrigins } from "./cors.js";

describe("isOriginAllowed", () => {
  const allowed = parseAllowedOrigins("https://blockbro.madtsuki.com, https://*.itch.zone");

  it("matches exact origins and subdomain wildcards, scheme included", () => {
    expect(isOriginAllowed("https://blockbro.madtsuki.com", allowed)).toBe(true);
    expect(isOriginAllowed("https://html-classic.itch.zone", allowed)).toBe(true);
    expect(isOriginAllowed("http://html-classic.itch.zone", allowed)).toBe(false);
    expect(isOriginAllowed("https://itch.zone.evil.example", allowed)).toBe(false);
    expect(isOriginAllowed("https://evilitch.zone", allowed)).toBe(false);
    expect(isOriginAllowed("null", allowed)).toBe(false);
  });
});

describe("CORS", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ corsAllowedOrigins: ["https://*.itch.zone"] });
  });

  afterAll(async () => {
    await testApp.close();
  });

  function preflight(origin: string) {
    return testApp.app.inject({
      method: "OPTIONS",
      url: "/v1/adventures",
      headers: { origin, "access-control-request-method": "POST", "access-control-request-headers": "authorization,content-type" },
    });
  }

  it("lets an allowed origin call with a bearer token, never with credentials", async () => {
    const response = await preflight("https://html.itch.zone");
    expect(response.statusCode).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe("https://html.itch.zone");
    expect(String(response.headers["access-control-allow-headers"])).toMatch(/Authorization/);
    expect(response.headers["access-control-allow-credentials"]).toBeUndefined();

    const health = await testApp.app.inject({ method: "GET", url: "/health", headers: { origin: "https://html.itch.zone" } });
    expect(health.headers["access-control-allow-origin"]).toBe("https://html.itch.zone");
  });

  it("gives other origins no CORS headers", async () => {
    const response = await preflight("https://example.com");
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    const health = await testApp.app.inject({ method: "GET", url: "/health", headers: { origin: "https://example.com" } });
    expect(health.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
