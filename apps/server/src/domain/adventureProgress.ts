/**
 * An adventure run's running totals, ported from the Unity-era API's `UpdateSceneTime`
 * (`api/src/routes/session-scene.ts`): each cleared level adds its time and XP, and a door to the
 * end completes the run. Once completed it stays completed.
 */
export interface AdventureTotals {
  readonly levelCount: number;
  readonly totalTicks: number;
  readonly totalXp: number;
  readonly completed: boolean;
}

export interface LevelResult {
  readonly ticks: number;
  readonly xp: number;
}

export interface AdventureUpdate {
  readonly totals: AdventureTotals;
  /** True only for the level that completes the run, so completion stats apply once. */
  readonly justCompleted: boolean;
}

export const NEW_ADVENTURE: AdventureTotals = { levelCount: 0, totalTicks: 0, totalXp: 0, completed: false };

export function addLevelResult(totals: AdventureTotals, result: LevelResult, reachesEnd: boolean): AdventureUpdate {
  return {
    totals: {
      levelCount: totals.levelCount + 1,
      totalTicks: totals.totalTicks + result.ticks,
      totalXp: totals.totalXp + result.xp,
      // The Unity-era route set `completed` to whether this scene was final, so a later scene
      // un-completed the session.
      completed: totals.completed || reachesEnd,
    },
    justCompleted: reachesEnd && !totals.completed,
  };
}
