import { describe, expect, it } from "vitest";
import { checkRunLog } from "./runLog.js";

/** A log as `RunLog.to_ndjson()` writes it. */
function runLog(options: { level?: string; endTick?: number; result?: string; records?: object[] } = {}): string {
  const header = {
    type: "header",
    format: 1,
    game_version: "0.1.0",
    commit: "dev",
    sim_version: 1,
    tuning_hash: "0123456789abcdef",
    level: options.level ?? "dawn",
    level_hash: "fedcba9876543210",
    seed: 1,
    platform: "Windows",
  };
  const records = options.records ?? [
    { type: "input", tick: 0, mask: 2 },
    { type: "ev", tick: 12, name: "player_jumped", data: {} },
    { type: "hash", tick: 60, hash: "00112233aabbccdd" },
    { type: "marker", tick: 61, kind: "bookmark", note: "" },
  ];
  const end = { type: "end", tick: options.endTick ?? 90, result: options.result ?? "cleared", hash: "aabbccdd00112233" };
  return [header, ...records, end].map((record) => JSON.stringify(record)).join("\n") + "\n";
}

describe("checkRunLog", () => {
  it("accepts a log as the game writes it", () => {
    const check = checkRunLog(runLog());
    expect(check.ok).toBe(true);
    if (check.ok) {
      expect(check.header.level).toBe("dawn");
      expect(check.end).toEqual({ type: "end", tick: 90, result: "cleared", hash: "aabbccdd00112233" });
      expect(check.recordCount).toBe(4);
    }
  });

  it("accepts a seed past 2^53 and Windows line endings", () => {
    const text = runLog().replace('"seed":1', '"seed":9223372036854775807').replaceAll("\n", "\r\n");
    expect(checkRunLog(text).ok).toBe(true);
  });

  it("needs the header first and the end last", () => {
    const lines = runLog().trim().split("\n");
    expect(checkRunLog(lines.slice(1).join("\n")).ok).toBe(false);
    expect(checkRunLog(lines.slice(0, -1).join("\n")).ok).toBe(false);
    expect(checkRunLog("").ok).toBe(false);
  });

  it("refuses another format, a bad hash and an unknown result", () => {
    expect(checkRunLog(runLog().replace('"format":1', '"format":2')).ok).toBe(false);
    expect(checkRunLog(runLog().replace("aabbccdd00112233", "AABBCCDD00112233")).ok).toBe(false);
    expect(checkRunLog(runLog({ result: "won" })).ok).toBe(false);
  });

  it("refuses records out of tick order, after the end or of unknown type", () => {
    const backwards = checkRunLog(runLog({ records: [{ type: "input", tick: 10, mask: 1 }, { type: "input", tick: 5, mask: 0 }] }));
    expect(backwards.ok).toBe(false);
    if (!backwards.ok) {
      expect(backwards.errors[0]).toMatch(/line 3: tick 5 is before tick 10/);
    }
    expect(checkRunLog(runLog({ records: [{ type: "input", tick: 120, mask: 1 }] })).ok).toBe(false);
    expect(checkRunLog(runLog({ records: [{ type: "teleport", tick: 1 }] })).ok).toBe(false);
    expect(checkRunLog(runLog({ records: [{ type: "input", tick: 1.5, mask: 1 }] })).ok).toBe(false);
  });

  it("reports lines that are not JSON, with their numbers", () => {
    const check = checkRunLog(runLog().replace('{"type":"ev"', "{oops"));
    expect(check.ok).toBe(false);
    if (!check.ok) {
      expect(check.errors).toContain("line 3: not JSON");
    }
  });
});
