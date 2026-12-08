import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { godotPath, type Verb, VERBS } from "./verbs.ts";

const ROOT = resolve("/repo");
const FROM_ROOT = ROOT.replaceAll("\\", "/");
const ELSEWHERE = resolve("/elsewhere/b.ndjson");

function verb(name: string): Verb {
  const found = VERBS.find((candidate) => candidate.name === name);
  if (found === undefined) {
    throw new Error(`no verb ${name}`);
  }
  return found;
}

describe("godotPath", () => {
  it("keeps res:// and user:// paths", () => {
    expect(godotPath("res://tests/replays/a.ndjson", ROOT)).toBe("res://tests/replays/a.ndjson");
    expect(godotPath("user://cli/session.ndjson", ROOT)).toBe("user://cli/session.ndjson");
  });

  it("reads relative paths from the repo root, with forward slashes", () => {
    expect(godotPath("runs/a.ndjson", ROOT)).toBe(`${FROM_ROOT}/runs/a.ndjson`);
    expect(godotPath("--log", ROOT)).toBe(`${FROM_ROOT}/--log`);
  });

  it("keeps absolute paths", () => {
    expect(godotPath(ELSEWHERE, ROOT)).toBe(ELSEWHERE.replaceAll("\\", "/"));
  });
});

describe("CLI arguments", () => {
  it.each<[string, Record<string, unknown>, string[]]>([
    ["level_new", { level: "playground" }, ["level", "new", "--level", "playground"]],
    [
      "level_new",
      { level: "sandbox", seed: -7, log: "user://cli/agent.ndjson" },
      ["level", "new", "--level", "sandbox", "--seed", "-7", "--log", "user://cli/agent.ndjson"],
    ],
    ["step", {}, ["step"]],
    ["step", { ticks: 30 }, ["step", "--ticks", "30"]],
    ["step", { inputs: "RIGHT*30,RIGHT+JUMP*12,NONE*20" }, ["step", "--inputs", "RIGHT*30,RIGHT+JUMP*12,NONE*20"]],
    ["step", { inputs: "JUMP,ACT*2,6*3" }, ["step", "--inputs", "JUMP,ACT*2,6*3"]],
    ["step", { ticks: 300, random: 42 }, ["step", "--ticks", "300", "--random", "42"]],
    ["step", { ticks: 5, log: "runs/s.ndjson" }, ["step", "--ticks", "5", "--log", `${FROM_ROOT}/runs/s.ndjson`]],
    ["act", { mask: "RIGHT+JUMP" }, ["act", "--mask", "RIGHT+JUMP"]],
    ["act", { mask: "NONE", ticks: 12, log: "user://a" }, ["act", "--mask", "NONE", "--ticks", "12", "--log", "user://a"]],
    ["observe", {}, ["observe", "--format", "ascii"]],
    ["observe", { format: "json", log: "user://a" }, ["observe", "--format", "json", "--log", "user://a"]],
    ["replay_load", { path: "res://tests/replays/x.ndjson" }, ["replay", "load", "res://tests/replays/x.ndjson"]],
    [
      "replay_load",
      { path: "bug.ndjson", log: "user://cli/bug.ndjson" },
      ["replay", "load", `${FROM_ROOT}/bug.ndjson`, "--log", "user://cli/bug.ndjson"],
    ],
    ["replay_seek", { tick: 40 }, ["replay", "seek", "40"]],
    ["replay_seek", { tick: 0, truncate: false }, ["replay", "seek", "0"]],
    ["replay_seek", { tick: 40, truncate: true, log: "user://a" }, ["replay", "seek", "40", "--truncate", "--log", "user://a"]],
    ["replay_diff", { a: "a.ndjson", b: ELSEWHERE }, ["replay", "diff", `${FROM_ROOT}/a.ndjson`, ELSEWHERE.replaceAll("\\", "/")]],
  ])("%s %j", (name, input, expected) => {
    expect(verb(name).args(input, ROOT)).toEqual(expected);
  });
});

describe("input checks", () => {
  it.each<[string, Record<string, unknown>]>([
    ["level_new", {}],
    ["level_new", { level: "--log" }],
    ["level_new", { level: "../secret" }],
    ["level_new", { level: "sandbox", seed: 1.5 }],
    ["step", { ticks: 0 }],
    ["step", { inputs: "RIGHT*30,JUMPY*2" }],
    ["step", { inputs: "RIGHT*0" }],
    ["step", { inputs: "RIGHT*30", ticks: 30 }],
    ["step", { inputs: "RIGHT*30", random: 4 }],
    ["act", {}],
    ["act", { mask: "--log" }],
    ["act", { mask: "right" }],
    ["act", { mask: "RIGHT JUMP" }],
    ["observe", { format: "xml" }],
    ["replay_load", {}],
    ["replay_load", { path: "" }],
    ["replay_seek", { tick: -1 }],
    ["replay_diff", { a: "a.ndjson" }],
  ])("%s rejects %j", (name, input) => {
    expect(() => verb(name).args(input, ROOT)).toThrow();
  });
});
