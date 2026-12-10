import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN } from "@blockbro/contracts";
import { describe, expect, it } from "vitest";
import { playerCardTitleSize } from "./share-text";

describe("playerCardTitleSize", () => {
  it("keeps short names at full size", () => {
    expect(playerCardTitleSize("a".repeat(DISPLAY_NAME_MIN))).toBe(104);
    expect(playerCardTitleSize("Stacker")).toBe(104);
  });

  it("shrinks longer names, never below 64", () => {
    const sizes = [11, 15, DISPLAY_NAME_MAX].map((length) => playerCardTitleSize("a".repeat(length)));
    expect(sizes).toEqual([...sizes].sort((first, second) => second - first));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(64);
    expect(playerCardTitleSize("a".repeat(DISPLAY_NAME_MAX))).toBeLessThan(104);
  });
});
