/**
 * Reads the website's pictures from public/art/ (lib/art.ts says what they are). Server code: it
 * reads the file system, so client components import lib/art.ts and never this.
 */

import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type InlinePicture, type Picture, type ShareArt, type SiteArt, parseSiteArt } from "./art";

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

async function inline<T extends Picture>(folder: string, picture: T): Promise<InlinePicture<T>> {
  const file = picture.src.slice(picture.src.lastIndexOf("/") + 1);
  const type = file.endsWith(".png") ? "image/png" : "image/jpeg";
  const data = await readFile(join(folder, file));
  return { picture, dataUrl: `data:${type};base64,${data.toString("base64")}` };
}

/** The share cards' art from `folder` (public/art/), or null without the private assets. */
export async function readShareArt(folder: string = join(process.cwd(), "public", "art")): Promise<ShareArt | null> {
  const art = readSiteArt(folder);
  if (art === null) {
    return null;
  }
  try {
    const [scene, idle] = await Promise.all([inline(folder, art.hero), inline(folder, art.idle)]);
    return { scene, idle };
  } catch {
    return null;
  }
}
