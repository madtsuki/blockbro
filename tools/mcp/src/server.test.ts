import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it, vi } from "vitest";
import type { CliResult, CliRunner } from "./cli.ts";
import { createServer } from "./server.ts";

const ROOT = resolve("/repo");
const CLI_SOURCE = resolve(import.meta.dirname, "../../../apps/blockbro/tools/cli.gd");

const OK: CliResult = { kind: "exited", code: 0, signal: null, stdout: "tick 0  hash 1a2b  mask NONE\n", stderr: "" };

interface UsageLine {
  readonly tool: string;
  readonly fields: readonly string[];
}

/**
 * The verbs and their options from cli.gd's USAGE text, so a verb or option added to the CLI fails
 * here until it has a tool. `level new --level <id> [--seed <n>]` becomes level_new with level and
 * seed; a `<value>` not after an option is a positional field (`replay seek <tick>` gives tick).
 */
function usage(): UsageLine[] {
  const source = readFileSync(CLI_SOURCE, "utf8");
  const text = /const USAGE := """([\s\S]*?)"""/.exec(source)?.[1];
  if (text === undefined) {
    throw new Error("USAGE not found in cli.gd");
  }
  const lines: UsageLine[] = [];
  for (const line of text.split("\n").slice(1)) {
    const synopsis = /^ {2}(\S.*?)\s{2,}\S/.exec(line)?.[1];
    if (synopsis === undefined) {
      continue;
    }
    const tokens = synopsis.replaceAll(/[[\]]/g, "").split(/\s+/);
    const words = tokens.filter((token, index) => /^[a-z]+$/.test(token) && tokens.slice(0, index).every((before) => /^[a-z]+$/.test(before)));
    const fields = tokens.flatMap((token, index) => {
      if (token.startsWith("--")) {
        return [token.slice(2)];
      }
      const positional = /^<(\w+)>$/.exec(token);
      return positional?.[1] !== undefined && !(tokens[index - 1]?.startsWith("--") ?? false) ? [positional[1]] : [];
    });
    lines.push({ tool: words.join("_"), fields });
  }
  return lines;
}

async function connect(run: CliRunner): Promise<Client> {
  const server = createServer({ run, repoRoot: ROOT });
  const client = new Client({ name: "test", version: "0.0.0" });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return client;
}

async function call(client: Client, name: string, input: Record<string, unknown>) {
  const result = CallToolResultSchema.parse(await client.callTool({ name, arguments: input }));
  const text = result.content.map((block) => (block.type === "text" ? block.text : "")).join("\n");
  return { isError: result.isError === true, text };
}

function runner(result: CliResult = OK) {
  return vi.fn<CliRunner>(() => Promise.resolve(result));
}

describe("tools", () => {
  it("has one tool per verb in the CLI's usage text", async () => {
    const { tools } = await (await connect(runner())).listTools();
    const verbs = new Set(usage().map((line) => line.tool));
    expect(verbs.size).toBeGreaterThanOrEqual(7);
    expect(tools.map((tool) => tool.name).sort()).toEqual([...verbs].sort());
  });

  it("takes each verb's options, and a log on every verb that uses the session", async () => {
    expect(usage()).toEqual(
      expect.arrayContaining([
        { tool: "level_new", fields: ["level", "seed"] },
        { tool: "replay_seek", fields: ["tick", "truncate"] },
        { tool: "replay_diff", fields: ["a", "b"] },
      ]),
    );
    const { tools } = await (await connect(runner())).listTools();
    for (const line of usage()) {
      const tool = tools.find((candidate) => candidate.name === line.tool);
      const properties = Object.keys(tool?.inputSchema.properties ?? {});
      expect(properties, line.tool).toEqual(expect.arrayContaining([...line.fields]));
      expect(properties.includes("log"), line.tool).toBe(line.tool !== "replay_diff");
    }
  });

  it("describes each tool and marks the read-only ones", async () => {
    const { tools } = await (await connect(runner())).listTools();
    for (const tool of tools) {
      expect(tool.description?.length ?? 0, tool.name).toBeGreaterThan(100);
    }
    const readOnly = tools.filter((tool) => tool.annotations?.readOnlyHint === true).map((tool) => tool.name);
    expect(readOnly.sort()).toEqual(["observe", "replay_diff"]);
  });
});

describe("calls", () => {
  it("observes in ASCII by default and returns the CLI's output", async () => {
    const run = runner();
    const result = await call(await connect(run), "observe", {});
    expect(run).toHaveBeenCalledWith(["observe", "--format", "ascii"], expect.anything());
    expect(result).toEqual({ isError: false, text: "tick 0  hash 1a2b  mask NONE" });
  });

  it("passes the run log through so a run continues across calls", async () => {
    const run = runner();
    const client = await connect(run);
    await call(client, "level_new", { level: "playground", log: "user://cli/agent.ndjson" });
    await call(client, "step", { inputs: "RIGHT*30,RIGHT+JUMP*12", log: "user://cli/agent.ndjson" });
    expect(run.mock.calls.map(([args]) => args)).toEqual([
      ["level", "new", "--level", "playground", "--log", "user://cli/agent.ndjson"],
      ["step", "--inputs", "RIGHT*30,RIGHT+JUMP*12", "--log", "user://cli/agent.ndjson"],
    ]);
  });

  it("rejects bad input without running the CLI", async () => {
    const run = runner();
    const client = await connect(run);
    expect((await call(client, "act", { mask: "SIDEWAYS" })).isError).toBe(true);
    expect((await call(client, "step", { inputs: "RIGHT*3", ticks: 3 })).isError).toBe(true);
    expect(run).not.toHaveBeenCalled();
  });

  it("turns a usage error (exit 2) into a tool error with the CLI's output and stderr", async () => {
    const run = runner({
      kind: "exited",
      code: 2,
      signal: null,
      stdout: '{"error":"no level castle (levels: playground, sandbox)"}\n',
      stderr: "WARNING: something Godot said\n",
    });
    const result = await call(await connect(run), "level_new", { level: "castle" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("exited with code 2 (a usage error)");
    expect(result.text).toContain("no level castle (levels: playground, sandbox)");
    expect(result.text).toContain("WARNING: something Godot said");
  });

  it("turns a failed replay (exit 1) into a tool error that keeps the report", async () => {
    const run = runner({ kind: "exited", code: 1, signal: null, stdout: '{"ok":false,"mismatches":[{"tick":60}]}', stderr: "" });
    const result = await call(await connect(run), "replay_load", { path: "res://bug.ndjson" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("exited with code 1");
    expect(result.text).toContain('"mismatches":[{"tick":60}]');
  });

  it("turns Godot errors on stderr into a tool error", async () => {
    const run = runner({
      kind: "exited",
      code: 1,
      signal: null,
      stdout: "",
      stderr: "Could not start Godot (godot): spawn godot ENOENT. Set GODOT_BIN.\n",
    });
    const result = await call(await connect(run), "observe", { format: "json" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("Set GODOT_BIN");
  });

  it("reports a timeout as a tool error", async () => {
    const run = runner({ kind: "timedOut", timeoutMs: 60_000, stdout: "", stderr: "replaying...\n" });
    const result = await call(await connect(run), "step", { ticks: 100_000 });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("did not finish within 60000 ms");
    expect(result.text).toContain("replaying...");
  });

  it("reports a CLI that could not run as a tool error", async () => {
    const result = await call(await connect(runner({ kind: "failed", message: "spawn node ENOENT" })), "observe", {});
    expect(result).toEqual({ isError: true, text: "Could not run the CLI: spawn node ENOENT" });
  });

  it("runs calls one at a time, in order", async () => {
    const events: string[] = [];
    const run = vi.fn<CliRunner>(async (args) => {
      events.push(`start ${args[0]}`);
      await new Promise((done) => setTimeout(done, 20));
      events.push(`end ${args[0]}`);
      return OK;
    });
    const client = await connect(run);
    await Promise.all([call(client, "act", { mask: "RIGHT" }), call(client, "observe", {})]);
    expect(events).toEqual(["start act", "end act", "start observe", "end observe"]);
  });
});
