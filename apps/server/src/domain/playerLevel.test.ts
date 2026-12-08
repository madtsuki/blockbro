import { MAX_PLAYER_LEVEL, PLAYER_LEVEL_MAX_XP } from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { playerLevelForXp } from "./playerLevel.js";

describe("playerLevelForXp", () => {
  it("starts at level 1 and stays there up to the first threshold", () => {
    expect(playerLevelForXp(0)).toEqual({ level: 1, levelStartXp: 0, levelEndXp: 1500 });
    expect(playerLevelForXp(1500).level).toBe(1);
  });

  it("steps up past each threshold, several at once", () => {
    expect(playerLevelForXp(1501)).toEqual({ level: 2, levelStartXp: 1500, levelEndXp: 4000 });
    expect(playerLevelForXp(4001).level).toBe(3);
    expect(playerLevelForXp(60_000).level).toBe(10);
  });

  it("puts every threshold at the top of its own level", () => {
    for (const [index, maxXp] of PLAYER_LEVEL_MAX_XP.entries()) {
      expect(playerLevelForXp(maxXp).level).toBe(index + 1);
    }
  });

  // The Unity-era loop read the threshold past the table as 0, so level 100 with 7,450,001 XP
  // stepped on to level 200.
  it("stays at the last level past the end of the table", () => {
    const lastThreshold = PLAYER_LEVEL_MAX_XP[MAX_PLAYER_LEVEL - 1] ?? 0;
    expect(playerLevelForXp(lastThreshold + 1).level).toBe(MAX_PLAYER_LEVEL);
    expect(playerLevelForXp(Number.MAX_SAFE_INTEGER)).toEqual({
      level: MAX_PLAYER_LEVEL,
      levelStartXp: PLAYER_LEVEL_MAX_XP[MAX_PLAYER_LEVEL - 2],
      levelEndXp: lastThreshold,
    });
  });

  it("refuses XP that is not a non-negative integer", () => {
    expect(() => playerLevelForXp(-1)).toThrow(RangeError);
    expect(() => playerLevelForXp(1.5)).toThrow(RangeError);
  });
});
