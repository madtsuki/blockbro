import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { type LevelArt, type SpriteRect, SpriteTable, extractArt, readSortingLayers } from "./art.ts";
import { ProjectAssets, type UnityAssets } from "./assets.ts";
import { extractScene } from "./extract.ts";
import { buildGraph, exitCount, parseUnityGraph } from "./graph.ts";
import { type LevelReport, buildLevel } from "./level.ts";
import type { Level, LevelGraph } from "./level-format.ts";
import { levelId } from "./names.ts";
import { PrefabLibrary, flattenDocuments } from "./prefabs.ts";
import { SceneGraph } from "./scene.ts";
import { PREFAB, SCRIPT } from "./unity-ids.ts";
import { parseUnityYaml } from "./unity-yaml.ts";
import { validateGraph, validateLevel } from "./validate.ts";

/** Where the converter reads from, relative to the Unity project root. */
export const SCENES_FOLDER = "Assets/Scenes/AdventureMode";
export const GRAPH_FILE = "api/src/data/adventuremode-scenes.json";
export const TAG_MANAGER = "ProjectSettings/TagManager.asset";

export interface ConvertedLevel {
  readonly sceneName: string;
  readonly id: string;
  readonly level: Level;
  readonly report: LevelReport;
  /** The scene's art, when the conversion was asked for it (`ArtOptions`). */
  readonly art?: LevelArt;
}

/** Asks `convertScene` for the scene's art as well (written only to the private assets repo). */
export interface ArtOptions {
  readonly sprites: SpriteTable;
  readonly sortingLayers: readonly { readonly id: string; readonly name: string }[];
}

export interface ConvertedProject {
  readonly levels: readonly ConvertedLevel[];
  readonly graph: LevelGraph;
  /** With art: every sprite the levels' art uses, by key, and each texture's Unity path by GUID. */
  readonly sprites?: Readonly<Record<string, SpriteRect>>;
  readonly textures?: Readonly<Record<string, string>>;
  /** Problems that make the output wrong: validation failures and missing assets. */
  readonly problems: readonly string[];
  /** Things worth knowing that do not stop the conversion. */
  readonly warnings: readonly string[];
}

/**
 * Converts one scene's text. Prefabs and tile assets are looked up through `library` and `assets`;
 * `exits` is how many exits the door graph gives the level (undefined when it is not in the graph).
 */
export function convertScene(
  sceneName: string,
  sceneText: string,
  assets: UnityAssets,
  library: PrefabLibrary,
  warn: (message: string) => void,
  exits?: number,
  art?: ArtOptions,
): ConvertedLevel {
  const flat = flattenDocuments(parseUnityYaml(sceneText), (guid) => library.load(guid), warn);
  const graph = new SceneGraph(flat);
  const scene = extractScene(graph, assets);
  const { level, frame, report } = buildLevel(sceneName, scene, { exits });
  const converted = { sceneName, id: levelId(sceneName), level, report };
  if (art === undefined) {
    return converted;
  }
  return { ...converted, art: extractArt(graph, assets, art.sprites, frame, art.sortingLayers, warn) };
}

/**
 * Converts every adventure scene of a Unity BlockBro checkout and builds the door graph. With
 * `withArt`, each level also gets its art, and `sprites` and `textures` list what the art uses.
 */
export function convertProject(unityRoot: string, withArt = false): ConvertedProject {
  const problems: string[] = [];
  const warnings: string[] = [];
  const assets = new ProjectAssets(unityRoot);
  for (const known of [...Object.values(SCRIPT), ...Object.values(PREFAB)]) {
    const path = assets.pathOf(known.guid);
    if (path !== known.path) {
      warnings.push(`GUID ${known.guid} is ${path ?? "missing"}, expected ${known.path}`);
    }
  }
  const library = new PrefabLibrary(
    (guid) => (assets.pathOf(guid)?.endsWith(".prefab") === true ? assets.readText(guid) : undefined),
    (message) => warnings.push(message),
    (guid) => assets.pathOf(guid) ?? guid,
  );
  const art: ArtOptions | undefined = withArt
    ? {
        sprites: new SpriteTable(assets),
        sortingLayers: readSortingLayers(readFileSync(join(unityRoot, TAG_MANAGER), "utf8")),
      }
    : undefined;

  const unityGraph = parseUnityGraph(readFileSync(join(unityRoot, GRAPH_FILE), "utf8"));
  const sceneFiles = readdirSync(join(unityRoot, SCENES_FOLDER))
    .filter((file) => file.endsWith(".unity"))
    .sort();
  const levels: ConvertedLevel[] = [];
  for (const file of sceneFiles) {
    const sceneName = file.slice(0, -".unity".length);
    const text = readFileSync(join(unityRoot, SCENES_FOLDER, file), "utf8");
    const warn = (message: string): void => {
      warnings.push(`${sceneName}: ${message}`);
    };
    levels.push(convertScene(sceneName, text, assets, library, warn, exitCount(unityGraph, sceneName), art));
  }

  const doorSlots = new Map(
    levels.map((converted) => [
      converted.sceneName,
      Math.max(0, ...converted.level.doors.map((door) => door.exit)),
    ]),
  );
  const graph = buildGraph(unityGraph, doorSlots);
  problems.push(...validateGraph(graph));
  for (const converted of levels) {
    for (const problem of validateLevel(converted.level, graph.levels[converted.id])) {
      problems.push(`${converted.id}: ${problem}`);
    }
  }
  if (art === undefined) {
    return { levels, graph, problems, warnings };
  }
  const sprites = Object.fromEntries([...art.sprites.used.entries()].sort(([first], [second]) => first.localeCompare(second)));
  const textureGuids = new Set(Object.values(sprites).map((sprite) => sprite.texture));
  for (const converted of levels) {
    if (converted.art?.sky !== null && converted.art?.sky !== undefined) {
      textureGuids.add(converted.art.sky);
    }
  }
  const textures: Record<string, string> = {};
  for (const guid of [...textureGuids].sort()) {
    const path = assets.pathOf(guid);
    if (path === undefined) {
      problems.push(`texture ${guid} is used by the art but not in the project`);
      continue;
    }
    textures[guid] = path;
  }
  return { levels, graph, sprites, textures, problems, warnings };
}
