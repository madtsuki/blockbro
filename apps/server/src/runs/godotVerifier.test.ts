import { existsSync } from "node:fs";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getLevel, RUN_LOG_FORMAT, runLogEndSchema, runLogHeaderSchema } from "@blockbro/contracts";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  chooseVerifier,
  DEFAULT_VERIFIER_BINARY,
  DEFAULT_VERIFIER_PACK,
  godotVerifier,
  packFor,
  readVerdict,
  verifierArgs,
  type ProcessOptions,
  type RunProcess,
} from "./godotVerifier.js";
import type { RunToVerify } from "./verifier.js";

const LOG = '{"type":"header"}\n{"type":"end","tick":812}\n';

function runToVerify(): RunToVerify {
  const level = getLevel("dawn");
  if (level === undefined) {
    throw new Error("the contracts have no dawn");
  }
  return {
    playerId: "0b8a3e8e-5f8e-4c35-9d43-3b6f0b0f5a11",
    levelId: "dawn",
    level,
    exit: 1,
    claimedTicks: 812,
    log: LOG,
    header: runLogHeaderSchema.parse({
      type: "header",
      format: RUN_LOG_FORMAT,
      game_version: "0.1.0",
      commit: "abc",
      sim_version: 1,
      tuning_hash: "0123456789abcdef",
      level: "dawn",
      level_hash: "0123456789abcdef",
      seed: 1,
      platform: "Linux",
    }),
    end: runLogEndSchema.parse({ type: "end", tick: 812, result: "cleared", hash: "0123456789abcdef" }),
  };
}

interface Call {
  readonly file: string;
  readonly args: readonly string[];
  readonly options: ProcessOptions;
  readonly log: string;
  readonly logPath: string;
}

/** A RunProcess that records each call (and the log file as it was then) and prints `stdout`. */
function fakeProcess(stdout: string | Error): { run: RunProcess; calls: Call[] } {
  const calls: Call[] = [];
  const run: RunProcess = async (file, args, options) => {
    const logPath = args[args.indexOf("--verify") + 1] ?? "";
    calls.push({ file, args, options, log: await readFile(logPath, "utf8"), logPath });
    if (stdout instanceof Error) {
      throw stdout;
    }
    return stdout;
  };
  return { run, calls };
}

let scratch: string;
let binary: string;

beforeEach(async () => {
  scratch = await mkdtemp(join(tmpdir(), "godot-verifier-test-"));
  binary = join(scratch, "blockbro-verifier.x86_64");
  await writeFile(binary, "#!/bin/sh\n", { mode: 0o755 });
});

afterEach(async () => {
  await rm(scratch, { recursive: true, force: true });
});

describe("readVerdict", () => {
  it("maps the build's verdicts to how the run is stored", () => {
    expect(readVerdict('Godot Engine v4.7.2\nverdict: {"status":"verified","ticks":812,"ms":40}\n')).toEqual({ status: "verified" });
    expect(readVerdict('verdict: {"status":"rejected","reason":"the run leaves through door 2, not 1"}')).toEqual({
      status: "rejected",
      reason: "the run leaves through door 2, not 1",
    });
    expect(readVerdict('verdict: {"status":"unverifiable","reason":"recorded with different tuning"}')).toEqual({
      status: "unverified",
      reason: "recorded with different tuning",
    });
  });

  it("leaves the run unverified when the output cannot be read", () => {
    expect(readVerdict("Godot Engine v4.7.2\n")).toEqual({ status: "unverified", reason: "the verifier printed no verdict" });
    expect(readVerdict("verdict: {nope")).toMatchObject({ status: "unverified", reason: "the verifier's verdict is not JSON" });
    expect(readVerdict('verdict: {"status":"verified"}')).toMatchObject({ status: "unverified" });
    expect(readVerdict('verdict: {"status":"rejected","reason":""}')).toMatchObject({ status: "unverified" });
    expect(readVerdict('verdict: {"status":"great"}')).toMatchObject({ status: "unverified" });
  });
});

describe("godotVerifier", () => {
  it("runs the build on the log in a scratch folder and removes it afterwards", async () => {
    const { run, calls } = fakeProcess('verdict: {"status":"verified","ticks":812}\n');
    const verifier = godotVerifier({ binary, pack: packFor(binary), timeoutMs: 1234, scratch, run });
    await expect(verifier.verify(runToVerify())).resolves.toEqual({ status: "verified" });

    const [call] = calls;
    expect(call?.file).toBe(binary);
    expect(call?.log).toBe(LOG);
    expect(call?.args).toEqual(verifierArgs(call?.logPath ?? "", runToVerify()));
    expect(call?.args.slice(0, 3)).toEqual(["--headless", "--", "--verify"]);
    expect(call?.args.slice(-6)).toEqual(["--level", "dawn", "--exit", "1", "--ticks", "812"]);
    expect(call?.options.timeoutMs).toBe(1234);
    const home = call?.options.env.HOME ?? "";
    expect(home.startsWith(join(scratch, "blockbro-verify-"))).toBe(true);
    expect(call?.options.env.XDG_DATA_HOME).toBe(join(home, "data"));
    expect(existsSync(home)).toBe(false);
  });

  it("passes the build's rejection on", async () => {
    const { run } = fakeProcess('verdict: {"status":"rejected","reason":"the inputs do not clear the level"}');
    const verifier = godotVerifier({ binary, pack: packFor(binary), timeoutMs: 1000, scratch, run });
    await expect(verifier.verify(runToVerify())).resolves.toEqual({ status: "rejected", reason: "the inputs do not clear the level" });
  });

  it("leaves the run unverified when the build fails or times out, and cleans up", async () => {
    const { run, calls } = fakeProcess(new Error("Command failed: killed by SIGKILL"));
    const verifier = godotVerifier({ binary, pack: packFor(binary), timeoutMs: 1000, scratch, run });
    await expect(verifier.verify(runToVerify())).resolves.toEqual({
      status: "unverified",
      reason: "the verifier failed: Command failed: killed by SIGKILL",
    });
    expect(existsSync(calls[0]?.options.env.HOME ?? "")).toBe(false);
  });

  it("leaves the run unverified when the build is gone", async () => {
    await rm(binary);
    const { run, calls } = fakeProcess("");
    const verifier = godotVerifier({ binary, pack: packFor(binary), timeoutMs: 1000, scratch, run });
    await expect(verifier.verify(runToVerify())).resolves.toMatchObject({ status: "unverified" });
    expect(calls).toHaveLength(0);
  });

  // Root may run any file, so the copy cannot be seen when the tests run as root.
  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("runs a copy with its pack when the build lost its executable bit", async () => {
    await chmod(binary, 0o644);
    await writeFile(packFor(binary), "pack");
    const { run, calls } = fakeProcess('verdict: {"status":"verified","ticks":812}');
    const verifier = godotVerifier({ binary, pack: packFor(binary), timeoutMs: 1000, scratch, run });
    await expect(verifier.verify(runToVerify())).resolves.toEqual({ status: "verified" });
    const copy = calls[0]?.file ?? "";
    expect(copy).toBe(join(scratch, "blockbro-verifier", "blockbro-verifier.x86_64"));
    expect((await stat(copy)).mode & 0o111).not.toBe(0);
    expect(await readFile(packFor(copy), "utf8")).toBe("pack");
  });
});

describe("chooseVerifier", () => {
  const settings = { timeoutMs: 1000 };

  it("finds the build and its pack beside the server by default", () => {
    expect(packFor(DEFAULT_VERIFIER_BINARY)).toBe(DEFAULT_VERIFIER_PACK);
    expect(DEFAULT_VERIFIER_BINARY.replaceAll("\\", "/")).toMatch(/apps\/server\/verifier\/blockbro-verifier\.x86_64$/);
    const seen: string[] = [];
    const chosen = chooseVerifier({ ...settings, mode: "auto" }, (path) => {
      seen.push(path);
      return true;
    });
    expect(chosen.verifier).toBeDefined();
    expect(seen).toEqual([DEFAULT_VERIFIER_BINARY, DEFAULT_VERIFIER_PACK]);
  });

  it("stores runs unverified without a build, unless the build is required", () => {
    const none = (): boolean => false;
    const auto = chooseVerifier({ ...settings, mode: "auto" }, none);
    expect(auto.verifier).toBeUndefined();
    expect(auto.note).toContain("stored unverified");
    expect(() => chooseVerifier({ ...settings, mode: "on", path: "nowhere/b.x86_64" }, none)).toThrow(/RUN_VERIFIER=on/);
    expect(chooseVerifier({ ...settings, mode: "off" }, () => true).verifier).toBeUndefined();
  });

  it("uses RUN_VERIFIER_PATH when given", async () => {
    expect(() => chooseVerifier({ ...settings, mode: "on", path: binary }, existsSync)).toThrow(/blockbro-verifier\.pck/);
    await writeFile(packFor(binary), "");
    const chosen = chooseVerifier({ ...settings, mode: "on", path: binary }, existsSync);
    expect(chosen.verifier).toBeDefined();
    expect(chosen.note).toBe(`Run verifier: ${binary}`);
  });
});
