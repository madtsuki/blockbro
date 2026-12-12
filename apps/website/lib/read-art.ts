/**
 * Reads the website's pictures from public/art/ (lib/art.ts says what they are). Server code: it
 * reads the file system, so client components import lib/art.ts and never this.
 */

import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type InlinePicture, type Picture, type ShareArt, type SiteArt, parseSiteArt } from "./art";

const ART_FOLDER = join(process.cwd(), "public", "art");

/** The pictures in `folder` (public/art/). They are committed, so a missing or broken one is a bug. */
export function readSiteArt(folder: string = ART_FOLDER): SiteArt {
  const art = parseSiteArt(JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8")));
  if (art === null) {
    throw new Error(`${join(folder, "manifest.json")} is missing a picture; run pnpm --filter @blockbro/game website-art`);
  }
  return art;
}

async function inline<T extends Picture>(folder: string, picture: T): Promise<InlinePicture<T>> {
  const file = picture.src.slice(picture.src.lastIndexOf("/") + 1);
  const type = file.endsWith(".png") ? "image/png" : "image/jpeg";
  const data = await readFile(join(folder, file));
  return { picture, dataUrl: `data:${type};base64,${data.toString("base64")}` };
}

/** The share cards' art from `folder` (public/art/), inlined, since next/og draws without a web server. */
export async function readShareArt(folder: string = ART_FOLDER): Promise<ShareArt> {
  const art = readSiteArt(folder);
  const [scene, idle, block] = await Promise.all([
    inline(folder, art.hero),
    inline(folder, art.idle),
    inline(folder, art.blockPicture),
  ]);
  return { scene, idle, block };
}

/** The crate (public/art/), inlined for the icons. */
export async function readBlockArt(folder: string = ART_FOLDER): Promise<InlinePicture<Picture>> {
  return inline(folder, readSiteArt(folder).blockPicture);
}
