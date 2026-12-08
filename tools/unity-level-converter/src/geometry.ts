/**
 * 2D affine maths for Unity transforms. Unity is y-up; everything in this module is in Unity
 * world units until `level.ts` converts to pixels.
 */
export interface Matrix2D {
  readonly xx: number;
  readonly xy: number;
  readonly yx: number;
  readonly yy: number;
  readonly tx: number;
  readonly ty: number;
}

/** An axis-aligned box in Unity units, y up. */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

export const IDENTITY: Matrix2D = { xx: 1, xy: 0, yx: 0, yy: 1, tx: 0, ty: 0 };

/**
 * A local transform from Unity's position, rotation quaternion and scale, projected onto the
 * XY plane (the 2D game ignores depth).
 */
export function fromTransform(
  position: readonly number[],
  rotation: readonly number[],
  scale: readonly number[],
): Matrix2D {
  const [qx = 0, qy = 0, qz = 0, qw = 1] = rotation;
  const [sx = 1, sy = 1] = scale;
  const r00 = 1 - 2 * (qy * qy + qz * qz);
  const r01 = 2 * (qx * qy - qz * qw);
  const r10 = 2 * (qx * qy + qz * qw);
  const r11 = 1 - 2 * (qx * qx + qz * qz);
  return {
    xx: r00 * sx,
    xy: r01 * sy,
    yx: r10 * sx,
    yy: r11 * sy,
    tx: position[0] ?? 0,
    ty: position[1] ?? 0,
  };
}

/** `parent` applied after `local`. */
export function compose(parent: Matrix2D, local: Matrix2D): Matrix2D {
  return {
    xx: parent.xx * local.xx + parent.xy * local.yx,
    xy: parent.xx * local.xy + parent.xy * local.yy,
    yx: parent.yx * local.xx + parent.yy * local.yx,
    yy: parent.yx * local.xy + parent.yy * local.yy,
    tx: parent.xx * local.tx + parent.xy * local.ty + parent.tx,
    ty: parent.yx * local.tx + parent.yy * local.ty + parent.ty,
  };
}

export function applyPoint(matrix: Matrix2D, pointX: number, pointY: number): [number, number] {
  return [
    matrix.xx * pointX + matrix.xy * pointY + matrix.tx,
    matrix.yx * pointX + matrix.yy * pointY + matrix.ty,
  ];
}

/** The absolute scale along each local axis (Unity's lossy scale in 2D). */
export function lossyScale(matrix: Matrix2D): [number, number] {
  return [Math.hypot(matrix.xx, matrix.yx), Math.hypot(matrix.xy, matrix.yy)];
}

/** True when the matrix has no rotation, shear or mirroring beyond `tolerance`. */
export function isAxisAligned(matrix: Matrix2D, tolerance = 1e-6): boolean {
  return Math.abs(matrix.xy) <= tolerance && Math.abs(matrix.yx) <= tolerance && matrix.xx > 0 && matrix.yy > 0;
}

/** The world bounds of a local rectangle (`centre` and `size` in local units). */
export function rectBounds(
  matrix: Matrix2D,
  centre: readonly number[],
  size: readonly number[],
): Box {
  const [centreX = 0, centreY = 0] = centre;
  const halfWidth = (size[0] ?? 0) / 2;
  const halfHeight = (size[1] ?? 0) / 2;
  const corners = [
    applyPoint(matrix, centreX - halfWidth, centreY - halfHeight),
    applyPoint(matrix, centreX + halfWidth, centreY - halfHeight),
    applyPoint(matrix, centreX - halfWidth, centreY + halfHeight),
    applyPoint(matrix, centreX + halfWidth, centreY + halfHeight),
  ];
  return {
    left: Math.min(...corners.map((corner) => corner[0])),
    right: Math.max(...corners.map((corner) => corner[0])),
    bottom: Math.min(...corners.map((corner) => corner[1])),
    top: Math.max(...corners.map((corner) => corner[1])),
  };
}

/** The world bounds of a CircleCollider2D: Unity scales the radius by the larger axis scale. */
export function circleBounds(matrix: Matrix2D, centre: readonly number[], radius: number): Box {
  const [worldX, worldY] = applyPoint(matrix, centre[0] ?? 0, centre[1] ?? 0);
  const [scaleX, scaleY] = lossyScale(matrix);
  const worldRadius = radius * Math.max(scaleX, scaleY);
  return {
    left: worldX - worldRadius,
    right: worldX + worldRadius,
    bottom: worldY - worldRadius,
    top: worldY + worldRadius,
  };
}
