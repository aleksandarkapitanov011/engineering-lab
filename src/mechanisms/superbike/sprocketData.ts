/**
 * The chain drive by ISO 606 (chain 520: pitch 5/8″, roller ø10.16, inner width 1/4″): sprocket diameters, the
 * tooth form of the rear sprocket, its body (bore, windows, bolts) shared by the 3D model (chain.ts) and the
 * working drawing, and the chain length for the model's centre distance. Lengths in mm.
 */
import { CS, RW, Z_F, Z_R } from './params';

export const CHAIN = { p: 15.875, d1: 10.16, b1: 6.35, name: '520' };

/** Pitch, tip and root diameters of a sprocket with z teeth (ISO 606). */
export function sprocketDims(z: number): { d: number; da: number; daMin: number; daMax: number; df: number } {
  const { p, d1 } = CHAIN;
  const d = p / Math.sin(Math.PI / z);
  const daMin = d + p * (1 - 1.6 / z) - d1;
  const daMax = d + 1.25 * p - d1;
  return { d, da: Math.round((daMin + daMax) / 2), daMin, daMax, df: d - d1 };
}

/** Tooth-form ranges (ISO 606) and the values the drawing uses. */
export function toothForm(z: number): { riMin: number; riMax: number; reMin: number; reMax: number; aMin: number; aMax: number; ri: number; re: number; alpha: number } {
  const { d1 } = CHAIN;
  const riMin = 0.505 * d1;
  const riMax = 0.505 * d1 + 0.069 * Math.cbrt(d1);
  const reA = 0.12 * d1 * (z + 2);
  const reB = 0.008 * d1 * (z * z + 180);
  const aMin = 120 - 90 / z;
  const aMax = 140 - 90 / z;
  return { riMin, riMax, reMin: Math.min(reA, reB), reMax: Math.max(reA, reB), aMin, aMax, ri: (riMin + riMax) / 2, re: Math.min(reA, reB), alpha: (aMin + aMax) / 2 };
}

/** Body of the rear sprocket: bore, bolt circle, windows between the arms, thickness and tooth width. */
export const SPROCKET_R = {
  z: Z_R,
  bore: 92,
  pcd: 110,
  bolts: 6,
  hole: 8.5,
  windows: 6,
  winIn: 60,
  winOut: 80,
  /** Half the angle of a window (rad). */
  winHalf: 0.36,
  b: 6,
  /** Tooth width bf = 0.93·b₁ (chamfered down from the plate). */
  bf: 0.93 * CHAIN.b1,
};
/** Middle of window i (rad), and bolt i on the arm between two windows. */
export const windowAngle = (i: number): number => (i / SPROCKET_R.windows) * Math.PI * 2 + 0.5;
export const boltAngle = (i: number): number => windowAngle(i) - Math.PI / SPROCKET_R.windows;

/**
 * Outline of a sprocket (ISO 606 tooth form, built from the roller seat arcs ri over α and the flank arcs re,
 * cut at the tip circle) as a closed polygon, centred on the origin, the first gap on +x.
 */
export function sprocketOutline(z: number, stepsPerArc = 8): [number, number][] {
  const { d, da } = sprocketDims(z);
  const { ri, re, alpha } = toothForm(z);
  const ra = da / 2;
  const a2 = ((alpha / 2) * Math.PI) / 180;
  const pts: [number, number][] = [];
  const flank = (cx: number, cy: number, ex: number, ey: number, limit: number, sideSign: number): [number, number][] => {
    // Flank arc centre: beyond E from the seat centre, at re; walk from E outwards to the tip or the tooth middle.
    const ux = (ex - cx) / ri;
    const uy = (ey - cy) / ri;
    const fx = ex + ux * re;
    const fy = ey + uy * re;
    let phi = Math.atan2(ey - fy, ex - fx);
    const r0 = Math.hypot(ex, ey);
    const test = (s: number): number => Math.hypot(fx + re * Math.cos(phi + s * 0.01), fy + re * Math.sin(phi + s * 0.01));
    const dir = test(1) > test(-1) ? 1 : -1;
    const out: [number, number][] = [[ex, ey]];
    const step = 0.004;
    for (let i = 0; i < 2000; i++) {
      phi += dir * step;
      const x = fx + re * Math.cos(phi);
      const y = fy + re * Math.sin(phi);
      const r = Math.hypot(x, y);
      const ang = Math.atan2(y, x);
      if (r >= ra || r < r0 || sideSign * (ang - limit) > 0) break;
      if (i % 6 === 0) out.push([x, y]);
    }
    const last = out[out.length - 1];
    const r = Math.hypot(...last);
    if (r > ra) out[out.length - 1] = [(last[0] / r) * ra, (last[1] / r) * ra];
    return out;
  };
  const wrap = (a: number, ref: number): number => {
    let x = a;
    while (x - ref > Math.PI) x -= 2 * Math.PI;
    while (x - ref < -Math.PI) x += 2 * Math.PI;
    return x;
  };
  for (let k = 0; k < z; k++) {
    const th = (2 * Math.PI * k) / z;
    const cx = (d / 2) * Math.cos(th);
    const cy = (d / 2) * Math.sin(th);
    const inward = th + Math.PI;
    const ea: [number, number] = [cx + ri * Math.cos(inward + a2), cy + ri * Math.sin(inward + a2)];
    const eb: [number, number] = [cx + ri * Math.cos(inward - a2), cy + ri * Math.sin(inward - a2)];
    // Decreasing-angle side: from the tip down to E_a (reversed walk).
    const fa = flank(cx, cy, ea[0], ea[1], wrap(th - Math.PI / z, th), -1).map(([x, y]) => [x, y] as [number, number]);
    for (const p of fa.reverse()) pts.push(p);
    for (let i = 0; i <= stepsPerArc; i++) {
      const ang = inward + a2 - (2 * a2 * i) / stepsPerArc;
      pts.push([cx + ri * Math.cos(ang), cy + ri * Math.sin(ang)]);
    }
    const fb = flank(cx, cy, eb[0], eb[1], wrap(th + Math.PI / z, th), 1);
    for (const p of fb) pts.push(p);
  }
  return pts;
}

/** Centre distance of the model's chain drive (front sprocket on the output shaft, rear on the axle). */
export const CENTRE = Math.hypot(CS.x - RW.x, CS.y - RW.y);

/** Chain length in links for a centre distance a (rounded up to an even number), and the true centre distance. */
export function chainLinks(a: number, z1 = Z_F, z2 = Z_R): { X: number; links: number; a: number } {
  const { p } = CHAIN;
  const X = (2 * a) / p + (z1 + z2) / 2 + ((z2 - z1) / (2 * Math.PI)) ** 2 * (p / a);
  let links = Math.ceil(X);
  if (links % 2) links += 1;
  // Centre distance for that many links (ISO 10823).
  const k = links - (z1 + z2) / 2;
  const aa = (p / 4) * (k + Math.sqrt(k * k - 8 * ((z2 - z1) / (2 * Math.PI)) ** 2));
  return { X, links, a: aa };
}
