import type { healthResponseSchema } from "@blockbro/contracts";
import type { Database } from "@blockbro/db";
import { sql } from "drizzle-orm";
import type { FastifyPluginCallback } from "fastify";
import type { z } from "zod";
import { errorBody } from "../http/errors.js";

export interface HealthRouteOptions {
  readonly db: Database;
  /** The sign-ins this server is configured for, so the game offers only those. */
  readonly signIn: z.infer<typeof healthResponseSchema>["signIn"];
}

/**
 * GET /health: 200 when the server can reach its database, with the sign-ins it offers; 503 when
 * it cannot reach the database.
 */
export const healthRoutes: FastifyPluginCallback<HealthRouteOptions> = (app, { db, signIn }, done) => {
  app.get("/health", async (request, reply) => {
    try {
      await db.execute(sql`select 1`);
    } catch (error) {
      request.log.error(error, "health: database unreachable");
      return reply.code(503).send(errorBody("internal", "The database is unreachable."));
    }
    const body: z.infer<typeof healthResponseSchema> = { status: "ok", signIn };
    return body;
  });
  done();
};
