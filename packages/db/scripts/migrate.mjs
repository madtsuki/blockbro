#!/usr/bin/env node
// Apply the committed migrations (migrations/) to the database in DATABASE_URL_UNPOOLED, or
// DATABASE_URL when there is no unpooled one (Neon recommends a direct connection for migrations).
//
//   pnpm --filter @blockbro/db migrate         by hand, or in the server's Vercel build
//   pnpm --filter @blockbro/db migrate:dev     before the local dev server; a failure only warns
//
// Locally, DATABASE_URL falls back to apps/server/.env. Without any URL it skips, except in a
// Vercel production build, where a missing database is an error.

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

const devMode = process.argv.includes("--dev");
const environment = process.env.VERCEL_ENV ?? "local";

if (!process.env.DATABASE_URL && !process.env.VERCEL) {
  const localEnvFile = fileURLToPath(new URL("../../../apps/server/.env", import.meta.url));
  if (existsSync(localEnvFile)) {
    process.loadEnvFile(localEnvFile);
  }
}

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  if (environment === "production") {
    console.error("migrate: DATABASE_URL is required for production deploys");
    process.exit(1);
  }
  console.log(`migrate: no DATABASE_URL (${environment}), skipping`);
  process.exit(0);
}

const pool = new pg.Pool({ connectionString: url, max: 1, connectionTimeoutMillis: devMode ? 5_000 : 30_000 });
try {
  await migrate(drizzle(pool), { migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)) });
  console.log(`migrate: database is up to date (${environment})`);
} catch (error) {
  if (devMode) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn("migrate: failed, starting dev anyway (is the database running?):", reason);
  } else {
    console.error("migrate: failed", error);
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
