import { describe, expect, it } from "vitest";
import { buildGraph, exitCount, parseUnityGraph } from "../src/graph.ts";
import { displayName, levelId } from "../src/names.ts";
import { validateGraph } from "../src/validate.ts";

const UNITY_GRAPH = JSON.stringify({
  Dawn: { door1: "DarkForest", door2: "TheEnd", base_xp: 100.4, difficulty: 1, target_time: 5000, author: "someone" },
  DarkForest: { door1: "TheEnd", door2: "None", door3: "Dawn", base_xp: 250, difficulty: 2, target_time: 12345 },
  TheEnd: {
    door1: "EndingStatsPage",
    door2: "EndingStatsPage",
    finalScene: true,
    base_xp: 300,
    difficulty: 3,
    target_time: 20000,
  },
});

describe("names", () => {
  it("turns scene names into ids and display names", () => {
    expect(levelId("DarkForest")).toBe("dark_forest");
    expect(displayName("DarkForest")).toBe("Dark Forest");
    expect(levelId("TheEnd")).toBe("the_end");
    expect(levelId("Portalglade")).toBe("portalglade");
    expect(displayName("HQLevel2")).toBe("HQ Level 2");
  });
});

describe("buildGraph", () => {
  const scenes = parseUnityGraph(UNITY_GRAPH);
  const graph = buildGraph(
    scenes,
    new Map([
      ["Dawn", 2],
      ["DarkForest", 3],
      ["TheEnd", 2],
      ["Caves", 3],
    ]),
  );

  it("counts each scene's door slots", () => {
    expect(exitCount(scenes, "Dawn")).toBe(2);
    expect(exitCount(scenes, "DarkForest")).toBe(3);
    expect(exitCount(scenes, "Caves")).toBeUndefined();
  });

  it("starts at the first scene and sorts levels by id", () => {
    expect(graph.start).toBe("dawn");
    expect(Object.keys(graph.levels)).toEqual(["caves", "dark_forest", "dawn", "the_end"]);
  });

  it("maps exits to level ids, the results screen to end and None to null", () => {
    expect(graph.levels.dawn?.exits).toEqual(["dark_forest", "the_end"]);
    expect(graph.levels.dark_forest?.exits).toEqual(["the_end", null, "dawn"]);
    expect(graph.levels.the_end?.exits).toEqual(["end", "end"]);
  });

  it("converts milliseconds to 60 Hz ticks and keeps no author", () => {
    expect(graph.levels.dawn).toEqual({
      name: "Dawn",
      exits: ["dark_forest", "the_end"],
      difficulty: 1,
      base_xp: 100,
      target_ticks: 300,
      in_adventure: true,
    });
    expect(graph.levels.dark_forest?.target_ticks).toBe(741);
    expect(JSON.stringify(graph)).not.toContain("author");
  });

  it("lists a level outside the graph with doors that lead nowhere", () => {
    expect(graph.levels.caves).toEqual({
      name: "Caves",
      exits: [null, null, null],
      difficulty: null,
      base_xp: null,
      target_ticks: null,
      in_adventure: false,
    });
    expect(validateGraph(graph)).toEqual([]);
  });

  it("fails when the graph names a scene that was not converted", () => {
    expect(() => buildGraph(scenes, new Map([["Dawn", 2]]))).toThrow("DarkForest");
  });

  it("rejects a graph entry without its numbers", () => {
    expect(() => parseUnityGraph(JSON.stringify({ Dawn: { door1: "Dawn" } }))).toThrow();
  });
});
