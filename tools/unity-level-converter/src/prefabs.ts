import {
  type UnityDocument,
  type YamlMap,
  type YamlValue,
  asRef,
  getList,
  getMap,
  getRef,
  getString,
  isMap,
  isNullRef,
  parseUnityYaml,
} from "./unity-yaml.ts";

/** An object of a scene or prefab after every prefab instance in it has been instantiated. */
export interface UnityObject {
  readonly id: string;
  readonly classId: number;
  readonly typeName: string;
  readonly data: YamlMap;
  /** GUIDs of the prefabs this object came from, outermost first; empty for the file's own objects. */
  readonly prefabs: readonly string[];
}

/** A scene or prefab with its prefab instances expanded: every object under one id space. */
export interface FlatFile {
  readonly objects: ReadonlyMap<string, UnityObject>;
}

export const CLASS_GAME_OBJECT = 1;
export const CLASS_TRANSFORM = 4;
export const CLASS_RECT_TRANSFORM = 224;
export const CLASS_PREFAB_INSTANCE = 1001;

const FILE_ID_MASK = (1n << 63n) - 1n;

/**
 * The id an object of a prefab gets inside a file that instances the prefab: Unity XORs the
 * PrefabInstance's file id with the object's id in the prefab and keeps 63 bits. Stripped
 * placeholders in scenes carry exactly these ids, which is how this was checked.
 */
export function xorFileId(instanceId: string, sourceId: string): string {
  const combined = BigInt.asUintN(64, BigInt(instanceId)) ^ BigInt.asUintN(64, BigInt(sourceId));
  return (combined & FILE_ID_MASK).toString();
}

/**
 * Loads prefabs by GUID, expanded, once each. Warnings about a prefab's contents are prefixed with
 * `describe(guid)` (its path, say).
 */
export class PrefabLibrary {
  private readonly readAsset: (guid: string) => string | undefined;
  private readonly warn: (message: string) => void;
  private readonly describe: (guid: string) => string;
  private readonly cache = new Map<string, FlatFile | null>();
  private readonly loading = new Set<string>();

  constructor(
    readAsset: (guid: string) => string | undefined,
    warn: (message: string) => void,
    describe: (guid: string) => string = (guid) => guid,
  ) {
    this.readAsset = readAsset;
    this.warn = warn;
    this.describe = describe;
  }

  load(guid: string): FlatFile | undefined {
    const cached = this.cache.get(guid);
    if (cached !== undefined) {
      return cached ?? undefined;
    }
    if (this.loading.has(guid)) {
      this.warn(`prefab ${guid} contains itself; not expanded again`);
      return undefined;
    }
    const text = this.readAsset(guid);
    if (text === undefined) {
      this.cache.set(guid, null);
      return undefined;
    }
    this.loading.add(guid);
    const flat = flattenDocuments(
      parseUnityYaml(text),
      (inner) => this.load(inner),
      (message) => {
        this.warn(`${this.describe(guid)}: ${message}`);
      },
    );
    this.loading.delete(guid);
    this.cache.set(guid, flat);
    return flat;
  }
}

/**
 * Expands every PrefabInstance of a file: copies the prefab's objects under their combined ids,
 * applies the instance's property modifications, parents its root under `m_TransformParent`, drops
 * removed components and objects, and resolves the file's stripped placeholders to the copies.
 */
export function flattenDocuments(
  documents: readonly UnityDocument[],
  loadPrefab: (guid: string) => FlatFile | undefined,
  warn: (message: string) => void,
): FlatFile {
  const objects = new Map<string, UnityObject>();
  const aliases = new Map<string, string>();
  for (const document of documents) {
    // Class 1001 is a PrefabInstance, or in old prefab files the asset's own "Prefab" record.
    if (document.classId === CLASS_PREFAB_INSTANCE) {
      continue;
    }
    if (document.stripped) {
      const instance = getRef(document.body, "m_PrefabInstance");
      const source = getRef(document.body, "m_CorrespondingSourceObject");
      if (instance !== undefined && source !== undefined) {
        aliases.set(document.fileId, xorFileId(instance.fileId, source.fileId));
      }
      continue;
    }
    objects.set(document.fileId, {
      id: document.fileId,
      classId: document.classId,
      typeName: document.typeName,
      data: document.body,
      prefabs: [],
    });
  }
  for (const document of documents) {
    if (document.typeName === "PrefabInstance" && !document.stripped) {
      instantiate(document, objects, loadPrefab, warn);
    }
  }
  const resolve = (id: string): string => aliases.get(id) ?? id;
  for (const object of objects.values()) {
    remapRefsInPlace(object.data, resolve);
  }
  return { objects };
}

function instantiate(
  instance: UnityDocument,
  objects: Map<string, UnityObject>,
  loadPrefab: (guid: string) => FlatFile | undefined,
  warn: (message: string) => void,
): void {
  const source = getRef(instance.body, "m_SourcePrefab");
  if (source?.guid === undefined) {
    warn(`prefab instance &${instance.fileId} has no source prefab`);
    return;
  }
  const prefab = loadPrefab(source.guid);
  if (prefab === undefined) {
    warn(`prefab ${source.guid} (instance &${instance.fileId}) was not found; skipped`);
    return;
  }
  const remap = (id: string): string => (id === "0" ? id : xorFileId(instance.fileId, id));
  const created: UnityObject[] = [];
  for (const inner of prefab.objects.values()) {
    const id = remap(inner.id);
    if (objects.has(id)) {
      warn(`prefab instance &${instance.fileId}: object id ${id} is already taken`);
    }
    const copy: UnityObject = {
      id,
      classId: inner.classId,
      typeName: inner.typeName,
      data: cloneWithRefs(inner.data, remap),
      prefabs: [source.guid, ...inner.prefabs],
    };
    objects.set(id, copy);
    created.push(copy);
  }

  const modification = getMap(instance.body, "m_Modification") ?? {};
  const parent = getRef(modification, "m_TransformParent");
  for (const object of created) {
    const isTransform =
      object.classId === CLASS_TRANSFORM || object.classId === CLASS_RECT_TRANSFORM;
    if (isTransform && isNullRef(getRef(object.data, "m_Father"))) {
      object.data.m_Father = { fileID: parent?.fileId ?? "0" };
    }
  }

  for (const entry of getList(modification, "m_Modifications")) {
    if (!isMap(entry)) {
      continue;
    }
    const target = getRef(entry, "target");
    const path = getString(entry, "propertyPath");
    if (target === undefined || path === undefined) {
      continue;
    }
    if (target.guid !== source.guid) {
      warn(`prefab instance &${instance.fileId}: modification targets another prefab (${path})`);
      continue;
    }
    const object = objects.get(remap(target.fileId));
    if (object === undefined) {
      continue;
    }
    const reference = asRef(entry.objectReference);
    setPropertyPath(object.data, path, getString(entry, "value") ?? "", reference);
  }

  for (const removed of getList(modification, "m_RemovedComponents")) {
    const ref = asRef(removed);
    if (ref !== undefined) {
      objects.delete(remap(ref.fileId));
    }
  }
  for (const removed of getList(modification, "m_RemovedGameObjects")) {
    const ref = asRef(removed);
    if (ref !== undefined) {
      removeGameObject(objects, remap(ref.fileId));
    }
  }
}

/** Removes a GameObject, its components and every descendant. */
function removeGameObject(objects: Map<string, UnityObject>, gameObjectId: string): void {
  const doomed = new Set<string>([gameObjectId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const object of objects.values()) {
      if (doomed.has(object.id)) {
        continue;
      }
      const owner = getRef(object.data, "m_GameObject")?.fileId;
      const father = getRef(object.data, "m_Father")?.fileId;
      const fatherOwner =
        father === undefined ? undefined : getRef(objects.get(father)?.data ?? {}, "m_GameObject");
      if (
        (owner !== undefined && doomed.has(owner)) ||
        (fatherOwner !== undefined && doomed.has(fatherOwner.fileId))
      ) {
        doomed.add(object.id);
        if (owner !== undefined) {
          doomed.add(owner);
        }
        grew = true;
      }
    }
  }
  for (const id of doomed) {
    objects.delete(id);
  }
}

/**
 * Applies one prefab modification. Paths are dotted (`m_LocalPosition.x`) with Unity's array
 * steps (`keyNumbers.Array.size`, `keyNumbers.Array.data[2]`). A hex-encoded list is opened into
 * one element per byte first, which is right for the `List<bool>` fields this game modifies.
 */
export function setPropertyPath(
  data: YamlMap,
  path: string,
  value: string,
  reference: { fileId: string; guid?: string } | undefined,
): void {
  const steps = path.split(".");
  let container: YamlMap | YamlValue[] = data;
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index] ?? "";
    const last = index === steps.length - 1;
    if (step === "Array") {
      continue;
    }
    if (Array.isArray(container)) {
      const list: YamlValue[] = container;
      if (step === "size") {
        const size = Number(value);
        list.length = Math.min(list.length, size);
        while (list.length < size) {
          list.push("");
        }
        return;
      }
      const slot = /^data\[(\d+)\]$/.exec(step);
      if (slot === null) {
        return;
      }
      const position = Number(slot[1]);
      while (list.length <= position) {
        list.push("");
      }
      if (last) {
        list[position] = modifiedValue(list[position], value, reference);
        return;
      }
      const next = list[position];
      if (isMap(next)) {
        container = next;
      } else {
        const created: YamlMap = {};
        list[position] = created;
        container = created;
      }
      continue;
    }
    const map: YamlMap = container;
    const nextStep = steps[index + 1];
    if (last) {
      map[step] = modifiedValue(map[step], value, reference);
      return;
    }
    const current = map[step];
    if (nextStep === "Array") {
      const list = openList(current);
      map[step] = list;
      container = list;
    } else if (isMap(current)) {
      container = current;
    } else {
      const created: YamlMap = {};
      map[step] = created;
      container = created;
    }
  }
}

function openList(value: YamlValue | undefined): YamlValue[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string" && /^([0-9a-f]{2})*$/i.test(value)) {
    const bytes: YamlValue[] = [];
    for (let offset = 0; offset < value.length; offset += 2) {
      bytes.push(String(Number.parseInt(value.slice(offset, offset + 2), 16)));
    }
    return bytes;
  }
  return [];
}

function modifiedValue(
  current: YamlValue | undefined,
  value: string,
  reference: { fileId: string; guid?: string } | undefined,
): YamlValue {
  if (reference !== undefined && !isNullRef(reference)) {
    return reference.guid === undefined
      ? { fileID: reference.fileId }
      : { fileID: reference.fileId, guid: reference.guid };
  }
  if (isMap(current) && typeof current.fileID === "string") {
    return { fileID: "0" };
  }
  return value;
}

/** Deep-copies a value, mapping the file ids of same-file references (`{fileID: n}`, no GUID). */
export function cloneWithRefs(value: YamlMap, remap: (id: string) => string): YamlMap;
export function cloneWithRefs(value: YamlValue, remap: (id: string) => string): YamlValue;
export function cloneWithRefs(value: YamlValue, remap: (id: string) => string): YamlValue {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((element) => cloneWithRefs(element, remap));
  }
  const copy: YamlMap = {};
  for (const [key, element] of Object.entries(value)) {
    copy[key] = cloneWithRefs(element, remap);
  }
  if (typeof copy.fileID === "string" && copy.guid === undefined) {
    copy.fileID = remap(copy.fileID);
  }
  return copy;
}

function remapRefsInPlace(value: YamlValue, remap: (id: string) => string): void {
  if (typeof value === "string") {
    return;
  }
  if (Array.isArray(value)) {
    for (const element of value) {
      remapRefsInPlace(element, remap);
    }
    return;
  }
  for (const element of Object.values(value)) {
    remapRefsInPlace(element, remap);
  }
  if (typeof value.fileID === "string" && value.guid === undefined) {
    value.fileID = remap(value.fileID);
  }
}
