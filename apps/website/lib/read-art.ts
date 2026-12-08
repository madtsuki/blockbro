/**
 * Reads the website's pictures from public/art/ (lib/art.ts says what they are). Server code: it
 * reads the file system, so client components import lib/art.ts and never this.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type SiteArt, parseSiteArt } from "./art";

/** The pictures in `folder` (public/art/), or null when there are none. */
export function readSiteArt(folder: string = join(process.cwd(), "public", "art")): SiteArt | null {
  let text: string;
  try {
    text = readFileSync(join(folder, "manifest.json"), "utf8");
  } catch {
    return null;
  }
  try {
    const manifest: unknown = JSON.parse(text);
    return parseSiteArt(manifest);
  } catch {
    return null;
  }
}
