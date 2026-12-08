import { describe, expect, it } from "vitest";
import { BLOCKBRO_IDLE, CRATE, DOOR_CLOSED, KEY } from "./drawings";
import { breatheIn, pixelRuns, pixelSize } from "./pixel-art";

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
  ] as const;

  it.each(drawings)("%s has even rows of known pixels", (_name, rows) => {
    expect(() => pixelRuns(rows)).not.toThrow();
  });

  it("keeps both idle frames the same size", () => {
    expect(pixelSize(BLOCKBRO_IDLE[1])).toEqual(pixelSize(BLOCKBRO_IDLE[0]));
  });
});
