import { parse } from "yaml";

/**
 * A YAML value as Unity writes it, read with the failsafe schema: every scalar stays a string
 * ("1", "0.5", "010000"), so 64-bit file ids and hex-encoded lists keep their exact text.
 */
export type YamlValue = string | YamlValue[] | YamlMap;
export interface YamlMap {
  [key: string]: YamlValue;
}

/** One `--- !u!<classId> &<fileId>` document of a scene or prefab. */
export interface UnityDocument {
  readonly classId: number;
  readonly fileId: string;
  /** A placeholder for an object that lives in a prefab instance (`... stripped`). */
  readonly stripped: boolean;
  /** The document's single top-level key: `GameObject`, `Transform`, `MonoBehaviour`... */
  readonly typeName: string;
  readonly body: YamlMap;
}

/** A reference to another object: `{fileID: 123}` in the same file, or with a GUID in an asset. */
export interface ObjectRef {
  readonly fileId: string;
  readonly guid?: string;
}

const HEADER = /^--- !u!(\d+) &(-?\d+)( stripped)?[^\n]*$/;

/**
 * Splits a Unity YAML file into its documents. Unity's `--- !u!<classId> &<fileId>` headers use
 * a tag handle that standard YAML parsers reject, so the headers are read here and each body is
 * parsed on its own.
 */
export function parseUnityYaml(text: string): UnityDocument[] {
  const documents: UnityDocument[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let header: RegExpExecArray | null = null;
  let body: string[] = [];
  const flush = (): void => {
    if (header === null) {
      return;
    }
    const parsed: unknown = parse(body.join("\n"), { schema: "failsafe", uniqueKeys: false });
    if (!isMap(parsed)) {
      throw new Error(`Unity document &${header[2] ?? "?"} is not a mapping`);
    }
    const typeName = Object.keys(parsed)[0] ?? "";
    const content = parsed[typeName];
    documents.push({
      classId: Number(header[1]),
      fileId: header[2] ?? "0",
      stripped: header[3] !== undefined,
      typeName,
      body: isMap(content) ? content : {},
    });
  };
  for (const line of lines) {
    const match = HEADER.exec(line);
    if (match !== null) {
      flush();
      header = match;
      body = [];
    } else if (header !== null) {
      body.push(line);
    }
  }
  flush();
  return documents;
}

export function isMap(value: unknown): value is YamlMap {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getMap(map: YamlMap, key: string): YamlMap | undefined {
  const value = map[key];
  return isMap(value) ? value : undefined;
}

export function getList(map: YamlMap, key: string): YamlValue[] {
  const value = map[key];
  return Array.isArray(value) ? value : [];
}

export function getString(map: YamlMap, key: string): string | undefined {
  const value = map[key];
  return typeof value === "string" ? value : undefined;
}

/** A numeric field; `fallback` when it is missing (Unity omits fields that keep their default). */
export function getNumber(map: YamlMap, key: string, fallback: number): number {
  const value = map[key];
  if (typeof value !== "string" || value.trim() === "") {
    return fallback;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

export function getVector(map: YamlMap, key: string, fallback: readonly number[]): number[] {
  const value = getMap(map, key);
  const axes = ["x", "y", "z", "w"];
  return fallback.map((axisDefault, index) =>
    value === undefined ? axisDefault : getNumber(value, axes[index] ?? "x", axisDefault),
  );
}

export function asRef(value: YamlValue | undefined): ObjectRef | undefined {
  if (!isMap(value) || typeof value.fileID !== "string") {
    return undefined;
  }
  return typeof value.guid === "string"
    ? { fileId: value.fileID, guid: value.guid }
    : { fileId: value.fileID };
}

export function getRef(map: YamlMap, key: string): ObjectRef | undefined {
  return asRef(map[key]);
}

/** True for a reference that points at nothing (`{fileID: 0}`). */
export function isNullRef(ref: ObjectRef | undefined): boolean {
  return ref === undefined || (ref.fileId === "0" && ref.guid === undefined);
}

/**
 * Reads a serialized `List<bool>` (or byte list). Unity writes it as a hex string, one byte per
 * element ("010000" is [true, false, false]); a prefab modification may have turned it into a list.
 */
export function readBoolList(value: YamlValue | undefined): boolean[] {
  if (typeof value === "string") {
    const bytes: boolean[] = [];
    for (let offset = 0; offset + 1 < value.length; offset += 2) {
      bytes.push(Number.parseInt(value.slice(offset, offset + 2), 16) !== 0);
    }
    return bytes;
  }
  if (Array.isArray(value)) {
    return value.map((element) => typeof element === "string" && Number(element) !== 0);
  }
  return [];
}
