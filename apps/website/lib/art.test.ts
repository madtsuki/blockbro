import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
    block_picture: { src: "block.png", width: 320, height: 320 },
    ...overrides,
  };
}

describe("parseSiteArt", () => {
  it("reads every picture, served from /art", () => {
    const art = parseSiteArt(manifest());
    expect(art?.hero).toEqual({ src: "/art/hero.jpg", width: 2400, height: 1000, focusX: 0.6, focusY: 0.744 });
    expect(art?.idle).toEqual({ src: "/art/idle.png", width: 281, height: 320, frames: 8, seconds: 0.583 });
    expect(art?.doorPicture.src).toBe("/art/door.png");
    expect(art?.blockPicture.src).toBe("/art/block.png");
  });

  it("refuses another format, or any picture missing or malformed", () => {
    expect(parseSiteArt(manifest({ format: 2 }))).toBeNull();
    expect(parseSiteArt(manifest({ hero: undefined }))).toBeNull();
    expect(parseSiteArt(manifest({ block_picture: undefined }))).toBeNull();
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

  it("reads the manifest, and throws when it is missing or lacks a picture", () => {
    folder = mkdtempSync(join(tmpdir(), "site-art-"));
    expect(() => readSiteArt(folder)).toThrow();
    writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest({ idle: undefined })));
    expect(() => readSiteArt(folder)).toThrow(/website-art/);
    writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest()));
    expect(readSiteArt(folder).climb.src).toBe("/art/climb.jpg");
  });
});

describe("public/art", () => {
  it("has every picture the site shows, committed", async () => {
    const art = await readShareArt();
    expect(readSiteArt().blockPicture.src).toBe("/art/block.png");
    expect(art.scene.dataUrl).toMatch(/^data:image\/jpeg;base64,./);
    expect(art.block.dataUrl).toMatch(/^data:image\/png;base64,./);
  });
});

describe("readShareArt", () => {
  let folder = "";

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("inlines the level screenshot, the idle frames and the crate", async () => {
    folder = mkdtempSync(join(tmpdir(), "share-art-"));
    writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest()));
    await expect(readShareArt(folder)).rejects.toThrow();
    writeFileSync(join(folder, "hero.jpg"), "jpg");
    writeFileSync(join(folder, "idle.png"), "png");
    writeFileSync(join(folder, "block.png"), "crate");
    const art = await readShareArt(folder);
    expect(art.scene.dataUrl).toBe(`data:image/jpeg;base64,${btoa("jpg")}`);
    expect(art.scene.picture.focusX).toBe(0.6);
    expect(art.idle.dataUrl).toBe(`data:image/png;base64,${btoa("png")}`);
    expect(art.idle.picture.frames).toBe(8);
    expect(art.block.dataUrl).toBe(`data:image/png;base64,${btoa("crate")}`);
  });
});

describe("focusPosition", () => {
  it("keeps the player in view", () => {
    const art = parseSiteArt(manifest());
    expect(art && focusPosition(art.hero)).toBe("60% 74%");
  });
});
