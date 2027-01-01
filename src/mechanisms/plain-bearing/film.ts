/**
 * The oil film of one working point, placed in the housing: its pressure (MPa) and its thickness (µm) at every
 * angle round the bore and across the width, for the Model-tab tools. The Reynolds equation is solved again at
 * the eccentricity of the working point (core/engineering solveFilm), so the field is the one the numbers come from.
 *
 * Angles round the shaft axis (world x): ψ from straight up (+y) towards +z, the way the shaft turns – it turns
 * about +x, so its top moves towards +z and its bottom towards −z. A point of the bore at ψ is at
 * (y, z) = r·(cos ψ, sin ψ). The load pushes the journal towards ψ_F (π: down, into the base); the journal runs
 * off it by the attitude angle β in the direction of rotation, so the film is thinnest at ψ_F + β.
 */
import { solveFilm } from '../../core/engineering';
import type { Vec3 } from '../../core/types';
import { B, D, type PlainBearing } from './params';

/** Where the load pushes the journal: into the base (the model) or towards the cap. */
export type LoadDir = 'down' | 'up';

const N_THETA = 96;
const N_ZETA = 10;
const FIELDS = new Map<string, Float64Array>();

/** The dimensionless pressure field for ε and B / D (cached: a handful of working points are asked for again and again). */
function fieldFor(eps: number, bd: number): Float64Array {
  const key = `${eps.toFixed(4)}|${bd.toFixed(3)}`;
  let f = FIELDS.get(key);
  if (!f) {
    f = solveFilm(Math.min(0.975, eps), bd).field;
    if (FIELDS.size > 60) FIELDS.clear();
    FIELDS.set(key, f);
  }
  return f;
}

/** Unit vector at angle ψ round the shaft axis. */
export const dirAt = (psi: number): Vec3 => [0, Math.cos(psi), Math.sin(psi)];
/** Direction the journal surface moves at ψ (the shaft turns about +x). */
export const turnAt = (psi: number): Vec3 => [0, -Math.sin(psi), Math.cos(psi)];

export interface Film {
  /** Angle the load pushes the journal to, the angle of the thinnest film, of the widest gap and of the peak, rad. */
  psiLoad: number;
  psiMin: number;
  psiWide: number;
  psiPeak: number;
  /** Where the film ends, rad (ψ). */
  psiEnd: number;
  /** Radial clearance, µm. */
  c: number;
  eps: number;
  /** Film pressure at ψ and across the width (ζ = 2x / B, −1 … 1), MPa. */
  p(psi: number, zeta: number): number;
  /** Film thickness at ψ, µm. */
  h(psi: number): number;
  pMax: number;
}

export function filmOf(j: PlainBearing, dir: LoadDir = 'down'): Film {
  const f = j.point.film;
  const P = fieldFor(f.eps, j.cfg.width / D);
  const scale = j.pMean / f.So;
  const beta = (f.beta * Math.PI) / 180;
  const psiLoad = dir === 'down' ? Math.PI : 0;
  const psiMin = psiLoad + beta;
  const psiWide = psiMin - Math.PI;
  const dt = (2 * Math.PI) / N_THETA;
  const wrap = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const p = (psi: number, zeta: number): number => {
    const t = wrap(psi - psiWide) / dt;
    const i0 = Math.floor(t) % N_THETA;
    const i1 = (i0 + 1) % N_THETA;
    const u = t - Math.floor(t);
    const z = Math.min(1, Math.abs(zeta)) * N_ZETA;
    const j0 = Math.min(N_ZETA - 1, Math.floor(z));
    const w = z - j0;
    const row = (jj: number): number => P[i0 + jj * N_THETA] * (1 - u) + P[i1 + jj * N_THETA] * u;
    return scale * (row(j0) * (1 - w) + row(j0 + 1) * w);
  };
  let pMax = 0;
  for (let i = 0; i < N_THETA; i++) pMax = Math.max(pMax, scale * P[i]);
  return {
    psiLoad,
    psiMin,
    psiWide,
    psiPeak: psiWide + (f.peakAt * Math.PI) / 180,
    psiEnd: psiWide + (f.endAt * Math.PI) / 180,
    c: j.c,
    eps: f.eps,
    p,
    h: (psi) => j.c * (1 + f.eps * Math.cos(psi - psiWide)),
    pMax,
  };
}

/** The angle of a point round the shaft axis, ψ, and its place across the width, ζ (world frame). */
export const psiOf = (q: Vec3): number => Math.atan2(q[2], q[1]);
export const zetaOf = (q: Vec3, width = B): number => (2 * q[0]) / width;
