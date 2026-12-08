import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { afterEach, describe, expect, it } from "vitest";

// The real entry point over stdio, as an MCP client starts it. Godot is pointed at a binary that
// does not exist, so the call runs through godot.mjs and comes back as a tool error.

const MAIN = resolve(import.meta.dirname, "main.ts");

let client: Client | undefined;
afterEach(async () => {
  await client?.close();
  client = undefined;
});

describe("main", () => {
  it("serves the tools on stdio and reports a missing Godot as a tool error", async () => {
    client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [MAIN],
        env: { ...getDefaultEnvironment(), GODOT_BIN: "blockbro-no-such-godot" },
        stderr: "ignore",
      }),
    );
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toContain("observe");

    const result = CallToolResultSchema.parse(await client.callTool({ name: "observe", arguments: {} }));
    const text = result.content.map((block) => (block.type === "text" ? block.text : "")).join("\n");
    expect(result.isError).toBe(true);
    expect(text).toContain("exited with code 1");
    expect(text).toContain("Could not start Godot (blockbro-no-such-godot)");
  }, 30_000);
});
