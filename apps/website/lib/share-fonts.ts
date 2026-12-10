/**
 * The brand font for share cards (components/ShareCard.tsx). next/og needs the font files
 * themselves, not a stylesheet, and reads WOFF but not WOFF2. Server code: it reads the file system.
 */

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { FONT } from "@blockbro/brand";

/** Where @fontsource/fredoka keeps its files, from the website's folder. */
export const SHARE_FONT_DIR = join("node_modules", "@fontsource", "fredoka", "files");

const WEIGHTS = [FONT.weights.semibold, FONT.weights.bold] as const;

export interface ShareFont {
  readonly name: string;
  readonly data: Buffer;
  readonly weight: (typeof WEIGHTS)[number];
  readonly style: "normal";
}

/** The font file for one weight of the Latin subset. */
export function shareFontFile(weight: number): string {
  return `fredoka-latin-${String(weight)}-normal.woff`;
}

/** Fredoka's semibold and bold, as next/og's `fonts` option takes them. */
export async function shareFonts(folder: string = join(process.cwd(), SHARE_FONT_DIR)): Promise<ShareFont[]> {
  return Promise.all(
    WEIGHTS.map(async (weight) => ({
      name: FONT.family,
      data: await readFile(join(folder, shareFontFile(weight))),
      weight,
      style: "normal" as const,
    })),
  );
}
