import { MAX_PLAYER_LEVEL, PLAYER_LEVEL_MAX_XP } from "@blockbro/contracts";

/**
 * A player's level after banking XP, ported from the Unity-era API's `applyCompletionStats`
 * (`api/src/routes/session-scene.ts`): from the current level, step up while the total XP is past
 * the level's threshold.
 */
export function levelAfter(currentLevel: number, totalXp: number): number {
  let level = currentLevel === 0 ? 1 : currentLevel;
  if (totalXp > maxXpOf(level)) {
    let newLevel = level;
    for (let step = 0; step < MAX_PLAYER_LEVEL; step += 1) {
      newLevel += 1;
      if (totalXp > maxXpOf(newLevel)) {
        continue;
      }
      break;
    }
    level = newLevel;
  }
  return level;
}

function maxXpOf(level: number): number {
  return PLAYER_LEVEL_MAX_XP[level - 1] ?? 0;
}
