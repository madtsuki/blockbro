import { describe, expect, it } from "vitest";
import { uploadLevelRunRequestSchema } from "@blockbro/contracts";
import { LevelTimeError, MAX_LEVEL_RUN_TICKS, validateLevelTicks } from "./levelTime.js";

// Ported from the Unity-era API's src/routes/scene-time.test.ts, in ticks (600 = the old 10,000 ms
// target). Its "rejects slower overwrites" case is gone: every level run is its own row now, and
// calculateXp's test moved to packages/contracts with the XP formula.

describe("validateLevelTicks", () => {
  it("rejects non-positive times", () => {
    expect(() => validateLevelTicks(0, 600)).toThrow(LevelTimeError);
    expect(() => validateLevelTicks(-1, 600)).toThrow(LevelTimeError);
  });

  it("rejects times above the two hour cap", () => {
    expect(MAX_LEVEL_RUN_TICKS).toBe(432_000);
    expect(() => validateLevelTicks(MAX_LEVEL_RUN_TICKS + 1, 600)).toThrow(LevelTimeError);
  });

  it("rejects times far faster than the target", () => {
    expect(() => validateLevelTicks(5, 600)).toThrow(LevelTimeError);
    expect(() => validateLevelTicks(6, 600)).not.toThrow();
  });

  it("allows a time slower than the target", () => {
    expect(() => validateLevelTicks(720, 600)).not.toThrow();
  });
});

describe("claimed ticks", () => {
  const upload = { level: "dawn", exit: 1, log: "{}" };

  // The Unity-era route took a time as a number or a string and called Number() on it, so a German
  // PC's "12345,6" became NaN and "640" passed as a number.
  it("are JSON integers: strings, decimals and locale formats are refused", () => {
    expect(uploadLevelRunRequestSchema.safeParse({ ...upload, ticks: 640 }).success).toBe(true);
    for (const ticks of ["640", "12345,6", 640.5, "6.4e2", null]) {
      expect(uploadLevelRunRequestSchema.safeParse({ ...upload, ticks }).success).toBe(false);
    }
  });
});
