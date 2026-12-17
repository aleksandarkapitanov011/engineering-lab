/**
 * The covers round the final drive, as on the real bike: a cover over the front sprocket, a guard over the
 * top run and the top of the rear sprocket, and a guide (the "shark fin") under the lower run where it runs
 * onto the rear sprocket. They follow the chain path of chain.ts, so they sit just clear of the moving links.
 * Built in mm in the rear wheel frame (rear axle at 0, 0), like the chain, and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { CHAIN_Z, PATH } from './chain';
import { S, Z_R } from './params';
import { carbon, plastic } from './look';
import { buttonScrew, place } from './fasteners';

type P2 = [number, number];
/** A point on a chain run with its outward normal (away from the inside of the chain loop). */
type Station = { p: P2; n: P2 };

const PITCH = 15.875;
const RR = (Z_R * PITCH) / (2 * Math.PI);


/** A flat piece between z0 and z1 (mm) with lightly rounded edges. */
const slab = (shape: THREE.Shape, z0: number, z1: number, bevel = 0.6): THREE.BufferGeometry =>
  extrudeCentered(shape, z1 - z0, { bevel, curveSegments: 10 }).translate(0, 0, (z0 + z1) / 2);

/** Outline of the strip between offsets o0 and o1 (each per station) from a run of stations. */
function band(st: Station[], o0: (i: number) => number, o1: (i: number) => number): THREE.Shape {
  const s = new THREE.Shape();
  st.forEach(({ p, n }, i) => {
    const x = p[0] + n[0] * o1(i);
    const y = p[1] + n[1] * o1(i);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  });
  for (let i = st.length - 1; i >= 0; i--) {
    const { p, n } = st[i];
    s.lineTo(p[0] + n[0] * o0(i), p[1] + n[1] * o0(i));
  }
  s.closePath();
  return s;
}

/** A button-head socket screw on its washer, seated on a face at z (head towards −z, the outside of the bike). */
const bolt = (x: number, y: number, z: number, r = 3.6): THREE.BufferGeometry =>
  merge(buttonScrew(1.5 * r).map((g) => place(g, new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -1))));

const merge = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
    return n;
  });
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
};

const scaled = (...children: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(...children);
  return g;
};

/** The upper run, from where it leaves the top of the rear sprocket forwards (stations every few mm). */
function upperRun(from: number, to: number, step = 20): Station[] {
  const { upR, upF, phi, b } = PATH;
  const len = Math.hypot(upF[0] - upR[0], upF[1] - upR[1]);
  const d: P2 = [(upF[0] - upR[0]) / len, (upF[1] - upR[1]) / len];
  const n: P2 = [Math.cos(phi + b), Math.sin(phi + b)];
  const out: Station[] = [];
  for (let s = from; s <= to + 1e-6; s += step) out.push({ p: [upR[0] + d[0] * s, upR[1] + d[1] * s], n });
  return out;
}

/** Round the top of the rear sprocket, from angle a0 back to where the upper run leaves it. */
function rearArc(a0: number, steps = 12): Station[] {
  const a1 = PATH.phi + PATH.b;
  return Array.from({ length: steps }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / steps;
    const n: P2 = [Math.cos(a), Math.sin(a)];
    return { p: [RR * n[0], RR * n[1]], n };
  });
}

/**
 * Chain guard: a roof over the top run and the top of the rear sprocket, with a skirt down its outer side,
 * bolted to the swingarm. It keeps the rider's boot, the tail and the tyre clear of the chain and its oil.
 */
export function chainGuard(k: MaterialKit): THREE.Group {
  const st = [...rearArc(PATH.phi + PATH.b + 0.8), ...upperRun(0, 250)];
  const last = st.length - 1;
  // The skirt comes down over the upper half of the chain and tapers up at its front end.
  const taper = (i: number): number => {
    const x = i - (last - 3);
    return x <= 0 ? -1.5 : -1.5 + x * 3.2;
  };
  const roof = slab(band(st, () => 12.5, () => 15), CHAIN_Z - 14.5, CHAIN_Z + 12);
  const skirt = slab(band(st, taper, () => 15), CHAIN_Z - 16, CHAIN_Z - 13.5);
  const up = upperRun(0, 250, 120);
  const bolts = up.slice(0, 3).map(({ p, n }, i) => bolt(p[0] + n[0] * 7 + (i === 0 ? 40 : 0), p[1] + n[1] * 7, CHAIN_Z - 16, 3.2));
  return scaled(new THREE.Mesh(merge([roof, skirt]), carbon(k)), new THREE.Mesh(merge(bolts), k.chrome()));
}

/**
 * Lower chain guide ("shark fin"): a channel round the lower run just before the rear sprocket, on a fin
 * hanging from the swingarm. Should the chain jump or lift, it guides it back onto the teeth and keeps fingers
 * and stones out of the gap between chain and sprocket.
 */
export function chainFin(k: MaterialKit): THREE.Group {
  const n: P2 = [Math.cos(PATH.phi - PATH.b), Math.sin(PATH.phi - PATH.b)];
  const t0 = 0.065;
  const t1 = 0.2;
  const st: Station[] = Array.from({ length: 9 }, (_, i) => ({ p: PATH.lowAt(t0 + ((t1 - t0) * i) / 8), n }));
  const bottom = slab(band(st, () => 10, () => 12.5), CHAIN_Z - 12, CHAIN_Z + 10);
  const lip = slab(band(st, () => -1, () => 12.5), CHAIN_Z - 14.5, CHAIN_Z - 12);
  // The fin itself, inboard of the chain: up to the swingarm, down to a point below the guide.
  const fin = new THREE.Shape();
  const at = (i: number, o: number): P2 => [st[i].p[0] + n[0] * o, st[i].p[1] + n[1] * o];
  const pts: P2[] = [at(0, -76), at(8, -76), at(8, 12.5), at(5, 48), at(3, 50), at(0, 12.5)];
  pts.forEach(([x, y], i) => (i === 0 ? fin.moveTo(x, y) : fin.lineTo(x, y)));
  fin.closePath();
  const plate = slab(fin, CHAIN_Z - 14.5, CHAIN_Z - 12);
  const bolts = [bolt(...at(2, -30), CHAIN_Z - 14.5, 3), bolt(...at(6, -30), CHAIN_Z - 14.5, 3)];
  return scaled(new THREE.Mesh(merge([bottom, lip, plate]), plastic(k)), new THREE.Mesh(merge(bolts), k.chrome()));
}

/**
 * Front sprocket cover: closes the front sprocket and the chain where it wraps round it, open at the back
 * where the two runs leave. Stands off the engine case on its rim.
 */
export function sprocketCover(k: MaterialKit): THREE.Group {
  const [fx, fy] = PATH.front;
  const R = 64;
  const a0 = THREE.MathUtils.degToRad(-128);
  const a1 = THREE.MathUtils.degToRad(118);
  const back = fx - 72;
  const top = fy + R * Math.sin(a1);
  const outline = new THREE.Shape();
  outline.moveTo(fx + R * Math.cos(a0), fy + R * Math.sin(a0));
  outline.absarc(fx, fy, R, a0, a1, false);
  outline.lineTo(back + 10, top);
  outline.quadraticCurveTo(back, top, back, top - 10);
  outline.lineTo(back, fy - 58);
  outline.closePath();
  const plate = slab(outline, CHAIN_Z - 24, CHAIN_Z - 20.5, 1.2);
  // Rim along the front, from the plate in towards the engine case.
  const rim = new THREE.Shape();
  rim.absarc(fx, fy, R, a0, a1, false);
  rim.absarc(fx, fy, R - 3, a1, a0, true);
  rim.closePath();
  const wall = slab(rim, CHAIN_Z - 21, CHAIN_Z + 28, 0.4);
  // A raised rib round the edge of the plate and three bolts to the engine.
  const rib = new THREE.Shape();
  rib.absarc(fx, fy, R - 6, a0 + 0.12, a1 - 0.12, false);
  rib.absarc(fx, fy, R - 10, a1 - 0.12, a0 + 0.12, true);
  rib.closePath();
  const ridge = slab(rib, CHAIN_Z - 26, CHAIN_Z - 23.5, 0.5);
  const bolts = [30, -45, 100].map((deg) => {
    const a = THREE.MathUtils.degToRad(deg);
    return bolt(fx + (R - 16) * Math.cos(a), fy + (R - 16) * Math.sin(a), CHAIN_Z - 24, 3.4);
  });
  return scaled(new THREE.Mesh(merge([plate, wall, ridge]), carbon(k)), new THREE.Mesh(merge(bolts), k.chrome()));
}
