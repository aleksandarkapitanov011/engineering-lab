/**
 * The two wheels. A blade is a thin wall between the hub and the blade edge, wrapped round the shaft so that it meets
 * the air at the inlet and lets it go the right way at the outlet; every blade stands along the radius, because at such
 * a speed anything else would be bent straight.
 */
import * as THREE from 'three';
import { creased, merge, revolve } from '../../three/geom';
import type { Pt } from '../../core/involute';
import { bladeEdge, CWHEEL, hubLine, SHAFT, THRUST, TWHEEL } from './params';

type Wheel = { r2: number; z2: number; r1: number; z1: number; back: number; hub: number; blade: number };
const STEPS = 18;
const SPAN = 5;
const FOOT = 0.08;
const rad = (d: number): number => (d * Math.PI) / 180;

/** Blade angle against the plane through the shaft, along the blade from the rim (0) to the axial end (1), degrees. */
export const compressorAngle = (t: number): number => 38 - 70 * t + 88 * t * t;
export const turbineAngle = (t: number): number => 58 * t ** 1.6;

/** How far a blade has turned against the rotation at each step along its edge, radians: dφ = tan β · dm / r. */
export function wrap(w: Wheel, angle: (t: number) => number, n = STEPS): number[] {
  const out = [0];
  let [r, z] = bladeEdge(w, 0);
  for (let i = 1; i <= n; i++) {
    const [r1, z1] = bladeEdge(w, i / n);
    out.push(out[i - 1] + (Math.tan(rad(angle((i - 0.5) / n))) * Math.hypot(r1 - r, z1 - z)) / ((r + r1) / 2));
    [r, z] = [r1, z1];
  }
  return out;
}

/**
 * One blade, open only at its foot, from step `from` at the rim side to `to` (short blades end earlier). `dir`: which way
 * the wrap runs in the drawing's sense of rotation.
 */
function blade(w: Wheel, turn: number[], dir: 1 | -1, to = STEPS): THREE.BufferGeometry {
  const pos: number[] = [];
  const at = (i: number, j: number, side: number): THREE.Vector3 => {
    const t = i / STEPS;
    const s = j / SPAN;
    const h = hubLine(w, t);
    const e = bladeEdge(w, t);
    // The foot stands a hair inside the hub (the hub's facets leave gaps of 0.03 mm) and is open there: the section
    // view would show any deeper foot as a slit in the solid hub.
    const f = j ? s : -FOOT / Math.hypot(e[0] - h[0], e[1] - h[1]);
    const r = h[0] + (e[0] - h[0]) * f;
    const z = h[1] + (e[1] - h[1]) * f;
    const ends = Math.min(1, 0.35 + 1.6 * Math.min(i, to - i) / STEPS);
    const thick = (w.blade * (1.5 - 0.8 * s) * ends) / 2;
    const a = dir * turn[i] + (side * thick) / Math.max(r, 3);
    return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z);
  };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void => {
    for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z);
  };
  for (let i = 0; i < to; i++)
    for (let j = 0; j < SPAN; j++) {
      quad(at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1));
      quad(at(i, j, -1), at(i, j + 1, -1), at(i + 1, j + 1, -1), at(i + 1, j, -1));
    }
  for (let i = 0; i < to; i++) quad(at(i, SPAN, 1), at(i + 1, SPAN, 1), at(i + 1, SPAN, -1), at(i, SPAN, -1));
  for (let j = 0; j < SPAN; j++) {
    quad(at(0, j, 1), at(0, j + 1, 1), at(0, j + 1, -1), at(0, j, -1));
    quad(at(to, j, 1), at(to, j, -1), at(to, j + 1, -1), at(to, j + 1, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (volume(g) < 0) flip(g);
  return creased(g, 40);
}
function volume(g: THREE.BufferGeometry): number {
  const p = g.attributes.position.array;
  let v = 0;
  for (let i = 0; i < p.length; i += 9) v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  return v / 6;
}
function flip(g: THREE.BufferGeometry): void {
  const p = g.attributes.position.array as Float32Array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
}

const around = (g: THREE.BufferGeometry, n: number, shift = 0): THREE.BufferGeometry[] => Array.from({ length: n }, (_, i) => g.clone().rotateZ(((i + shift) * 2 * Math.PI) / n));
const solid = (profile: Pt[], seg = 72): THREE.BufferGeometry => creased(revolve(profile, seg), 34);

/**
 * World +z is the front; the shaft turns towards −z (clockwise from the front). Going with the air the blades of the
 * compressor lean back against the rotation, so from the rim to the inlet they run with it.
 */
export function compressorWheel(): THREE.BufferGeometry {
  const w = CWHEEL;
  const turn = wrap(w, compressorAngle);
  const hub = Array.from({ length: 19 }, (_, i) => hubLine(w, i / 18));
  const bore = w.bore + 0.02;
  const body = solid([[bore, THRUST.front], [7.4, THRUST.front], [7.4, 14.7], [9, 14.9], [w.r2 - 0.4, 15.1], [w.r2, 15.5], ...hub, [w.hub, w.nose - 0.6], [w.hub - 0.6, w.nose], [bore, w.nose], [bore, THRUST.front]]);
  const long = blade(w, turn, -1);
  const short = blade(w, turn, -1, Math.round(STEPS * 0.68));
  return merge([body, ...around(long, w.main), ...around(short, w.split, 0.5)]);
}

/** In the turbine the gas comes in along the radius and is turned back against the rotation as it leaves: that pushes the wheel. */
export function turbineWheel(): THREE.BufferGeometry {
  const w = TWHEEL;
  const turn = wrap(w, turbineAngle);
  const hub = Array.from({ length: 19 }, (_, i) => hubLine(w, i / 18));
  // (open where it is welded to the shaft)
  const profile: Pt[] = [[SHAFT.sealD / 2, SHAFT.seal0], [SHAFT.sealD / 2 + 1, -32.4], [11, -34.6], [13, -36.6], [w.r2 - 0.3, -36.6], [w.r2, -36.9], ...hub, [w.hub, w.nose + 0.5], [w.hub - 0.5, w.nose], [0, w.nose]];
  const nut = new THREE.CylinderGeometry(4.6, 4.8, 3, 6).rotateX(Math.PI / 2).translate(0, 0, w.nose - 1.4).toNonIndexed();
  const body = solid(profile.reverse()); // (anticlockwise, as revolve wants it)
  return merge([body, creased(nut, 30), ...around(blade(w, turn, 1), w.main)]);
}
