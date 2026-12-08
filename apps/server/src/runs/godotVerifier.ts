import { execFile } from "node:child_process";
import { constants, existsSync } from "node:fs";
import { access, chmod, copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, parse, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { RunToVerify, RunVerifier, Verdict } from "./verifier.js";

/**
 * The game's verifier build (docs/VERIFY.md): CI exports it into `apps/server/verifier/` before a
 * deploy, so the server replays uploaded runs in the same sim the players ran. The path is spelled
 * out here so Vercel's file tracing ships the files with the function.
 */
export const DEFAULT_VERIFIER_BINARY = fileURLToPath(new URL("../../verifier/blockbro-verifier.x86_64", import.meta.url));
export const DEFAULT_VERIFIER_PACK = fileURLToPath(new URL("../../verifier/blockbro-verifier.pck", import.meta.url));

/** Godot looks for `name.pck` beside a binary `name.ext`. */
export function packFor(binary: string): string {
  const { dir, name } = parse(binary);
  return join(dir, `${name}.pck`);
}

export interface VerifierSettings {
  /** RUN_VERIFIER: `auto` uses the build when it is there, `on` needs it, `off` never uses it. */
  readonly mode: "auto" | "on" | "off";
  /** RUN_VERIFIER_PATH, relative to the working folder; DEFAULT_VERIFIER_BINARY without it. */
  readonly path?: string | undefined;
  readonly timeoutMs: number;
}

/**
 * The verifier the settings ask for, and a line for the log saying which. Throws when `on` and the
 * build (with its pack) is missing, so a broken deploy fails at start instead of verifying nothing.
 */
export function chooseVerifier(
  settings: VerifierSettings,
  exists: (path: string) => boolean = existsSync,
): { readonly verifier: RunVerifier | undefined; readonly note: string } {
  if (settings.mode === "off") {
    return { verifier: undefined, note: "Run verifier off (RUN_VERIFIER=off): level runs are stored unverified." };
  }
  const binary = settings.path === undefined ? DEFAULT_VERIFIER_BINARY : resolve(settings.path);
  const pack = packFor(binary);
  if (!exists(binary) || !exists(pack)) {
    const missing = `No run verifier build at ${binary} with ${pack}`;
    if (settings.mode === "on") {
      throw new Error(`${missing}, and RUN_VERIFIER=on (docs/VERIFY.md).`);
    }
    return { verifier: undefined, note: `${missing}: level runs are stored unverified.` };
  }
  return { verifier: godotVerifier({ binary, pack, timeoutMs: settings.timeoutMs }), note: `Run verifier: ${binary}` };
}

/** The line the build prints its verdict on (apps/blockbro/src/runlog/verify_command.gd). */
export const VERDICT_PREFIX = "verdict: ";

/** What the build prints after VERDICT_PREFIX. */
export const buildVerdictSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("verified"), ticks: z.number().int(), ms: z.number().optional() }),
  z.object({ status: z.literal("rejected"), reason: z.string().min(1), ms: z.number().optional() }),
  z.object({ status: z.literal("unverifiable"), reason: z.string().min(1), ms: z.number().optional() }),
]);

export interface ProcessOptions {
  readonly env: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
}

/** Runs `file` with `args` and resolves with its standard output; rejects if it fails or times out. */
export type RunProcess = (file: string, args: readonly string[], options: ProcessOptions) => Promise<string>;

/** Most a verdict and Godot's banner print; anything longer is a broken build. */
const MAX_OUTPUT_BYTES = 256 * 1024;

export const runProcess: RunProcess = (file, args, { env, timeoutMs }) =>
  new Promise((resolve, reject) => {
    execFile(
      file,
      [...args],
      { env, timeout: timeoutMs, killSignal: "SIGKILL", maxBuffer: MAX_OUTPUT_BYTES, encoding: "utf8", windowsHide: true },
      (error, stdout, stderr) => {
        if (error) {
          const detail = stderr.trim().split("\n").slice(-3).join(" | ");
          reject(new Error(`${error.message}${detail === "" ? "" : ` (${detail})`}`));
        } else {
          resolve(stdout);
        }
      },
    );
  });

export interface GodotVerifierOptions {
  readonly binary: string;
  readonly pack: string;
  readonly timeoutMs: number;
  /** Where each run gets a scratch folder: the log, and Godot's user data. Vercel allows only /tmp. */
  readonly scratch?: string;
  readonly run?: RunProcess;
}

/**
 * Replays each run in the verifier build. The build's verdict is final for the run itself; any
 * fault of ours (no build, a crash, a timeout, output we cannot read, a run from another build)
 * leaves the run unverified with the reason, for the route to log, rather than blaming the player.
 */
export function godotVerifier(options: GodotVerifierOptions): RunVerifier {
  const scratch = options.scratch ?? tmpdir();
  const run = options.run ?? runProcess;
  let executable: Promise<string> | undefined;

  return {
    async verify(toVerify: RunToVerify): Promise<Verdict> {
      let dir: string | undefined;
      try {
        executable ??= runnable(options.binary, options.pack, scratch);
        const binary = await executable;
        dir = await mkdtemp(join(scratch, "blockbro-verify-"));
        const logPath = join(dir, "run.ndjson");
        await writeFile(logPath, toVerify.log, "utf8");
        const stdout = await run(binary, verifierArgs(logPath, toVerify), {
          env: scratchEnv(dir),
          timeoutMs: options.timeoutMs,
        });
        return readVerdict(stdout);
      } catch (error) {
        executable = undefined;
        return { status: "unverified", reason: `the verifier failed: ${error instanceof Error ? error.message : String(error)}` };
      } finally {
        if (dir !== undefined) {
          await rm(dir, { recursive: true, force: true });
        }
      }
    },
  };
}

/**
 * The command line of apps/blockbro/src/runlog/verify_command.gd. Godot's release builds refuse
 * `--main-pack`, so the pack must sit beside the binary with the same name (`packFor`).
 */
export function verifierArgs(logPath: string, run: RunToVerify): string[] {
  return [
    "--headless",
    "--",
    "--verify",
    logPath,
    "--level",
    run.levelId,
    "--exit",
    String(run.exit),
    "--ticks",
    String(run.claimedTicks),
  ];
}

/** Godot keeps user data and logs under HOME and the XDG folders: point them all at `dir`. */
export function scratchEnv(dir: string): Record<string, string> {
  return {
    HOME: dir,
    XDG_DATA_HOME: join(dir, "data"),
    XDG_CONFIG_HOME: join(dir, "config"),
    XDG_CACHE_HOME: join(dir, "cache"),
  };
}

/** The verdict in the build's output, mapped to how the server stores the run. */
export function readVerdict(stdout: string): Verdict {
  const line = stdout
    .split("\n")
    .map((text) => text.trim())
    .findLast((text) => text.startsWith(VERDICT_PREFIX));
  if (line === undefined) {
    return { status: "unverified", reason: "the verifier printed no verdict" };
  }
  let value: unknown;
  try {
    value = JSON.parse(line.slice(VERDICT_PREFIX.length));
  } catch {
    return { status: "unverified", reason: "the verifier's verdict is not JSON" };
  }
  const parsed = buildVerdictSchema.safeParse(value);
  if (!parsed.success) {
    return { status: "unverified", reason: "the verifier's verdict has an unknown shape" };
  }
  const verdict = parsed.data;
  switch (verdict.status) {
    case "verified":
      return { status: "verified" };
    case "rejected":
      return { status: "rejected", reason: verdict.reason };
    case "unverifiable":
      return { status: "unverified", reason: verdict.reason };
  }
}

/**
 * The binary, or, when the deployment lost its executable bit, a copy in `scratch` made executable,
 * with a copy of the pack beside it where Godot looks.
 */
async function runnable(binary: string, pack: string, scratch: string): Promise<string> {
  try {
    await access(binary, constants.X_OK);
    return binary;
  } catch {
    const dir = join(scratch, "blockbro-verifier");
    await mkdir(dir, { recursive: true });
    const copy = join(dir, basename(binary));
    await copyFile(binary, copy);
    await copyFile(pack, packFor(copy));
    await chmod(copy, 0o755);
    return copy;
  }
}
