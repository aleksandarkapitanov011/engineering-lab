/**
 * Metric threaded fasteners: ISO coarse pitches, stress area, property classes and tightening torque.
 * Units: mm, N, MPa, N·m. Pure logic.
 */
import type { BoltHeadDims, BoltSpec } from './specs';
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

// ---------------------------------------------------------------- head geometry

const ISO_4017 = 'ISO 4017:2022, Table 1 (product grade A)';
const ISO_4762 = 'ISO 4762:2004, Table 1';

/**
 * Hexagon head screws: width across flats s (nom. = max.) and head height k (nom.), mm.
 * Only the sizes checked against the standard's table are listed; add others with their source.
 */
export const HEX_HEAD: Readonly<Record<string, BoltHeadDims>> = {
  M3: { s: 5.5, k: 2, source: ISO_4017 },
  M4: { s: 7, k: 2.8, source: ISO_4017 },
  M5: { s: 8, k: 3.5, source: ISO_4017 },
  M6: { s: 10, k: 4, source: ISO_4017 },
};

/**
 * Hexagon socket head cap screws: head diameter dk (max., plain head), head height k (max.),
 * key size s (nom.) and socket depth t (min.), mm. Checked against the standard's table.
 */
export const SOCKET_HEAD: Readonly<Record<string, BoltHeadDims>> = {
  M3: { dk: 5.5, k: 3, socketS: 2.5, socketT: 1.3, source: ISO_4762 },
  M4: { dk: 7, k: 4, socketS: 3, socketT: 2, source: ISO_4762 },
  M5: { dk: 8.5, k: 5, socketS: 4, socketT: 2.5, source: ISO_4762 },
  M6: { dk: 10, k: 6, socketS: 5, socketT: 3, source: ISO_4762 },
  M8: { dk: 13, k: 8, socketS: 6, socketT: 4, source: ISO_4762 },
  M10: { dk: 16, k: 10, socketS: 8, socketT: 5, source: ISO_4762 },
  M12: { dk: 18, k: 12, socketS: 10, socketT: 6, source: ISO_4762 },
};

/** Verified head dimensions of a standard size, e.g. boltHead('M8', 'socket'). Throws when not tabulated. */
export function boltHead(size: string, head: 'hex' | 'socket'): BoltHeadDims {
  const dims = (head === 'hex' ? HEX_HEAD : SOCKET_HEAD)[size];
  if (!dims) throw new RangeError(`no verified ${head} head dimensions for ${size}`);
  return dims;
}

/** What is wrong with the head geometry of a bolt spec (empty when it is absent or consistent). */
export function boltHeadProblems(spec: BoltSpec): string[] {
  const h = spec.headDims;
  if (!h) return [];
  const out: string[] = [];
  const at = `${spec.thread} ${spec.head} head`;
  for (const [key, v] of Object.entries(h)) {
    if (key !== 'source' && !(typeof v === 'number' && Number.isFinite(v) && v > 0)) out.push(`${at}: ${key} must be a positive number`);
  }
  if (!h.source?.trim()) out.push(`${at}: name the source of the dimensions`);
  if (spec.head === 'hex') {
    if (h.s === undefined) out.push(`${at}: needs the width across flats s`);
    else if (h.s <= spec.d) out.push(`${at}: s ${h.s} must exceed the thread diameter ${spec.d}`);
  }
  if (spec.head === 'socket') {
    if (h.dk === undefined || h.socketS === undefined || h.socketT === undefined) out.push(`${at}: needs dk, socketS and socketT`);
    else {
      if (h.dk <= spec.d) out.push(`${at}: dk ${h.dk} must exceed the thread diameter ${spec.d}`);
      // The socket's corners (across corners = s / cos 30°) must stay inside the head.
      if (h.socketS / Math.cos(Math.PI / 6) >= h.dk) out.push(`${at}: socket ${h.socketS} does not fit in dk ${h.dk}`);
      if (h.socketT >= h.k) out.push(`${at}: socket depth ${h.socketT} must be less than the head height ${h.k}`);
    }
  }
  return out;
}
