/**
 * Pixel drawings made in code: each string is a row and each character a pixel, `.` for none.
 * They stand in for our sprites until the art's licence is decided (docs/MIGRATION.md D3).
 */
import { PALETTE } from "@blockbro/brand";

/** Each pixel character's colour in packages/brand's palette. */
export const PIXEL_PALETTE = {
  k: "ink",
  r: "capRed",
  R: "capShadow",
  s: "sand",
  c: "cream",
  w: "wood",
  W: "woodDark",
  g: "gold",
  b: "cobalt",
} as const satisfies Record<string, keyof typeof PALETTE>;

export type PixelColor = keyof typeof PIXEL_PALETTE;

function mapColors(color: (name: keyof typeof PALETTE) => string): Readonly<Record<PixelColor, string>> {
  const named = PIXEL_PALETTE;
  return {
    k: color(named.k),
    r: color(named.r),
    R: color(named.R),
    s: color(named.s),
    c: color(named.c),
    w: color(named.w),
    W: color(named.W),
    g: color(named.g),
    b: color(named.b),
  };
}

/** The colours as the website's CSS variables (packages/brand tokens.css), for pages. */
export const PIXEL_COLORS = mapColors((name) => `var(--bb-palette-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)})`);

/** The colours as hex values, for pictures drawn without the stylesheet (the share cards). */
export const PIXEL_HEX = mapColors((name) => PALETTE[name]);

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

/** The drawing as a standalone SVG document in hex colours, one SVG unit per pixel. */
export function pixelSvg(rows: readonly string[]): string {
  const { width, height } = pixelSize(rows);
  const rects = pixelRuns(rows)
    .map((run) => `<rect x="${run.x}" y="${run.y}" width="${run.width}" height="1" fill="${PIXEL_HEX[run.color]}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${rects}</svg>`;
}

/** {@link pixelSvg} as a data URL, for an <img>. */
export function pixelDataUrl(rows: readonly string[]): string {
  return `data:image/svg+xml;base64,${btoa(pixelSvg(rows))}`;
}
