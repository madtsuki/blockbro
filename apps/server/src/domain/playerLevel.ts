import { PLAYER_LEVEL_MAX_XP } from "@blockbro/contracts";

export interface PlayerLevel {
  /** 1 to MAX_PLAYER_LEVEL. */
  readonly level: number;
  /** The XP bar for this level runs from levelStartXp to levelEndXp. At the last level, XP keeps
   * counting past levelEndXp. */
  readonly levelStartXp: number;
  readonly levelEndXp: number;
}

/**
 * A player's level for the XP they have banked: level n holds up to `PLAYER_LEVEL_MAX_XP[n - 1]`,
 * and past the end of the table a player stays at the last level. Derived from XP on every read,
 * so there is no stored level to drift.
 *
 * Replaces the Unity-era `applyCompletionStats` loop, which stepped up from the stored level while
 * XP was past the next threshold and read a missing threshold as 0: past the end of the table every
 * step "passed", and a level 100 player with more than the last threshold became level 200.
 */
export function playerLevelForXp(xp: number): PlayerLevel {
  if (!Number.isSafeInteger(xp) || xp < 0) {
    throw new RangeError(`XP must be a non-negative integer, got ${xp}`);
  }
  let levelStartXp = 0;
  for (const [index, levelEndXp] of PLAYER_LEVEL_MAX_XP.entries()) {
    if (xp <= levelEndXp || index === PLAYER_LEVEL_MAX_XP.length - 1) {
      return { level: index + 1, levelStartXp, levelEndXp };
    }
    levelStartXp = levelEndXp;
  }
  throw new Error("PLAYER_LEVEL_MAX_XP is empty");
}
