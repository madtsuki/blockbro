// The MCP server: one tool per agent CLI verb (AGENTS.md §5). Each call runs the CLI once.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import packageJson from "../package.json" with { type: "json" };
import { type CliResult, type CliRunner, oneAtATime } from "./cli.ts";
import { VERBS } from "./verbs.ts";

export interface ServerOptions {
  readonly run: CliRunner;
  /** Relative paths in calls are read from here. */
  readonly repoRoot: string;
}

const INSTRUCTIONS =
  "Plays BlockBro levels headless through the game's agent CLI. A session is a run log: level_new " +
  "starts one, step and act advance it, observe shows it (ASCII by default), replay_* load, seek " +
  "and compare logs. Calls run one at a time. Most calls replay the session's log first, so a call " +
  "costs a Godot start-up plus replaying the run so far.";

const EXIT_MEANINGS: Readonly<Record<number, string>> = {
  1: "a replay did not match its log, or Godot failed",
  2: "a usage error",
};

export function createServer({ run, repoRoot }: ServerOptions): McpServer {
  const server = new McpServer({ name: "blockbro", version: packageJson.version }, { instructions: INSTRUCTIONS });
  const runInTurn = oneAtATime(run);
  for (const verb of VERBS) {
    server.registerTool(
      verb.name,
      {
        title: verb.title,
        description: verb.description,
        inputSchema: verb.input,
        annotations: { readOnlyHint: verb.readOnly, openWorldHint: false },
      },
      async (input, extra) => toolResult(await runInTurn(verb.args(input, repoRoot), { signal: extra.signal })),
    );
  }
  return server;
}

/** A CLI result as a tool result: the CLI's output on exit code 0, an error with its output otherwise. */
export function toolResult(result: CliResult): CallToolResult {
  switch (result.kind) {
    case "exited": {
      if (result.code === 0) {
        return { content: [{ type: "text", text: result.stdout.trim() }] };
      }
      const how =
        result.code === null
          ? `was stopped by ${result.signal ?? "a signal"}`
          : `exited with code ${result.code}${result.code in EXIT_MEANINGS ? ` (${EXIT_MEANINGS[result.code]})` : ""}`;
      return failure(`The CLI ${how}.`, result.stdout, result.stderr);
    }
    case "timedOut":
      return failure(
        `The CLI did not finish within ${result.timeoutMs} ms and was stopped. Play fewer ticks per call, ` +
          "or raise BLOCKBRO_MCP_TIMEOUT_MS.",
        result.stdout,
        result.stderr,
      );
    case "cancelled":
      return failure("Cancelled; the CLI was stopped.", "", "");
    case "failed":
      return failure(`Could not run the CLI: ${result.message}`, "", "");
    default: {
      const unhandled: never = result;
      return unhandled;
    }
  }
}

function failure(summary: string, stdout: string, stderr: string): CallToolResult {
  const sections = [summary];
  if (stdout.trim() !== "") {
    sections.push(`output:\n${stdout.trim()}`);
  }
  if (stderr.trim() !== "") {
    sections.push(`stderr:\n${stderr.trim()}`);
  }
  return { isError: true, content: [{ type: "text", text: sections.join("\n\n") }] };
}
