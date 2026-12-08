import { describe, expect, it } from "vitest";
import {
  COLOR_VISION_DEFICIENCIES,
  contrastRatio,
  deltaE2000,
  type Lab,
  mostReadableOn,
  parseHex,
  perceivedDifference,
  simulateColorVision,
} from "./color.ts";

describe("parseHex", () => {
  it("reads lowercase #rrggbb", () => {
    expect(parseHex("#ff8000")).toEqual([1, 128 / 255, 0]);
  });

  it("rejects other forms", () => {
    expect(() => parseHex("#FF8000")).toThrow();
    expect(() => parseHex("#f80")).toThrow();
  });
});

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for a colour on itself", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#c8231b", "#c8231b")).toBeCloseTo(1, 5);
  });

  it("matches the WCAG reference grey that just passes AA on white", () => {
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });

  it("does not depend on the order", () => {
    expect(contrastRatio("#1f5fbf", "#fff6e8")).toBe(contrastRatio("#fff6e8", "#1f5fbf"));
  });
});

describe("mostReadableOn", () => {
  it("picks dark text on light colours and light text on dark ones", () => {
    expect(mostReadableOn("#f0e442", ["#1c1210", "#fffdf9"])).toBe("#1c1210");
    expect(mostReadableOn("#0072b2", ["#1c1210", "#fffdf9"])).toBe("#fffdf9");
  });
});

describe("deltaE2000", () => {
  // Reference pairs from Sharma, Wu and Dalal (2005), table 1.
  const cases: readonly [Lab, Lab, number][] = [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 0, 0], [50, -1, 2], 2.3669],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
  ];

  it.each(cases)("%j to %j is %d", (first, second, expected) => {
    expect(deltaE2000(first, second)).toBeCloseTo(expected, 4);
    expect(deltaE2000(second, first)).toBeCloseTo(expected, 4);
  });
});

describe("simulateColorVision", () => {
  it.each(COLOR_VISION_DEFICIENCIES)("keeps white white with %s", (vision) => {
    for (const channel of simulateColorVision("#ffffff", vision)) {
      expect(channel).toBeCloseTo(1, 3);
    }
  });

  it("brings red and green together for red-green deficiencies", () => {
    const normal = perceivedDifference("#d50000", "#00a000", "normal");
    expect(perceivedDifference("#d50000", "#00a000", "deuteranopia")).toBeLessThan(normal / 2);
    expect(perceivedDifference("#d50000", "#00a000", "protanopia")).toBeLessThan(normal / 2);
  });
});
