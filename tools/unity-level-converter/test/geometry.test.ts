import { describe, expect, it } from "vitest";
import { circleBounds, compose, fromTransform, isAxisAligned, lossyScale, rectBounds } from "../src/geometry.ts";
import { flattenDocuments } from "../src/prefabs.ts";
import { SceneGraph } from "../src/scene.ts";
import { parseUnityYaml } from "../src/unity-yaml.ts";
import { UnityFile } from "./unity-builder.ts";

const QUARTER_TURN = [0, 0, Math.SQRT1_2, Math.SQRT1_2];

describe("transforms", () => {
  it("turns a quarter turn about z counter-clockwise", () => {
    const matrix = fromTransform([1, 2, 5], QUARTER_TURN, [2, 3, 1]);
    expect(matrix.xx).toBeCloseTo(0);
    expect(matrix.yx).toBeCloseTo(2);
    expect(matrix.xy).toBeCloseTo(-3);
    expect(matrix.yy).toBeCloseTo(0);
    expect([matrix.tx, matrix.ty]).toEqual([1, 2]);
    expect(lossyScale(matrix).map((value) => Number(value.toFixed(6)))).toEqual([2, 3]);
    expect(isAxisAligned(matrix)).toBe(false);
  });

  it("composes parent after child", () => {
    const parent = fromTransform([10, 0], QUARTER_TURN, [1, 1]);
    const child = fromTransform([1, 0], [0, 0, 0, 1], [1, 1]);
    const world = compose(parent, child);
    expect(world.tx).toBeCloseTo(10);
    expect(world.ty).toBeCloseTo(1);
  });

  it("bounds rotated rectangles and scaled circles", () => {
    const box = rectBounds(fromTransform([0, 0], QUARTER_TURN, [1, 1]), [1, 0], [4, 2]);
    expect(box.left).toBeCloseTo(-1);
    expect(box.right).toBeCloseTo(1);
    expect(box.bottom).toBeCloseTo(-1);
    expect(box.top).toBeCloseTo(3);
    expect(circleBounds(fromTransform([1, 1], [0, 0, 0, 1], [1, 3]), [0, 0], 0.5)).toEqual({
      left: -0.5,
      right: 2.5,
      bottom: -0.5,
      top: 2.5,
    });
  });

  it("calls a mirrored matrix not axis-aligned", () => {
    expect(isAxisAligned(fromTransform([0, 0], [0, 0, 0, 1], [1, 1]))).toBe(true);
    expect(isAxisAligned(fromTransform([0, 0], [0, 0, 0, 1], [-1, 1]))).toBe(false);
  });
});

describe("SceneGraph", () => {
  const file = new UnityFile();
  const root = file.object("Root", { at: [10, 0, 2], rotation: 90, scale: [2, 2] });
  const hidden = file.object("Hidden", { parent: root, active: false });
  const leaf = file.object("Leaf", { at: [1, 0, -1], parent: hidden });
  const graph = new SceneGraph(flattenDocuments(parseUnityYaml(file.text()), () => undefined, () => undefined));

  it("walks the hierarchy", () => {
    expect(graph.parentOf(leaf)).toBe(hidden);
    expect(graph.children(root)).toEqual([hidden]);
    expect(graph.path(leaf)).toBe("Root/Hidden/Leaf");
    expect(graph.subtree(root)).toEqual([root, hidden, leaf]);
  });

  it("is inactive under an inactive parent", () => {
    expect(graph.isActive(root)).toBe(true);
    expect(graph.isActive(leaf)).toBe(false);
  });

  it("composes world positions and depth", () => {
    const world = graph.worldMatrix(leaf);
    expect(world.tx).toBeCloseTo(10);
    expect(world.ty).toBeCloseTo(2);
    expect(graph.worldZ(leaf)).toBe(2 - 1);
  });
});
