import { DEFAULT_RUN_LOG_MAX_BYTES } from "@blockbro/contracts";
import type { Database } from "@blockbro/db";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { registerCors } from "./http/cors.js";
import { registerErrorHandlers } from "./http/errorHandler.js";
import { MadtsukiClient, MadtsukiVerifier, type MadtsukiOptions } from "./auth/madtsuki.js";
import { RATE_LIMITS, RateLimiter, type RateLimitTable } from "./http/rateLimit.js";
import { adventureRoutes } from "./routes/adventures.js";
import type { RouteContext } from "./routes/context.js";
import { healthRoutes } from "./routes/health.js";
import { leaderboardRoutes } from "./routes/leaderboards.js";
import { madtsukiRoutes } from "./routes/madtsuki.js";
import { playerRoutes } from "./routes/players.js";
import { steamRoutes, type SteamOptions } from "./routes/steam.js";
import { UNVERIFIED_RUNS, type RunVerifier } from "./runs/verifier.js";

export interface AppOptions {
  readonly db: Database;
  /** Pino logger options; off in tests. */
  readonly logger?: FastifyServerOptions["logger"];
  /** The largest run log an upload may carry, in UTF-8 bytes. */
  readonly runLogMaxBytes?: number;
  /** Origins other than our own allowed to call the API from a browser. */
  readonly corsAllowedOrigins?: readonly string[];
  /** Turns on POST /v1/auth/steam. */
  readonly steam?: SteamOptions;
  /** Turns on POST /v1/auth/madtsuki/device and …/device/poll. */
  readonly madtsuki?: MadtsukiOptions;
  /** Judges uploaded level runs (docs/VERIFY.md); without one every run is stored unverified. */
  readonly verifier?: RunVerifier;
  readonly rateLimits?: RateLimitTable;
}

/** Room for a run log JSON-escaped inside the upload body (at most twice its size) and the rest. */
function bodyLimitFor(runLogMaxBytes: number): number {
  return 2 * runLogMaxBytes + 64 * 1024;
}

/**
 * The Fastify app, without listening: `src/server.ts` listens (locally and on Vercel) and tests
 * call `app.inject`. Ported from the Unity-era API's `buildApp` (`api/src/app.ts`).
 */
export async function createApp(options: AppOptions): Promise<FastifyInstance> {
  const runLogMaxBytes = options.runLogMaxBytes ?? DEFAULT_RUN_LOG_MAX_BYTES;
  const app = Fastify({
    logger: options.logger ?? false,
    // Vercel puts the client's address in X-Forwarded-For, overwriting any the client sent.
    trustProxy: true,
    bodyLimit: bodyLimitFor(runLogMaxBytes),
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
  await registerCors(app, options.corsAllowedOrigins ?? []);

  const context: RouteContext = {
    db: options.db,
    limiter: new RateLimiter(options.db, options.rateLimits ?? RATE_LIMITS),
    runLogMaxBytes,
    verifier: options.verifier ?? UNVERIFIED_RUNS,
  };
  await app.register(healthRoutes, {
    db: options.db,
    signIn: { steam: options.steam !== undefined, madtsuki: options.madtsuki !== undefined },
  });
  playerRoutes(app, context);
  adventureRoutes(app, context);
  leaderboardRoutes(app, context);
  if (options.steam !== undefined) {
    steamRoutes(app, context, options.steam);
  }
  if (options.madtsuki !== undefined) {
    madtsukiRoutes(app, context, {
      client: new MadtsukiClient(options.madtsuki),
      verifier: new MadtsukiVerifier(options.madtsuki),
    });
  }

  return app;
}
