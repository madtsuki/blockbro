import type { Database } from "@blockbro/db";
import { createTestDatabase } from "@blockbro/db/testing";
import type { FastifyInstance } from "fastify";
import { createApp, type AppOptions } from "../createApp.js";

export interface TestApp {
  readonly app: FastifyInstance;
  readonly db: Database;
  readonly close: () => Promise<void>;
}

/** The app over a fresh in-process Postgres (PGlite) with every migration applied. */
export async function createTestApp(options: Partial<Omit<AppOptions, "db">> = {}): Promise<TestApp> {
  const database = await createTestDatabase();
  const app = await createApp({ ...options, db: database.db });
  return {
    app,
    db: database.db,
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}
