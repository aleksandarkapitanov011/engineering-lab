/**
 * Lobe (Roots type) blowers: the cycloidal rotor profile and the volume moved per turn. Pure functions, mm and litres.
 */
import type { Pt } from '../involute';

export interface LobeRotor {
  /** Lobes per rotor. */
  lobes: number;
  /** Distance between the two rotor axes, mm: each pitch circle is half of it. */
  centres: number;
  /** How far the surface lies inside the exact profile, measured along its normal, mm (half the gap between rotors). */
  relief?: number;
}

const generatingRadius = (r: LobeRotor): number => r.centres / 4 / r.lobes;
/** Radius over the lobe tips of the exact profile, mm. */
export const lobeTipRadius = (r: LobeRotor): number => r.centres / 2 + 2 * generatingRadius(r);
/** Radius at the bottom between two lobes of the exact profile, mm. */
export const lobeRootRadius = (r: LobeRotor): number => r.centres / 2 - 2 * generatingRadius(r);

/**
 * Cross-section of a lobe rotor, anticlockwise, with a lobe on +x: an epicycloid outside the pitch circle and a
 * hypocycloid inside it, both drawn by a circle of 1/(2·lobes) of the pitch circle. Two equal rotors turning in
 * opposite directions at the same speed then touch at every angle (the cycloidal law of gearing).
 */
export function lobeProfile(rotor: LobeRotor, perArch = 20): Pt[] {
  if (!Number.isInteger(rotor.lobes) || rotor.lobes < 2 || !(rotor.centres > 0) || perArch < 2) throw new RangeError('Invalid lobe rotor');
  const R = rotor.centres / 2;
  const g = generatingRadius(rotor);
  const arch = Math.PI / rotor.lobes;
  const pts: Pt[] = [];
  for (let k = 0; k < 2 * rotor.lobes; k++) {
    const s = k % 2 ? -1 : 1; // lobe, then valley
    const turn = (k - 0.5) * arch;
    for (let i = 0; i < perArch; i++) {
      const t = (arch * i) / perArch;
      const q = R + s * g;
      const x = q * Math.cos(t) - s * g * Math.cos((q / g) * t);
      const y = q * Math.sin(t) - g * Math.sin((q / g) * t);
      pts.push([x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]);
    }
  }
  const c = rotor.relief ?? 0;
  if (!c) return pts;
  return pts.map(([x, y], i) => {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - ((b[1] - a[1]) / l) * c, y + ((b[0] - a[0]) / l) * c];
  });
}

/** Area inside a closed polygon, mm². */
export function polygonArea(pts: readonly Pt[]): number {
  let a = 0;
  pts.forEach(([x, y], i) => {
    const [u, v] = pts[(i + 1) % pts.length];
    a += x * v - u * y;
  });
  return Math.abs(a) / 2;
}

/**
 * Volume moved per turn of a blower with two equal lobe rotors, litres: both rotors carry the space between
 * their lobes and the casing (bore radius `boreR`) round the outside, over the length `L`. Leakage is not taken off.
 */
export function lobeBlowerDisplacement(rotor: LobeRotor, boreR: number, L: number): number {
  if (!(boreR > 0) || !(L > 0)) throw new RangeError('Invalid casing');
  return (2 * L * (Math.PI * boreR ** 2 - polygonArea(lobeProfile(rotor, 60)))) / 1e6;
}
