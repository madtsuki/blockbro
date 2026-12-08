import { describe, expect, it } from "vitest";
import { MAX_PLAYER_LEVEL, PLAYER_LEVEL_MAX_XP, xpForLevelRun } from "./xp.js";

const DAWN = { base_xp: 100, difficulty: 1, target_ticks: 600 };

describe("PLAYER_LEVEL_MAX_XP", () => {
  it("is the Unity table: 100 levels, strictly increasing", () => {
    expect(MAX_PLAYER_LEVEL).toBe(100);
    expect(PLAYER_LEVEL_MAX_XP[0]).toBe(1500);
    expect(PLAYER_LEVEL_MAX_XP[20]).toBe(262500);
    expect(PLAYER_LEVEL_MAX_XP[99]).toBe(7450000);
    for (let index = 1; index < PLAYER_LEVEL_MAX_XP.length; index += 1) {
      expect(PLAYER_LEVEL_MAX_XP[index]).toBeGreaterThan(PLAYER_LEVEL_MAX_XP[index - 1] ?? Infinity);
    }
  });
});

describe("xpForLevelRun", () => {
  it("pays base XP × difficulty at the target time", () => {
    expect(xpForLevelRun(DAWN, 600)).toBe(100);
    expect(xpForLevelRun({ ...DAWN, difficulty: 3 }, 600)).toBe(300);
  });

  it("pays more for beating the target and rounds down", () => {
    expect(xpForLevelRun(DAWN, 300)).toBe(200);
    // 100 × 600 / 599 = 100.17
    expect(xpForLevelRun(DAWN, 599)).toBe(100);
    // Crystaline: 200 × 3.5 × 4033 / 4000 = 705.775
    expect(xpForLevelRun({ base_xp: 200, difficulty: 3.5, target_ticks: 4033 }, 4000)).toBe(705);
  });

  it("never pays less than half the base XP", () => {
    expect(xpForLevelRun(DAWN, 1200)).toBe(50);
    expect(xpForLevelRun(DAWN, 432_000)).toBe(50);
    // The Unity formula added base/2 below the base, so 601 ticks paid 149 XP and 600 paid 100.
    expect(xpForLevelRun(DAWN, 601)).toBe(99);
  });

  it("is the same integer on every platform (no floating-point quotient)", () => {
    // Vortex, difficulty 1.5 taken as 150 hundredths: 115 × 150 × 812 / (100 × 7) = 20010 exactly.
    expect(xpForLevelRun({ base_xp: 115, difficulty: 1.5, target_ticks: 812 }, 7)).toBe(20010);
  });

  it("refuses times that are not whole positive ticks", () => {
    expect(() => xpForLevelRun(DAWN, 0)).toThrow(RangeError);
    expect(() => xpForLevelRun(DAWN, 12.5)).toThrow(RangeError);
    expect(() => xpForLevelRun(DAWN, Number.NaN)).toThrow(RangeError);
  });
});
