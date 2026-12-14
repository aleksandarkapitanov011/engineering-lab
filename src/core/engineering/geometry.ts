/**
 * Elementary geometry of round parts used by both the checks and the 3D builders.
 * Units: mm, mm², mm³. Pure logic.
 */
import { assertNonNegative, assertPositive } from './units';

/** Circle area A = π·d²/4, mm². */
export function circleArea(d: number): number {
  assertNonNegative('d', d);
  return (Math.PI * d * d) / 4;
}

/** Volume of a solid cylinder V = π·d²/4 · L, mm³. */
export function cylinderVolume(d: number, L: number): number {
  assertNonNegative('L', L);
  return circleArea(d) * L;
}

/** Volume of a tube V = π·(D² − d²)/4 · L, mm³. */
export function tubeVolume(D: number, d: number, L: number): number {
  assertPositive('D', D);
  assertNonNegative('d', d);
  if (d >= D) throw new RangeError(`d must be < D, got ${d} >= ${D}`);
  return circleArea(D) * L - circleArea(d) * L;
}

/** Length of a polyline through 3D points, mm. */
export function polylineLength(points: readonly (readonly [number, number, number])[]): number {
  let L = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az] = points[i - 1];
    const [bx, by, bz] = points[i];
    L += Math.hypot(bx - ax, by - ay, bz - az);
  }
  return L;
}

/**
 * Smallest bend radius along a polyline (circumradius of each three consecutive points), mm; Infinity for a
 * straight run. Used to check hoses and cables against their minimum bend radius.
 */
export function minBendRadius(points: readonly (readonly [number, number, number])[]): number {
  let rMin = Infinity;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1];
    const b = points[i];
    const c = points[i + 1];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const bc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]);
    const ca = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
    // Twice the triangle area from the cross product.
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cross = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (cross < 1e-12) continue;
    rMin = Math.min(rMin, (ab * bc * ca) / (2 * cross));
  }
  return rMin;
}
