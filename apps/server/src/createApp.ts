import type { Database } from "@blockbro/db";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { ZodError } from "zod";
import { BearerTokenError } from "./auth/bearer.js";
import { LevelTimeError } from "./domain/levelTime.js";
import { healthRoutes } from "./routes/health.js";

export interface AppOptions {
  readonly db: Database;
  /** Pino logger options; off in tests. */
  readonly logger?: FastifyServerOptions["logger"];
}

/**
 * The Fastify app, without listening: `src/server.ts` listens (locally and on Vercel) and tests
 * call `app.inject`. Ported from the Unity-era API's `buildApp` (`api/src/app.ts`).
 */
export async function createApp(options: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    // Vercel puts the client's address in X-Forwarded-For.
    trustProxy: true,
  });

  // An empty JSON body reads as {}, so bodiless POSTs work whatever headers the client sends.
  // Anything else goes to Fastify's own parser, which guards against prototype poisoning.
  const parseJson = app.getDefaultJsonParser("error", "error");
  app.removeContentTypeParser("application/json");
  app.addContentTypeParser("application/json", { parseAs: "string" }, (request, body, done) => {
    const text = typeof body === "string" ? body : body.toString("utf8");
    if (text.trim() === "") {
      done(null, {});
      return;
    }
    void parseJson(request, text, done);
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send();
    }
    if (error instanceof LevelTimeError) {
      return reply.code(error.status).send();
    }
    // Malformed JSON: a SyntaxError from the Unity-era parser, FST_ERR_CTP_INVALID_JSON_BODY from Fastify's.
    if (error instanceof SyntaxError || (error instanceof Error && "code" in error && error.code === "FST_ERR_CTP_INVALID_JSON_BODY")) {
      return reply.code(400).send();
    }
    if (error instanceof BearerTokenError) {
      return reply.code(401).send();
    }
    request.log.error(error);
    return reply.code(500).send();
  });

  await app.register(healthRoutes, { db: options.db });

  return app;
}
