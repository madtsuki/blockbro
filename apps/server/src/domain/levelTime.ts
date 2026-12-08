import { MAX_LEVEL_RUN_TICKS } from "@blockbro/contracts";

/**
 * Sanity checks on a claimed level time, ported from the Unity-era API's `scene-time.ts` and
 * converted from milliseconds to ticks. They only catch impossible claims; the time is trusted
 * once the server has replayed the run's log (docs/MIGRATION.md phase 7).
 */
export const MIN_LEVEL_TICKS = 1;
export { MAX_LEVEL_RUN_TICKS };
/** A time under the target divided by this is impossibly fast. */
export const TOO_FAST_TARGET_RATIO = 100;

export class LevelTimeError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "LevelTimeError";
    this.status = status;
  }
}

export function validateLevelTicks(ticks: number, targetTicks: number): void {
  if (ticks < MIN_LEVEL_TICKS) {
    throw new LevelTimeError("Invalid level time.", 400);
  }
  if (ticks > MAX_LEVEL_RUN_TICKS) {
    throw new LevelTimeError("Level time exceeds the allowed maximum.", 400);
  }
  if (targetTicks > 0 && ticks < targetTicks / TOO_FAST_TARGET_RATIO) {
    throw new LevelTimeError("Level time is impossibly fast.", 400);
  }
}

/**
 * Reads a claimed time from a request body. Ported from the route (`UpdateSceneTime`), which took
 * a number or a string, because the Unity client sent `float.ToString()`.
 */
export function readClaimedTicks(value: string | number): number | undefined {
  const ticks = typeof value === "number" ? value : Number(value);
  return Number.isFinite(ticks) ? ticks : undefined;
}
