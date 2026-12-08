import { describe, expect, it } from "vitest";
import {
  ADVENTURE_BOARD,
  boardChoices,
  boardHref,
  chooseBoard,
  choosePage,
  formatTicks,
  isPlayerId,
  pageCount,
} from "./boards";

describe("boardChoices", () => {
  it("starts with the adventure, then the adventure's levels by name", () => {
    const choices = boardChoices();
    expect(choices[0]?.id).toBe(ADVENTURE_BOARD);
    const names = choices.slice(1).map((choice) => choice.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(choices.map((choice) => choice.id)).toContain("dawn");
    expect(choices.map((choice) => choice.id)).not.toContain("playground");
  });
});

describe("chooseBoard and choosePage", () => {
  it("read the query, falling back to the adventure and page 1", () => {
    expect(chooseBoard("dawn").name).toBe("Dawn");
    expect(chooseBoard(["dawn", "x"]).id).toBe("dawn");
    expect(chooseBoard("nowhere").id).toBe(ADVENTURE_BOARD);
    expect(chooseBoard(undefined).id).toBe(ADVENTURE_BOARD);
    expect(choosePage("3")).toBe(3);
    expect(choosePage("0")).toBe(1);
    expect(choosePage("2.5")).toBe(1);
    expect(choosePage("abc")).toBe(1);
  });
});

describe("formatTicks", () => {
  it("matches the game's clock", () => {
    expect(formatTicks(0)).toBe("0:00.00");
    expect(formatTicks(59)).toBe("0:00.98");
    expect(formatTicks(3690)).toBe("1:01.50");
    expect(formatTicks(-5)).toBe("0:00.00");
  });
});

describe("boardHref and pageCount", () => {
  it("leave out what is the default", () => {
    expect(boardHref(ADVENTURE_BOARD)).toBe("/leaderboards");
    expect(boardHref("dawn")).toBe("/leaderboards?board=dawn");
    expect(boardHref("dawn", 2)).toBe("/leaderboards?board=dawn&page=2");
    expect(boardHref(ADVENTURE_BOARD, 3)).toBe("/leaderboards?page=3");
  });

  it("counts at least one page", () => {
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(50, 50)).toBe(1);
    expect(pageCount(51, 50)).toBe(2);
  });
});

describe("isPlayerId", () => {
  it("accepts only UUIDs", () => {
    expect(isPlayerId("0b8a3e8e-5f8e-4c35-9d43-3b6f0b0f5a11")).toBe(true);
    expect(isPlayerId("not-a-player")).toBe(false);
    expect(isPlayerId("../admin")).toBe(false);
  });
});
