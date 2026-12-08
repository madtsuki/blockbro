import { describe, expect, it } from "vitest";
import {
  getNumber,
  getRef,
  getVector,
  isNullRef,
  parseUnityYaml,
  readBoolList,
} from "../src/unity-yaml.ts";

const SAMPLE = `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!1 &5770312840960718935
GameObject:
  m_Name: Key
  m_IsActive: 1
--- !u!114 &-3920131226049016512 stripped
MonoBehaviour:
  m_CorrespondingSourceObject: {fileID: 11400000, guid: 8e9f76667b42ded40bc7410bf98fd427, type: 3}
  m_PrefabInstance: {fileID: 1234}
--- !u!114 &77
MonoBehaviour:
  m_Script: {fileID: 11500000, guid: fb9c1bb8b70b73c4fad0e7867f8479b8, type: 3}
  keyNumbers: 010000
  speed: 0.5
  empty:
  targets:
  - {fileID: 5}
  - {fileID: 0}
  m_Offset: {x: 0.25, y: -1}
`;

describe("parseUnityYaml", () => {
  const documents = parseUnityYaml(SAMPLE);

  it("reads every document's class, id, type and stripped flag", () => {
    expect(documents.map(({ classId, fileId, typeName, stripped }) => ({ classId, fileId, typeName, stripped }))).toEqual([
      { classId: 1, fileId: "5770312840960718935", typeName: "GameObject", stripped: false },
      { classId: 114, fileId: "-3920131226049016512", typeName: "MonoBehaviour", stripped: true },
      { classId: 114, fileId: "77", typeName: "MonoBehaviour", stripped: false },
    ]);
  });

  it("keeps every scalar as written", () => {
    const body = documents[2]?.body ?? {};
    expect(body.keyNumbers).toBe("010000");
    expect(body.speed).toBe("0.5");
    expect(body.empty).toBe("");
    expect(getRef(documents[1]?.body ?? {}, "m_CorrespondingSourceObject")).toEqual({
      fileId: "11400000",
      guid: "8e9f76667b42ded40bc7410bf98fd427",
    });
  });

  it("reads numbers, vectors and references with defaults", () => {
    const body = documents[2]?.body ?? {};
    expect(getNumber(body, "speed", 0)).toBe(0.5);
    expect(getNumber(body, "empty", 3)).toBe(3);
    expect(getNumber(body, "missing", 7)).toBe(7);
    expect(getVector(body, "m_Offset", [0, 0, 9])).toEqual([0.25, -1, 9]);
    expect(getVector(body, "missing", [1, 2])).toEqual([1, 2]);
    expect(isNullRef({ fileId: "0" })).toBe(true);
    expect(isNullRef({ fileId: "0", guid: "abc" })).toBe(false);
    expect(isNullRef({ fileId: "5" })).toBe(false);
  });

  it("reads Windows line endings", () => {
    expect(parseUnityYaml(SAMPLE.replace(/\n/g, "\r\n"))).toEqual(documents);
  });
});

describe("readBoolList", () => {
  it("reads Unity's hex form, one byte per element", () => {
    expect(readBoolList("010000")).toEqual([true, false, false]);
    expect(readBoolList("0001")).toEqual([false, true]);
    expect(readBoolList("")).toEqual([]);
  });

  it("reads a list, as left by a prefab modification", () => {
    expect(readBoolList(["0", "1", "1"])).toEqual([false, true, true]);
    expect(readBoolList(undefined)).toEqual([]);
  });
});
