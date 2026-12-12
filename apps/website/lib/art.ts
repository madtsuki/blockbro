/**
 * The website's pictures from the game: screenshots of a level, BlockBro's idle frames, the door and
 * the block. The game renders them from its open art pack (`pnpm --filter @blockbro/game
 * website-art`) into public/art/, where they are committed. Nothing here touches the file system,
 * so client components may use it.
 */

/** Where public/art/ is served. */
export const ART_PATH = "/art";

export interface Picture {
  /** Its URL on this site. */
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

/** A screenshot, and where the player is in it (0-1 across and down), to keep in view when cropped. */
export interface Shot extends Picture {
  readonly focusX: number;
  readonly focusY: number;
}

/** Frames of an animation side by side, all the same size; `width` is one frame's. */
export interface Strip extends Picture {
  readonly frames: number;
  /** How long one loop takes. */
  readonly seconds: number;
}

export interface SiteArt {
  /** A wide screenshot of a level, BlockBro standing in it. */
  readonly hero: Shot;
  /** BlockBro holding a crate over his head. */
  readonly grab: Shot;
  /** BlockBro standing on a crate. */
  readonly climb: Shot;
  /** A door, with a key on a ledge beside it. */
  readonly door: Shot;
  /** BlockBro breathing. */
  readonly idle: Strip;
  /** A closed door on its own. */
  readonly doorPicture: Picture;
  /** A crate on its own: the site's icon. */
  readonly blockPicture: Picture;
}

/** A picture inlined as a data URL, for drawings made without the web server (share cards). */
export interface InlinePicture<T extends Picture> {
  readonly picture: T;
  readonly dataUrl: string;
}

/** What a share card draws: the home page's level screenshot behind, BlockBro's idle frame in front, the crate by the wordmark. */
export interface ShareArt {
  readonly scene: InlinePicture<Shot>;
  readonly idle: InlinePicture<Strip>;
  readonly block: InlinePicture<Picture>;
}

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positive(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function fraction(value: unknown): number | null {
  return typeof value === "number" && value >= 0 && value <= 1 ? value : null;
}

function picture(value: unknown): Picture | null {
  if (!isFields(value)) {
    return null;
  }
  const { src, width, height } = value;
  // Only a plain file name in public/art/: nothing in the manifest can point elsewhere.
  if (typeof src !== "string" || !/^[\w-]+\.(jpg|png)$/.test(src)) {
    return null;
  }
  const w = positive(width);
  const h = positive(height);
  return w === null || h === null ? null : { src: `${ART_PATH}/${src}`, width: w, height: h };
}

function shot(value: unknown): Shot | null {
  const found = picture(value);
  if (found === null || !isFields(value) || !Array.isArray(value.focus)) {
    return null;
  }
  const [x, y] = value.focus;
  const focusX = fraction(x);
  const focusY = fraction(y);
  return focusX === null || focusY === null ? null : { ...found, focusX, focusY };
}

function strip(value: unknown): Strip | null {
  const found = picture(value);
  if (found === null || !isFields(value)) {
    return null;
  }
  const frames = positive(value.frames);
  const seconds = positive(value.seconds);
  if (frames === null || seconds === null || !Number.isInteger(frames)) {
    return null;
  }
  return { ...found, frames, seconds };
}

/** The pictures `manifest` (public/art/manifest.json, format 1) lists, or null if any is missing. */
export function parseSiteArt(manifest: unknown): SiteArt | null {
  if (!isFields(manifest) || manifest.format !== 1) {
    return null;
  }
  const hero = shot(manifest.hero);
  const grab = shot(manifest.grab);
  const climb = shot(manifest.climb);
  const door = shot(manifest.door);
  const idle = strip(manifest.idle);
  const doorPicture = picture(manifest.door_picture);
  const blockPicture = picture(manifest.block_picture);
  if (
    hero === null ||
    grab === null ||
    climb === null ||
    door === null ||
    idle === null ||
    doorPicture === null ||
    blockPicture === null
  ) {
    return null;
  }
  return { hero, grab, climb, door, idle, doorPicture, blockPicture };
}

/** CSS `object-position` that keeps a shot's player in view. */
export function focusPosition(found: Shot): string {
  return `${String(Math.round(found.focusX * 100))}% ${String(Math.round(found.focusY * 100))}%`;
}
