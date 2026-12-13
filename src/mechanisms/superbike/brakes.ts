/**
 * Front brakes: two radially mounted four-piston monoblock calipers, one astride each disc, bolted to lugs on
 * the back of the fork feet, and the braided hoses that bring them the pressure from the master cylinder on
 * the handlebar. Built in mm in the bike's frame (the front wheel's axle at FW) and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { DISC_Z } from './glb';
import { FW, S } from './params';
import { aluminium, anodised, plastic, rubber } from './look';
import { LEG_Z, LEG, legPoint } from './fork';

/** The caliper's angle round the axle (from forward) and its radius. */
const ANGLE = THREE.MathUtils.degToRad(155);
const RC = 136;

const slab = (shape: THREE.Shape, z0: number, z1: number, bevel = 1.2): THREE.BufferGeometry =>
  extrudeCentered(shape, Math.abs(z1 - z0), { bevel, curveSegments: 10 }).translate(0, 0, (z0 + z1) / 2);

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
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
}

/** A rounded outline through the given corners (each corner rounded by r). */
function rounded(pts: [number, number][], r: number): THREE.Shape {
  const s = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[(i + n - 1) % n];
    const b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, la / 2);
    const rb = Math.min(r, lb / 2);
    const p0: [number, number] = [p[0] + ((a[0] - p[0]) * ra) / la, p[1] + ((a[1] - p[1]) * ra) / la];
    const p1: [number, number] = [p[0] + ((b[0] - p[0]) * rb) / lb, p[1] + ((b[1] - p[1]) * rb) / lb];
    if (i === 0) s.moveTo(...p0);
    else s.lineTo(...p0);
    s.quadraticCurveTo(p[0], p[1], ...p1);
  }
  s.closePath();
  return s;
}

/** Half the disc's thickness, and how far the pads stand off it when the brake is off (drawn wider than the real ≈ 0.2 mm). */
export const DISC_HALF = 2.5;
export const PAD_GAP = 3;

/** One pad of a caliper: friction lining, backing plate and the piston(s) behind it, on side f (±1 in z) of a disc. */
export interface Pad {
  f: number;
  lining: THREE.BufferGeometry[];
  plate: THREE.BufferGeometry[];
  pistons: THREE.BufferGeometry[];
}

/**
 * The pads and pistons of a caliper as a group each, named 'brake-pad'; userData.toward is the way (±1 in z)
 * the pad moves to grip the disc.
 */
export function padGroups(k: MaterialKit, pads: Pad[]): THREE.Group[] {
  const lining = k.paint('#3a3330', 0.05, 0.9);
  const plate = k.steel();
  const piston = k.chrome();
  return pads.map((p) => {
    const g = new THREE.Group();
    g.name = 'brake-pad';
    g.userData.toward = -p.f;
    g.add(new THREE.Mesh(merge(p.lining), lining), new THREE.Mesh(merge(p.plate), plate), new THREE.Mesh(merge(p.pistons), piston));
    return g;
  });
}

/** Moves every pad of a brake part towards its disc: k = 0 off (standing off by PAD_GAP), 1 gripping. */
export function setPads(obj: THREE.Object3D, k: number): void {
  obj.traverse((o) => {
    if (o.name === 'brake-pad') o.position.z = (o.userData.toward as number) * PAD_GAP * k;
  });
}

/** One side's caliper, its mount and hose; side = +1 right, −1 left. */
function side(sgn: 1 | -1): { body: THREE.BufferGeometry[]; mount: THREE.BufferGeometry[]; bolts: THREE.BufferGeometry[]; hose: THREE.BufferGeometry; pads: Pad[] } {
  const ux = Math.cos(ANGLE); // outwards from the axle
  const uy = Math.sin(ANGLE);
  const tx = uy; // along the disc's edge (towards the top end of the caliper)
  const ty = -ux;
  const P = (t: number, r: number): [number, number] => [FW.x + ux * r + tx * t, FW.y + uy * r + ty * t];
  const zd = sgn * DISC_Z;
  // The body in the side view: long and slim, its ends swept round the disc.
  const half = 56;
  const outline = (r0: number, r1: number): THREE.Shape =>
    rounded([P(-half, r0 + 4), P(-half + 10, r1), P(half - 10, r1), P(half, r0 + 4), P(half - 16, r0), P(-half + 16, r0)], 9);
  const zs = (a: number, b: number): [number, number] => [zd + sgn * a, zd + sgn * b];
  const inner = slab(outline(RC - 34, RC + 30), ...zs(-24, -4));
  const outer = slab(outline(RC - 34, RC + 30), ...zs(4, 24));
  // Bridge over the outer edge of the disc, with a window to the pads, and the pad pin across it.
  const bridge = slab(rounded([P(-half + 14, RC + 22), P(half - 14, RC + 22), P(half - 20, RC + 32), P(-half + 20, RC + 32)], 4), ...zs(-24, 24));
  // Mounting lugs at both ends, on the side towards the axle.
  const lugs = [-1, 1].map((e) => slab(rounded([P(e * 46 - 9, RC - 46), P(e * 46 + 9, RC - 46), P(e * 46 + 9, RC - 30), P(e * 46 - 9, RC - 30)], 4), ...zs(4, 24)));
  // Piston housings: two round bosses on the outer face of each half (four pistons, two a side).
  const bosses = [-1, 1].flatMap((e) =>
    [-1, 1].map((f) => {
      const [x, y] = P(e * 22, RC - 2);
      return new THREE.CylinderGeometry(15, 16.5, 4, 28).rotateX(Math.PI / 2).translate(x, y, zd + f * sgn * 25.5);
    }),
  );
  // The fork foot's radial lugs: two ears from the axle clamp back to the caliper's lugs.
  const ear = (e: number): THREE.BufferGeometry => {
    const [lx, ly] = P(e * 46, RC - 40);
    const fx = FW.x + 16 * Math.cos(ANGLE + e * 0.9);
    const fy = FW.y + 16 * Math.sin(ANGLE + e * 0.9);
    const dx = lx - fx;
    const dy = ly - fy;
    const l = Math.hypot(dx, dy);
    const nx = (-dy / l) * 9;
    const ny = (dx / l) * 9;
    const sh = rounded([[fx + nx * 1.4, fy + ny * 1.4], [lx + nx, ly + ny], [lx - nx, ly - ny], [fx - nx * 1.4, fy - ny * 1.4]], 6);
    return slab(sh, ...zs(14, LEG_Z - DISC_Z + 4), 1.5);
  };
  const plate = merge([ear(-1), ear(1)]);
  // Radial bolts through the lugs (hex heads on the caliper side), the banjo and the pad pin.
  const bolts = [-1, 1].flatMap((e) => {
    const [x, y] = P(e * 46, RC - 26);
    const turn = ANGLE - Math.PI / 2;
    return [
      new THREE.CylinderGeometry(4, 4, 22, 10).rotateZ(turn).translate(x - Math.cos(ANGLE) * 10, y - Math.sin(ANGLE) * 10, zd + sgn * 14),
      new THREE.CylinderGeometry(6.5, 6.5, 5, 6).rotateZ(turn).translate(x + Math.cos(ANGLE) * 2, y + Math.sin(ANGLE) * 2, zd + sgn * 14),
    ];
  });
  const [bx, by] = P(half - 8, RC + 18);
  bolts.push(new THREE.CylinderGeometry(6, 6, 10, 6).rotateX(Math.PI / 2).translate(bx, by, zd + sgn * 29));
  const [pinx, piny] = P(0, RC + 27);
  bolts.push(new THREE.CylinderGeometry(2.6, 2.6, 52, 10).rotateX(Math.PI / 2).translate(pinx, piny, zd));
  // Hose: from the banjo up behind the fork leg, through a clip on the lower clamp, and in under the
  // fairing towards the master cylinder on the bar.
  const back = new THREE.Vector3(bx, by, zd + sgn * 34).applyMatrix4(LEG.clone().invert());
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bx, by, zd + sgn * 34),
    legPoint(back.x - 4, back.y + 60, sgn * (LEG_Z + 6)),
    legPoint(-44, 300, sgn * (LEG_Z + 4)),
    legPoint(-46, 420, sgn * (LEG_Z - 34)),
    legPoint(-60, 520, sgn * (LEG_Z - 44)),
    legPoint(-110, 600, sgn * (LEG_Z - 30)),
  ]);
  const hose = new THREE.TubeGeometry(curve, 48, 4, 8, false);
  // Inside the body: a pad on each face of the disc, two pistons behind each (hidden until the body is see-through).
  const padShape = rounded([P(-42, RC - 24), P(42, RC - 24), P(37, RC + 16), P(-37, RC + 16)], 6);
  const pads: Pad[] = [-1, 1].map((f) => {
    const z0 = zd + f * (DISC_HALF + PAD_GAP);
    const lining = slab(padShape, z0, z0 + f * 5, 0.6);
    const plate = slab(padShape, z0 + f * 5, z0 + f * 7, 0.4);
    const pistons = [-1, 1].map((e) => {
      const [x, y] = P(e * 22, RC - 2);
      return new THREE.CylinderGeometry(13, 13, 14, 28).rotateX(Math.PI / 2).translate(x, y, z0 + f * 14);
    });
    return { f, lining: [lining], plate: [plate], pistons };
  });
  return { body: [inner, outer, bridge, ...lugs, ...bosses], mount: [plate], bolts, hose, pads };
}

/** Both front calipers with their mounts and hoses. */
export function frontBrakes(k: MaterialKit): THREE.Group {
  const l = side(-1);
  const r = side(1);
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const body = merge([...l.body, ...r.body]);
  body.userData.smooth = true;
  const shell = new THREE.Mesh(body, anodised(k, '#b8893a'));
  shell.name = 'caliper-body';
  g.add(
    shell,
    ...padGroups(k, [...l.pads, ...r.pads]),
    new THREE.Mesh(merge([...l.mount, ...r.mount]), aluminium(k)),
    new THREE.Mesh(merge([...l.bolts, ...r.bolts]), k.chrome()),
    new THREE.Mesh(merge([l.hose, r.hose]), plastic(k)),
  );
  return g;
}

/** The front hub between the spokes and the disc flanges (wheel frame, on the axle). */
export function frontHub(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const barrel = new THREE.CylinderGeometry(36, 36, 2 * (DISC_Z - 4), 40).rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(barrel, aluminium(k)));
  return g;
}

/**
 * The rear brake's master cylinder, upright on the inside of the right footrest hanger, in the gap between the
 * hanger and the swingarm, right above the brake pedal: the pedal's pin pushes a short rod (in a clevis, with
 * its lock nut for the free play) up through a rubber boot into the cylinder; a lug on the body is bolted to
 * the hanger, and a short hose from the banjo on top joins the brake line. It takes the place of the model's
 * cylinder, which lay across behind the engine, out of reach of the pedal. Built in mm, shown at the scale S.
 */
/** Pedal pin (where the clevis sits) and the top of the cylinder. */
export const MASTER_PIN = new THREE.Vector3(484, 382, 148);
export const MASTER_TOP = new THREE.Vector3(494, 500, 144);
/** Where the short hose joins the model's brake line. */
const LINE_JOIN = new THREE.Vector3(522, 537, 96);
const LINE_DIR = new THREE.Vector3(1, 0.6, 0.1).normalize();

export function rearMaster(k: MaterialKit): THREE.Group {
  const u = MASTER_TOP.clone().sub(MASTER_PIN);
  const len = u.length();
  u.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), u);
  // A geometry built round the y axis from s0 to s1, put on the cylinder's axis.
  const on = (g: THREE.BufferGeometry, s0: number, s1: number): THREE.BufferGeometry => {
    const c = MASTER_PIN.clone().addScaledVector(u, (s0 + s1) / 2);
    return g.applyQuaternion(q).translate(c.x, c.y, c.z);
  };
  const cyl = (r: number, s0: number, s1: number, seg = 24): THREE.BufferGeometry => on(new THREE.CylinderGeometry(r, r, s1 - s0, seg), s0, s1);
  const hex = (r: number, s0: number, s1: number): THREE.BufferGeometry => on(new THREE.CylinderGeometry(r, r, s1 - s0, 6), s0, s1);
  const bodyTop = len - 6;
  // Body: bore r 10.5 from s 64 to the top, a collar at the boot end, the banjo on top.
  const body = [cyl(10.5, 64, bodyTop), cyl(12, 64, 70), cyl(8, bodyTop, len, 20)];
  // Lug to the hanger: from the body out to its inner face (z 160), with two bolt heads on the outside.
  const lugAt = MASTER_PIN.clone().addScaledVector(u, 88);
  const lug = new THREE.BoxGeometry(14, 30, 16).applyQuaternion(q).translate(lugAt.x, lugAt.y, 152);
  const boltHeads = [-8, 8].map((d) => {
    const c = MASTER_PIN.clone().addScaledVector(u, 88 + d);
    return new THREE.CylinderGeometry(5.5, 5.5, 5, 6).rotateX(Math.PI / 2).translate(c.x, c.y, 160 - 3.5);
  });
  // Rod, lock nut and clevis with its pin through the pedal's.
  const rod = [cyl(3.5, 8, 64, 16), hex(6, 16, 21)];
  const clevis = on(new THREE.BoxGeometry(11, 16, 14), -6, 10);
  const pin = new THREE.CylinderGeometry(3, 3, 22, 12).rotateX(Math.PI / 2).translate(MASTER_PIN.x, MASTER_PIN.y, 152);
  // Rubber boot: ribbed, from the rod to the body's collar.
  const ribs: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) ribs.push(new THREE.Vector2(i % 2 ? 9 : 6.5, 46 + (18 * i) / 8));
  const boot = new THREE.LatheGeometry([new THREE.Vector2(3.6, 46), ...ribs, new THREE.Vector2(3.6, 64)], 24);
  boot.translate(0, -55, 0);
  const bootG = on(boot, 46, 64);
  // Hose from the banjo round to the brake line.
  const top = MASTER_PIN.clone().addScaledVector(u, len);
  const hose = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      top.clone().add(new THREE.Vector3(0, 6, -9)),
      top.clone().add(new THREE.Vector3(4, 14, -24)),
      LINE_JOIN.clone().addScaledVector(LINE_DIR, -22).add(new THREE.Vector3(0, -2, 8)),
      LINE_JOIN.clone().addScaledVector(LINE_DIR, -6),
      LINE_JOIN.clone().addScaledVector(LINE_DIR, 3),
    ]),
    40,
    3.6,
    12,
  );
  const g = new THREE.Group();
  g.name = 'rear-master';
  const add = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `rear-master:${name}`;
    g.add(m);
  };
  add('body', [...body, lug], anodised(k, '#b8954f'));
  add('steel', [...rod, clevis, pin, ...boltHeads], k.chrome());
  add('boot', [bootG], rubber(k));
  add('hose', [hose], rubber(k));
  g.scale.setScalar(S);
  return g;
}

/** Several geometries into one (positions and normals only). */
function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...Array.from(g.attributes.position.array as ArrayLike<number>));
    nrm.push(...Array.from(g.attributes.normal.array as ArrayLike<number>));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return out;
}
