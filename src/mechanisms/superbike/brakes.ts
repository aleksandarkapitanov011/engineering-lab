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
import { aluminium, rubber } from './look';
import { FINISHES, withFinish } from '../../three/finish';
import { HOSE, LEG_Z, LEG, legPoint } from './fork';
import { flangeHex, place, washer } from './fasteners';

/** The calipers' angle round the axle (from forward: behind the fork leg, a little above the axle). */
/** Where the front calipers sit round the axle. */
export const ANGLE = THREE.MathUtils.degToRad(155);

/**
 * The floating discs, Ø 330 mm: a cross-drilled steel ring from R_ROTOR to R_OUT on an aluminium carrier that reaches out to R_CARRIER, joined by ten bobbins on the circle R_BOBBIN across the
 * 2 mm gap between them (they let the hot ring grow and float a little).
 */
export const R_OUT = 165;
const R_ROTOR = 116;
const R_CARRIER = 114;
const R_BOBBIN = 115;
const BOBBINS = 10;
/**
 * The carrier's own shape (its stress analysis, stress.ts, meshes the same): the bore, the six windows between
 * the spokes (slots from winIn to winOut, ± winHalf round their middle), the bolts to the hub and the thickness.
 */
export const CARRIER = { rOut: R_CARRIER, bore: 40, windows: 6, winIn: 66, winOut: 100, winHalf: 0.24, bolts: 6, boltR: 50, t: 5, bobbins: BOBBINS, bobbinR: R_BOBBIN };
/** The bobbins' heads stand this far either side of the disc's middle. */
const BOBBIN_HALF = 4.5;
/** The caliper body: its halves from R_BODY_IN to R_BODY_OUT, either side of the disc from BODY_GAP to BODY_OUT. */
const R_BODY_IN = 123;
const R_BODY_OUT = 174;
const BODY_GAP = BOBBIN_HALF;
const BODY_OUT = 25;
/** Angle from the middle to the centres of the body's rounded ends. */
const PSI = 0.24;
/** The pads (from PAD_IN to PAD_OUT, ± PAD_PSI round the middle) and the pocket they sit in, to POCKET from the disc. */
const PAD_IN = 129;
const PAD_OUT = 161;
const PAD_PSI = PSI - 0.05;
/** Three staggered rows of 5 mm holes in the ring, 24 in each: radius, offset (swept back a little, as drilled for the pads to wipe them clean). */
const HOLE_ROWS: [number, number][] = [
  [126, 0],
  [140, 0.5],
  [154, 1],
];
const HOLES = 24;
/** The steel ring and the pads on it, for its stress analysis (stressMore.ts): the holes' middles and radius, the pads' reach. */
export const ROTOR = {
  rIn: R_ROTOR,
  rOut: R_OUT,
  hole: 2.5,
  holes: HOLE_ROWS.flatMap(([r, off]) => Array.from({ length: HOLES }, (_, i): [number, number] => [r, ((i + off * 0.33) / HOLES) * Math.PI * 2])),
  pad: { rIn: PAD_IN, rOut: PAD_OUT, half: PAD_PSI },
};
const POCKET = 22.8;
/** The caliper body in a cut along the radius, for its stress analysis: the halves, the bridges over the disc's edge and their reach round the disc (rad). */
export const CALIPER = { rIn: R_BODY_IN, rOut: R_BODY_OUT, gap: BODY_GAP, out: BODY_OUT, bridge: { rIn: R_OUT + 3, rOut: R_BODY_OUT + 6, out: BODY_OUT - 2, reach: 0.13 }, half: PSI };
/** The pad pin's radius round the axle (clear of the disc's edge, R_OUT). */
const R_PIN = 169;
/** The radial mounts: bolts on the circle R_LUG, ± LUG_A from the middle (≈ 94 mm apart). */
const R_LUG = 120;
const LUG_A = 0.4;
/** The lugs and the fork's ears lie across the bike from LUG_Z0 to LUG_Z1 out from the disc. */
const LUG_Z0 = 8;
const LUG_Z1 = 26;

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

/** A point at angle a and radius r round the front axle (bike frame, mm). */
const polar = (a: number, r: number): THREE.Vector2 => new THREE.Vector2(FW.x + r * Math.cos(a), FW.y + r * Math.sin(a));

/**
 * A bean round the axle: the band from rIn to rOut between the angles a0 and a1, its ends rounded right
 * round (half circles). `c` is the centre it curves round (the axle, or the origin for the discs).
 */
function bean(rIn: number, rOut: number, a0: number, a1: number, c = new THREE.Vector2(FW.x, FW.y), n = 28): THREE.Shape {
  const rc = (rIn + rOut) / 2;
  const hw = (rOut - rIn) / 2;
  const pts: THREE.Vector2[] = [];
  const at = (a: number, r: number) => new THREE.Vector2(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
  for (let i = 0; i <= n; i++) pts.push(at(a1 + ((a0 - a1) * i) / n, rOut));
  const cap = (a: number, from: 1 | -1) => {
    const o = at(a, rc);
    const rad = new THREE.Vector2(Math.cos(a), Math.sin(a));
    const tan = new THREE.Vector2(-Math.sin(a), Math.cos(a)).multiplyScalar(-from);
    for (let i = 1; i < n; i++) {
      const t = (Math.PI * i) / n;
      pts.push(o.clone().addScaledVector(rad, from * hw * Math.cos(t)).addScaledVector(tan, hw * Math.sin(t)));
    }
  };
  cap(a0, 1);
  for (let i = 0; i <= n; i++) pts.push(at(a0 + ((a1 - a0) * i) / n, rIn));
  cap(a1, -1);
  return new THREE.Shape(pts);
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

/** How far a gripping pad stays off the disc's face: on it to the eye, but its face not in the disc's. */
const PAD_TOUCH = 0.05;

/** Moves every pad of a brake part towards its disc: k = 0 off (standing off by PAD_GAP), 1 gripping. */
export function setPads(obj: THREE.Object3D, k: number): void {
  obj.traverse((o) => {
    if (o.name === 'brake-pad') o.position.z = (o.userData.toward as number) * (PAD_GAP - PAD_TOUCH) * k;
  });
}

interface Side {
  body: THREE.BufferGeometry[];
  steel: THREE.BufferGeometry[];
  bolts: THREE.BufferGeometry[];
  rubber: THREE.BufferGeometry[];
  hose: THREE.TubeGeometry;
  ends: THREE.BufferGeometry[];
  /** The hoses' ferrules at the master cylinder: they stay there as the fork moves (setHoseTravel). */
  tops: THREE.BufferGeometry[];
  pads: Pad[];
}

/**
 * Where each hose ends under the clip-on (fork leg frame, z out from the leg's axis): the ferrule's top, from
 * which the right one runs on to the master cylinder's banjo (clipOn.ts).
 */
export const HOSE_TOP = { x: -30, along: 585, z: 16 };

/** A cylinder of radius r from a to b. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 20): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  return place(new THREE.CylinderGeometry(r, r, d.length(), seg).translate(0, d.length() / 2, 0), a, d);
}

/**
 * A crimped hose end from a to b: a sleeve round the hose (it runs on inside), its ends closed by rings round it.
 */
function ferrule(a: THREE.Vector3, b: THREE.Vector3): THREE.BufferGeometry {
  const d = b.clone().sub(a);
  const L = d.length();
  const R = 5.6;
  const sleeve = new THREE.CylinderGeometry(R, R, L, 24, 1, true).translate(0, L / 2, 0);
  const lip = new THREE.CylinderGeometry(R + 0.5, R + 0.5, 2.5, 24, 1, true).translate(0, 1.25, 0); // the crimp's collar
  const ring = (y: number, r0: number, r1: number, up: boolean) =>
    new THREE.RingGeometry(r0, r1, 24).rotateX(up ? -Math.PI / 2 : Math.PI / 2).translate(0, y, 0);
  return place(merge([sleeve, lip, ring(0, HOSE.r + 0.2, R + 0.5, false), ring(2.5, R, R + 0.5, true), ring(L, HOSE.r + 0.2, R, true)]), a, d);
}

/** A dome (piston housing) of radius r standing h proud of a face at z0, facing `dir` (±1 along z), at (x, y). */
function dome(x: number, y: number, z0: number, dir: number, r: number, h: number): THREE.BufferGeometry {
  const prof = [
    new THREE.Vector2(0, -1),
    new THREE.Vector2(r, -1),
    ...Array.from({ length: 9 }, (_, i) => {
      const t = ((i + 1) / 9) * (Math.PI / 2);
      return new THREE.Vector2(r - h * 0.35 + h * 0.35 * Math.cos(t), h * Math.sin(t) * 0.999);
    }),
    new THREE.Vector2(0, h),
  ];
  return place(new THREE.LatheGeometry(prof, 32), new THREE.Vector3(x, y, z0), new THREE.Vector3(0, 0, dir));
}

/**
 * One side's caliper (side = +1 right, −1 left): a monoblock in two halves either side of the disc, a bean
 * that follows the disc's curve, joined by bridges over its edge at both ends with the window to the pads
 * between them (the pad pin and the anti-rattle spring across it). Two piston housings stand proud on each
 * face; the radial mounting lugs are at its ends, towards the axle; the banjo of the hose and the bleed nipple
 * are at its top end.
 */
function side(sgn: 1 | -1): Side {
  const zd = sgn * DISC_Z;
  const Z = (a: number): number => zd + sgn * a;
  const a0 = ANGLE - PSI;
  const a1 = ANGLE + PSI;
  // Each half: a rim round the pocket the pad and its pistons sit in (open towards the disc), and the wall
  // behind them.
  // The pad pin goes through both halves above the pads, over the disc's edge.
  const pin = polar(ANGLE, R_PIN);
  const pinHole = (): THREE.Path => new THREE.Path().absarc(pin.x, pin.y, 3.2, 0, Math.PI * 2, true); // narrowed 1.2 at the faces by the bevel
  const half = bean(R_BODY_IN, R_BODY_OUT, a0, a1);
  half.holes.push(pinHole());
  const rim = bean(R_BODY_IN, R_BODY_OUT, a0, a1);
  rim.holes.push(pinHole());
  // (1.8 mm round the pad: the bevel narrows it 1.2 at the face towards the disc)
  rim.holes.push(new THREE.Path(bean(PAD_IN - 1.8, PAD_OUT + 1.8, ANGLE - PAD_PSI, ANGLE + PAD_PSI, undefined, 28).getPoints().reverse()));
  const [inner, outer] = [-1, 1].map((f) => {
    const zs = (a: number, b: number): [number, number] => [Z(f * a), Z(f * b)];
    return merge([slab(rim, ...zs(BODY_GAP, POCKET), 1.2), slab(half, ...zs(POCKET, BODY_OUT), 1)]);
  });
  // The bridges over the disc's edge (it reaches R_OUT; 3 mm clear), at both ends.
  const bridges = [a0 - 0.1, a1 - 0.03].map((a) => slab(bean(R_OUT + 3, R_BODY_OUT + 6, a, a + 0.13), Z(-BODY_OUT + 2), Z(BODY_OUT - 2), 2.5));
  // Piston housings: two on each face.
  const domes = [-1, 1].flatMap((e) =>
    [-1, 1].map((f) => {
      const p = polar(ANGLE + (e * 22) / 146, 146);
      return dome(p.x, p.y, Z(f * (BODY_OUT - 0.5)), sgn * f, 17, 3.5);
    }),
  );
  // The radial lugs: bosses at both ends, towards the axle, with the bolts' axes along the radius.
  const lugs = [-1, 1].map((e) => {
    const a = ANGLE + e * LUG_A;
    const p0 = polar(a, R_LUG - 8);
    const p1 = polar(a, R_BODY_IN + 6);
    return rod(new THREE.Vector3(p0.x, p0.y, Z((LUG_Z0 + LUG_Z1) / 2)), new THREE.Vector3(p1.x, p1.y, Z((LUG_Z0 + LUG_Z1) / 2)), (LUG_Z1 - LUG_Z0) / 2, 28);
  });
  // A web from each lug into the body's end.
  const webs = [-1, 1].map((e) => {
    const a = ANGLE + e * LUG_A;
    return slab(bean(R_LUG - 2, R_BODY_IN + 4, a - 0.06, a + 0.06), Z(LUG_Z0), Z(LUG_Z1), 2); // short of the pad's pocket
  });
  const steel: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  const rubber: THREE.BufferGeometry[] = [];
  // The pad pin, with a head on the outer face; the anti-rattle spring on it in the window.
  bolts.push(rod(new THREE.Vector3(pin.x, pin.y, Z(-BODY_OUT - 2)), new THREE.Vector3(pin.x, pin.y, Z(BODY_OUT)), 1.8, 16));
  bolts.push(rod(new THREE.Vector3(pin.x, pin.y, Z(BODY_OUT)), new THREE.Vector3(pin.x, pin.y, Z(BODY_OUT + 3)), 3.4, 6));
  steel.push(slab(bean(R_PIN + 2.4, R_PIN + 3.6, ANGLE - 0.06, ANGLE + 0.06), Z(-3.8), Z(3.8), 0.3));
  // Radial bolts, from the fork's ears up into the lugs: their flange heads on the ears' faces towards the axle.
  for (const e of [-1, 1]) {
    const a = ANGLE + e * LUG_A;
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const z = Z((LUG_Z0 + LUG_Z1) / 2);
    const head = polar(a, EAR_IN);
    bolts.push(place(flangeHex(11, 6), new THREE.Vector3(head.x, head.y, z), dir.clone().negate()));
    // (the shank runs on up into the lug, inside the ear and the lug: not drawn)
  }
  // Bleed nipple out of the top end of the outer half, along the caliper (up and forward), with its rubber cap.
  {
    const rc = (R_BODY_IN + R_BODY_OUT) / 2;
    const tan = new THREE.Vector3(Math.sin(a0), -Math.cos(a0), 0);
    const c = polar(a0, rc);
    const base = new THREE.Vector3(c.x, c.y, Z(15)).addScaledVector(tan, (R_BODY_OUT - R_BODY_IN) / 2 - 3);
    bolts.push(place(new THREE.CylinderGeometry(4.2, 4.2, 5, 6).translate(0, 2.5, 0), base, tan));
    bolts.push(place(new THREE.CylinderGeometry(2.6, 3.2, 5, 16).translate(0, 7.5, 0), base.clone(), tan));
    rubber.push(place(new THREE.CylinderGeometry(4, 4, 7, 20).translate(0, 11, 0), base.clone(), tan));
  }
  // Banjo on the outer face at the top end: the hose's eye, its bolt and copper washers.
  const B = polar(a0 - 0.1, 150); // in the top end, clear of the piston housing
  const face = Z(BODY_OUT);
  const ends: THREE.BufferGeometry[] = [];
  bolts.push(place(washer(10.5, 17, 1.2), new THREE.Vector3(B.x, B.y, face), new THREE.Vector3(0, 0, sgn)));
  ends.push(place(new THREE.CylinderGeometry(9, 9, 10, 28).translate(0, 5, 0), new THREE.Vector3(B.x, B.y, face + sgn * 1.2), new THREE.Vector3(0, 0, sgn)));
  bolts.push(place(washer(10.5, 17, 1.2), new THREE.Vector3(B.x, B.y, face + sgn * 11.2), new THREE.Vector3(0, 0, sgn)));
  bolts.push(place(flangeHex(12, 7), new THREE.Vector3(B.x, B.y, face + sgn * 12.4), new THREE.Vector3(0, 0, sgn)));
  // The hose leaves the eye upwards, through a crimped ferrule, and runs up behind the fork leg (past the back
  // of the lower clamp's ring, close enough to the leg to clear the fairing and the radiator guard at full lock)
  // to the master cylinder on the clip-on.
  const eye = new THREE.Vector3(B.x, B.y, face + sgn * 6.2);
  const up = legPoint(-48, 230, sgn * (LEG_Z + 4)).sub(eye).setZ(0).normalize();
  const f0 = eye.clone().addScaledVector(up, 8);
  const f1 = eye.clone().addScaledVector(up, 26);
  ends.push(ferrule(f0, f1));
  const curve = new THREE.CatmullRomCurve3([
    f0.clone().addScaledVector(up, 2),
    f1.clone(),
    f1.clone().addScaledVector(up, 14),
    legPoint(-46, 260, sgn * (LEG_Z + 5)),
    legPoint(HOSE.x, 360, sgn * (LEG_Z + HOSE.z)),
    legPoint(HOSE.x, 420, sgn * (LEG_Z + HOSE.z)),
    legPoint(-41, 480, sgn * (LEG_Z + 10)),
    legPoint(-34, 540, sgn * (LEG_Z + 14)),
    legPoint(HOSE_TOP.x, HOSE_TOP.along, sgn * (LEG_Z + HOSE_TOP.z)),
  ]);
  const hose = new THREE.TubeGeometry(curve, 160, HOSE.r, 12, false);
  // The ferrule at the top end, into the master cylinder's banjo.
  const top = curve.getPointAt(1);
  const tops = [ferrule(curve.getPointAt(1 - 16 / curve.getLength()), top)];
  // Inside the body: a pad on each face of the disc, two pistons behind each (hidden until the body is see-through).
  const padShape = bean(PAD_IN, PAD_OUT, ANGLE - PAD_PSI, ANGLE + PAD_PSI);
  const pads: Pad[] = [-1, 1].map((f) => {
    const z0 = zd + f * (DISC_HALF + PAD_GAP);
    const lining = slab(padShape, z0, z0 + f * 4.9, 0.6);
    const plate = slab(padShape, z0 + f * 5, z0 + f * 6.9, 0.4);
    // The pistons behind the plate, in the pocket (short of its wall: room to come back as the pad wears).
    const pistons = [-1, 1].map((e) => {
      const p = polar(ANGLE + (e * 22) / 146, 146);
      return new THREE.CylinderGeometry(13, 13, 9.5, 28).rotateX(Math.PI / 2).translate(p.x, p.y, z0 + f * 11.85);
    });
    return { f, lining: [lining], plate: [plate], pistons };
  });
  return { body: [inner, outer, ...bridges, ...domes, ...lugs, ...webs], steel, bolts, rubber, hose, ends, tops, pads };
}

/** The ears end this far from the axle: the radial bolts' heads sit on their faces there. */
const EAR_IN = R_LUG - 22;

/**
 * The fork foot's radial caliper mounts on side `sgn` (bike frame, mm): two ears from the foot round the axle
 * out to the caliper's lugs, each a pad under its lug and an arm from the foot. Built here, where the
 * lugs are; they are cast with the foot (fork.ts).
 */
export function caliperEars(sgn: 1 | -1): THREE.BufferGeometry[] {
  const Z = (a: number): number => sgn * DISC_Z + sgn * a;
  return [-1, 1].flatMap((e) => {
    const a = ANGLE + e * LUG_A;
    const t = new THREE.Vector2(-Math.sin(a), Math.cos(a));
    const bar = (r0: number, r1: number, w0: number, w1: number): THREE.Shape => {
      const p0 = polar(a, r0);
      const p1 = polar(a, r1);
      return rounded(
        [
          [p0.x - t.x * w0, p0.y - t.y * w0],
          [p1.x - t.x * w1, p1.y - t.y * w1],
          [p1.x + t.x * w1, p1.y + t.y * w1],
          [p0.x + t.x * w0, p0.y + t.y * w0],
        ],
        5,
      );
    };
    // The pad the lug stands on, as deep across the bike as the lug, with the bolt's head on its face towards
    // the axle; the arm from the foot to it is further out across the bike (clear of the head), from 30 mm round the axle (its
    // corners 32 mm out: clear of the axle's bore) along the radius.
    return [
      slab(bar(EAR_IN, R_LUG - 8.5, 11, 11), Z(LUG_Z0), Z(LUG_Z1 + 22), 2),
      slab(bar(30, EAR_IN + 4, 12, 9), Z(LUG_Z1 + 2), Z(LUG_Z1 + 22), 2),
    ];
  });
}

/** Braided stainless hose: fine strands crossing over and under, dark between them (repeats round and along). */
let braid: THREE.Texture | null = null;
function braidTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!braid) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#2a2b2e';
    g.fillRect(0, 0, 64, 64);
    // Two sets of bands of strands, crossing at ±45°: each band four bright wires.
    for (const dir of [1, -1])
      for (let k = -2; k < 4; k++)
        for (let w = 0; w < 4; w++) {
          g.strokeStyle = w === 0 || w === 3 ? '#8e9196' : '#d9dbde';
          g.lineWidth = 2.2;
          g.beginPath();
          const o = k * 32 + w * 3.2 + 2;
          if (dir > 0) {
            g.moveTo(o, 0);
            g.lineTo(o + 64, 64);
          } else {
            g.moveTo(o + 64, 0);
            g.lineTo(o, 64);
          }
          g.stroke();
        }
    braid = new THREE.CanvasTexture(c);
    braid.colorSpace = THREE.SRGBColorSpace;
    braid.wrapS = braid.wrapT = THREE.RepeatWrapping;
    braid.anisotropy = 8;
  }
  return braid;
}

/** Both front calipers with their hoses. (Their mounts are the fork feet's ears: fork.ts.) */
export function frontBrakes(k: MaterialKit): THREE.Group {
  const l = side(-1);
  const r = side(1);
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const body = merge([...l.body, ...r.body]);
  body.userData.smooth = true;
  const shell = new THREE.Mesh(body, machined(k, '#c08f3c', 0.24));
  shell.name = 'caliper-body';
  const ghost = k.steel() === k.steel();
  const hoseMat = ghost
    ? k.steel()
    : new THREE.MeshStandardMaterial({ name: 'brake_hose_braid', color: '#ffffff', map: braidTexture(), metalness: 0.85, roughness: 0.38 });
  const hoseGeo = mergeUv([l.hose, r.hose]);
  if (braid) braid.repeat.set(1, 1);
  // The braid's repeat: one tile is 8 mm along the hose and goes four times round.
  scaleUv(hoseGeo, l.hose.parameters.path.getLength() / 8, 4);
  const spring = new THREE.Mesh(merge([...l.steel, ...r.steel]), k.steel());
  g.add(
    shell,
    ...padGroups(k, [...l.pads, ...r.pads]),
    spring,
    new THREE.Mesh(merge([...l.bolts, ...r.bolts]), k.chrome()),
    new THREE.Mesh(merge([...l.ends, ...r.ends]), k.steel()),
    new THREE.Mesh(merge([...l.rubber, ...r.rubber]), rubber(k)),
    hoses(hoseGeo, hoseMat),
    giving(new THREE.Mesh(merge([...l.tops, ...r.tops]), k.steel())),
  );
  return g;
}

/** A braided hose like the calipers' (the line on from the right one's ferrule to the master cylinder). */
export function braidedHose(k: MaterialKit, tube: THREE.TubeGeometry): THREE.Mesh {
  const ghost = k.steel() === k.steel();
  const mat = ghost
    ? k.steel()
    : new THREE.MeshStandardMaterial({ name: 'brake_hose_braid', color: '#ffffff', map: braidTexture(), metalness: 0.85, roughness: 0.38 });
  scaleUv(tube, tube.parameters.path.getLength() / 8, 4);
  const m = new THREE.Mesh(tube, mat);
  m.name = 'brake-line';
  return m;
}

/**
 * Machined, anodised aluminium (the calipers, the disc carriers): bright metal under the dye, a fine milled
 * grain and a hard clear sheen.
 */
function machined(k: MaterialKit, color: string, roughness: number): THREE.Material {
  if (k.steel() === k.steel()) return k.steel(); // the ghost kit
  return withFinish(new THREE.MeshPhysicalMaterial({ color, metalness: 0.95, roughness, clearcoat: 0.9, clearcoatRoughness: 0.1 }), FINISHES.ground);
}

/**
 * The discs' steel, drawn round the axle on their faces (their uv are mm from it): ground with fine circular
 * marks, the track the pads wipe a little darker and glossier with a faint straw-and-blue heat tint, the
 * highlights stretched round the disc as on a real ground rotor.
 */
let discMaps: { color: THREE.Texture; rough: THREE.Texture; aniso: THREE.Texture } | null = null;
function discSteel(k: MaterialKit): THREE.Material {
  if (k.steel() === k.steel()) return k.steel();
  if (!discMaps && typeof document !== 'undefined') {
    const N = 1024;
    const D = 2 * R_OUT + 4;
    const canvas = () => {
      const c = document.createElement('canvas');
      c.width = c.height = N;
      const g = c.getContext('2d')!;
      return { c, g, img: g.createImageData(N, N) };
    };
    const col = canvas();
    const rough = canvas();
    const an = canvas();
    // Seeded ring noise: one value per 0.25 mm of radius (the grinding marks).
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const rings = Float32Array.from({ length: Math.ceil(R_OUT * 4) + 8 }, rand);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = ((i + 0.5) / N - 0.5) * D;
        const y = (0.5 - (j + 0.5) / N) * D;
        const r = Math.hypot(x, y);
        const o = 4 * (j * N + i);
        const n = rings[Math.min(rings.length - 1, Math.floor(r * 4))] - 0.5;
        const track = THREE.MathUtils.smoothstep(r, R_ROTOR + 5, R_ROTOR + 9) * (1 - THREE.MathUtils.smoothstep(r, R_OUT - 4, R_OUT - 1.5));
        // Heat: straw at the track's middle fading to a faint blue towards its edges.
        const heat = track * Math.exp(-(((r - 146) / 9) ** 2));
        const blue = track * Math.exp(-(((r - 131) / 5) ** 2)) * 0.6;
        const v = 178 - 20 * track + 14 * n;
        col.img.data.set([v + 10 * heat - 6 * blue, v + 4 * heat - 2 * blue, v - 14 * heat + 10 * blue, 255], o);
        const ro = 0.44 - 0.24 * track + 0.07 * n;
        rough.img.data.set([0, Math.round(255 * ro), 0, 255], o);
        // Anisotropy along the circle: (−y, x)/r in the faces' tangent space, stronger on the ground track.
        const dx = r > 0 ? -y / r : 1;
        const dy = r > 0 ? x / r : 0;
        an.img.data.set([Math.round(127.5 + 127.5 * dx), Math.round(127.5 + 127.5 * dy), Math.round(255 * (0.45 + 0.55 * track)), 255], o);
      }
    const tex = (c: ReturnType<typeof canvas>, srgb: boolean) => {
      c.g.putImageData(c.img, 0, 0);
      const t = new THREE.CanvasTexture(c.c);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.repeat.set(1 / D, 1 / D);
      t.offset.set(0.5, 0.5);
      t.anisotropy = 8;
      return t;
    };
    discMaps = { color: tex(col, true), rough: tex(rough, false), aniso: tex(an, false) };
  }
  const m = new THREE.MeshPhysicalMaterial({
    name: 'brake_disc',
    color: '#ffffff',
    metalness: 1,
    roughness: 1,
    anisotropy: 0.75,
    ...(discMaps ? { map: discMaps.color, roughnessMap: discMaps.rough, anisotropyMap: discMaps.aniso } : { color: '#b4b8bd', roughness: 0.3 }),
  });
  return withFinish(m, FINISHES.ground);
}

/** Merges geometries keeping their uv (the hoses' braid). */
function mergeUv(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

function scaleUv(g: THREE.BufferGeometry, su: number, sv: number): void {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

/**
 * The hoses, ready to give with the fork: each point keeps its place and a share w of the way along them up
 * the legs, 0 up to 300 mm (with the caliper) to 1 from 560 mm (at the master cylinder), smooth between.
 */
function hoses(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = giving(new THREE.Mesh(geo, mat));
  m.name = 'brake-hoses';
  return m;
}

/** Marks a mesh whose points stay put the higher they are up the legs as the fork moves (see setHoseTravel). */
function giving(m: THREE.Mesh): THREE.Mesh {
  m.userData.gives = true;
  return m;
}

/**
 * The points of a giving geometry at rest and each one's share w. Taken when the fork first moves, not when the
 * part is built: the scene stores each vertex once (weld), which numbers them anew.
 */
const resting = new WeakMap<THREE.BufferGeometry, { base: Float32Array; w: Float32Array }>();
function restOf(geo: THREE.BufferGeometry): { base: Float32Array; w: Float32Array } {
  let rest = resting.get(geo);
  if (rest) return rest;
  const p = geo.attributes.position;
  const inv = LEG.clone().invert();
  const v = new THREE.Vector3();
  const w = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) w[i] = THREE.MathUtils.smoothstep(v.fromBufferAttribute(p, i).applyMatrix4(inv).y, 300, 560);
  rest = { base: Float32Array.from(p.array as ArrayLike<number>), w };
  resting.set(geo, rest);
  return rest;
}

/**
 * The calipers ride up with the wheel as the fork is pushed in by `travel` mm, but the hoses' upper ends (and
 * their ferrules) stay at the master cylinder: their points move back down the legs by travel × w (the run behind each leg takes
 * up the travel), instead of the whole hose rising into the clip-ons.
 */
export function setHoseTravel(obj: THREE.Object3D, travel: number): void {
  const a = new THREE.Vector3().setFromMatrixColumn(LEG, 1); // up the legs
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.gives) return;
    const { base, w } = restOf(m.geometry);
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = travel * w[i];
      p.setXYZ(i, base[3 * i] - a.x * d, base[3 * i + 1] - a.y * d, base[3 * i + 2] - a.z * d);
    }
    p.needsUpdate = true;
    m.geometry.computeBoundingSphere();
  });
}

/** The front hub between the spokes and the disc flanges (wheel frame, on the axle), with the discs on it. */
export function frontHub(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const barrel = new THREE.CylinderGeometry(36, 36, 2 * (DISC_Z - 8), 40).rotateX(Math.PI / 2);
  // The flanges the carriers bolt to, either side.
  const flanges = [-1, 1].map((e) => new THREE.CylinderGeometry(58, 58, 4, 48).rotateX(Math.PI / 2).translate(0, 0, e * (DISC_Z - 8)));
  g.add(new THREE.Mesh(merge([barrel, ...flanges]), aluminium(k)), frontDiscs(k));
  return g;
}

/**
 * The two floating discs (wheel frame, on the axle, mm): the cross-drilled steel rings, the black anodised
 * carriers with six spokes bolted to the hub's flanges, and the gold bobbins that join them.
 */
function frontDiscs(k: MaterialKit): THREE.Group {
  const O = new THREE.Vector2(0, 0);
  // Circles drawn point by point, finely (the drilled holes keep the extrusion's coarser curve segments).
  const circle = (r: number, n = 240, cw = false) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((cw ? -i : i) / n) * Math.PI * 2;
      return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
    });
  const ring = new THREE.Shape(circle(R_OUT));
  ring.holes.push(new THREE.Path(circle(R_ROTOR, 240, true)));
  for (const [r, a] of ROTOR.holes) {
    const h = new THREE.Path();
    h.absarc(r * Math.cos(a), r * Math.sin(a), ROTOR.hole, 0, Math.PI * 2, true);
    ring.holes.push(h);
  }
  const carrier = new THREE.Shape(circle(R_CARRIER));
  carrier.holes.push(new THREE.Path(circle(CARRIER.bore, 96, true)));
  // Six windows between the spokes.
  for (let i = 0; i < CARRIER.windows; i++) {
    const a = ((i + 0.5) / CARRIER.windows) * Math.PI * 2;
    const w = bean(CARRIER.winIn, CARRIER.winOut, a - CARRIER.winHalf, a + CARRIER.winHalf, O, 16);
    carrier.holes.push(new THREE.Path(w.getPoints().reverse()));
  }
  const rotors: THREE.BufferGeometry[] = [];
  const carriers: THREE.BufferGeometry[] = [];
  const bobbins: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z = e * DISC_Z;
    rotors.push(extrudeCentered(ring, 2 * DISC_HALF, { bevel: 0.4, curveSegments: 10 }).translate(0, 0, z));
    // The carrier sits 3 mm in from the ring, on the hub's flange.
    carriers.push(extrudeCentered(carrier, CARRIER.t, { bevel: 0.6, curveSegments: 16 }).translate(0, 0, z - e * 3.5));
    for (let i = 0; i < BOBBINS; i++) {
      const a = (i / BOBBINS) * Math.PI * 2;
      const x = R_BOBBIN * Math.cos(a);
      const y = R_BOBBIN * Math.sin(a);
      bobbins.push(new THREE.CylinderGeometry(4.5, 4.5, 2 * BOBBIN_HALF + 2, 20).rotateX(Math.PI / 2).translate(x, y, z - e * 1.5));
      for (const f of [-1, 1]) {
        const zf = f > 0 ? z + e * (BOBBIN_HALF - 0.75) : z - e * (BOBBIN_HALF + 2.25);
        bobbins.push(new THREE.CylinderGeometry(6.5, 6.8, 1.5, 24).rotateX(Math.PI / 2).translate(x, y, zf));
      }
    }
    // Six bolts through the carrier into the flange.
    for (let i = 0; i < CARRIER.bolts; i++) {
      const a = (i / CARRIER.bolts) * Math.PI * 2;
      bolts.push(place(flangeHex(8, 4.5), new THREE.Vector3(CARRIER.boltR * Math.cos(a), CARRIER.boltR * Math.sin(a), z - e * 1), new THREE.Vector3(0, 0, e)));
    }
  }
  const g = new THREE.Group();
  g.name = 'front-discs';
  g.add(
    new THREE.Mesh(mergeUv(rotors), discSteel(k)),
    new THREE.Mesh(merge(carriers), machined(k, '#1d1e22', 0.32)),
    new THREE.Mesh(merge(bobbins), machined(k, '#c9961e', 0.22)),
    new THREE.Mesh(merge(bolts), k.darkSteel()),
  );
  return g;
}
