#!/usr/bin/env node
// Plays one adventure run against a running server over HTTP, then erases the player it made:
//
//   pnpm build && pnpm --filter @blockbro/server smoke https://<deployment>
//
// Every answer is checked against its contract schema. For a preview deployment behind Vercel
// Deployment Protection, set VERCEL_AUTOMATION_BYPASS_SECRET to the project's bypass secret.
// Exits 1 on the first failure.

import {
  adventureLeaderboardResponseSchema,
  adventureResponseSchema,
  createPlayerResponseSchema,
  findAdventurePath,
  getLevel,
  healthResponseSchema,
  LEVELS,
  playerResponseSchema,
  uploadLevelRunResponseSchema,
} from "@blockbro/contracts";

const baseUrl = process.argv[2];
if (!baseUrl) {
  console.error("usage: pnpm --filter @blockbro/server smoke <base url>");
  process.exit(2);
}

const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
let token;

async function call(method, path, { body, schema, status }) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (bypass) headers["x-vercel-protection-bypass"] = bypass;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(new URL(path, baseUrl), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  if (response.status !== status) {
    throw new Error(`${method} ${path}: expected ${status}, got ${response.status}: ${text.slice(0, 500)}`);
  }
  console.log(`ok ${method} ${path} ${response.status}`);
  return schema === undefined ? undefined : schema.parse(JSON.parse(text));
}

function runLog(level, endTick) {
  const header = {
    type: "header",
    format: 1,
    game_version: "smoke",
    commit: "smoke",
    sim_version: 1,
    tuning_hash: "0123456789abcdef",
    level,
    level_hash: "fedcba9876543210",
    seed: 1,
    platform: "smoke",
  };
  const end = { type: "end", tick: endTick, result: "cleared", hash: "aabbccdd00112233" };
  return [header, { type: "input", tick: 0, mask: 2 }, end].map((record) => JSON.stringify(record)).join("\n") + "\n";
}

let signedUp = false;
try {
  await call("GET", "/health", { schema: healthResponseSchema, status: 200 });
  const player = await call("POST", "/v1/players", { schema: createPlayerResponseSchema, status: 201 });
  token = player.token;
  signedUp = true;

  const { adventure } = await call("POST", "/v1/adventures", { schema: adventureResponseSchema, status: 201 });
  for (const step of findAdventurePath(LEVELS) ?? []) {
    const ticks = getLevel(step.level)?.target_ticks ?? 600;
    await call("POST", `/v1/adventures/${adventure.id}/level-runs`, {
      body: { level: step.level, exit: step.exit, ticks, log: runLog(step.level, ticks) },
      schema: uploadLevelRunResponseSchema,
      status: 201,
    });
  }

  const { player: me } = await call("GET", "/v1/players/me", { schema: playerResponseSchema, status: 200 });
  if (me.stats.adventuresCompleted !== 1) {
    throw new Error(`expected one completed adventure run, got ${me.stats.adventuresCompleted}`);
  }
  const board = await call("GET", "/v1/leaderboards/adventure", { schema: adventureLeaderboardResponseSchema, status: 200 });
  if (board.me?.runId !== adventure.id) {
    throw new Error("the run is not on the adventure leaderboard");
  }
  console.log(`smoke: adventure run completed in ${board.me.ticks} ticks for ${me.xp} XP; place ${board.me.place}`);
} catch (error) {
  console.error(`smoke: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  if (signedUp) {
    await call("DELETE", "/v1/players/me", { status: 204 }).catch((error) => {
      console.error(`smoke: could not erase the smoke player: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    });
  }
}
