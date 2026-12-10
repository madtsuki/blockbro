import { describe, expect, it } from "vitest";
import { madtsukiPollRequestSchema, madtsukiPollResponseSchema } from "./auth.js";
import { pageQuerySchema } from "./common.js";
import { ENDPOINTS } from "./endpoints.js";
import { recoverPlayerRequestSchema } from "./players.js";
import { uploadLevelRunRequestSchema } from "./adventures.js";

describe("uploadLevelRunRequestSchema", () => {
  const upload = { level: "dawn", exit: 1, ticks: 640, log: "{}" };

  it("accepts integer ticks and door numbers", () => {
    expect(uploadLevelRunRequestSchema.parse(upload)).toEqual(upload);
  });

  it("refuses numbers sent as strings, decimals and locale-formatted times", () => {
    // The Unity client sent float.ToString(), which writes 12345,6 on a German PC.
    for (const ticks of ["640", "12345,6", 640.5, 0, -1, 432_001]) {
      expect(uploadLevelRunRequestSchema.safeParse({ ...upload, ticks }).success, String(ticks)).toBe(false);
    }
    expect(uploadLevelRunRequestSchema.safeParse({ ...upload, exit: "1" }).success).toBe(false);
    expect(uploadLevelRunRequestSchema.safeParse({ ...upload, exit: 4 }).success).toBe(false);
  });

  it("refuses unknown fields", () => {
    expect(uploadLevelRunRequestSchema.safeParse({ ...upload, xp: 9999 }).success).toBe(false);
  });
});

describe("pageQuerySchema", () => {
  it("defaults and reads whole numbers from the query string", () => {
    expect(pageQuerySchema.parse({})).toEqual({ limit: 20, offset: 0 });
    expect(pageQuerySchema.parse({ limit: "50", offset: "100" })).toEqual({ limit: 50, offset: 100 });
  });

  it("refuses anything but digits, and out of range values", () => {
    for (const limit of ["1e2", "12,5", "-1", "0", "101", " 5"]) {
      expect(pageQuerySchema.safeParse({ limit }).success, limit).toBe(false);
    }
  });
});

describe("recoverPlayerRequestSchema", () => {
  it("normalizes the typed code", () => {
    expect(recoverPlayerRequestSchema.parse({ recoveryCode: "7k3qm-x0v9d-pa2rt-h6wnb" })).toEqual({
      recoveryCode: "7K3QMX0V9DPA2RTH6WNB",
    });
    expect(recoverPlayerRequestSchema.safeParse({ recoveryCode: "nope" }).success).toBe(false);
  });
});

describe("madtsukiPollRequestSchema", () => {
  it("takes a request id and nothing else", () => {
    const requestId = "a".repeat(43);
    expect(madtsukiPollRequestSchema.safeParse({ requestId }).success).toBe(true);
    for (const bad of ["", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}=`]) {
      expect(madtsukiPollRequestSchema.safeParse({ requestId: bad }).success, bad).toBe(false);
    }
    expect(madtsukiPollRequestSchema.safeParse({ requestId, deviceCode: "x" }).success).toBe(false);
  });
});

describe("madtsukiPollResponseSchema", () => {
  it("needs the fields of each status and no others", () => {
    expect(madtsukiPollResponseSchema.safeParse({ status: "pending", interval: 5 }).success).toBe(true);
    expect(madtsukiPollResponseSchema.safeParse({ status: "denied" }).success).toBe(true);
    expect(madtsukiPollResponseSchema.safeParse({ status: "pending" }).success).toBe(false);
    expect(madtsukiPollResponseSchema.safeParse({ status: "signed_in" }).success).toBe(false);
    expect(madtsukiPollResponseSchema.safeParse({ status: "expired", interval: 5 }).success).toBe(false);
  });
});

describe("ENDPOINTS", () => {
  it("versions every route but the health check, with unique method and path pairs", () => {
    const routes = Object.values(ENDPOINTS).map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(routes).size).toBe(routes.length);
    for (const endpoint of Object.values(ENDPOINTS)) {
      if (endpoint.path !== "/health") {
        expect(endpoint.path).toMatch(/^\/v1\//);
      }
    }
  });
});
