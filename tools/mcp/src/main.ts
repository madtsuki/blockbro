#!/usr/bin/env node
// Starts the BlockBro MCP server on stdio: `pnpm -s mcp` from the repo root (AGENTS.md §5).
// Each tool call runs `node apps/blockbro/scripts/godot.mjs cli -- <verb> ...`, which finds Godot
// through GODOT_BIN or PATH. BLOCKBRO_MCP_TIMEOUT_MS limits one call (default 60000).

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createCliRunner } from "./cli.ts";
import { createServer } from "./server.ts";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const ENV = z.object({ BLOCKBRO_MCP_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000) }).parse(process.env);

const run = createCliRunner({
  command: process.execPath,
  args: [resolve(REPO_ROOT, "apps/blockbro/scripts/godot.mjs"), "cli", "--"],
  cwd: REPO_ROOT,
  timeoutMs: ENV.BLOCKBRO_MCP_TIMEOUT_MS,
});
await createServer({ run, repoRoot: REPO_ROOT }).connect(new StdioServerTransport());
