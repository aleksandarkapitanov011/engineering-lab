/** Geometry derived for the drawings (mm, angles in rad). Positions s are along a gear axis from the cone apex. */
import { B, M, RE } from '../params';
import type { BevelProfile, SR } from '../../helical-bevel/drawings/derived';

export { steelMass } from '../../helical-bevel/drawings/derived';

/** Heel and toe points of the pitch, tip and root cones of a straight bevel gear of this pair. */
export function bevelProfile(z: number, delta: number): BevelProfile {
  const rp = (M * z) / 2;
  const ha = M;
  const hf = 1.25 * M;
  const t = (RE - B) / RE;
  const c = Math.cos(delta);
  const s = Math.sin(delta);
  const pitchHeel: SR = [RE * c, rp];
  const tipHeel: SR = [RE * c - ha * s, rp + ha * c];
  const rootHeel: SR = [RE * c + hf * s, rp - hf * c];
  const sc = (p: SR): SR => [p[0] * t, p[1] * t];
  return {
    rp,
    ha,
    hf,
    thetaA: Math.atan(ha / RE),
    thetaF: Math.atan(hf / RE),
    pitchHeel,
    pitchToe: sc(pitchHeel),
    tipHeel,
    tipToe: sc(tipHeel),
    rootHeel,
    rootToe: sc(rootHeel),
    dae: 2 * tipHeel[1],
  };
}

/** ISO 17485 tolerances, grade 8 (same formulas as the gearbox drawing of the bevel gear), µm. */
export function bevelTolerances(de: number, m: number): { fpt: number; Fp: number; Fr: number } {
  const g8 = 4;
  const Fp = (0.025 * de + 0.3 * m + 19) * g8;
  const fpt = (0.003 * de + 0.3 * m + 5) * g8;
  return { fpt, Fp, Fr: 0.8 * Fp };
}

/** Chordal tooth thickness and height at the outer end, on the virtual gear zᵥ = z / cos δ. */
export function chordal(z: number, delta: number, m: number): { s: number; h: number } {
  const dv = (m * z) / Math.cos(delta);
  const sn = (Math.PI * m) / 2;
  return { s: dv * Math.sin(sn / dv), h: m + (dv / 2) * (1 - Math.cos(sn / dv)) };
}
