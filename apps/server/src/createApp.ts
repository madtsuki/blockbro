import type { Database } from "@blockbro/db";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { registerErrorHandlers } from "./http/errorHandler.js";
import { healthRoutes } from "./routes/health.js";

export interface AppOptions {
  readonly db: Database;
  /** Pino logger options; off in tests. */
  readonly logger?: FastifyServerOptions["logger"];
  /** The largest request body in bytes; larger ones answer 413. Fastify's default is 1 MiB. */
  readonly bodyLimit?: number;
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
    ...(options.bodyLimit === undefined ? {} : { bodyLimit: options.bodyLimit }),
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

  registerErrorHandlers(app);

  await app.register(healthRoutes, { db: options.db });

  return app;
}
