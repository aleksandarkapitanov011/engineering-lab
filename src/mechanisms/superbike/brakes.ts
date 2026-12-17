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
import { aluminium, anodised, plastic } from './look';
import { HOSE, LEG_Z, LEG, legPoint } from './fork';
import { flangeHex, place, washer } from './fasteners';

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
  // The halves' inner edge stays clear of the disc's carrier ring (r ≤ 105 mm) as the wheel turns.
  const inner = slab(outline(RC - 30, RC + 30), ...zs(-24, -4));
  const outer = slab(outline(RC - 30, RC + 30), ...zs(4, 24));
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
  // The fork foot's radial lugs: two ears from the axle clamp back to the caliper's lugs. They start in the
  // foot clear of the axle and its spacer (r 19 mm), and stand outboard of the disc's carrier ring.
  const ear = (e: number): THREE.BufferGeometry => {
    const [lx, ly] = P(e * 46, RC - 40);
    const fx = FW.x + 33 * Math.cos(ANGLE + e * 0.9);
    const fy = FW.y + 33 * Math.sin(ANGLE + e * 0.9);
    const dx = lx - fx;
    const dy = ly - fy;
    const l = Math.hypot(dx, dy);
    const nx = (-dy / l) * 9;
    const ny = (dx / l) * 9;
    const sh = rounded([[fx + nx * 1.4, fy + ny * 1.4], [lx + nx, ly + ny], [lx - nx, ly - ny], [fx - nx * 1.4, fy - ny * 1.4]], 6);
    return slab(sh, ...zs(22, LEG_Z - DISC_Z + 4), 1.5);
  };
  const plate = merge([ear(-1), ear(1)]);
  // Radial bolts through the lugs (hex heads on the caliper side), the banjo and the pad pin.
  const bolts = [-1, 1].flatMap((e) => {
    const [x, y] = P(e * 46, RC - 26);
    const turn = ANGLE - Math.PI / 2;
    return [
      new THREE.CylinderGeometry(4, 4, 22, 10).rotateZ(turn).translate(x - Math.cos(ANGLE) * 10, y - Math.sin(ANGLE) * 10, zd + sgn * 14),
      // Flange head on the lug's outer face (the hex used to float as a plain prism).
      place(flangeHex(11, 5), new THREE.Vector3(x - Math.cos(ANGLE) * 0.5, y - Math.sin(ANGLE) * 0.5, zd + sgn * 14), new THREE.Vector3(Math.cos(ANGLE), Math.sin(ANGLE), 0)),
    ];
  });
  const [bx, by] = P(half - 8, RC + 18);
  // Banjo bolt: its flange head, then the end of the hollow bolt with its cross drilling hidden in the banjo.
  bolts.push(place(flangeHex(10.4, 8), new THREE.Vector3(bx, by, zd + sgn * 26), new THREE.Vector3(0, 0, sgn)));
  bolts.push(place(washer(10.5, 16, 1.5), new THREE.Vector3(bx, by, zd + sgn * 24.5), new THREE.Vector3(0, 0, sgn)));
  const [pinx, piny] = P(0, RC + 27);
  bolts.push(new THREE.CylinderGeometry(2.6, 2.6, 52, 10).rotateX(Math.PI / 2).translate(pinx, piny, zd));
  // Hose: from the banjo straight up behind the fork leg, past the back of the lower clamp's ring (it used to
  // bend in through the clamp's bridge and on into the frame), close enough to the leg to clear the fairing and
  // the radiator guard at full lock, and up to the master cylinder on the clip-on.
  const back = new THREE.Vector3(bx, by, zd + sgn * 34).applyMatrix4(LEG.clone().invert());
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bx, by, zd + sgn * 34),
    legPoint(back.x - 4, back.y + 60, sgn * (LEG_Z + 6)),
    legPoint(-44, 300, sgn * (LEG_Z + 4)),
    legPoint(HOSE.x, 360, sgn * (LEG_Z + HOSE.z)),
    legPoint(HOSE.x, 420, sgn * (LEG_Z + HOSE.z)),
    legPoint(-41, 480, sgn * (LEG_Z + 10)),
    legPoint(-34, 540, sgn * (LEG_Z + 14)),
    legPoint(-30, 585, sgn * (LEG_Z + 16)),
  ]);
  const hose = new THREE.TubeGeometry(curve, 48, HOSE.r, 8, false);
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
    hoses(merge([l.hose, r.hose]), plastic(k)),
  );
  return g;
}

/**
 * The hoses, ready to give with the fork: each point keeps its place and a share w of the way along them up
 * the legs, 0 up to 300 mm (with the caliper) to 1 from 560 mm (at the master cylinder), smooth between.
 */
function hoses(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const p = geo.attributes.position;
  const inv = LEG.clone().invert();
  const v = new THREE.Vector3();
  const w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) w[i] = THREE.MathUtils.smoothstep(v.fromBufferAttribute(p, i).applyMatrix4(inv).y, 300, 560);
  const m = new THREE.Mesh(geo, mat);
  m.name = 'brake-hoses';
  m.userData.base = Float32Array.from(p.array as ArrayLike<number>);
  m.userData.give = w;
  return m;
}

/**
 * The calipers ride up with the wheel as the fork is pushed in by `travel` mm, but the hoses' upper ends stay
 * at the master cylinder: their points move back down the legs by travel × w (the run behind each leg takes
 * up the travel), instead of the whole hose rising into the clip-ons.
 */
export function setHoseTravel(obj: THREE.Object3D, travel: number): void {
  const m = obj.getObjectByName('brake-hoses') as THREE.Mesh | undefined;
  if (!m) return;
  const base = m.userData.base as Float32Array;
  const w = m.userData.give as Float32Array;
  const p = m.geometry.attributes.position;
  const a = new THREE.Vector3().setFromMatrixColumn(LEG, 1); // up the legs
  for (let i = 0; i < p.count; i++) {
    const d = travel * w[i];
    p.setXYZ(i, base[3 * i] - a.x * d, base[3 * i + 1] - a.y * d, base[3 * i + 2] - a.z * d);
  }
  p.needsUpdate = true;
  m.geometry.computeBoundingSphere();
}

/** The front hub between the spokes and the disc flanges (wheel frame, on the axle). */
export function frontHub(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const barrel = new THREE.CylinderGeometry(36, 36, 2 * (DISC_Z - 4), 40).rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(barrel, aluminium(k)));
  return g;
}
