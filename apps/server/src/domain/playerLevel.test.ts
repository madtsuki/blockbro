import { describe, expect, it } from "vitest";
import { levelAfter } from "./playerLevel.js";

describe("levelAfter", () => {
  it("starts at level 1 and stays there up to the first threshold", () => {
    expect(levelAfter(0, 0)).toBe(1);
    expect(levelAfter(1, 1500)).toBe(1);
  });

  it("steps up past each threshold, several at once", () => {
    expect(levelAfter(1, 1501)).toBe(2);
    expect(levelAfter(1, 4001)).toBe(3);
    expect(levelAfter(2, 60_000)).toBe(10);
  });
});
