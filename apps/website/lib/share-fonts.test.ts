import { FONT } from "@blockbro/brand";
import { describe, expect, it } from "vitest";
import { shareFonts } from "./share-fonts";

describe("shareFonts", () => {
  it("reads Fredoka's semibold and bold as WOFF files", async () => {
    const fonts = await shareFonts();
    expect(fonts.map((font) => [font.name, font.weight])).toEqual([
      [FONT.family, FONT.weights.semibold],
      [FONT.family, FONT.weights.bold],
    ]);
    for (const font of fonts) {
      // next/og reads WOFF, not WOFF2: check the signature.
      expect(font.data.subarray(0, 4).toString("latin1")).toBe("wOFF");
    }
  });
});
