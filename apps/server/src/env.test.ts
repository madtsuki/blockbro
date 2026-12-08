import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseEnv } from "./env.js";

// Replaces the Unity-era API's src/db/client.test.ts: that converted a Go-era key=value DSN to a
// URL; DATABASE_URL is now always a URL, and the old form is refused with a message saying so.

const URL_ENV = { DATABASE_URL: "postgres://blockbro:blockbro@localhost:5432/blockbro" };

describe("parseEnv", () => {
  it("reads a postgres URL and fills defaults", () => {
    expect(parseEnv(URL_ENV)).toEqual({ ...URL_ENV, HOST: "0.0.0.0", PORT: 3000, LOG_LEVEL: "info" });
    expect(parseEnv({ DATABASE_URL: "postgresql://user:pass@ep-x-pooler.neon.tech/neondb?sslmode=require" }).DATABASE_URL).toMatch(
      /^postgresql:/,
    );
  });

  it("refuses the old key=value DSN and other URLs", () => {
    const dsn = "host=localhost port=5432 user=blockbrodb password=blockbrodb dbname=blockbrodb sslmode=disable";
    expect(() => parseEnv({ DATABASE_URL: dsn })).toThrow(/postgres:\/\/ URL/);
    expect(() => parseEnv({ DATABASE_URL: "https://example.com" })).toThrow(ZodError);
    expect(() => parseEnv({})).toThrow(ZodError);
  });

  it("reads PORT as a number and treats empty values as unset", () => {
    expect(parseEnv({ ...URL_ENV, PORT: "8080", HOST: "" })).toMatchObject({ PORT: 8080, HOST: "0.0.0.0" });
    expect(() => parseEnv({ ...URL_ENV, PORT: "80.5" })).toThrow(ZodError);
  });
});
