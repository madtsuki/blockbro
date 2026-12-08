import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema.js";

export * from "./schema.js";
export { schema };

/** A Drizzle database over the schema, from any Postgres driver (node-postgres, PGlite in tests). */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface Connection {
  readonly db: Database;
  /** The node-postgres pool, for the host to manage (Vercel's attachDatabasePool) and to end. */
  readonly pool: Pool;
}

/** Connects to Postgres. In production use Neon's pooled connection string. */
export function connect(connectionString: string, options: Omit<PoolConfig, "connectionString"> = {}): Connection {
  const pool = new Pool({ connectionString, ...options });
  return { db: drizzle(pool, { schema }), pool };
}
