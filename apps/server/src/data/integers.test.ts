import { adventures } from "@blockbro/db";
import { createTestDatabase, type TestDatabase } from "@blockbro/db/testing";
import { eq, sum } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { insertPlayer } from "../test/fixtures.js";
import { countRows, sumOf, toSafeInteger } from "./integers.js";

describe("toSafeInteger", () => {
  it("reads the forms drivers give bigint in", () => {
    expect(toSafeInteger(3)).toBe(3);
    // node-postgres
    expect(toSafeInteger("3")).toBe(3);
    expect(toSafeInteger("-12")).toBe(-12);
    // PGlite past 2^53
    expect(toSafeInteger(3n)).toBe(3);
  });

  it("refuses what would lose precision or is not an integer", () => {
    expect(() => toSafeInteger("9007199254740993")).toThrow(TypeError);
    expect(() => toSafeInteger(9_007_199_254_740_993n)).toThrow(TypeError);
    expect(() => toSafeInteger("12345,6")).toThrow(TypeError);
    expect(() => toSafeInteger(1.5)).toThrow(TypeError);
    expect(() => toSafeInteger(null)).toThrow(TypeError);
  });
});

describe("aggregates", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
    const player = await insertPlayer(database.db);
    await database.db.insert(adventures).values([
      { playerId: player.id, status: "completed", completedAt: new Date(), totalTicks: 600 },
      { playerId: player.id, status: "completed", completedAt: new Date(), totalTicks: 900 },
    ]);
  });

  afterAll(async () => {
    await database.close();
  });

  it("come back as JSON numbers, not strings", async () => {
    const [drizzleSum] = await database.db.select({ total: sum(adventures.totalTicks) }).from(adventures);
    // What a route would have sent without the helpers.
    expect(drizzleSum?.total).toBe("1500");

    const [row] = await database.db.select({ count: countRows(), total: sumOf(adventures.totalTicks) }).from(adventures);
    expect(row).toEqual({ count: 2, total: 1500 });
    expect(JSON.stringify(row)).toBe('{"count":2,"total":1500}');
  });

  it("sum to 0 over no rows", async () => {
    const [row] = await database.db
      .select({ total: sumOf(adventures.totalTicks) })
      .from(adventures)
      .where(eq(adventures.status, "abandoned"));
    expect(row?.total).toBe(0);
  });
});
