import { errorResponseSchema, ticksSchema, type ErrorCode } from "@blockbro/contracts";
import type { LightMyRequestResponse } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { validateLevelTicks } from "../domain/levelTime.js";
import { createTestApp, type TestApp } from "../test/testApp.js";
import { conflict, rateLimited } from "./errors.js";
import { parseRequest } from "./parse.js";

// With 1 KiB run logs the body limit is 66 KiB (room for an escaped log and the other fields).
const RUN_LOG_MAX_BYTES = 1024;

function expectError(response: LightMyRequestResponse, status: number, code: ErrorCode): string {
  expect(response.statusCode).toBe(status);
  const body = errorResponseSchema.parse(response.json());
  expect(body.error.code).toBe(code);
  return body.error.message;
}

describe("error responses", () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ runLogMaxBytes: RUN_LOG_MAX_BYTES });
    const { app } = testApp;
    app.post("/runs", (request) => parseRequest(z.strictObject({ ticks: ticksSchema }), request.body, "body"));
    app.get("/conflict", () => {
      throw conflict("That adventure run is over.");
    });
    app.get("/busy", () => {
      throw rateLimited(2.2);
    });
    app.get("/too-fast", () => {
      validateLevelTicks(1, 600);
      return {};
    });
    app.get("/bug", () => {
      throw new Error("connection string postgres://secret");
    });
    app.get("/internal-parse", () => z.number().parse("not a number"));
  });

  afterAll(async () => {
    await testApp.close();
  });

  it("answers a body that breaks its contract with 400 naming the field", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/runs", payload: { ticks: "640" } });
    expect(expectError(response, 400, "bad_request")).toMatch(/^body\.ticks: /);
  });

  it("answers malformed JSON and prototype poisoning with 400", async () => {
    const headers = { "content-type": "application/json" };
    expectError(await testApp.app.inject({ method: "POST", url: "/runs", headers, body: "{oops" }), 400, "bad_request");
    const poisoned = '{"ticks": 640, "__proto__": {"admin": true}}';
    expectError(await testApp.app.inject({ method: "POST", url: "/runs", headers, body: poisoned }), 400, "bad_request");
  });

  // The Unity-era handler answered Fastify's own client errors with 500.
  it("answers a body over the limit with 413", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/runs", payload: { ticks: 640, log: "x".repeat(100_000) } });
    expectError(response, 413, "payload_too_large");
  });

  it("answers a content type it cannot read with 415", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/runs", headers: { "content-type": "application/xml" }, body: "<ticks>640</ticks>" });
    expectError(response, 415, "bad_request");
  });

  it("answers an unknown route with 404", async () => {
    const response = await testApp.app.inject({ method: "GET", url: "/v1/nowhere?token=abc" });
    expect(expectError(response, 404, "not_found")).toBe("No route for GET /v1/nowhere.");
  });

  it("uses the status and headers of an HttpError", async () => {
    expectError(await testApp.app.inject({ method: "GET", url: "/conflict" }), 409, "conflict");
    const busy = await testApp.app.inject({ method: "GET", url: "/busy" });
    expectError(busy, 429, "rate_limited");
    expect(busy.headers["retry-after"]).toBe("3");
  });

  it("answers an impossible level time with 400", async () => {
    const response = await testApp.app.inject({ method: "GET", url: "/too-fast" });
    expect(expectError(response, 400, "bad_request")).toBe("Level time is impossibly fast.");
  });

  it("answers bugs with 500 without leaking their message", async () => {
    const bug = await testApp.app.inject({ method: "GET", url: "/bug" });
    expect(expectError(bug, 500, "internal")).not.toContain("secret");
    // A Zod failure outside parseRequest is the server's own bug, not the client's.
    expectError(await testApp.app.inject({ method: "GET", url: "/internal-parse" }), 500, "internal");
  });

  it("still answers good requests", async () => {
    const response = await testApp.app.inject({ method: "POST", url: "/runs", payload: { ticks: 640 } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ticks: 640 });
  });
});
