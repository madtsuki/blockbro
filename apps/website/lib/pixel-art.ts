/**
 * Pixel drawings made in code: each string is a row and each character a pixel, `.` for none.
 * They stand in for our sprites until the art's licence is decided (docs/MIGRATION.md D3).
 */
export const PIXEL_COLORS = {
  k: "var(--bb-palette-ink)",
  r: "var(--bb-palette-cap-red)",
  R: "var(--bb-palette-cap-shadow)",
  s: "var(--bb-palette-sand)",
  c: "var(--bb-palette-cream)",
  w: "var(--bb-palette-wood)",
  W: "var(--bb-palette-wood-dark)",
  g: "var(--bb-palette-gold)",
  b: "var(--bb-palette-cobalt)",
} as const;

export type PixelColor = keyof typeof PIXEL_COLORS;

/** A row's run of same-coloured pixels, drawn as one rectangle. */
export interface PixelRun {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly color: PixelColor;
}

function isPixelColor(character: string): character is PixelColor {
  return Object.hasOwn(PIXEL_COLORS, character);
}

/** Width and height in pixels. Throws when the rows are not all the same width. */
export function pixelSize(rows: readonly string[]): { readonly width: number; readonly height: number } {
  const width = rows[0]?.length ?? 0;
  const uneven = rows.findIndex((row) => row.length !== width);
  if (uneven !== -1) {
    throw new Error(`Row ${uneven} is ${rows[uneven]?.length} pixels wide, not ${width}`);
  }
  return { width, height: rows.length };
}

/** The drawing as runs of same-coloured pixels. Throws on a character with no colour. */
export function pixelRuns(rows: readonly string[]): PixelRun[] {
  pixelSize(rows);
  const runs: PixelRun[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const character = row.charAt(x);
      let end = x + 1;
      while (row.charAt(end) === character) {
        end += 1;
      }
      if (character !== ".") {
        if (!isPixelColor(character)) {
          throw new Error(`Unknown pixel "${character}" in row ${y}`);
        }
        runs.push({ x, y, width: end - x, color: character });
      }
      x = end;
    }
  });
  return runs;
}

/**
 * The drawing breathing in: everything above the bottom `fixedRows` rows sinks by one pixel, so
 * the feet stay planted.
 */
export function breatheIn(rows: readonly string[], fixedRows: number): string[] {
  const { width } = pixelSize(rows);
  const moving = rows.slice(0, rows.length - fixedRows);
  const fixed = rows.slice(rows.length - fixedRows);
  return [".".repeat(width), ...moving.slice(0, -1), ...fixed];
}
