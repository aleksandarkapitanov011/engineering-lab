/**
 * The covers round the final drive, as on the real bike: a cover over the front sprocket, a guard over the
 * top run and the top of the rear sprocket, and a guide (the "shark fin") under the lower run where it runs
 * onto the rear sprocket. They follow the chain path of chain.ts, so they sit just clear of the moving links.
 * Built in mm in the rear wheel frame (rear axle at 0, 0), like the chain, and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { CHAIN_Z, PATH, lowerRun } from './chain';
import { RW, S, Z_R } from './params';
import { carbon, plastic } from './look';
import { buttonScrew, place } from './fasteners';
import { SHIFT_SHAFT } from './gearLever';
import { AXLE_TRAVEL, PIVOT, armEdge, armTurn } from './swingarm';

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
  // The fin itself, outboard of the chain: up to the swingarm's underside (0.3 mm short of it at the fin's
  // outer face, where the arm's rounded corner comes lowest), down to a point below the guide.
  const fin = new THREE.Shape();
  const at = (i: number, o: number): P2 => [st[i].p[0] + n[0] * o, st[i].p[1] + n[1] * o];
  const under = armUnderside(CHAIN_Z - 14.5);
  const top = st.map((_, i) => at(i, upTo(st[i].p, [-n[0], -n[1]], under) - 0.3));
  const pts: P2[] = [...top, at(8, 12.5), at(5, 48), at(3, 50), at(0, 12.5)];
  pts.forEach(([x, y], i) => (i === 0 ? fin.moveTo(x, y) : fin.lineTo(x, y)));
  fin.closePath();
  const plate = slab(fin, CHAIN_Z - 14.5, CHAIN_Z - 12);
  const bolts = [bolt(...at(2, -30), CHAIN_Z - 14.5, 3), bolt(...at(6, -30), CHAIN_Z - 14.5, 3)];
  return scaled(new THREE.Mesh(merge([bottom, lip, plate]), plastic(k)), new THREE.Mesh(merge(bolts), k.chrome()));
}

/** The left swingarm arm's underside where it is z deep across the bike, in the rear wheel frame. */
const armUnderside = (z: number): P2[] => armEdge(-1, z, -1).map(([x, y]) => [x - RW.x, y - RW.y] as P2);

/** How far from p along d the line `line` is (the first crossing; 0 if none). */
function upTo(p: P2, d: P2, line: P2[]): number {
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const ex = line[i][0] - ax;
    const ey = line[i][1] - ay;
    const den = d[0] * ey - d[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - p[0]) * ey - (ay - p[1]) * ex) / den;
    const s = ((ax - p[0]) * d[1] - (ay - p[1]) * d[0]) / den;
    if (s >= 0 && s <= 1 && t > 0) return -t;
  }
  return 0;
}

/**
 * Front sprocket cover: closes the front sprocket and the chain where it wraps round it, open at the back
 * where the two runs leave. Stands off the engine case on its rim.
 */
/** The front sprocket cover's outline: radius round the sprocket, the ends of its arc, how far back it reaches. */
const COVER = { R: 64, a0: THREE.MathUtils.degToRad(-128), a1: THREE.MathUtils.degToRad(118), back: 72 };

export function sprocketCover(k: MaterialKit): THREE.Group {
  const [fx, fy] = PATH.front;
  const { R, a0, a1 } = COVER;
  const back = fx - COVER.back;
  const top = fy + R * Math.sin(a1);
  const outline = new THREE.Shape();
  outline.moveTo(fx + R * Math.cos(a0), fy + R * Math.sin(a0));
  outline.absarc(fx, fy, R, a0, a1, false);
  outline.lineTo(back + 10, top);
  outline.quadraticCurveTo(back, top, back, top - 10);
  outline.lineTo(back, fy - 58);
  outline.closePath();
  // The shift shaft comes out through the cover (gearLever.ts): a hole for it and its seal.
  const hole = new THREE.Path();
  hole.absarc(SHIFT_SHAFT.x - RW.x, SHIFT_SHAFT.y - RW.y, 11.3, 0, 2 * Math.PI, true);
  outline.holes.push(hole);
  const plate = slab(outline, CHAIN_Z - 24, CHAIN_Z - 20.5, 1.2);
  // Rim along the front, from the plate in towards the engine case. It starts past the lower run, which leaves
  // the sprocket under the arc's first 15°, and swings up to 4° further round as the arm drops under braking
  // (the plate itself is outside the chain).
  const r0 = a0 + THREE.MathUtils.degToRad(22);
  const rim = new THREE.Shape();
  rim.absarc(fx, fy, R, r0, a1, false);
  rim.absarc(fx, fy, R - 3, a1, r0, true);
  rim.closePath();
  const wall = slab(rim, CHAIN_Z - 21, CHAIN_Z + 28, 0.4);
  // A raised rib round the edge of the plate and three bolts to the engine.
  const rib = new THREE.Shape();
  rib.absarc(fx, fy, R - 6, a0 + 0.12, a1 - 0.12, false);
  rib.absarc(fx, fy, R - 10, a1 - 0.12, a0 + 0.12, true);
  rib.closePath();
  const ridge = slab(rib, CHAIN_Z - 26, CHAIN_Z - 23.5, 0.5);
  const bolts = [30, -45, 125].map((deg) => {
    const a = THREE.MathUtils.degToRad(deg);
    return bolt(fx + (R - 16) * Math.cos(a), fy + (R - 16) * Math.sin(a), CHAIN_Z - 24, 3.4);
  });
  return scaled(new THREE.Mesh(merge([plate, wall, ridge]), carbon(k)), new THREE.Mesh(merge(bolts), k.chrome()));
}

/**
 * The bolt through the lower end of the left footrest hanger reaches in over the chain's lower run, from its head
 * on the hanger's inside (z −162 … −152, mm) to its end at z −123, and droops: its end hangs 5 mm under its
 * head's axis. As the run rises over the bump its plates ran into it. The part of it inside the head (scene
 * units, bike frame) is lifted, all of it together, until its lowest point is over the run as high as the run
 * goes (`above`, mm): straight out of its head. Returns how many vertices moved.
 */
function straightenHangerBolt(p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, above: (x: number) => number): number {
  const shaft: number[] = [];
  let lift = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (x < 460 || x > 492 || y < 368 || y > 395 || z < -163 || z > -118) continue;
    shaft.push(i);
    lift = Math.max(lift, above(x) - y);
  }
  for (const i of shaft) p.setY(i, p.getY(i) + lift * S);
  return lift > 0 ? shaft.length : 0;
}

/**
 * The model's fairings round the front sprocket were shaped for a smaller cover and a chain further in: the
 * belly pan's rear corner ran through the cover and the chain's lower run, and the left side panel's lower edge
 * through the top of the cover. Moves a panel's vertices (scene units, bike frame) that lie in the cover's way
 * (from its outside face in to the engine, 4 mm round it) out of it: the belly pan's down under the cover's
 * lower edge and, behind it, under the lower run (its plates and 4 mm, as low as the run goes under braking); the
 * side panel's out of the circle of the cover's arc; the rearsets' bracket (`under`) down under the cover's lower
 * edge, and its bolt over the lower run up out of the run's way (straightenHangerBolt). The side panel's flat lower flange, its corners now round the arc, still spans the cover
 * between them: those of its faces are dropped (the cover's plate hides where they were). Returns how many
 * vertices moved.
 */
export function clearFinalDrive(geo: THREE.BufferGeometry, panel: 'belly' | 'under' | 'side'): number {
  const m = 4;
  const { R, a0 } = COVER;
  const fx = PATH.front[0] + RW.x;
  const fy = PATH.front[1] + RW.y;
  const back = fx - COVER.back;
  const z0 = CHAIN_Z + 28 + m; // the cover's rim runs in to here; the chain's inner plates to CHAIN_Z + 9
  // The lower run's line, sampled along x, as low as it goes (the arm dropped under braking: its rear end
  // goes down with the arm, its front stays on the sprocket) and as high (the arm up over the bump), and the
  // run's plates, 6 mm either side of the line.
  const along = (pts: [number, number][]) => {
    const run = [...pts].sort((p, q) => p[0] - q[0]);
    return (x: number): number => {
      for (let i = 1; i < run.length; i++)
        if (x <= run[i][0]) {
          const t = (x - run[i - 1][0]) / (run[i][0] - run[i - 1][0]);
          return run[i - 1][1] + (run[i][1] - run[i - 1][1]) * t;
        }
      return NaN;
    };
  };
  const rest = along(lowerRun(0, PIVOT));
  const low = along(lowerRun(armTurn(-AXLE_TRAVEL.down), PIVOT));
  const high = along(lowerRun(armTurn(AXLE_TRAVEL.up), PIVOT));
  const runBelow = (x: number): number => Math.min(rest(x), low(x)) - 6 - m || Infinity;
  const runAbove = (x: number): number => Math.max(rest(x), high(x)) + 6 + 2;
  // The cover's lower edge: the straight from its back corner to the start of its arc, then the arc.
  const ax = fx + R * Math.cos(a0);
  const ay = fy + R * Math.sin(a0);
  const coverBelow = (x: number): number => {
    if (x < back - m) return Infinity;
    if (x < ax) return fy - 58 + ((x - back) / (ax - back)) * (ay - fy + 58) - m;
    const r = R + m;
    return Math.abs(x - fx) < r ? fy - Math.sqrt(r * r - (x - fx) ** 2) : Infinity;
  };
  const p = geo.attributes.position;
  let moved = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (z > z0) continue;
    if (panel !== 'side') {
      const lim = Math.min(coverBelow(x), panel === 'belly' && z < CHAIN_Z + 14 ? runBelow(x) : Infinity);
      if (y > lim && y < fy + R) {
        p.setY(i, lim * S);
        moved++;
      }
    } else {
      const d = Math.hypot(x - fx, y - fy);
      if (d < R + m) {
        const k = (R + m) / Math.max(d, 1e-6);
        p.setXY(i, (fx + (x - fx) * k) * S, (fy + (y - fy) * k) * S);
        moved++;
      }
    }
  }
  if (panel === 'under') moved += straightenHangerBolt(p, runAbove);
  const index = geo.index;
  if (panel === 'side' && index) {
    // Faces still over the cover: any of 15 points spread over the face inside it.
    const a = index.array;
    const keep: number[] = [];
    for (let t = 0; t < a.length; t += 3) {
      let over = false;
      for (let u = 0; u <= 4 && !over; u++)
        for (let v = 0; u + v <= 4 && !over; v++) {
          const w = 4 - u - v;
          const q = (get: (i: number) => number): number => (get(a[t]) * u + get(a[t + 1]) * v + get(a[t + 2]) * w) / 4 / S;
          const x = q((i) => p.getX(i));
          const y = q((i) => p.getY(i));
          const z = q((i) => p.getZ(i));
          over = z < z0 && z > CHAIN_Z - 30 && Math.hypot(x - fx, y - fy) < R + 1;
        }
      if (!over) keep.push(a[t], a[t + 1], a[t + 2]);
    }
    if (keep.length < a.length) geo.setIndex(keep);
  }
  if (moved) {
    p.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  return moved;
}
