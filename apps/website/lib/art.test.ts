import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { focusPosition, parseSiteArt } from "./art";
import { readShareArt, readSiteArt } from "./read-art";

const SHOT = { src: "hero.jpg", width: 2400, height: 1000, focus: [0.6, 0.744] };

function manifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    format: 1,
    hero: SHOT,
    grab: { ...SHOT, src: "grab.jpg" },
    climb: { ...SHOT, src: "climb.jpg" },
    door: { ...SHOT, src: "door.jpg" },
    idle: { src: "idle.png", width: 281, height: 320, frames: 8, seconds: 0.583 },
    door_picture: { src: "door.png", width: 240, height: 320 },
    ...overrides,
  };
}

describe("parseSiteArt", () => {
  it("reads every picture, served from /art", () => {
    const art = parseSiteArt(manifest());
    expect(art?.hero).toEqual({ src: "/art/hero.jpg", width: 2400, height: 1000, focusX: 0.6, focusY: 0.744 });
    expect(art?.idle).toEqual({ src: "/art/idle.png", width: 281, height: 320, frames: 8, seconds: 0.583 });
    expect(art?.doorPicture.src).toBe("/art/door.png");
  });

  it("refuses another format, or any picture missing or malformed", () => {
    expect(parseSiteArt(manifest({ format: 2 }))).toBeNull();
    expect(parseSiteArt(manifest({ hero: undefined }))).toBeNull();
    expect(parseSiteArt(manifest({ grab: { ...SHOT, focus: [1.5, 0] } }))).toBeNull();
    expect(parseSiteArt(manifest({ idle: { src: "idle.png", width: 281, height: 320, frames: 2.5, seconds: 1 } }))).toBeNull();
    expect(parseSiteArt(null)).toBeNull();
  });

  it("only takes plain file names, so the manifest cannot point anywhere else", () => {
    expect(parseSiteArt(manifest({ hero: { ...SHOT, src: "../secret.jpg" } }))).toBeNull();
    expect(parseSiteArt(manifest({ hero: { ...SHOT, src: "https://example.com/a.jpg" } }))).toBeNull();
    expect(parseSiteArt(manifest({ hero: { ...SHOT, src: "hero.svg" } }))).toBeNull();
  });
});

describe("readSiteArt", () => {
  let folder = "";

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("is null without the pictures, and reads them when copied in", () => {
    folder = mkdtempSync(join(tmpdir(), "site-art-"));
    expect(readSiteArt(folder)).toBeNull();
    writeFileSync(join(folder, "manifest.json"), "not json");
    expect(readSiteArt(folder)).toBeNull();
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest()));
    expect(readSiteArt(folder)?.climb.src).toBe("/art/climb.jpg");
  });
});

describe("readShareArt", () => {
  let folder = "";

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("inlines the level screenshot and the idle frames, and is null without them", async () => {
    folder = mkdtempSync(join(tmpdir(), "share-art-"));
    expect(await readShareArt(folder)).toBeNull();
    writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest()));
    // The manifest without its files: the cards fall back to the stand-ins.
    expect(await readShareArt(folder)).toBeNull();
    writeFileSync(join(folder, "hero.jpg"), "jpg");
    writeFileSync(join(folder, "idle.png"), "png");
    const art = await readShareArt(folder);
    expect(art?.scene.dataUrl).toBe(`data:image/jpeg;base64,${btoa("jpg")}`);
    expect(art?.scene.picture.focusX).toBe(0.6);
    expect(art?.idle.dataUrl).toBe(`data:image/png;base64,${btoa("png")}`);
    expect(art?.idle.picture.frames).toBe(8);
  });
});

describe("focusPosition", () => {
  it("keeps the player in view", () => {
    const art = parseSiteArt(manifest());
    expect(art && focusPosition(art.hero)).toBe("60% 74%");
  });
});
