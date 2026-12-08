/** Where the generated files and the font package live on disk. Node only. */

import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FONT } from "./tokens.ts";

/** The repository root, from packages/brand/src/. */
export const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** An absolute path for a path relative to the repository root. */
export function fromRepoRoot(path: string): string {
  return join(REPO_ROOT, ...path.split("/"));
}

/** The installed font package's folder. */
export function fontPackageDir(): string {
  const require = createRequire(import.meta.url);
  return dirname(require.resolve(`${FONT.package}/package.json`));
}

/** An absolute path for a file inside the font package. */
export function fromFontPackage(path: string): string {
  return join(fontPackageDir(), ...path.split("/"));
}
