import { type Matrix2D, IDENTITY, compose, fromTransform } from "./geometry.ts";
import {
  CLASS_GAME_OBJECT,
  CLASS_RECT_TRANSFORM,
  CLASS_TRANSFORM,
  type FlatFile,
  type UnityObject,
} from "./prefabs.ts";
import { getNumber, getRef, getString, getVector, isNullRef } from "./unity-yaml.ts";

export const CLASS_MONO_BEHAVIOUR = 114;

/** A flattened scene as a GameObject hierarchy with world transforms. */
export class SceneGraph {
  readonly objects: ReadonlyMap<string, UnityObject>;
  private readonly componentsByObject = new Map<string, UnityObject[]>();
  private readonly transformByObject = new Map<string, UnityObject>();
  private readonly gameObjectByTransform = new Map<string, string>();
  private readonly childrenByObject = new Map<string, string[]>();
  private readonly worldCache = new Map<string, Matrix2D>();
  private readonly depthCache = new Map<string, { z: number; scale: number }>();
  private readonly sortedGameObjectIds: readonly string[];

  constructor(flat: FlatFile) {
    this.objects = flat.objects;
    const sorted = [...flat.objects.values()].sort((first, second) =>
      compareIds(first.id, second.id),
    );
    this.sortedGameObjectIds = sorted
      .filter((object) => object.classId === CLASS_GAME_OBJECT)
      .map((object) => object.id);
    for (const object of sorted) {
      if (object.classId === CLASS_GAME_OBJECT) {
        continue;
      }
      const owner = getRef(object.data, "m_GameObject");
      if (isNullRef(owner) || owner === undefined) {
        continue;
      }
      const list = this.componentsByObject.get(owner.fileId) ?? [];
      list.push(object);
      this.componentsByObject.set(owner.fileId, list);
      if (object.classId === CLASS_TRANSFORM || object.classId === CLASS_RECT_TRANSFORM) {
        this.transformByObject.set(owner.fileId, object);
        this.gameObjectByTransform.set(object.id, owner.fileId);
      }
    }
    for (const object of sorted) {
      if (object.classId !== CLASS_GAME_OBJECT) {
        continue;
      }
      const parent = this.parentOf(object.id);
      if (parent !== undefined) {
        const siblings = this.childrenByObject.get(parent) ?? [];
        siblings.push(object.id);
        this.childrenByObject.set(parent, siblings);
      }
    }
  }

  /** Every GameObject id, in a stable order. */
  gameObjectIds(): readonly string[] {
    return this.sortedGameObjectIds;
  }

  gameObject(id: string): UnityObject | undefined {
    const object = this.objects.get(id);
    return object?.classId === CLASS_GAME_OBJECT ? object : undefined;
  }

  name(id: string): string {
    const object = this.gameObject(id);
    return object === undefined ? "?" : (getString(object.data, "m_Name") ?? "?");
  }

  components(id: string): readonly UnityObject[] {
    return this.componentsByObject.get(id) ?? [];
  }

  componentsOfType(id: string, typeName: string): UnityObject[] {
    return this.components(id).filter((component) => component.typeName === typeName);
  }

  parentOf(id: string): string | undefined {
    const transform = this.transformByObject.get(id);
    const father = transform === undefined ? undefined : getRef(transform.data, "m_Father");
    if (father === undefined || isNullRef(father)) {
      return undefined;
    }
    return this.gameObjectByTransform.get(father.fileId);
  }

  children(id: string): readonly string[] {
    return this.childrenByObject.get(id) ?? [];
  }

  /** The object and everything below it, depth first. */
  subtree(id: string): string[] {
    const result = [id];
    for (const child of this.children(id)) {
      result.push(...this.subtree(child));
    }
    return result;
  }

  /** True when the object and all of its ancestors are active. */
  isActive(id: string): boolean {
    let current: string | undefined = id;
    const seen = new Set<string>();
    while (current !== undefined && !seen.has(current)) {
      seen.add(current);
      const object = this.gameObject(current);
      if (object === undefined || getString(object.data, "m_IsActive") === "0") {
        return false;
      }
      current = this.parentOf(current);
    }
    return true;
  }

  /** True when the component is enabled (components without the flag are always on). */
  static isEnabled(component: UnityObject): boolean {
    return getString(component.data, "m_Enabled") !== "0";
  }

  worldMatrix(id: string): Matrix2D {
    const cached = this.worldCache.get(id);
    if (cached !== undefined) {
      return cached;
    }
    this.worldCache.set(id, IDENTITY);
    const transform = this.transformByObject.get(id);
    let local = IDENTITY;
    if (transform !== undefined) {
      local = fromTransform(
        getVector(transform.data, "m_LocalPosition", [0, 0, 0]),
        getVector(transform.data, "m_LocalRotation", [0, 0, 0, 1]),
        getVector(transform.data, "m_LocalScale", [1, 1, 1]),
      );
    }
    const parent = this.parentOf(id);
    const world = parent === undefined ? local : compose(this.worldMatrix(parent), local);
    this.worldCache.set(id, world);
    return world;
  }

  /**
   * World z of an object (rotations are ignored: in this 2D game they only turn about z). Sprites
   * with the same sorting layer and order draw nearer (smaller z) on top.
   */
  worldZ(id: string): number {
    return this.depth(id).z;
  }

  private depth(id: string): { z: number; scale: number } {
    const cached = this.depthCache.get(id);
    if (cached !== undefined) {
      return cached;
    }
    this.depthCache.set(id, { z: 0, scale: 1 });
    const transform = this.transformByObject.get(id);
    const [, , localZ = 0] = transform === undefined ? [] : getVector(transform.data, "m_LocalPosition", [0, 0, 0]);
    const [, , scaleZ = 1] = transform === undefined ? [] : getVector(transform.data, "m_LocalScale", [1, 1, 1]);
    const parent = this.parentOf(id);
    const above = parent === undefined ? { z: 0, scale: 1 } : this.depth(parent);
    const result = { z: above.z + localZ * above.scale, scale: above.scale * scaleZ };
    this.depthCache.set(id, result);
    return result;
  }

  /** The path of names from the root, for messages. */
  path(id: string): string {
    const names: string[] = [];
    let current: string | undefined = id;
    while (current !== undefined && names.length < 32) {
      names.unshift(this.name(current));
      current = this.parentOf(current);
    }
    return names.join("/");
  }

  /** MonoBehaviours on active objects whose script has the given GUID. */
  behavioursWithScript(scriptGuid: string): { gameObject: string; behaviour: UnityObject }[] {
    const found: { gameObject: string; behaviour: UnityObject }[] = [];
    for (const id of this.gameObjectIds()) {
      for (const component of this.components(id)) {
        if (
          component.classId === CLASS_MONO_BEHAVIOUR &&
          getRef(component.data, "m_Script")?.guid === scriptGuid
        ) {
          found.push({ gameObject: id, behaviour: component });
        }
      }
    }
    return found;
  }

  layer(id: string): number {
    const object = this.gameObject(id);
    return object === undefined ? 0 : getNumber(object.data, "m_Layer", 0);
  }
}

/** Orders 64-bit file ids numerically (they are decimal strings). */
export function compareIds(first: string, second: string): number {
  const difference = BigInt(first) - BigInt(second);
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}
