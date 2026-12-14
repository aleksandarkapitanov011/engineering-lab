/**
 * Metric threaded fasteners: ISO coarse pitches, stress area, property classes and tightening torque.
 * Units: mm, N, MPa, N·m. Pure logic.
 */
import { assertInRange, assertPositive, nmmToNm } from './units';

/** ISO metric coarse thread pitches, mm (ISO 261 / ISO 262, preferred sizes of the first choice). */
export const COARSE_PITCH: Readonly<Record<string, number>> = {
  M3: 0.5,
  M4: 0.7,
  M5: 0.8,
  M6: 1,
  M8: 1.25,
  M10: 1.5,
  M12: 1.75,
  M16: 2,
  M20: 2.5,
  M24: 3,
  M30: 3.5,
  M36: 4,
};

/** Coarse pitch of a size such as 'M8'. Throws for a size not in the table. */
export function coarsePitch(size: string): number {
  const p = COARSE_PITCH[size];
  if (p === undefined) throw new RangeError(`no coarse pitch for ${size}`);
  return p;
}

/**
 * Tensile stress area As = π/4 · (d − 0.9382·P)², mm² (ISO 898-1).
 * @example stressArea(8, 1.25) ≈ 36.6 mm²
 */
export function stressArea(d: number, pitch: number): number {
  assertPositive('d', d);
  assertPositive('pitch', pitch);
  const ds = d - 0.9382 * pitch;
  if (ds <= 0) throw new RangeError(`pitch ${pitch} too large for d ${d}`);
  return (Math.PI / 4) * ds * ds;
}

/**
 * Nominal strengths from the property class marking a.b of ISO 898-1: Rm = 100·a MPa, ReL (or Rp0.2) = 10·a·b MPa.
 * @example propertyClass('8.8') = { Rm: 800, Re: 640 }
 */
export function propertyClass(grade: string): { Rm: number; Re: number } {
  const m = /^(\d{1,2})\.(\d)$/.exec(grade);
  if (!m) throw new RangeError(`not a property class: ${grade}`);
  const a = Number(m[1]);
  const b = Number(m[2]);
  return { Rm: 100 * a, Re: 10 * a * b };
}

/**
 * Tightening torque from the short-form relation T = K·F·d (K: nut factor, typically about 0.2 for dry
 * steel, lower when lubricated; it must be chosen, not assumed).
 * @param preloadN N @param d nominal diameter, mm @returns N·m
 * @example tighteningTorque(10000, 8, 0.2) = 16 N·m
 */
export function tighteningTorque(preloadN: number, d: number, nutFactor: number): number {
  assertPositive('preloadN', preloadN);
  assertPositive('d', d);
  assertInRange('nutFactor', nutFactor, 0.05, 0.5);
  return nmmToNm(nutFactor * preloadN * d);
}
