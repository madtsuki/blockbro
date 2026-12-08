import type { AdventureLevel } from "./levels.js";

/**
 * XP thresholds, ported from the Unity-era API's `player-level.json`: entry `n - 1` is the most XP
 * a player can have and still be level `n`. Past the last entry a player stays at the last level.
 */
export const PLAYER_LEVEL_MAX_XP = [
  1500, 4000, 7500, 12000, 17500, 24000, 31500, 40000, 49500, 60000,
  71500, 84000, 97500, 112000, 127500, 144000, 161500, 180000, 199500, 220000,
  262500, 286000, 310500, 336000, 362500, 390000, 418500, 448000, 478500, 510000,
  542500, 576000, 610500, 646000, 682500, 720000, 758500, 798000, 838500, 880000,
  984000, 1029000, 1075000, 1122000, 1170000, 1219000, 1269000, 1320000, 1372000, 1425000,
  1632000, 1690000, 1749000, 1809000, 1870000, 1932000, 1995000, 2059000, 2124000, 2190000,
  2623000, 2697000, 2772000, 2848000, 2925000, 3003000, 3082000, 3162000, 3243000, 3325000,
  3408000, 3492000, 3577000, 3663000, 3750000, 3838000, 3927000, 4017000, 4108000, 4200000,
  5265000, 5371000, 5478000, 5586000, 5695000, 5805000, 5916000, 6028000, 6141000, 6255000,
  6370000, 6486000, 6603000, 6721000, 6840000, 6960000, 7081000, 7203000, 7326000, 7450000,
] as const;

/** The highest player level. */
export const MAX_PLAYER_LEVEL = PLAYER_LEVEL_MAX_XP.length;

/**
 * XP for clearing `level` in `ticks` (GDD §4): base XP × difficulty × target time ÷ player time,
 * with a floor of half the base XP. Integer maths: difficulty is taken in hundredths and the
 * result is rounded down, so every platform computes the same number.
 */
export function xpForLevelRun(level: Pick<AdventureLevel, "base_xp" | "difficulty" | "target_ticks">, ticks: number): number {
  if (!Number.isSafeInteger(ticks) || ticks < 1) {
    throw new RangeError(`ticks must be a positive integer, got ${ticks}`);
  }
  const difficultyHundredths = Math.round(level.difficulty * 100);
  // Bounded by the level schema: 10,000 × 10,000 × 432,000 is far below 2^53, so it is exact.
  const earned = divideRoundingDown(level.base_xp * difficultyHundredths * level.target_ticks, 100 * ticks);
  return Math.max(earned, divideRoundingDown(level.base_xp, 2));
}

/** Integer division of non-negative safe integers, without a floating-point quotient. */
function divideRoundingDown(dividend: number, divisor: number): number {
  return (dividend - (dividend % divisor)) / divisor;
}
