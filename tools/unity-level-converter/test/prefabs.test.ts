import { describe, expect, it } from "vitest";
import { type FlatFile, PrefabLibrary, flattenDocuments, setPropertyPath, xorFileId } from "../src/prefabs.ts";
import { type YamlMap, parseUnityYaml } from "../src/unity-yaml.ts";

const PREFAB = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const OUTER = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

/** A key-like prefab: a root with a script and a collider, and a child with a sprite. */
const PREFAB_TEXT = `--- !u!1 &1
GameObject:
  m_Name: Root
--- !u!4 &2
Transform:
  m_GameObject: {fileID: 1}
  m_LocalPosition: {x: 0, y: 0, z: 0}
  m_Father: {fileID: 0}
--- !u!114 &3
MonoBehaviour:
  m_GameObject: {fileID: 1}
  keyNumbers: 010000
  target: {fileID: 5}
--- !u!61 &4
BoxCollider2D:
  m_GameObject: {fileID: 1}
--- !u!1 &5
GameObject:
  m_Name: Child
--- !u!4 &6
Transform:
  m_GameObject: {fileID: 5}
  m_Father: {fileID: 2}
--- !u!212 &7
SpriteRenderer:
  m_GameObject: {fileID: 5}
`;

/** A prefab that nests the one above under its own root. */
const OUTER_TEXT = `--- !u!1 &10
GameObject:
  m_Name: Outer
--- !u!4 &11
Transform:
  m_GameObject: {fileID: 10}
  m_Father: {fileID: 0}
--- !u!1001 &20
PrefabInstance:
  m_Modification:
    m_TransformParent: {fileID: 11}
    m_Modifications:
    - target: {fileID: 1, guid: ${PREFAB}, type: 3}
      propertyPath: m_Name
      value: Inner
      objectReference: {fileID: 0}
  m_SourcePrefab: {fileID: 100100000, guid: ${PREFAB}, type: 3}
`;

function library(warnings: string[]): PrefabLibrary {
  const texts = new Map([
    [PREFAB, PREFAB_TEXT],
    [OUTER, OUTER_TEXT],
  ]);
  return new PrefabLibrary(
    (guid) => texts.get(guid),
    (message) => warnings.push(message),
  );
}

function flatten(sceneText: string, warnings: string[] = []): FlatFile {
  const prefabs = library(warnings);
  return flattenDocuments(parseUnityYaml(sceneText), (guid) => prefabs.load(guid), (message) => warnings.push(message));
}

function dataOf(flat: FlatFile, id: string): YamlMap {
  const object = flat.objects.get(id);
  if (object === undefined) {
    throw new Error(`object ${id} is missing`);
  }
  return object.data;
}

describe("xorFileId", () => {
  it("matches the id Unity gave a stripped placeholder", () => {
    // From PortalsRedBlue.prefab: the stripped GameObject &8532294327712173823 of instance
    // &8533372185673140995 whose source object is 1245431755589116.
    expect(xorFileId("8533372185673140995", "1245431755589116")).toBe("8532294327712173823");
  });

  it("keeps 63 bits of negative ids", () => {
    expect(xorFileId("-1", "0")).toBe("9223372036854775807");
    expect(xorFileId("3", "5")).toBe("6");
  });
});

describe("flattenDocuments", () => {
  const scene = `--- !u!1 &100
GameObject:
  m_Name: Group
--- !u!4 &101
Transform:
  m_GameObject: {fileID: 100}
  m_LocalPosition: {x: 10, y: 0, z: 0}
  m_Father: {fileID: 0}
--- !u!1001 &500
PrefabInstance:
  m_Modification:
    m_TransformParent: {fileID: 101}
    m_Modifications:
    - target: {fileID: 2, guid: ${PREFAB}, type: 3}
      propertyPath: m_LocalPosition.x
      value: 3
      objectReference: {fileID: 0}
    - target: {fileID: 3, guid: ${PREFAB}, type: 3}
      propertyPath: keyNumbers.Array.data[0]
      value: 0
      objectReference: {fileID: 0}
    - target: {fileID: 3, guid: ${PREFAB}, type: 3}
      propertyPath: keyNumbers.Array.data[1]
      value: 1
      objectReference: {fileID: 0}
    - target: {fileID: 3, guid: ${PREFAB}, type: 3}
      propertyPath: target
      value:
      objectReference: {fileID: 100}
    m_RemovedComponents:
    - {fileID: 7, guid: ${PREFAB}, type: 3}
  m_SourcePrefab: {fileID: 100100000, guid: ${PREFAB}, type: 3}
--- !u!1 &600 stripped
GameObject:
  m_CorrespondingSourceObject: {fileID: 1, guid: ${PREFAB}, type: 3}
  m_PrefabInstance: {fileID: 500}
--- !u!114 &700
MonoBehaviour:
  m_GameObject: {fileID: 100}
  key: {fileID: 600}
--- !u!1001 &100100000
Prefab:
  m_ObjectHideFlags: 1
`;
  const warnings: string[] = [];
  const flat = flatten(scene, warnings);
  const id = (sourceId: string): string => xorFileId("500", sourceId);

  it("copies the prefab's objects under their combined ids", () => {
    expect([...flat.objects.keys()].sort()).toEqual(
      ["100", "101", "700", id("1"), id("2"), id("3"), id("4"), id("5"), id("6")].sort(),
    );
    expect(flat.objects.get(id("3"))?.prefabs).toEqual([PREFAB]);
    expect(flat.objects.get("700")?.prefabs).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it("parents the instance root and keeps references inside the copy", () => {
    expect(dataOf(flat, id("2")).m_Father).toEqual({ fileID: "101" });
    expect(dataOf(flat, id("6")).m_Father).toEqual({ fileID: id("2") });
  });

  it("applies modifications, including array steps into a hex bool list", () => {
    expect(dataOf(flat, id("2")).m_LocalPosition).toEqual({ x: "3", y: "0", z: "0" });
    expect(dataOf(flat, id("3")).keyNumbers).toEqual(["0", "1", "0"]);
    expect(dataOf(flat, id("3")).target).toEqual({ fileID: "100" });
  });

  it("resolves stripped placeholders to the copies", () => {
    expect(dataOf(flat, "700").key).toEqual({ fileID: id("1") });
  });

  it("expands nested prefabs and applies modifications made through the outer one", () => {
    const nested = flatten(`--- !u!1001 &900
PrefabInstance:
  m_Modification:
    m_TransformParent: {fileID: 0}
    m_Modifications:
    - target: {fileID: ${xorFileId("20", "3")}, guid: ${OUTER}, type: 3}
      propertyPath: keyNumbers.Array.data[2]
      value: 1
      objectReference: {fileID: 0}
  m_SourcePrefab: {fileID: 100100000, guid: ${OUTER}, type: 3}
`);
    const inner = (sourceId: string): string => xorFileId("900", xorFileId("20", sourceId));
    expect(dataOf(nested, inner("1")).m_Name).toBe("Inner");
    expect(dataOf(nested, inner("3")).keyNumbers).toEqual(["1", "0", "1"]);
    expect(nested.objects.get(inner("3"))?.prefabs).toEqual([OUTER, PREFAB]);
    expect(dataOf(nested, inner("2")).m_Father).toEqual({ fileID: xorFileId("900", "11") });
  });

  it("removes a GameObject with its components and children", () => {
    const removed = flatten(`--- !u!1001 &500
PrefabInstance:
  m_Modification:
    m_TransformParent: {fileID: 0}
    m_RemovedGameObjects:
    - {fileID: 5, guid: ${PREFAB}, type: 3}
  m_SourcePrefab: {fileID: 100100000, guid: ${PREFAB}, type: 3}
`);
    expect([...removed.objects.keys()].sort()).toEqual([id("1"), id("2"), id("3"), id("4")].sort());
  });

  it("warns about a prefab it cannot find", () => {
    const missing: string[] = [];
    flatten(
      `--- !u!1001 &5
PrefabInstance:
  m_Modification: {}
  m_SourcePrefab: {fileID: 100100000, guid: cccccccccccccccccccccccccccccccc, type: 3}
`,
      missing,
    );
    expect(missing).toEqual(["prefab cccccccccccccccccccccccccccccccc (instance &5) was not found; skipped"]);
  });
});

describe("setPropertyPath", () => {
  it("resizes lists and replaces references", () => {
    const data: YamlMap = { numbers: "010001", link: { fileID: "4" } };
    setPropertyPath(data, "numbers.Array.size", "2", undefined);
    expect(data.numbers).toEqual(["1", "0"]);
    setPropertyPath(data, "numbers.Array.size", "3", undefined);
    expect(data.numbers).toEqual(["1", "0", ""]);
    setPropertyPath(data, "link", "", { fileId: "0" });
    expect(data.link).toEqual({ fileID: "0" });
    setPropertyPath(data, "nested.value.x", "2", undefined);
    expect(data.nested).toEqual({ value: { x: "2" } });
  });
});
