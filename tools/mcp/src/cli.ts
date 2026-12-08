// Runs the agent CLI as a child process: `node apps/blockbro/scripts/godot.mjs cli -- <args>`, the
// command `pnpm -s game:cli` runs, with a time limit.

import { type ChildProcess, spawn } from "node:child_process";

/** How a CLI call ended. */
export type CliResult =
  | {
      readonly kind: "exited";
      /** null when a signal stopped the process. */
      readonly code: number | null;
      readonly signal: string | null;
      readonly stdout: string;
      readonly stderr: string;
    }
  | { readonly kind: "timedOut"; readonly timeoutMs: number; readonly stdout: string; readonly stderr: string }
  | { readonly kind: "cancelled" }
  | { readonly kind: "failed"; readonly message: string };

export interface RunOptions {
  /** Stops the CLI when aborted, as when the MCP client cancels the call. */
  readonly signal?: AbortSignal;
}

export type CliRunner = (args: readonly string[], options?: RunOptions) => Promise<CliResult>;

export interface CliCommand {
  readonly command: string;
  /** Arguments before the call's own. */
  readonly args: readonly string[];
  readonly cwd: string;
  readonly timeoutMs: number;
}

export function createCliRunner(cli: CliCommand): CliRunner {
  return (args, options = {}) =>
    new Promise((resolve) => {
      const { signal } = options;
      if (signal?.aborted === true) {
        resolve({ kind: "cancelled" });
        return;
      }
      const child = spawn(cli.command, [...cli.args, ...args], {
        cwd: cli.cwd,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
        // Its own process group outside Windows, so stopping it also stops the Godot it started
        // (stopTree says how Windows does that).
        detached: process.platform !== "win32",
      });
      let stdout = "";
      let stderr = "";
      child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
        stdout += chunk;
      });
      child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
        stderr += chunk;
      });

      let stopped: "timedOut" | "cancelled" | undefined;
      const stop = (reason: "timedOut" | "cancelled"): void => {
        if (stopped === undefined) {
          stopped = reason;
          stopTree(child);
        }
      };
      const timer = setTimeout(() => stop("timedOut"), cli.timeoutMs);
      const onAbort = (): void => stop("cancelled");
      signal?.addEventListener("abort", onAbort, { once: true });

      const finish = (result: CliResult): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        resolve(result);
      };
      const stoppedResult = (reason: "timedOut" | "cancelled"): CliResult =>
        reason === "timedOut" ? { kind: "timedOut", timeoutMs: cli.timeoutMs, stdout, stderr } : { kind: "cancelled" };

      child.on("error", (error) => finish({ kind: "failed", message: error.message }));
      // A stopped call ends when the process does; a finished one waits for all of its output.
      child.on("exit", () => {
        if (stopped !== undefined) {
          finish(stoppedResult(stopped));
        }
      });
      child.on("close", (code, exitSignal) => {
        finish(stopped === undefined ? { kind: "exited", code, signal: exitSignal, stdout, stderr } : stoppedResult(stopped));
      });
    });
}

/**
 * Stops the child and what it started (godot.mjs runs Godot as its own child). Outside Windows the
 * child leads its own process group, so the whole group is stopped. On Windows Node puts each child
 * it spawns in a job object that ends with the parent, so Godot ends with godot.mjs.
 */
function stopTree(child: ChildProcess): void {
  if (process.platform !== "win32" && child.pid !== undefined) {
    try {
      process.kill(-child.pid, "SIGKILL");
      return;
    } catch {
      // The group is already gone; stop the child alone.
    }
  }
  child.kill("SIGKILL");
}

/**
 * Runs one call at a time, in the order they arrive. Calls on a session read and rewrite one log
 * file, so overlapping calls would lose moves.
 */
export function oneAtATime(run: CliRunner): CliRunner {
  let previous: Promise<unknown> = Promise.resolve();
  return (args, options) => {
    const next = previous.then(() => run(args, options));
    previous = next.catch(() => undefined);
    return next;
  };
}
