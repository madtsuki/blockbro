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

/** An impossible claimed time; the server answers 400. */
export class LevelTimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LevelTimeError";
  }
}

export function validateLevelTicks(ticks: number, targetTicks: number): void {
  if (ticks < MIN_LEVEL_TICKS) {
    throw new LevelTimeError("Invalid level time.");
  }
  if (ticks > MAX_LEVEL_RUN_TICKS) {
    throw new LevelTimeError("Level time exceeds the allowed maximum.");
  }
  if (targetTicks > 0 && ticks < targetTicks / TOO_FAST_TARGET_RATIO) {
    throw new LevelTimeError("Level time is impossibly fast.");
  }
}

// The Unity-era route also read a claimed time from a string, because the Unity client sent
// `float.ToString()`: "12345,6" on a German PC. Claimed ticks now arrive only through
// `ticksSchema`, a JSON integer.
