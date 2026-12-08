import { describe, expect, it, vi } from "vitest";
import { type CliResult, type CliRunner, createCliRunner, oneAtATime } from "./cli.ts";

// Real child processes (Node scripts standing in for Godot), so the timeout and stop paths run.

function nodeScript(script: string, timeoutMs = 10_000): CliRunner {
  return createCliRunner({ command: process.execPath, args: ["-e", script], cwd: import.meta.dirname, timeoutMs });
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function until(check: () => boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) {
      return true;
    }
    await new Promise((done) => setTimeout(done, 50));
  }
  return check();
}

const HANG = "setInterval(() => {}, 1000);";

describe("createCliRunner", () => {
  it("passes the call's arguments after its own and returns the output", async () => {
    const run = nodeScript("process.stdout.write(JSON.stringify(process.argv.slice(1)));");
    const result = await run(["step", "--inputs", "RIGHT*30,RIGHT+JUMP*12", "--log", "user://a b.ndjson"]);
    expect(result).toEqual({
      kind: "exited",
      code: 0,
      signal: null,
      stdout: JSON.stringify(["step", "--inputs", "RIGHT*30,RIGHT+JUMP*12", "--log", "user://a b.ndjson"]),
      stderr: "",
    });
  });

  it("returns a non-zero exit with stdout and stderr", async () => {
    const run = nodeScript("console.log('{\"error\":\"bad\"}'); console.error('details'); process.exit(2);");
    const result = await run([]);
    expect(result).toMatchObject({ kind: "exited", code: 2, stdout: '{"error":"bad"}\n' });
    expect(result.kind === "exited" ? result.stderr : "").toContain("details");
  });

  it("stops a call that runs past the timeout, with what it printed so far", async () => {
    const run = nodeScript(`console.error('replaying'); ${HANG}`, 500);
    const started = Date.now();
    const result = await run([]);
    expect(result).toMatchObject({ kind: "timedOut", timeoutMs: 500 });
    expect(result.kind === "timedOut" ? result.stderr : "").toContain("replaying");
    expect(Date.now() - started).toBeLessThan(8_000);
  });

  it("stops what the call started too, as godot.mjs starts Godot", async () => {
    const parent = [
      "const { spawn } = require('node:child_process');",
      `const child = spawn(process.execPath, ['-e', '${HANG}'], { stdio: 'ignore' });`,
      "console.log(child.pid);",
      HANG,
    ].join("\n");
    const result = await nodeScript(parent, 1_000)([]);
    expect(result.kind).toBe("timedOut");
    const grandchild = Number.parseInt(result.kind === "timedOut" ? result.stdout : "", 10);
    expect(grandchild).toBeGreaterThan(0);
    expect(await until(() => !isAlive(grandchild), 5_000)).toBe(true);
  });

  it("stops a call when it is cancelled", async () => {
    const controller = new AbortController();
    const pending = nodeScript(HANG)([], { signal: controller.signal });
    setTimeout(() => controller.abort(), 200);
    expect(await pending).toEqual({ kind: "cancelled" });
  });

  it("does not start a call that was already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await nodeScript("process.exit(0);")([], { signal: controller.signal })).toEqual({ kind: "cancelled" });
  });

  it("reports a command that cannot start", async () => {
    const run = createCliRunner({ command: "blockbro-no-such-command", args: [], cwd: import.meta.dirname, timeoutMs: 5_000 });
    const result = await run([]);
    expect(result.kind).toBe("failed");
    expect(result.kind === "failed" ? result.message : "").toContain("ENOENT");
  });
});

describe("oneAtATime", () => {
  it("starts a call only after the one before it ends, even when that one fails", async () => {
    const events: string[] = [];
    const done: CliResult = { kind: "cancelled" };
    const run = vi.fn<CliRunner>(async (args) => {
      events.push(`start ${args.join(" ")}`);
      await new Promise((done) => setTimeout(done, 20));
      events.push(`end ${args.join(" ")}`);
      if (args[0] === "fail") {
        throw new Error("boom");
      }
      return done;
    });
    const queued = oneAtATime(run);
    const results = await Promise.allSettled([queued(["fail"]), queued(["a"]), queued(["b"])]);
    expect(results.map((result) => result.status)).toEqual(["rejected", "fulfilled", "fulfilled"]);
    expect(events).toEqual(["start fail", "end fail", "start a", "end a", "start b", "end b"]);
  });
});
