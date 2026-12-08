import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AA_TEXT, COLOR_VISION_DEFICIENCIES, type ColorVision, contrastRatio, isHexColor, perceivedDifference } from "./color.ts";
import { fromFontPackage, fromRepoRoot } from "./files.ts";
import { FONT_FILES, fontCopies, generatedFiles, godotBrand } from "./outputs.ts";
import {
  COLORS,
  CONTRAST_RULES,
  FONT,
  KEY_COLOR_MIN_DIFFERENCE,
  KEY_SHAPES,
  KEYS,
  keyNumberColor,
  PALETTE,
} from "./tokens.ts";

const REGENERATE = "out of date: run `pnpm --filter @blockbro/brand generate` and commit the result";

describe("generated files", () => {
  it.each(generatedFiles().map((file) => [file.path, file.contents] as const))("%s is up to date", (path, contents) => {
    expect(readFileSync(fromRepoRoot(path), "utf8"), `${path} is ${REGENERATE}`).toBe(contents);
  });

  it.each(fontCopies().map((copy) => [copy.target, copy.source] as const))("%s matches the font package", (target, source) => {
    const committed = readFileSync(fromRepoRoot(target));
    expect(committed.equals(readFileSync(fromFontPackage(source))), `${target} is ${REGENERATE}`).toBe(true);
  });

  it("gives the game one file per font weight", () => {
    expect(FONT_FILES.map((file) => file.weight)).toEqual(Object.keys(FONT.weights));
  });
});

describe("brand.json for the game", () => {
  const brand = godotBrand();

  it("is flat: every value is a string or a number", () => {
    for (const [key, value] of Object.entries(brand)) {
      expect(["string", "number"], key).toContain(typeof value);
    }
  });

  it("holds every colour as lowercase #rrggbb", () => {
    const colorKeys = Object.keys(brand).filter((key) => /^(palette|color)\.|\.(color|number_color)$/.test(key));
    expect(colorKeys.length).toBeGreaterThan(Object.keys(COLORS).length);
    for (const key of colorKeys) {
      expect(isHexColor(String(brand[key])), key).toBe(true);
    }
  });

  it("points every font at a file the game ships", () => {
    for (const file of FONT_FILES) {
      expect(brand[`font.${file.weight}`]).toBe(`res://assets/fonts/${file.gameFile}`);
    }
  });
});

describe("colours", () => {
  it("are all lowercase #rrggbb", () => {
    for (const [name, value] of Object.entries({ ...PALETTE, ...COLORS })) {
      expect(isHexColor(value), name).toBe(true);
    }
  });

  it.each(CONTRAST_RULES.map((rule) => [rule.foreground, rule.background, rule.minimum] as const))(
    "%s on %s meets WCAG AA (%d:1)",
    (foreground, background, minimum) => {
      expect(contrastRatio(COLORS[foreground], COLORS[background])).toBeGreaterThanOrEqual(minimum);
    },
  );
});

describe("keys and doors", () => {
  it("number 1 to 9 in order", () => {
    expect(KEYS.map((key) => key.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("each have their own shape, name and colour", () => {
    expect(new Set(KEYS.map((key) => key.shape)).size).toBe(KEYS.length);
    expect(KEYS.map((key) => key.shape)).toEqual([...KEY_SHAPES]);
    expect(new Set(KEYS.map((key) => key.name)).size).toBe(KEYS.length);
    expect(new Set(KEYS.map((key) => key.color)).size).toBe(KEYS.length);
  });

  it.each(KEYS)("key $number ($name) has a readable number", (key) => {
    expect(contrastRatio(keyNumberColor(key), key.color)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  const visions: readonly ColorVision[] = ["normal", ...COLOR_VISION_DEFICIENCIES];
  it.each(visions)("stay apart in colour with %s colour vision", (vision) => {
    for (const [index, first] of KEYS.entries()) {
      for (const second of KEYS.slice(index + 1)) {
        const difference = perceivedDifference(first.color, second.color, vision);
        expect(difference, `keys ${first.number} and ${second.number}`).toBeGreaterThanOrEqual(
          KEY_COLOR_MIN_DIFFERENCE,
        );
      }
    }
  });
});
