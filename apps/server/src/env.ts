import { existsSync } from "node:fs";
import { DEFAULT_RUN_LOG_MAX_BYTES } from "@blockbro/contracts";
import { z } from "zod";
import type { MadtsukiOptions } from "./auth/madtsuki.js";
import { STEAM_APP_ID } from "./auth/steam.js";
import { originPatternSchema, parseAllowedOrigins } from "./http/cors.js";

/**
 * The server's configuration, read and validated once. Nothing else reads `process.env`
 * (.agents/rules/server.md). `.env.example` lists every variable.
 */

function wholeNumber(min: number, max: number) {
  return z
    .string()
    .regex(/^\d{1,9}$/, "Expected a whole number")
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));
}

/** A request may carry the log JSON-escaped (up to twice its size) plus the other fields, and
 * Vercel refuses request bodies over 4.5 MB. */
export const MAX_RUN_LOG_MAX_BYTES = 2 * 1024 * 1024;

const httpsUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ""));

/** The madtsuki.com settings: all three or none. */
const MADTSUKI_REQUIRED = ["MADTSUKI_ISSUER", "MADTSUKI_JWKS_URL", "MADTSUKI_AUDIENCE"] as const;

const envSchema = z
  .object({
  /** Postgres URL. On Vercel, Neon's pooled connection string. */
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "DATABASE_URL must be a postgres:// URL (the Unity-era key=value DSN is no longer read)",
  }),
  /** Where `pnpm dev` and `pnpm start` listen. Vercel routes requests itself. */
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: wholeNumber(1, 65_535).default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  /** Origins other than our own that may call the API from a browser, comma separated. */
  CORS_ALLOWED_ORIGINS: z.string().transform(parseAllowedOrigins).pipe(z.array(originPatternSchema)).default([]),
  /** The largest run log an upload may carry, in UTF-8 bytes. */
  RUN_LOG_MAX_BYTES: wholeNumber(1024, MAX_RUN_LOG_MAX_BYTES).default(DEFAULT_RUN_LOG_MAX_BYTES),
  /** Turns on POST /v1/auth/steam. Without it that route does not exist. */
  STEAM_WEB_API_KEY: z.string().min(1).optional(),
  STEAM_APP_ID: wholeNumber(1, 999_999_999).default(STEAM_APP_ID),
  /**
   * Sign-in with madtsuki.com (POST /v1/auth/madtsuki and POST /v1/players/me/madtsuki), on when
   * the issuer, JWKS URL and audience are all set.
   */
  MADTSUKI_ISSUER: httpsUrl.optional(),
  MADTSUKI_JWKS_URL: httpsUrl.optional(),
  /** BlockBro's resource identifier, which madtsuki access tokens must carry in `aud`. */
  MADTSUKI_AUDIENCE: z.string().min(1).optional(),
  /** The madtsuki OAuth client ids allowed to sign in (`azp`), comma separated; empty allows any. */
  MADTSUKI_CLIENT_IDS: z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0),
    )
    .default([]),
  /**
   * The game's verifier build (docs/VERIFY.md): `on` needs it, `off` stores every run unverified,
   * `auto` uses it when the deployment has it.
   */
  RUN_VERIFIER: z.enum(["auto", "on", "off"]).default("auto"),
  /** Where the build is, when not in `verifier/` beside the server. Its `.pck` is beside it. */
  RUN_VERIFIER_PATH: z.string().min(1).optional(),
  /** How long one replay may take before the run is left unverified, in milliseconds. */
  RUN_VERIFIER_TIMEOUT_MS: wholeNumber(100, 120_000).default(30_000),
  })
  .superRefine((env, context) => {
    const set = MADTSUKI_REQUIRED.filter((name) => env[name] !== undefined);
    if (set.length > 0 && set.length < MADTSUKI_REQUIRED.length) {
      for (const name of MADTSUKI_REQUIRED.filter((required) => env[required] === undefined)) {
        context.addIssue({ code: "custom", path: [name], message: `Set ${MADTSUKI_REQUIRED.join(", ")} together, or none of them` });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates `source`; empty strings count as unset. Throws a ZodError naming each bad variable. */
export function parseEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value !== ""));
  return envSchema.parse(present);
}

/** The madtsuki.com sign-in settings, or undefined when the server has none. */
export function madtsukiOptions(env: Env): MadtsukiOptions | undefined {
  if (env.MADTSUKI_ISSUER === undefined || env.MADTSUKI_JWKS_URL === undefined || env.MADTSUKI_AUDIENCE === undefined) {
    return undefined;
  }
  return {
    issuer: env.MADTSUKI_ISSUER,
    jwksUrl: env.MADTSUKI_JWKS_URL,
    audience: env.MADTSUKI_AUDIENCE,
    clientIds: env.MADTSUKI_CLIENT_IDS,
  };
}

let cached: Env | undefined;

/** The process's environment, with `.env` loaded first when running locally. */
export function loadEnv(): Env {
  if (cached === undefined) {
    if (process.env.VERCEL === undefined && existsSync(".env")) {
      process.loadEnvFile(".env");
    }
    cached = parseEnv(process.env);
  }
  return cached;
}
