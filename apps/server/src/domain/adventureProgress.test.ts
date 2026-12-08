import { describe, expect, it } from "vitest";
import { addLevelResult, NEW_ADVENTURE } from "./adventureProgress.js";

describe("addLevelResult", () => {
  it("sums each cleared level's ticks and XP", () => {
    const first = addLevelResult(NEW_ADVENTURE, { ticks: 600, xp: 100 }, false);
    const second = addLevelResult(first.totals, { ticks: 900, xp: 250 }, false);
    expect(second.totals).toEqual({ levelCount: 2, totalTicks: 1500, totalXp: 350, completed: false });
    expect(second.justCompleted).toBe(false);
  });

  it("completes the run on the final level, once", () => {
    const update = addLevelResult(NEW_ADVENTURE, { ticks: 49, xp: 10 }, true);
    expect(update.totals.completed).toBe(true);
    expect(update.justCompleted).toBe(true);
    expect(addLevelResult(update.totals, { ticks: 49, xp: 10 }, true).justCompleted).toBe(false);
  });

  it("never un-completes a run when a later level is not final", () => {
    const completed = addLevelResult(NEW_ADVENTURE, { ticks: 49, xp: 10 }, true).totals;
    const later = addLevelResult(completed, { ticks: 600, xp: 100 }, false);
    expect(later.totals.completed).toBe(true);
    expect(later.justCompleted).toBe(false);
  });
});
