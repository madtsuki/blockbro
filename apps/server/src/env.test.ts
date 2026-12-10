import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { madtsukiOptions, parseEnv } from "./env.js";

// Replaces the Unity-era API's src/db/client.test.ts: that converted a Go-era key=value DSN to a
// URL; DATABASE_URL is now always a URL, and the old form is refused with a message saying so.

const URL_ENV = { DATABASE_URL: "postgres://blockbro:blockbro@localhost:5432/blockbro" };

describe("parseEnv", () => {
  it("reads a postgres URL and fills defaults", () => {
    expect(parseEnv(URL_ENV)).toEqual({
      ...URL_ENV,
      HOST: "0.0.0.0",
      PORT: 3000,
      LOG_LEVEL: "info",
      CORS_ALLOWED_ORIGINS: [],
      RUN_LOG_MAX_BYTES: 1024 * 1024,
      STEAM_APP_ID: 2506350,
      RUN_VERIFIER: "auto",
      RUN_VERIFIER_TIMEOUT_MS: 30_000,
      MADTSUKI_ISSUER: "https://madtsuki.com/api/auth",
      MADTSUKI_AUDIENCE: "https://blockbro.madtsuki.com",
    });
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

  it("reads the run verifier settings", () => {
    expect(parseEnv({ ...URL_ENV, RUN_VERIFIER: "on", RUN_VERIFIER_PATH: "v/b.x86_64", RUN_VERIFIER_TIMEOUT_MS: "5000" })).toMatchObject({
      RUN_VERIFIER: "on",
      RUN_VERIFIER_PATH: "v/b.x86_64",
      RUN_VERIFIER_TIMEOUT_MS: 5000,
    });
    expect(() => parseEnv({ ...URL_ENV, RUN_VERIFIER: "yes" })).toThrow(ZodError);
    expect(() => parseEnv({ ...URL_ENV, RUN_VERIFIER_TIMEOUT_MS: "50" })).toThrow(ZodError);
  });

  it("turns madtsuki sign-in on with a client id and secret, defaulting to production", () => {
    const client = { MADTSUKI_CLIENT_ID: "blockbro", MADTSUKI_CLIENT_SECRET: "s3cret" };
    expect(madtsukiOptions(parseEnv(URL_ENV))).toBeUndefined();
    expect(madtsukiOptions(parseEnv({ ...URL_ENV, ...client }))).toEqual({
      issuer: "https://madtsuki.com/api/auth",
      jwksUrl: "https://madtsuki.com/api/auth/jwks",
      audience: "https://blockbro.madtsuki.com",
      clientId: "blockbro",
      clientSecret: "s3cret",
    });
    expect(madtsukiOptions(parseEnv({ ...URL_ENV, ...client, MADTSUKI_ISSUER: "http://localhost:3000/api/auth/" }))).toMatchObject({
      issuer: "http://localhost:3000/api/auth",
      jwksUrl: "http://localhost:3000/api/auth/jwks",
    });
    expect(madtsukiOptions(parseEnv({ ...URL_ENV, ...client, MADTSUKI_JWKS_URL: "https://keys.example/jwks" }))?.jwksUrl).toBe("https://keys.example/jwks");
    expect(() => parseEnv({ ...URL_ENV, MADTSUKI_JWKS_URL: "not a url" })).toThrow(ZodError);
  });

  it("refuses half a madtsuki client without echoing the secret", () => {
    expect(() => parseEnv({ ...URL_ENV, MADTSUKI_CLIENT_ID: "blockbro" })).toThrow(/MADTSUKI_CLIENT_SECRET/);
    let message = "";
    try {
      parseEnv({ ...URL_ENV, MADTSUKI_CLIENT_SECRET: "s3cret" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message).toMatch(/MADTSUKI_CLIENT_ID and MADTSUKI_CLIENT_SECRET/);
    expect(message).not.toContain("s3cret");
  });

  it("reads PORT as a number and treats empty values as unset", () => {
    expect(parseEnv({ ...URL_ENV, PORT: "8080", HOST: "" })).toMatchObject({ PORT: 8080, HOST: "0.0.0.0" });
    expect(() => parseEnv({ ...URL_ENV, PORT: "80.5" })).toThrow(ZodError);
  });

  it("reads the CORS allowlist, wildcards included, and refuses a bare *", () => {
    const env = parseEnv({ ...URL_ENV, CORS_ALLOWED_ORIGINS: " https://html.itch.zone/, https://*.itch.zone ,http://localhost:5173" });
    expect(env.CORS_ALLOWED_ORIGINS).toEqual(["https://html.itch.zone", "https://*.itch.zone", "http://localhost:5173"]);
    expect(() => parseEnv({ ...URL_ENV, CORS_ALLOWED_ORIGINS: "*" })).toThrow(ZodError);
    expect(() => parseEnv({ ...URL_ENV, CORS_ALLOWED_ORIGINS: "https://example.com/path" })).toThrow(ZodError);
  });

  it("caps run logs so an upload fits Vercel's request limit", () => {
    expect(parseEnv({ ...URL_ENV, RUN_LOG_MAX_BYTES: "65536" }).RUN_LOG_MAX_BYTES).toBe(65_536);
    expect(() => parseEnv({ ...URL_ENV, RUN_LOG_MAX_BYTES: String(4 * 1024 * 1024) })).toThrow(ZodError);
  });

  it("leaves Steam off without a Web API key", () => {
    expect(parseEnv(URL_ENV).STEAM_WEB_API_KEY).toBeUndefined();
    expect(parseEnv({ ...URL_ENV, STEAM_WEB_API_KEY: "key", STEAM_APP_ID: "480" })).toMatchObject({ STEAM_WEB_API_KEY: "key", STEAM_APP_ID: 480 });
  });
});
