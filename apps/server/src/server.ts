import { connect } from "@blockbro/db";
import { attachDatabasePool } from "@vercel/functions";
import { createApp } from "./createApp.js";
import { loadEnv } from "./env.js";

// The entry point locally (`pnpm dev`, `pnpm start`) and on Vercel, which detects a Fastify app in
// src/server.ts and runs it as one function on Fluid compute.

const env = loadEnv();
const { db, pool } = connect(env.DATABASE_URL);
// On Fluid compute one instance serves many requests; release idle connections before it suspends.
attachDatabasePool(pool);

const app = await createApp({
  db,
  logger: { level: env.LOG_LEVEL },
  runLogMaxBytes: env.RUN_LOG_MAX_BYTES,
  corsAllowedOrigins: env.CORS_ALLOWED_ORIGINS,
  ...(env.STEAM_WEB_API_KEY === undefined ? {} : { steam: { webApiKey: env.STEAM_WEB_API_KEY, appId: env.STEAM_APP_ID } }),
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void app.close().then(() => pool.end());
  });
}

await app.listen({ host: env.HOST, port: env.PORT });
