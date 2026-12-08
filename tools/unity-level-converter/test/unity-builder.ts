/**
 * Writes small Unity YAML files for tests: GameObjects with Transforms, components and raw
 * documents, under the same `--- !u!<classId> &<fileId>` headers Unity uses.
 */

export interface ObjectOptions {
  /** Local position (x, y and optionally z), in Unity units. */
  readonly at?: readonly [number, number, number?];
  /** The parent GameObject's id. */
  readonly parent?: string;
  readonly scale?: readonly [number, number];
  /** Rotation about z, in degrees. */
  readonly rotation?: number;
  readonly active?: boolean;
}

export class UnityFile {
  private readonly documents: string[] = [];
  private readonly transforms = new Map<string, string>();
  private nextId: number;

  constructor(firstId = 1000) {
    this.nextId = firstId;
  }

  /** Adds a GameObject with a Transform and returns the GameObject's file id. */
  object(name: string, options: ObjectOptions = {}): string {
    const id = this.newId();
    const transformId = this.newId();
    this.transforms.set(id, transformId);
    const [posX, posY, posZ = 0] = options.at ?? [0, 0];
    const [scaleX, scaleY] = options.scale ?? [1, 1];
    const half = ((options.rotation ?? 0) * Math.PI) / 360;
    const father = options.parent === undefined ? "0" : this.transformOf(options.parent);
    this.documents.push(
      [
        `--- !u!1 &${id}`,
        "GameObject:",
        `  m_Name: ${name}`,
        `  m_IsActive: ${options.active === false ? "0" : "1"}`,
        `--- !u!4 &${transformId}`,
        "Transform:",
        `  m_GameObject: {fileID: ${id}}`,
        `  m_LocalRotation: {x: 0, y: 0, z: ${String(Math.sin(half))}, w: ${String(Math.cos(half))}}`,
        `  m_LocalPosition: {x: ${String(posX)}, y: ${String(posY)}, z: ${String(posZ)}}`,
        `  m_LocalScale: {x: ${String(scaleX)}, y: ${String(scaleY)}, z: 1}`,
        `  m_Father: {fileID: ${father}}`,
      ].join("\n"),
    );
    return id;
  }

  transformOf(gameObject: string): string {
    const transform = this.transforms.get(gameObject);
    if (transform === undefined) {
      throw new Error(`no GameObject ${gameObject} in this file`);
    }
    return transform;
  }

  /** Adds a component; each field line is indented under the type name. Returns its file id. */
  component(gameObject: string, classId: number, typeName: string, fields: readonly string[] = []): string {
    const id = this.newId();
    this.documents.push(
      [
        `--- !u!${String(classId)} &${id}`,
        `${typeName}:`,
        `  m_GameObject: {fileID: ${gameObject}}`,
        "  m_Enabled: 1",
        ...fields.map((line) => `  ${line}`),
      ].join("\n"),
    );
    return id;
  }

  /** A MonoBehaviour running the script with the given GUID. */
  script(gameObject: string, scriptGuid: string, fields: readonly string[] = []): string {
    return this.component(gameObject, 114, "MonoBehaviour", [
      `m_Script: {fileID: 11500000, guid: ${scriptGuid}, type: 3}`,
      ...fields,
    ]);
  }

  boxCollider(
    gameObject: string,
    size: readonly [number, number],
    options: { offset?: readonly [number, number]; trigger?: boolean } = {},
  ): string {
    const [offsetX, offsetY] = options.offset ?? [0, 0];
    return this.component(gameObject, 61, "BoxCollider2D", [
      `m_IsTrigger: ${options.trigger === true ? "1" : "0"}`,
      `m_Offset: {x: ${String(offsetX)}, y: ${String(offsetY)}}`,
      `m_Size: {x: ${String(size[0])}, y: ${String(size[1])}}`,
    ]);
  }

  /** Adds a document as written, header included. */
  raw(document: string): void {
    this.documents.push(document.trim());
  }

  text(): string {
    return ["%YAML 1.1", "%TAG !u! tag:unity3d.com,2011:", ...this.documents, ""].join("\n");
  }

  private newId(): string {
    const id = String(this.nextId);
    this.nextId += 1;
    return id;
  }
}

/** Tilemap fields: cells as [x, y] or [x, y, index into `tileGuids`] (the first tile by default). */
export function tilemapFields(
  cells: readonly (readonly [number, number, number?])[],
  tileGuids: readonly string[],
): string[] {
  return [
    "m_Tiles:",
    ...cells.flatMap(([cellX, cellY, tile = 0]) => [
      `- first: {x: ${String(cellX)}, y: ${String(cellY)}, z: 0}`,
      "  second:",
      `    m_TileIndex: ${String(tile)}`,
      "    m_TileMatrixIndex: 0",
    ]),
    "m_TileAssetArray:",
    ...tileGuids.flatMap((guid) => ["- m_RefCount: 1", `  m_Data: {fileID: 11400000, guid: ${guid}, type: 2}`]),
    "m_TileMatrixArray:",
    "- m_RefCount: 1",
    "  m_Data:",
    "    e00: 1",
    "    e01: 0",
    "    e10: 0",
    "    e11: 1",
  ];
}

/** The text of a Tile asset with the given collider type (0 none, 1 sprite, 2 grid). */
export function tileAsset(colliderType: number): string {
  return [
    "%YAML 1.1",
    "%TAG !u! tag:unity3d.com,2011:",
    "--- !u!114 &11400000",
    "MonoBehaviour:",
    "  m_Name: Ground",
    `  m_ColliderType: ${String(colliderType)}`,
    "",
  ].join("\n");
}
