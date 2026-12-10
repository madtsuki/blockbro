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

/**
 * Production madtsuki.com settings. Neither is secret: madtsuki publishes its issuer, and BlockBro's
 * audience is in every token it gets. Override them to test against a local or preview madtsuki.com.
 */
export const MADTSUKI_DEFAULTS = {
  issuer: "https://madtsuki.com/api/auth",
  audience: "https://blockbro.madtsuki.com",
} as const;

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
   * Sign-in with madtsuki.com (POST /v1/auth/madtsuki/device and …/device/poll). The server is
   * BlockBro's OAuth client on madtsuki.com: the routes exist only when both the client id and the
   * secret are set. The secret is never logged or sent to the game.
   */
  MADTSUKI_CLIENT_ID: z.string().min(1).optional(),
  MADTSUKI_CLIENT_SECRET: z.string().min(1).optional(),
  /** Production by default; a local madtsuki.com is `http://localhost:3000/api/auth`. */
  MADTSUKI_ISSUER: httpsUrl.default(MADTSUKI_DEFAULTS.issuer),
  /** Defaults to the issuer's `/jwks`. */
  MADTSUKI_JWKS_URL: httpsUrl.optional(),
  /** BlockBro's resource identifier, which madtsuki access tokens must carry in `aud`. */
  MADTSUKI_AUDIENCE: z.string().min(1).default(MADTSUKI_DEFAULTS.audience),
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
  .refine((env) => (env.MADTSUKI_CLIENT_ID === undefined) === (env.MADTSUKI_CLIENT_SECRET === undefined), {
    message: "Set both MADTSUKI_CLIENT_ID and MADTSUKI_CLIENT_SECRET, or neither",
    path: ["MADTSUKI_CLIENT_SECRET"],
  });

export type Env = z.infer<typeof envSchema>;

/** Validates `source`; empty strings count as unset. Throws a ZodError naming each bad variable. */
export function parseEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value !== ""));
  return envSchema.parse(present);
}

/** The madtsuki.com sign-in settings, or undefined without a client id and secret. */
export function madtsukiOptions(env: Env): MadtsukiOptions | undefined {
  if (env.MADTSUKI_CLIENT_ID === undefined || env.MADTSUKI_CLIENT_SECRET === undefined) return undefined;
  return {
    issuer: env.MADTSUKI_ISSUER,
    jwksUrl: env.MADTSUKI_JWKS_URL ?? `${env.MADTSUKI_ISSUER}/jwks`,
    audience: env.MADTSUKI_AUDIENCE,
    clientId: env.MADTSUKI_CLIENT_ID,
    clientSecret: env.MADTSUKI_CLIENT_SECRET,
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
