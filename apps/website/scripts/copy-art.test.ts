import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyArt } from "./copy-art.mjs";

describe("copyArt", () => {
  let root: string;
  let source: string;
  let target: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "copy-art-"));
    source = join(root, "private", "website");
    target = join(root, "public", "art");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("does nothing without the private assets", () => {
    expect(copyArt({ source, target })).toBe("missing");
    expect(existsSync(target)).toBe(false);
  });

  it("keeps an earlier copy when the private assets are gone", () => {
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "manifest.json"), "earlier");
    expect(copyArt({ source, target })).toBe("missing");
    expect(readFileSync(join(target, "manifest.json"), "utf8")).toBe("earlier");
  });

  it("replaces the copy with the pictures, without Godot's ignore marker", () => {
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, "manifest.json"), "{}");
    writeFileSync(join(source, "hero.jpg"), "picture");
    writeFileSync(join(source, ".gdignore"), "");
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "old.jpg"), "stale");
    expect(copyArt({ source, target })).toBe("copied");
    expect(readFileSync(join(target, "hero.jpg"), "utf8")).toBe("picture");
    expect(existsSync(join(target, ".gdignore"))).toBe(false);
    expect(existsSync(join(target, "old.jpg"))).toBe(false);
  });
});
