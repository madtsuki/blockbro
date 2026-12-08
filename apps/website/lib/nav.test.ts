import { describe, expect, it } from "vitest";
import { isCurrentPage } from "./nav";

describe("isCurrentPage", () => {
  it("matches a page and the pages inside it", () => {
    expect(isCurrentPage("/play", "/play")).toBe(true);
    expect(isCurrentPage("/leaderboards/dawn", "/leaderboards")).toBe(true);
  });

  it("does not match pages that only share a prefix", () => {
    expect(isCurrentPage("/players", "/play")).toBe(false);
  });

  it("matches home only on home", () => {
    expect(isCurrentPage("/", "/")).toBe(true);
    expect(isCurrentPage("/play", "/")).toBe(false);
  });

  it("never marks a link to a section of a page", () => {
    expect(isCurrentPage("/", "/#how-to-play")).toBe(false);
  });
});
