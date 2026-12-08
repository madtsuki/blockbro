import { existsSync } from "node:fs";
import { z } from "zod";

/**
 * The server's configuration, read and validated once. Nothing else reads `process.env`
 * (.agents/rules/server.md). `.env.example` lists every variable.
 */

const portSchema = z
  .string()
  .regex(/^\d{1,5}$/, "Expected a port number")
  .transform(Number)
  .pipe(z.number().int().min(1).max(65_535));

const envSchema = z.object({
  /** Postgres URL. On Vercel, Neon's pooled connection string. */
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "DATABASE_URL must be a postgres:// URL (the Unity-era key=value DSN is no longer read)",
  }),
  /** Where `pnpm dev` and `pnpm start` listen. Vercel routes requests itself. */
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: portSchema.default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export type Env = z.infer<typeof envSchema>;

/** Validates `source`; empty strings count as unset. Throws a ZodError naming each bad variable. */
export function parseEnv(source: Readonly<Record<string, string | undefined>>): Env {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value !== ""));
  return envSchema.parse(present);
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
