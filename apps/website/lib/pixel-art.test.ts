import { describe, expect, it } from "vitest";
import { PALETTE } from "@blockbro/brand";
import { BLOCKBRO_IDLE, CLOUD, CRATE, DOOR_CLOSED, KEY, SPARKLE } from "./drawings";
import { PIXEL_COLORS, PIXEL_HEX, PIXEL_PALETTE, breatheIn, pixelDataUrl, pixelRuns, pixelSize, pixelSvg } from "./pixel-art";

describe("pixelRuns", () => {
  it("joins same-coloured pixels in a row and skips empty ones", () => {
    expect(pixelRuns(["kkr.", ".rrk"])).toEqual([
      { x: 0, y: 0, width: 2, color: "k" },
      { x: 2, y: 0, width: 1, color: "r" },
      { x: 1, y: 1, width: 2, color: "r" },
      { x: 3, y: 1, width: 1, color: "k" },
    ]);
  });

  it("rejects uneven rows and unknown pixels", () => {
    expect(() => pixelRuns(["kk", "k"])).toThrow(/Row 1/);
    expect(() => pixelRuns(["kx"])).toThrow(/Unknown pixel "x"/);
  });
});

describe("breatheIn", () => {
  it("sinks everything above the fixed rows by one pixel", () => {
    expect(breatheIn(["rr", "ss", "bb", "kk"], 1)).toEqual(["..", "rr", "ss", "kk"]);
  });
});

describe("drawings", () => {
  const drawings = [
    ["BlockBro standing", BLOCKBRO_IDLE[0]],
    ["BlockBro breathing in", BLOCKBRO_IDLE[1]],
    ["crate", CRATE],
    ["key", KEY],
    ["closed door", DOOR_CLOSED],
    ["cloud", CLOUD],
    ["sparkle", SPARKLE],
  ] as const;

  it.each(drawings)("%s has even rows of known pixels", (_name, rows) => {
    expect(() => pixelRuns(rows)).not.toThrow();
  });

  it("keeps both idle frames the same size", () => {
    expect(pixelSize(BLOCKBRO_IDLE[1])).toEqual(pixelSize(BLOCKBRO_IDLE[0]));
  });
});

describe("pixel colours", () => {
  it("names the same brand colour as a CSS variable and as hex", () => {
    expect(PIXEL_COLORS.R).toBe("var(--bb-palette-cap-shadow)");
    expect(PIXEL_COLORS.W).toBe("var(--bb-palette-wood-dark)");
    expect(PIXEL_HEX).toEqual(Object.fromEntries(Object.entries(PIXEL_PALETTE).map(([pixel, name]) => [pixel, PALETTE[name]])));
  });
});

describe("pixelSvg", () => {
  it("draws each run as a hex rectangle, one unit per pixel", () => {
    expect(pixelSvg(["kr."])).toBe(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 1" shape-rendering="crispEdges">` +
        `<rect x="0" y="0" width="1" height="1" fill="${PALETTE.ink}"/>` +
        `<rect x="1" y="0" width="1" height="1" fill="${PALETTE.capRed}"/></svg>`,
    );
  });

  it("encodes it as a base64 data URL", () => {
    const url = pixelDataUrl(KEY);
    expect(url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(atob(url.slice(url.indexOf(",") + 1))).toBe(pixelSvg(KEY));
  });
});
