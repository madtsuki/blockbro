import { z } from "zod";
import type { LevelGraph, LevelGraphEntry } from "./level-format.ts";
import { displayName, levelId } from "./names.ts";

/**
 * One scene of `api/src/data/adventuremode-scenes.json`. Unknown fields (the `author` field among
 * them) are stripped here and never reach the output.
 */
const UnityScene = z.object({
  door1: z.string().optional(),
  door2: z.string().optional(),
  door3: z.string().optional(),
  finalScene: z.boolean().optional(),
  base_xp: z.number(),
  difficulty: z.number(),
  target_time: z.number(),
});
const UnitySceneGraph = z.record(z.string(), UnityScene);
export type UnitySceneGraph = z.infer<typeof UnitySceneGraph>;

/** Unity's name for the results screen a door can lead to. */
const RESULTS_SCENE = "EndingStatsPage";
const NO_SCENE = "None";
const TICKS_PER_SECOND = 60;

/** Reads `adventuremode-scenes.json`, keeping its order (the first scene is where Unity starts). */
export function parseUnityGraph(graphJson: string): UnitySceneGraph {
  const parsed: unknown = JSON.parse(graphJson);
  return UnitySceneGraph.parse(parsed);
}

/** How many door slots (door1..door3) a scene has in the Unity graph; undefined when not in it. */
export function exitCount(scenes: UnitySceneGraph, sceneName: string): number | undefined {
  const scene = scenes[sceneName];
  if (scene === undefined) {
    return undefined;
  }
  const doors = [scene.door1, scene.door2, scene.door3];
  return doors.reduce((highest, door, index) => (door === undefined ? highest : index + 1), 0);
}

/**
 * Builds `data/levels.json` from the Unity door graph. `levels` maps each converted scene name to
 * the highest door slot its level uses, so a level outside the graph still lists its doors (as
 * leading nowhere).
 */
export function buildGraph(scenes: UnitySceneGraph, levels: ReadonlyMap<string, number>): LevelGraph {
  const sceneNames = Object.keys(scenes);
  const first = sceneNames[0];
  if (first === undefined) {
    throw new Error("the Unity door graph is empty");
  }
  const entries: [string, LevelGraphEntry][] = [];
  for (const [sceneName, doorSlots] of levels) {
    const scene = scenes[sceneName];
    if (scene === undefined) {
      entries.push([
        levelId(sceneName),
        {
          name: displayName(sceneName),
          exits: Array.from({ length: doorSlots }, () => null),
          difficulty: null,
          base_xp: null,
          target_ticks: null,
          in_adventure: false,
        },
      ]);
      continue;
    }
    const doors = [scene.door1, scene.door2, scene.door3];
    const count = exitCount(scenes, sceneName) ?? 0;
    entries.push([
      levelId(sceneName),
      {
        name: displayName(sceneName),
        exits: doors.slice(0, count).map((door) => exitTarget(door)),
        difficulty: scene.difficulty,
        base_xp: Math.round(scene.base_xp),
        target_ticks: Math.round((scene.target_time * TICKS_PER_SECOND) / 1000),
        in_adventure: true,
      },
    ]);
  }
  for (const sceneName of sceneNames) {
    if (!levels.has(sceneName)) {
      throw new Error(`the door graph names ${sceneName}, which has no scene`);
    }
  }
  entries.sort(([firstId], [secondId]) => (firstId < secondId ? -1 : firstId > secondId ? 1 : 0));
  return { format: 1, start: levelId(first), levels: Object.fromEntries(entries) };
}

function exitTarget(door: string | undefined): string | null {
  if (door === undefined || door === NO_SCENE) {
    return null;
  }
  return door === RESULTS_SCENE ? "end" : levelId(door);
}
