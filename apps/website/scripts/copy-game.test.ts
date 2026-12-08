import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyGame } from "./copy-game.mjs";

describe("copyGame", () => {
  let root: string;
  let source: string;
  let target: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "copy-game-"));
    source = join(root, "export", "web");
    target = join(root, "public", "play");
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("does nothing without an export", () => {
    expect(copyGame({ source, target })).toBe("missing");
    expect(existsSync(target)).toBe(false);
  });

  it("ignores an export folder with no index.html", () => {
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, "index.wasm"), "half a build");
    expect(copyGame({ source, target })).toBe("missing");
    expect(existsSync(target)).toBe(false);
  });

  it("keeps an earlier copy when the export is gone", () => {
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "index.html"), "earlier");
    expect(copyGame({ source, target })).toBe("missing");
    expect(readFileSync(join(target, "index.html"), "utf8")).toBe("earlier");
  });

  it("copies the export, folders included", () => {
    mkdirSync(join(source, "assets"), { recursive: true });
    writeFileSync(join(source, "index.html"), "<html></html>");
    writeFileSync(join(source, "index.pck"), "pack");
    writeFileSync(join(source, "assets", "icon.png"), "png");
    expect(copyGame({ source, target })).toBe("copied");
    expect(readFileSync(join(target, "index.html"), "utf8")).toBe("<html></html>");
    expect(readFileSync(join(target, "index.pck"), "utf8")).toBe("pack");
    expect(readFileSync(join(target, "assets", "icon.png"), "utf8")).toBe("png");
  });

  it("removes files an older build left behind", () => {
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "old.wasm"), "old");
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, "index.html"), "new");
    expect(copyGame({ source, target })).toBe("copied");
    expect(existsSync(join(target, "old.wasm"))).toBe(false);
    expect(readFileSync(join(target, "index.html"), "utf8")).toBe("new");
  });
});
