import { closeSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/** What the converter needs to know about the Unity project's assets, looked up by GUID. */
export interface UnityAssets {
  /** The asset's path from the project root with forward slashes, e.g. `Assets/Prefabs/Key.prefab`. */
  pathOf(guid: string): string | undefined;
  /** The text of a YAML asset (prefab, tile asset). */
  readText(guid: string): string | undefined;
  /** The text of the asset's `.meta` file (import settings: pixels per unit, pivot). */
  readMeta(guid: string): string | undefined;
  /** Width and height of a PNG texture in pixels. */
  imageSize(guid: string): [number, number] | undefined;
}

const GUID_LINE = /^guid: ([0-9a-f]{32})$/m;

/** Assets read from a Unity project folder; the GUID index is built from every `.meta` file. */
export class ProjectAssets implements UnityAssets {
  private readonly root: string;
  private readonly paths = new Map<string, string>();

  constructor(root: string) {
    this.root = root;
    this.index(join(root, "Assets"));
  }

  pathOf(guid: string): string | undefined {
    return this.paths.get(guid);
  }

  readText(guid: string): string | undefined {
    const path = this.paths.get(guid);
    return path === undefined ? undefined : readFileSync(join(this.root, path), "utf8");
  }

  readMeta(guid: string): string | undefined {
    const path = this.paths.get(guid);
    return path === undefined ? undefined : readFileSync(join(this.root, `${path}.meta`), "utf8");
  }

  imageSize(guid: string): [number, number] | undefined {
    const path = this.paths.get(guid);
    if (path?.toLowerCase().endsWith(".png") !== true) {
      return undefined;
    }
    const header = Buffer.alloc(24);
    const handle = openSync(join(this.root, path), "r");
    try {
      readSync(handle, header, 0, 24, 0);
    } finally {
      closeSync(handle);
    }
    // PNG: 8-byte signature, then the IHDR chunk whose data starts with width and height.
    return [header.readUInt32BE(16), header.readUInt32BE(20)];
  }

  private index(folder: string): void {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const full = join(folder, entry.name);
      if (entry.isDirectory()) {
        this.index(full);
        continue;
      }
      if (!entry.name.endsWith(".meta")) {
        continue;
      }
      const target = full.slice(0, -".meta".length);
      // Folders have .meta files too; only files are assets.
      if (statSync(target, { throwIfNoEntry: false })?.isFile() !== true) {
        continue;
      }
      const match = GUID_LINE.exec(readHead(full));
      if (match?.[1] !== undefined) {
        this.paths.set(match[1], relative(this.root, target).split(sep).join("/"));
      }
    }
  }
}

function readHead(path: string): string {
  const buffer = Buffer.alloc(512);
  const handle = openSync(path, "r");
  try {
    const length = readSync(handle, buffer, 0, 512, 0);
    return buffer.subarray(0, length).toString("utf8");
  } finally {
    closeSync(handle);
  }
}

/** One asset of an in-memory project, for tests. */
export interface MemoryAsset {
  readonly path: string;
  readonly text?: string;
  readonly meta?: string;
  readonly size?: [number, number];
}

export class MemoryAssets implements UnityAssets {
  private readonly assets: ReadonlyMap<string, MemoryAsset>;

  constructor(assets: Record<string, MemoryAsset>) {
    this.assets = new Map(Object.entries(assets));
  }

  pathOf(guid: string): string | undefined {
    return this.assets.get(guid)?.path;
  }

  readText(guid: string): string | undefined {
    return this.assets.get(guid)?.text;
  }

  readMeta(guid: string): string | undefined {
    return this.assets.get(guid)?.meta;
  }

  imageSize(guid: string): [number, number] | undefined {
    return this.assets.get(guid)?.size;
  }
}
