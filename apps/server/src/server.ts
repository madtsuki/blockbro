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

const app = await createApp({ db, logger: { level: env.LOG_LEVEL } });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void app.close().then(() => pool.end());
  });
}

await app.listen({ host: env.HOST, port: env.PORT });
