import { errorResponseSchema, healthResponseSchema } from "@blockbro/contracts";
import { createTestDatabase } from "@blockbro/db/testing";
import { describe, expect, it } from "vitest";
import { createApp } from "../createApp.js";
import { createTestApp } from "../test/testApp.js";

describe("GET /health", () => {
  it("answers ok when the database is reachable", async () => {
    const { app, close } = await createTestApp();
    try {
      const response = await app.inject({ method: "GET", url: "/health" });
      expect(response.statusCode).toBe(200);
      expect(healthResponseSchema.parse(response.json())).toEqual({ status: "ok", signIn: { steam: false, madtsuki: false } });
    } finally {
      await close();
    }
  });

  it("answers 503 when the database is not", async () => {
    const database = await createTestDatabase();
    const app = await createApp({ db: database.db });
    await database.close();
    try {
      const response = await app.inject({ method: "GET", url: "/health" });
      expect(response.statusCode).toBe(503);
      expect(errorResponseSchema.parse(response.json()).error.code).toBe("internal");
    } finally {
      await app.close();
    }
  });
});
