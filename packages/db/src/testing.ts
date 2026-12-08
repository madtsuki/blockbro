import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "./index.js";
import * as schema from "./schema.js";

/** The committed migrations, applied in order. */
export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../migrations", import.meta.url));

export interface TestDatabase {
  readonly db: Database;
  close(): Promise<void>;
}

/**
 * An in-process Postgres (PGlite, Postgres compiled to WebAssembly) with every migration applied,
 * so tests need no Docker and run the same SQL as production.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, close: () => client.close() };
}
