/**
 * The clip-on bars and their controls, as on a race-replica superbike: the clamp ring on the fork tube with its
 * pinch bolts, the forged boss and the bar, the radial master cylinder (split clamp, forged lever with its span
 * adjuster, remote fluid pot on a bracket), the moulded switch housing with its buttons, the grip and the
 * bar-end weight.
 *
 * The right bar is built in its own frame (x forward, y up, z out along the bar, from where it leaves the clamp
 * ring), the left one is its mirror image (cockpit.ts). Everything in mm.
 */
import * as THREE from 'three';
import { extrudeCentered } from '../../three/geom';
import { HOSE, LEG, LEG_X, LEG_Z, R_OUTER, legPoint } from './fork';
import { HOSE_TOP } from './brakes';
import { buttonScrew, flangeHex, hexNut, place, socketCap, threadEnd, washer } from './fasteners';

/** Along the leg: the clip-on's clamp ring (just under the top clamp) and where the bar leaves it. */
export const RING = [594, 632];
const BAR_AT = 612;
const R_RING = 34.5;
/** The bar: down 6° and back 8.5° from straight across. */
const DIR = new THREE.Vector3(-0.15, -0.1, 1).normalize();
/** Along the bar: the grip, and the master cylinder's clamp (its middle). */
const GRIP = [96, 200];
/** The bar for its stress analysis: radius [mm along the bar, mm] (the boss runs out into it), the grip. */
export const BAR_SHAPE = { radius: [[-4, 17.5], [2, 17.5], [5, 16.8], [11, 14.6], [14, 14.2], [16.5, 14.2], [17.3, 11], [202, 11]], grip: GRIP } as const;
const M = 27;
/** The lever's pivot pin (bar frame, along its y). */
export const LEVER_PIVOT = new THREE.Vector3(76, 0, M + 12);
/** The switch housing, along the bar. */
const HOUSING = [42, 93];

/** Lists of geometry by finish, merged at the end. */
export type Finish = 'bar' | 'alu' | 'black' | 'grey' | 'rubber' | 'smoke' | 'fluid' | 'steel' | 'red';
/** `lever`: the clutch lever of the left bar, apart (it pulls in: cockpit.ts), about its pivot `LEVER_PIVOT`. */
export type Kit = Record<Finish, THREE.BufferGeometry[]> & { lever?: Kit };
export const kit = (): Kit => ({ bar: [], alu: [], black: [], grey: [], rubber: [], smoke: [], fluid: [], steel: [], red: [] });

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);

/** Turned about the y axis: the profile [r, y] listed with the material on its left (outside going up). */
export const yLathe = (pts: number[][], seg = 32): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** The same about z (the bar) and about x (the master cylinder's bore). */
const zLathe = (pts: number[][], seg = 32): THREE.BufferGeometry => yLathe(pts, seg).rotateX(Math.PI / 2);
export const xLathe = (pts: number[][], seg = 32): THREE.BufferGeometry => yLathe(pts, seg).rotateZ(-Math.PI / 2);
const zCyl = (r: number, z0: number, z1: number, seg = 32): THREE.BufferGeometry => zLathe([[0, z0], [r, z0], [r, z1], [0, z1]], seg);

/** An outline in the x-y plane, `w` thick along z about z0, its edges broken by `bevel`. */
const slabZ = (s: THREE.Shape, w: number, z0: number, bevel = 1): THREE.BufferGeometry =>
  extrudeCentered(s, w, { bevel, curveSegments: 10 }).translate(0, 0, z0);
/** An outline in the x-z plane (shape x = x, shape y = z), from y0 to y1. */
const slabY = (s: THREE.Shape, y0: number, y1: number, bevel = 0.8): THREE.BufferGeometry =>
  extrudeCentered(s, y1 - y0, { bevel, curveSegments: 10 })
    .rotateX(Math.PI / 2)
    .translate(0, (y0 + y1) / 2, 0);

/** A rounded rectangle, w × h, corners r, centred on (x, y). */
function rrect(w: number, h: number, r: number, x = 0, y = 0): THREE.Shape {
  const s = new THREE.Shape();
  const [a, b] = [w / 2, h / 2];
  s.moveTo(x - a + r, y - b);
  s.lineTo(x + a - r, y - b);
  s.quadraticCurveTo(x + a, y - b, x + a, y - b + r);
  s.lineTo(x + a, y + b - r);
  s.quadraticCurveTo(x + a, y + b, x + a - r, y + b);
  s.lineTo(x - a + r, y + b);
  s.quadraticCurveTo(x - a, y + b, x - a, y + b - r);
  s.lineTo(x - a, y - b + r);
  s.quadraticCurveTo(x - a, y - b, x - a + r, y - b);
  return s;
}

/** A knurled wheel r across the ridges, n of them, h high along y, centred on the origin. */
export function knurled(r: number, h: number, n = 28, d = 0.7): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 4 * n; i++) {
    const a = (i / (4 * n)) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r - d;
    if (i) s.lineTo(rr * Math.cos(a), rr * Math.sin(a));
    else s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  return extrudeCentered(s, h, { bevel: 0.3, curveSegments: 1 }).rotateX(Math.PI / 2);
}

/**
 * A swept solid: a rounded-square section (superellipse of power p; half sizes a across the path, b upwards)
 * along a smooth curve through the points, closed at both ends. The forged lever.
 */
function sweep(pts: THREE.Vector3[], size: (t: number) => [number, number], n = 56, m = 24, p = 3.2): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const c = curve.getPointAt(t);
    const T = curve.getTangentAt(t);
    const B = Y.clone().addScaledVector(T, -Y.dot(T)).normalize();
    const N = new THREE.Vector3().crossVectors(B, T);
    const [a, b] = size(t);
    for (let j = 0; j < m; j++) {
      const q = (j / m) * Math.PI * 2;
      const u = a * Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** (2 / p);
      const v = b * Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** (2 / p);
      const P = c.clone().addScaledVector(N, u).addScaledVector(B, v);
      pos.push(P.x, P.y, P.z);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      idx.push(a, b, b + m, a, b + m, a + m);
    }
  }
  const s0 = pos.length / 3;
  for (const t of [0, 1]) {
    const c = curve.getPointAt(t);
    pos.push(c.x, c.y, c.z);
  }
  for (let j = 0; j < m; j++) {
    const j1 = (j + 1) % m;
    idx.push(s0, j1, j, s0 + 1, n * m + j, n * m + j1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ the switch housing */

/** The housing's section across the bar (x forward, y up, centred on the bar): a rounded box, power P. */
const POD = { cx: -2, cy: -3, ax: 22, ay: 25, p: 2.6, end: 9, rEnd: 11.3 };

/** A point of the housing's full section at parameter q (0 = forwards, π/2 = up) and its outward normal. */
function podAt(q: number): { p: THREE.Vector2; n: THREE.Vector2 } {
  const at = (s: number): THREE.Vector2 =>
    new THREE.Vector2(
      POD.cx + POD.ax * Math.sign(Math.cos(s)) * Math.abs(Math.cos(s)) ** (2 / POD.p),
      POD.cy + POD.ay * Math.sign(Math.sin(s)) * Math.abs(Math.sin(s)) ** (2 / POD.p),
    );
  const t = at(q + 1e-3).sub(at(q - 1e-3)).normalize();
  return { p: at(q), n: new THREE.Vector2(t.y, -t.x) };
}

/**
 * The moulded two-piece housing round the bar: the full section in the middle, rounded off over `end` mm at
 * either end down onto the bar (0.3 mm over it), where it closes round the bar like the real one.
 */
function housing(): THREE.BufferGeometry {
  const [z0, z1] = HOUSING;
  const m = 56;
  const zs: number[] = [];
  for (let i = 0; i <= 10; i++) zs.push(z0 + POD.end * (1 - Math.cos((i / 10) * (Math.PI / 2))));
  for (let z = z0 + POD.end + 4; z < z1 - POD.end - 2; z += 4) zs.push(z);
  for (let i = 10; i >= 0; i--) zs.push(z1 - POD.end * (1 - Math.cos((i / 10) * (Math.PI / 2))));
  const pos: number[] = [];
  for (const z of zs) {
    const e = Math.min(1, Math.min(z - z0, z1 - z) / POD.end);
    const f = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2));
    for (let j = 0; j < m; j++) {
      const q = (j / m) * Math.PI * 2;
      const full = podAt(q).p;
      const x = POD.rEnd * Math.cos(q) * (1 - f) + full.x * f;
      const y = POD.rEnd * Math.sin(q) * (1 - f) + full.y * f;
      pos.push(x, y, z);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i + 1 < zs.length; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      idx.push(a, b, b + m, a, b + m, a + m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Puts a control built on +Y (its foot 1 mm under y = 0, length along x) onto the housing at q, z along the bar. */
function onHousing(g: THREE.BufferGeometry, q: number, z: number, tilt = 0): THREE.BufferGeometry {
  const { p, n } = podAt(q);
  const out = V(n.x, n.y, 0);
  const along = V(0, 0, 1);
  const side = new THREE.Vector3().crossVectors(along, out);
  if (tilt) g.rotateZ(tilt);
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(along, out, side).setPosition(p.x, p.y, z));
}

/** A pad of a button: lx along the bar, lz across, standing h out of the housing, sunk 1 mm into it. */
const pad = (lx: number, lz: number, h: number, r = 2): THREE.BufferGeometry =>
  slabZ(rrect(lx, h + 1, Math.min(r, (h + 1) / 2 - 0.05), 0, (h - 1) / 2), lz, 0, Math.min(0.8, lz / 4));
/** A round push button r across, h out of the housing, its top edge rounded, in a bezel ring. */
function pushButton(r: number, h: number, o: Kit, q: number, z: number, cap: Finish = 'grey'): void {
  o[cap].push(onHousing(yLathe([[0, -1], [r, -1], [r, h - 0.8], [r - 0.8, h], [0, h]], 24), q, z));
  o.alu.push(onHousing(yLathe([[r + 0.3, -1], [r + 2, -1], [r + 2, 0.6], [r + 1.4, 1.2], [r + 0.3, 1.2]], 24), q, z));
}

/** The switches: right – the red run/stop rocker and the starter; left – lights, indicators, horn, pass, menu. */
function switches(o: Kit, brake: boolean): void {
  o.black.push(housing());
  // The halves screw together from underneath.
  for (const z of [HOUSING[0] + 12, HOUSING[1] - 12]) {
    const { p, n } = podAt(-Math.PI / 2 - 0.25);
    for (const g of buttonScrew(3, false)) o.steel.push(place(g, V(p.x, p.y, z), V(n.x, n.y, 0)));
  }
  if (brake) {
    o.red.push(onHousing(pad(16, 13, 5, 2.2), 2.05, 74, 0.12)); // run / stop rocker
    pushButton(7.5, 4, o, 3.3, 72); // starter
    pushButton(4, 3, o, 2.6, 52); // hazard lights
  } else {
    o.grey.push(onHousing(pad(14, 12, 4.5, 2), 2.1, 72, -0.12)); // dipped / main beam rocker
    o.grey.push(onHousing(pad(10, 15, 4, 2), 3.35, 74)); // indicator slider
    o.alu.push(onHousing(pad(20, 21, 0.8, 0.39), 3.35, 74)); // its bezel
    pushButton(7, 3.5, o, 3.95, 70, 'grey'); // horn
    o.grey.push(onHousing(pad(12, 14, 6, 2.5), -0.15, 70)); // pass trigger, under the index finger
    pushButton(3.5, 2.5, o, 1.45, 56); // menu up
    pushButton(3.5, 2.5, o, 1.45, 66); // menu down
  }
}

/* ------------------------------------------------------------------ the master cylinder */

/**
 * The radial master cylinder: the clamp (its front half forged with the body, the cap behind the bar on two cap
 * screws), the bore pointing forwards, the forked pivot at its front, the forged lever with its span adjuster,
 * the banjo and the brake-light switch underneath, the fluid pot on a bracket from the upper clamp screw and its
 * hose into the top of the body. `brake`: the front brake's (right), else the clutch's.
 */
function master(o: Kit, brake: boolean): void {
  const m = M;
  const R = brake ? 12.5 : 11;
  // Front half of the clamp and its neck to the body.
  const front = new THREE.Shape();
  const a = Math.asin(0.8 / 11.2);
  front.moveTo(0.8, 21);
  front.lineTo(6, 21);
  front.quadraticCurveTo(10, 21, 13, 16.5);
  front.lineTo(19, R - 0.5);
  front.lineTo(24, R - 0.5);
  front.lineTo(24, -R + 0.5);
  front.lineTo(19, -R + 0.5);
  front.lineTo(13, -16.5);
  front.quadraticCurveTo(10, -21, 6, -21);
  front.lineTo(0.8, -21);
  front.absarc(0, 0, 11.2, -Math.PI / 2 + a, Math.PI / 2 - a, false);
  front.lineTo(0.8, 21);
  o.bar.push(slabZ(front, 18, m, 1.2));
  // The cap behind the bar: two ears with flat faces for the screws, round between them.
  const cap = new THREE.Shape();
  const b = Math.atan2(12.49, -10);
  cap.moveTo(-0.8, 21);
  cap.lineTo(-8.5, 21);
  cap.quadraticCurveTo(-10, 21, -10, 19.5);
  cap.lineTo(-10, 12.49);
  cap.absarc(0, 0, 16, b, 2 * Math.PI - b, false);
  cap.lineTo(-10, -19.5);
  cap.quadraticCurveTo(-10, -21, -8.5, -21);
  cap.lineTo(-0.8, -21);
  cap.absarc(0, 0, 11.2, -Math.PI / 2 - a, -3 * Math.PI / 2 + a, true);
  cap.lineTo(-0.8, 21);
  o.bar.push(slabZ(cap, 16, m, 1));
  // The cap screws: the upper one through the pot bracket's tab (2 mm), the lower one on the cap.
  o.steel.push(place(socketCap(6), V(-12, 16.5, m), V(-1, 0, 0)), place(socketCap(6), V(-10, -16.5, m), V(-1, 0, 0)));
  // The body: the bore forwards, two machined grooves, the front end chamfered.
  o.bar.push(
    xLathe([[0, 20], [R - 1, 20], [R, 21], [R, 40], [R - 0.7, 40.7], [R - 0.7, 42.3], [R, 43], [R, 52], [R - 0.7, 52.7], [R - 0.7, 54.3], [R, 55], [R, 65], [R - 1, 66], [0, 66]], 36).translate(0, 0, m),
  );
  // The fork of the pivot: two lugs off the front of the body, the pivot pin through them.
  const P = LEVER_PIVOT;
  const lug = new THREE.Shape();
  lug.moveTo(58, m - 9);
  lug.lineTo(70, m - 9);
  lug.quadraticCurveTo(P.x + 8, m - 9, P.x + 8, P.z - 4);
  lug.lineTo(P.x + 8, P.z);
  lug.absarc(P.x, P.z, 8, 0, Math.PI / 2, false);
  lug.lineTo(64, P.z + 8);
  lug.quadraticCurveTo(58, P.z + 8, 58, P.z + 2);
  lug.lineTo(58, m - 9);
  o.bar.push(slabY(lug, 6.3, 10), slabY(lug, -10, -6.3));
  o.steel.push(place(socketCap(5), V(P.x, 10, P.z), Y), hexNut(4.6, 4).translate(P.x, -12, P.z));
  // The lever: the knuckle round the pivot, the span adjuster in it, the blade out in front of the grip. The
  // clutch's is kept apart, to pull in (the brake's is fixed).
  const lv = brake ? o : (o.lever = kit());
  lv.alu.push(yLathe([[0, -6], [8.5, -6], [8.5, 6], [0, 6]], 28).translate(P.x, 0, P.z));
  lv.red.push(knurled(6.5, 9, 18).translate(P.x + 1.5, 0, P.z + 12));
  lv.steel.push(yLathe([[0, 4.5], [2.5, 4.5], [2.5, 6.5], [0, 6.5]], 12).translate(P.x + 1.5, 0, P.z + 12));
  // Its tip swells a little into a rounded club, as forged (no point to catch on a fall).
  const tip = 0.97;
  const end = (t: number): number => (t < tip ? 1 + 0.25 * Math.max(0, (t - 0.86) / (tip - 0.86)) : 1.25 * Math.sqrt(Math.max(0, 1 - ((t - tip) / (1 - tip)) ** 2)));
  lv.alu.push(
    sweep([V(P.x + 1, -1, P.z + 6), V(P.x + 2.5, -2.5, P.z + 22), V(P.x - 1, -5, P.z + 55), V(P.x - 9, -8.5, P.z + 102), V(P.x - 17, -10, GRIP[1] - 14)], (t) => {
      const s = end(t);
      return [(4.6 - 1.2 * t) * s, (t < 0.25 ? 8 - 6 * t : 6.5 - 1 * (t - 0.25)) * s];
    }),
  );
  // Banjo underneath: the hose's eye between copper washers, the bolt from below.
  const bj = banjo(brake);
  o.alu.push(yLathe([[5, -1.2], [8.5, -1.2], [8.5, -10.2], [5, -10.2]], 24).translate(bj.x, bj.y, bj.z));
  o.red.push(washer(10.5, 16, 1.2).translate(bj.x, bj.y - 1.2, bj.z), washer(10.5, 16, 1.2).translate(bj.x, bj.y - 11.4, bj.z));
  o.steel.push(place(flangeHex(10, 6), V(bj.x, bj.y - 11.4, bj.z), V(0, -1, 0)));
  // The brake-light (or clutch) switch under the front of the body.
  // (its top between the body's bottom line and where the body's round leaves its edges: seated on it)
  const st = -(R + Math.sqrt(R * R - 3.5 * 3.5)) / 2;
  o.black.push(slabZ(rrect(12, 8, 2.5, 56, st - 4), 7, m, 0.6));
  // The fluid pot: smoked, the fluid seen through it, a knurled cap; its band and bracket; the hose. It sits
  // low and close over the body, on a short bracket, so its hose is a short thick loop rather than a stem.
  const pot = brake ? { x: 26, z: m + 2, r: 14.2, y0: 29, y1: 63 } : { x: 24, z: m + 2, r: 12, y0: 28, y1: 54 };
  const { x: px, z: pz, r: pr, y0, y1 } = pot;
  o.smoke.push(yLathe([[0, y0], [pr - 3, y0], [pr - 0.6, y0 + 2], [pr, y0 + 6], [pr + 0.8, y1 - 2], [pr + 0.2, y1], [0, y1]], 32).translate(px, 0, pz));
  o.fluid.push(yLathe([[0, y0 + 1], [pr - 3.2, y0 + 1], [pr - 1.4, y0 + 3], [pr - 0.9, y0 + (y1 - y0) * 0.68], [0, y0 + (y1 - y0) * 0.68]], 28).translate(px, 0, pz));
  o.black.push(knurled(pr + 2, 7, 30).translate(px, y1 + 3.3, pz));
  o.alu.push(washer(2 * (pr + 0.25), 2 * (pr + 2.4), 6).translate(px, y0 + 8, pz));
  const br = new THREE.Shape();
  const bx = px - pr - 2.2;
  br.moveTo(-12, 12);
  br.lineTo(-10, 12);
  br.lineTo(-10, 18);
  br.lineTo(bx + 0.5, y0 + 5);
  br.lineTo(bx + 0.5, y0 + 15);
  br.lineTo(bx - 5, y0 + 15);
  br.lineTo(-12, 27);
  br.lineTo(-12, 12);
  o.alu.push(slabZ(br, 6, m, 0.8));
  o.bar.push(yLathe([[0, R - 2], [4.5, R - 2], [4.5, R + 3], [0, R + 3]], 16).translate(44, 0, m));
  o.rubber.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(px, y0 + 1, pz), V(px + 2, y0 - 5, pz + 4), V(px + 12, R + 8, m + 6), V(44, R + 2.5, m)]), 24, 3.9, 14, false));
}

/** The banjo under the master cylinder: the face it seats on (bar frame). */
const banjo = (brake: boolean): THREE.Vector3 => V(38, -(brake ? 12.5 : 11) + 0.5, M);

/**
 * The front brake's line from the right caliper's hose on to the master cylinder (bar frame): out of the
 * banjo's eye through a crimped ferrule, back under the bar's boss, and down into the ferrule the caliper's hose
 * ends in (brakes.ts), in line with it.
 */
export function brakeLine(): { hose: THREE.TubeGeometry; ends: THREE.BufferGeometry[] } {
  const inv = barFrame().invert();
  const top = legPoint(HOSE_TOP.x, HOSE_TOP.along, LEG_Z + HOSE_TOP.z).applyMatrix4(inv);
  const below = legPoint(HOSE_TOP.x - 4, HOSE_TOP.along - 45, LEG_Z + HOSE_TOP.z - 2).applyMatrix4(inv);
  const up = top.clone().sub(below).normalize();
  const eye = banjo(true).add(V(0, -5.7, 0));
  const out = V(top.x - eye.x, 0, top.z - eye.z).normalize();
  const f0 = eye.clone().addScaledVector(out, 7.5);
  const f1 = eye.clone().addScaledVector(out, 22);
  const sleeve = place(yLathe([[0, 0], [5.6, 0], [6.1, 0.5], [6.1, 2.5], [5.6, 3], [5.6, 14.5], [0, 14.5]], 24), f0, out);
  const high = top.clone().addScaledVector(up, 16);
  const mid = f1.clone().lerp(high, 0.5).add(V(0, -7, 0));
  const curve = new THREE.CatmullRomCurve3([
    f1.clone().addScaledVector(out, -2),
    f1.clone().addScaledVector(out, 8),
    mid,
    high,
    top.clone().addScaledVector(up, 5),
    top.clone().addScaledVector(up, 0.3),
  ]);
  return { hose: new THREE.TubeGeometry(curve, 64, HOSE.r, 12, false), ends: [sleeve] };
}

/* ------------------------------------------------------------------ grip, bar end */

/**
 * The grip: a flange at the inner end, the body slightly barrelled and covered in a diamond waffle (two sets
 * of grooves 0.8 mm deep, crossing), rounded off at the outer end onto the bar-end weight.
 */
function grip(): THREE.BufferGeometry {
  const [z0, z1] = GRIP;
  const prof: number[][] = [
    [11.4, z0],
    [19.8, z0],
    [20.5, z0 + 0.7],
    [20.5, z0 + 3.3],
    [19.8, z0 + 4],
    [17.4, z0 + 5],
    [16.6, z0 + 6.5],
  ];
  const zA = z0 + 8;
  const zB = z1 - 7;
  for (let z = zA; z < zB; z += 1.1) prof.push([16.6, z]);
  prof.push([16.6, zB], [16.6, z1 - 5], [15.8, z1 - 2.6], [14, z1 - 0.6], [12.6, z1], [11.4, z1]);
  const m = 96;
  const pitch = 5.5;
  const pos: number[] = [];
  for (const [r0, z] of prof) {
    const mid = (z - (zA + zB) / 2) / ((zB - zA) / 2);
    const fade = Math.min(1, Math.max(0, (z - zA) / 2), Math.max(0, (zB - z) / 2));
    const barrel = r0 === 16.6 ? 0.35 * (1 - mid * mid) : 0;
    for (let j = 0; j < m; j++) {
      const q = (j / m) * Math.PI * 2;
      const u = q * 16.6;
      const fa = Math.abs(Math.sin((Math.PI * (u + z)) / pitch));
      const fb = Math.abs(Math.sin((Math.PI * (u - z)) / pitch));
      const groove = r0 === 16.6 && fade > 0 ? Math.max(0, 1 - Math.min(fa, fb) / 0.32) * 0.8 * fade : 0;
      const r = r0 + barrel - groove;
      pos.push(r * Math.cos(q), r * Math.sin(q), z);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i + 1 < prof.length; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      idx.push(a, b, b + m, a, b + m, a + m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * The bar end: on the right the brake lever's guard (a short turned mount, a boss on it and the forged arm
 * forward round the lever's tip, so a fallen bike or a touch from another rider cannot pull the brake); on
 * the left the bar-end weight (turned aluminium, an O-ring in its groove, a cap screw sunk in its end).
 */
function barEnd(o: Kit, brake: boolean): void {
  const z = GRIP[1] + 1;
  if (brake) {
    o.alu.push(zLathe([[11.2, z], [13.5, z], [14.6, z + 0.6], [15, z + 2], [15, z + 10.2], [0, z + 10.2]], 40));
    o.red.push(zLathe([[0, z + 10], [14, z + 10], [15.5, z + 11], [15.5, z + 16], [14.5, z + 17], [0, z + 17]], 40));
    o.steel.push(place(socketCap(8), V(0, 0, z + 17), V(0, 0, 1)));
    const tip = 0.95;
    o.red.push(
      sweep([V(6, -1, z + 13.5), V(30, -4, z + 15), V(56, -7, z + 12), V(74, -9, z + 2), V(80, -10, z - 12)], (t) => {
        const e = t < tip ? 1 : Math.sqrt(Math.max(0, 1 - ((t - tip) / (1 - tip)) ** 2));
        return [4 * e, (7 - 1.5 * t) * e];
      }),
    );
    return;
  }
  o.alu.push(
    zLathe(
      [
        [11.2, z],
        [13.5, z],
        [14.6, z + 0.6],
        [15, z + 2],
        [15, z + 6],
        [14.2, z + 6.6],
        [14.2, z + 7.8],
        [15, z + 8.4],
        [15, z + 12.5],
        [14.6, z + 14.5],
        [13.5, z + 16.6],
        [11.5, z + 18.2],
        [8, z + 18.8],
        [6.2, z + 18.8],
        [6.2, z + 12.5],
        [0, z + 12.5],
      ],
      40,
    ),
  );
  o.red.push(new THREE.TorusGeometry(14.5, 0.75, 8, 40).translate(0, 0, z + 7.2));
  o.steel.push(place(socketCap(8), V(0, 0, z + 12.5), V(0, 0, 1)));
}

/* ------------------------------------------------------------------ one bar, the ring */

/** One bar in its own frame; `brake` = the right one (front brake, throttle, run/stop), else the clutch. */
export function clipOnBar(brake: boolean): Kit {
  const o = kit();
  // The forged boss out of the clamp ring (stopping in the ring's wall, clear of the fork tube), the bar.
  o.bar.push(zLathe([[11, -4], [17.5, -4], [17.5, 2], [16.8, 5], [14.6, 11], [14.2, 14], [14.2, 16.5], [13.4, 17.3], [11, 17.3]], 36));
  o.bar.push(zCyl(11, 0, GRIP[1] + 2));
  master(o, brake);
  switches(o, brake);
  // Out of the housing: the throttle drum (right) or the grip's collar (left), then the grip and the weight.
  o.black.push(zLathe([[11.2, HOUSING[1] - 6], [16.5, HOUSING[1] - 6], [17, HOUSING[1] - 5], [17, GRIP[0] + 0.5], [11.2, GRIP[0] + 0.5]], 40));
  o.rubber.push(grip());
  barEnd(o, brake);
  return o;
}

/** The bar's frame: x forward, y up, z out along the bar, at the bar's start on the clamp ring (right side). */
export function barFrame(): THREE.Matrix4 {
  const z = DIR.clone();
  const x = new THREE.Vector3().crossVectors(Y, z).normalize(); // forward
  const y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(legPoint(LEG_X - 2, BAR_AT, LEG_Z + R_RING - 2));
}

/**
 * The clip-on's clamp ring round the right fork tube (bike frame): slit at the back between two lugs, pulled
 * shut by two cap screws whose threads stand out of the far lug.
 */
export function clipOnRing(): { bar: THREE.BufferGeometry[]; steel: THREE.BufferGeometry[] } {
  const h = RING[1] - RING[0];
  const ym = (RING[0] + RING[1]) / 2;
  const lx = LEG_X - R_RING - 4;
  // A ring, not a solid: its bore is the fork tube's, 0.4 mm over it (the facets of the bore clear the tube's).
  const bar = [washer(2 * (R_OUTER + 0.4), 2 * R_RING, h).translate(LEG_X, RING[0], LEG_Z)];
  for (const e of [-1, 1]) bar.push(slabZ(rrect(14, h - 2, 4, lx, ym), 10.2, LEG_Z + e * 5.9, 0.8));
  const steel: THREE.BufferGeometry[] = [];
  for (const y of [RING[0] + 9, RING[1] - 9]) {
    steel.push(place(socketCap(6), V(lx - 1, y, LEG_Z + 11), V(0, 0, 1)));
    steel.push(place(threadEnd(6, 3, 1), V(lx - 1, y, LEG_Z - 11), V(0, 0, -1)));
  }
  for (const g of [...bar, ...steel]) g.applyMatrix4(LEG);
  return { bar, steel };
}
