/**
 * Inside the V4 engine (the model's engine is an empty shell): counter-rotating crankshaft with two crank pins
 * 70° apart, four pistons and con rods, the cylinder liners, and the heads with their camshafts, valves,
 * springs and spark plugs. Built in mm in the crank frame (origin on the crank axis, z across the bike) and
 * shown at the scale S.
 *
 * The banks are 90° apart; the front bank leans 42° above the horizontal, the rear one 132°. Two rods share
 * each crank pin, side by side, so the front and rear cylinders of a pair sit 20 mm apart across the bike.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { revolve } from '../../three/geom';
import { S } from './params';

const deg = Math.PI / 180;
/** Crank radius (stroke 53.5 mm), con rod length, piston pin to crown, bore radius. */
export const CRANK_R = 26.75;
export const ROD = 95;
/** The con rod's shape (its stress analysis, stressParts.ts, meshes the same): the eyes are rings of radius R and half section a (in the plane) × c (across), the shank goes from half width w0 at y0 to w1 at y1, `depth` thick. */
export const ROD_SHAPE = { big: { R: 24.8, a: 5.5, c: 8.8 }, small: { R: 12.5, a: 3.6, c: 8.64 }, shank: { w0: 9, y0: 24, w1: 6, y1: ROD - 9, depth: 18 } };
export const COMP = 24;
export const BORE_R = 40.5;
/** From the crank axis to the face of the head, and to the face of the valves. */
export const DECK = 148;
const VALVE_A = 150;
/** Valve layout: face off the bore axis, stem tilt, stem length, cam base radius and lift. */
const VALVE_B = 18;
const VALVE_TILT = 12 * deg;
export const VALVE_L = 68;
const CAM_RB = 14;
const CAM_LIFT = 10;
/** Half the opening of a cam lobe, in cam degrees (260° of crank). */
const CAM_HALF = 65 * deg;
const SPRING_SEAT = 30;
const SPRING_TOP = 58;

type Bank = 'F' | 'R';
const BANK_ANGLE: Record<Bank, number> = { F: 42 * deg, R: 132 * deg };
/** The crank pins: angle in the crank and position across the bike. */
export const PINS = { A: { phi: 42 * deg, z: -50 }, B: { phi: 112 * deg, z: 50 } };

interface Cyl {
  bank: Bank;
  pin: keyof typeof PINS;
  z: number;
  /** Crank angle of its firing top dead centre (firing order 1-2-3-4 at 0°, 90°, 290°, 380°: "twin pulse"). */
  fire: number;
}
export const CYLS: Cyl[] = [
  { bank: 'F', pin: 'A', z: -60, fire: 0 },
  { bank: 'R', pin: 'A', z: -40, fire: 90 * deg },
  { bank: 'F', pin: 'B', z: 40, fire: 290 * deg },
  { bank: 'R', pin: 'B', z: 60, fire: 380 * deg },
];

/** Crank angle (degrees, 0–720) since the cylinder's firing top dead centre. */
export const cycleDeg = (theta: number, fire: number): number => ((((theta - fire) / deg) % 720) + 720) % 720;

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** Up the bore of a bank. */
export const boreAxis = (b: Bank): THREE.Vector3 => V(Math.cos(BANK_ANGLE[b]), Math.sin(BANK_ANGLE[b]), 0);
/** Across the bore, towards the middle of the V (the intake side). */
const inward = (b: Bank): THREE.Vector3 => {
  const a = BANK_ANGLE[b] + (b === 'F' ? 90 : -90) * deg;
  return V(Math.cos(a), Math.sin(a), 0);
};
export type Kind = 'I' | 'E';
/** Valve axis (from the face out to the tappet) and the middle of its face. */
export const valveAxis = (b: Bank, k: Kind): THREE.Vector3 =>
  boreAxis(b).multiplyScalar(Math.cos(VALVE_TILT)).addScaledVector(inward(b), (k === 'I' ? 1 : -1) * Math.sin(VALVE_TILT));
export const valveFace = (b: Bank, k: Kind): THREE.Vector3 => boreAxis(b).multiplyScalar(VALVE_A).addScaledVector(inward(b), k === 'I' ? VALVE_B : -VALVE_B);
const camCentre = (b: Bank, k: Kind): THREE.Vector3 => valveFace(b, k).addScaledVector(valveAxis(b, k), VALVE_L + 4 + CAM_RB);
/** Crank angle of full lift: exhaust 110° before the overlap TDC, intake 110° after it. */
const peak = (c: Cyl, k: Kind): number => c.fire + (k === 'E' ? 250 : 470) * deg;

const wrapPi = (a: number): number => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
/** Cam profile: lift (0…1) at an angle from the lobe tip, in cam degrees. */
const profile = (d: number): number => (Math.abs(d) < CAM_HALF ? Math.cos((d / CAM_HALF) * (Math.PI / 2)) ** 2 : 0);
/** Valve lift (mm) at crank angle θ: the camshaft turns at half the crank speed. */
export const valveLift = (c: Cyl, k: Kind, theta: number): number => CAM_LIFT * profile(wrapPi((theta - peak(c, k)) / 2));

/** Piston pin distance from the crank axis along the bore, at crank angle θ. */
export function pinDistance(c: Cyl, theta: number): number {
  const psi = theta + PINS[c.pin].phi - BANK_ANGLE[c.bank];
  return CRANK_R * Math.cos(psi) + Math.sqrt(ROD * ROD - (CRANK_R * Math.sin(psi)) ** 2);
}

// ------------------------------------------------------------------ geometry helpers

const zCyl = (r: number, z0: number, z1: number, x = 0, y = 0, seg = 32): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
/** A solid of revolution about +y (profile [r, y]). */
const yRev = (pts: [number, number][], seg = 32): THREE.BufferGeometry => revolve(pts, seg).rotateX(-Math.PI / 2);
/** Puts a geometry built along +y onto the direction `dir` at `at`. */
const along = (g: THREE.BufferGeometry, dir: THREE.Vector3, at: THREE.Vector3): THREE.BufferGeometry =>
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())).translate(at.x, at.y, at.z);
/** A named child, looked up once (the drives run every frame). */
const lookups = new WeakMap<THREE.Object3D, Map<string, THREE.Object3D | undefined>>();
function byName(obj: THREE.Object3D, name: string): THREE.Object3D | undefined {
  let cache = lookups.get(obj);
  if (!cache) lookups.set(obj, (cache = new Map()));
  if (!cache.has(name)) cache.set(name, obj.getObjectByName(name));
  return cache.get(name);
}
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name = ''): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.name = name;
  return o;
};
const scaledGroup = (...children: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(...children);
  return g;
};

/** Spur gear outline (simple trapezoid teeth). */
function gearShape(z: number, r: number, depth: number): THREE.Shape {
  const s = new THREE.Shape();
  const step = (2 * Math.PI) / z;
  for (let i = 0; i < z; i++) {
    const a = i * step;
    const pts: [number, number][] = [
      [r - depth, a],
      [r, a + step * 0.2],
      [r, a + step * 0.45],
      [r - depth, a + step * 0.65],
    ];
    pts.forEach(([rr, aa], j) => (i === 0 && j === 0 ? s.moveTo(rr * Math.cos(aa), rr * Math.sin(aa)) : s.lineTo(rr * Math.cos(aa), rr * Math.sin(aa))));
  }
  s.closePath();
  return s;
}
export const gear = (z: number, r: number, depth: number, z0: number, z1: number, bore = 0): THREE.BufferGeometry => {
  const s = gearShape(z, r, depth);
  if (bore) s.holes.push(new THREE.Path().absarc(0, 0, bore, 0, Math.PI * 2, true));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, z0);
};

// ------------------------------------------------------------------ crankshaft

/** The crankshaft's journals and webs (mm), for its stress analysis: radii, the counterweight's arc (half angle), the webs and pins either side of a throw's middle, the ends of the main journals. */
export const CRANK_SHAPE = { main: 21, pin: 19, lobe: 27, cw: 52, cwHalf: 68 * deg, web: [21, 31], journals: [[-118, -81], [-19, 19]] } as const;

/**
 * Crank web: a lobe round the pin and a counterweight opposite it. The counterweight turns just under the
 * pistons' skirts at the bottom of their stroke (54.25 mm out) and the liners' ends; its bevel stays within
 * z0…z1, clear of the rods beside it and the idler gear beyond the right-hand web.
 */
function web(phi: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const cw = CRANK_SHAPE.cw;
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = phi + 112 * deg + (i / n) * 136 * deg;
    if (i === 0) s.moveTo(cw * Math.cos(a), cw * Math.sin(a));
    else s.lineTo(cw * Math.cos(a), cw * Math.sin(a));
  }
  const px = CRANK_R * Math.cos(phi);
  const py = CRANK_R * Math.sin(phi);
  for (let i = 0; i <= n; i++) {
    const a = phi - 90 * deg + (i / n) * 180 * deg;
    s.lineTo(px + 27 * Math.cos(a), py + 27 * Math.sin(a));
  }
  s.closePath();
  const b = 1.2;
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, z0 + b);
}

export function crankshaft(k: MaterialKit): THREE.Group {
  const forged = k.steel();
  const ground = k.bearingSteel();
  const geos: THREE.BufferGeometry[] = [];
  const pins: THREE.BufferGeometry[] = [];
  for (const p of Object.values(PINS)) {
    pins.push(zCyl(19, p.z - 20, p.z + 20, CRANK_R * Math.cos(p.phi), CRANK_R * Math.sin(p.phi)));
    geos.push(web(p.phi, p.z - 31, p.z - 21), web(p.phi, p.z + 21, p.z + 31));
  }
  // Main journals (left end, middle, right end, which also carries the primary gear).
  const journals = [zCyl(21, -118, -81), zCyl(21, -19, 19), zCyl(21, 81, 90)];
  return scaledGroup(
    mesh(mergeList(geos), forged),
    mesh(mergeList([...pins, ...journals]), ground),
    // Primary drive gear on the right end, just outside the webs (to the idler and the clutch): the case is
    // only ≈ 95 mm from the middle there.
    mesh(gear(31, 30, 4, 82, 90, 16), k.darkSteel()),
  );
}

export function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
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

// ------------------------------------------------------------------ pistons and con rods

export function pistons(k: MaterialKit): THREE.Group {
  const alu = k.paint('#c7cbd0', 0.75, 0.32);
  const ring = k.darkSteel();
  const rodMat = k.paint('#8f969e', 0.9, 0.28); // titanium
  const pinMat = k.bearingSteel();
  const out: THREE.Object3D[] = [];
  CYLS.forEach((c, i) => {
    // Piston in its own frame: origin on the pin, +y up the bore.
    const p = new THREE.Group();
    p.name = `piston${i}`;
    const crown = COMP;
    p.add(
      mesh(
        // A low dome falling to its edge, where the tilted valve heads dip into the bore: 2 mm under them as
        // they open round the overlap top dead centre.
        yRev([
          [0, crown],
          [BORE_R - 6, crown - 2],
          [BORE_R - 1, crown - 2.5],
          [BORE_R - 0.5, crown - 12],
          [BORE_R - 0.8, -6],
          [BORE_R - 3, -14],
          [BORE_R - 6, -14],
          [BORE_R - 6, crown - 14],
          [0, crown - 14],
        ]),
        alu,
      ),
      mesh(mergeList([crown - 4, crown - 7.5, crown - 11].map((y) => new THREE.CylinderGeometry(BORE_R - 0.3, BORE_R - 0.3, 1.6, 32, 1, true).translate(0, y, 0))), ring),
      mesh(zCyl(9, -30, 30), pinMat),
    );
    // Valve pockets in the crown (just a darker ring of combustion deposit).
    const dome = (r: number): number => crown - (2 * r) / (BORE_R - 6) + 0.1;
    p.add(mesh(yRev([[BORE_R - 14, dome(BORE_R - 14)], [BORE_R - 9, dome(BORE_R - 9)]]), k.paint('#55504a', 0.3, 0.7)));
    // Con rod in its own frame: origin on the crank pin, +y towards the piston pin; I-beam shank.
    const r = new THREE.Group();
    r.name = `rod${i}`;
    const shank = new THREE.Shape();
    const { big, small, shank: q } = ROD_SHAPE;
    shank.moveTo(-q.w0, q.y0); // from inside the big end, clear of the pin
    shank.lineTo(q.w0, q.y0);
    shank.lineTo(q.w1, q.y1);
    shank.lineTo(-q.w1, q.y1);
    shank.closePath();
    r.add(
      mesh(
        mergeList([
          new THREE.ExtrudeGeometry(shank, { depth: q.depth, bevelEnabled: false }).translate(0, 0, -q.depth / 2),
          // Big end (split cap with its two bolts) and small end; the big end's bore just clear of the pin.
          new THREE.TorusGeometry(big.R, big.a, 10, 32).scale(1, 1, big.c / big.a),
          zCyl(30, -9, 9).scale(1, 0.18, 1).translate(0, -25, 0),
          new THREE.TorusGeometry(small.R, small.a, 8, 24).scale(1, 1, small.c / small.a).translate(0, ROD, 0),
        ]),
        rodMat,
      ),
      mesh(mergeList([-30, 30].map((x) => new THREE.CylinderGeometry(3.5, 3.5, 30, 12).translate(x, -6, 0))), pinMat),
    );
    // Pistons and rods sit at the cylinder's place across the bike.
    p.position.z = c.z;
    r.position.z = c.z;
    out.push(p, r);
  });
  const g = scaledGroup(...out);
  drivePistons(g, 0);
  return g;
}

/** Where con rod i stands with the crank at θ (crank frame, mm): its crank pin, its piston pin, its place across the bike. */
export function rodPlace(i: number, theta: number): { pin: [number, number]; top: [number, number]; z: number } {
  const c = CYLS[i];
  const u = boreAxis(c.bank).multiplyScalar(pinDistance(c, theta));
  const a = theta + PINS[c.pin].phi;
  return { pin: [CRANK_R * Math.cos(a), CRANK_R * Math.sin(a)], top: [u.x, u.y], z: c.z };
}

export function drivePistons(obj: THREE.Object3D, theta: number): void {
  CYLS.forEach((c, i) => {
    const u = boreAxis(c.bank);
    const phi = PINS[c.pin].phi;
    const pin = V(CRANK_R * Math.cos(theta + phi), CRANK_R * Math.sin(theta + phi), 0);
    const top = u.clone().multiplyScalar(pinDistance(c, theta));
    const p = byName(obj, `piston${i}`);
    const r = byName(obj, `rod${i}`);
    if (p) {
      p.position.set(top.x, top.y, c.z);
      p.quaternion.setFromUnitVectors(V(0, 1, 0), u);
    }
    if (r) {
      r.position.set(pin.x, pin.y, c.z);
      r.quaternion.setFromUnitVectors(V(0, 1, 0), top.sub(pin).normalize());
    }
  });
}

// ------------------------------------------------------------------ cylinders

/**
 * The liners end above the big ends of the rods as they swing, also of the rod beside on the same pin, half in
 * under the liner (the pistons' skirts leave them at the bottom of the stroke).
 */
export const LINER_END = 64;

export function cylinders(k: MaterialKit): THREE.Group {
  const liner = k.paint('#a9afb6', 0.9, 0.22); // Nikasil-coated bore: a thin skin, the block round it
  const gasket = k.paint('#6d6a64', 0.8, 0.4);
  const geos: THREE.BufferGeometry[] = [];
  const gaskets: THREE.BufferGeometry[] = [];
  for (const c of CYLS) {
    const u = boreAxis(c.bank);
    const at = V(0, 0, c.z);
    geos.push(
      along(
        yRev([
          [BORE_R, LINER_END],
          [BORE_R + 1, LINER_END],
          [BORE_R + 1, DECK - 6],
          [BORE_R + 7, DECK - 4],
          [BORE_R + 7, DECK],
          [BORE_R, DECK],
          [BORE_R, LINER_END],
        ]),
        u,
        at,
      ),
    );
    gaskets.push(along(new THREE.RingGeometry(BORE_R, BORE_R + 9, 32).rotateX(-Math.PI / 2).translate(0, DECK + 0.3, 0), u, at));
  }
  return scaledGroup(mesh(mergeList(geos), liner), mesh(mergeList(gaskets), gasket));
}

// ------------------------------------------------------------------ heads: camshafts, valves, springs, plugs

const CAMS: { bank: Bank; kind: Kind }[] = [
  { bank: 'F', kind: 'I' },
  { bank: 'F', kind: 'E' },
  { bank: 'R', kind: 'I' },
  { bank: 'R', kind: 'E' },
];
export const VALVE_DZ = 17;

/** Cam lobe pointing along local +x. */
function lobe(z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const n = 48;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI + (i / n) * 2 * Math.PI;
    const r = CAM_RB + CAM_LIFT * profile(a);
    if (i === 0) s.moveTo(r * Math.cos(a), r * Math.sin(a));
    else s.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 1 }).translate(0, 0, z0);
}

/** Valve spring along +y from 0 to `len`. */
function spring(len: number): THREE.BufferGeometry {
  const turns = 6;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= turns * 16; i++) {
    const a = (i / 16) * 2 * Math.PI;
    pts.push(V(11 * Math.cos(a), (i / (turns * 16)) * len, 11 * Math.sin(a)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 16, 1.7, 6, false);
}

/** A round room something turns or slides in: along `dir` from `at`, from t0 to t1, out to radius r (mm). */
export interface Room {
  at: THREE.Vector3;
  dir: THREE.Vector3;
  t0: number;
  t1: number;
  r: number;
}

/**
 * The room the moving parts of the top end take (mm, crank frame): each bore, where the piston slides and the
 * rod swings, with its liner round it; each valve with its spring and tappet, from its head (down by its lift)
 * to the tappet's top; each camshaft with its lobes as they turn, and its drive gear.
 */
export function topEndRooms(): Room[] {
  const rooms: Room[] = [];
  for (const c of CYLS) {
    const u = boreAxis(c.bank);
    const at = V(0, 0, c.z);
    rooms.push({ at, dir: u, t0: 30, t1: DECK - 6, r: BORE_R + 2 }, { at, dir: u, t0: DECK - 6, t1: DECK + 1, r: BORE_R + 10 });
    for (const kind of ['I', 'E'] as Kind[])
      for (const dz of [-VALVE_DZ, VALVE_DZ])
        rooms.push({ at: valveFace(c.bank, kind).setZ(c.z + dz), dir: valveAxis(c.bank, kind), t0: -CAM_LIFT - 1, t1: VALVE_L + 5, r: 16 });
  }
  for (const { bank, kind } of CAMS) {
    const [z0, z1, g0, g1] = bank === 'F' ? [-84, 70, 65.5, 69.5] : [-73, 84, -72.5, -69];
    const centre = camCentre(bank, kind);
    rooms.push({ at: centre.clone().setZ(z0 + 1), dir: V(0, 0, 1), t0: 0, t1: z1 - z0 - 2, r: CAM_RB + CAM_LIFT + 1 });
    rooms.push({ at: centre.clone().setZ(g0), dir: V(0, 0, 1), t0: 0, t1: g1 - g0, r: 27 });
  }
  return rooms;
}

export function valvetrain(k: MaterialKit): THREE.Group {
  const camMat = k.bearingSteel();
  const valveMat = k.steel();
  const springMat = k.paint('#2f3238', 0.7, 0.35);
  const tappetMat = k.chrome();
  const out: THREE.Object3D[] = [];
  const plugMetal: THREE.BufferGeometry[] = [];
  const plugCeramic: THREE.BufferGeometry[] = [];
  for (const { bank, kind } of CAMS) {
    const cam = new THREE.Group();
    cam.name = `cam${bank}${kind}`;
    const centre = camCentre(bank, kind);
    cam.position.copy(centre);
    // Each camshaft and its drive gear stay inside the model's head: the front head is narrow on the right
    // (its wall is about 73 mm out), the rear one on the left of its lobes has more room.
    const [z0, z1, g0, g1] = bank === 'F' ? [-84, 70, 65.5, 69.5] : [-73, 84, -72.5, -69];
    const lobes: THREE.BufferGeometry[] = [zCyl(10, z0, z1, 0, 0, 20)];
    const toValve = valveAxis(bank, kind).negate();
    for (const c of CYLS.filter((q) => q.bank === bank)) {
      // The lobe points at the valve when this valve is at full lift.
      const lambda = Math.atan2(toValve.y, toValve.x) - peak(c, kind) / 2;
      for (const dz of [-VALVE_DZ, VALVE_DZ]) lobes.push(lobe(c.z + dz - 6, c.z + dz + 6).rotateZ(lambda));
    }
    cam.add(mesh(mergeList(lobes), camMat), mesh(gear(28, 26, 3, g0, g1, 8), k.darkSteel()));
    out.push(cam);
  }
  CYLS.forEach((c, i) => {
    for (const kind of ['I', 'E'] as Kind[]) {
      const v = valveAxis(c.bank, kind);
      const face = valveFace(c.bank, kind);
      const head = kind === 'I' ? 15 : 13;
      for (const [j, dz] of [-VALVE_DZ, VALVE_DZ].entries()) {
        const at = face.clone().setZ(c.z + dz);
        const valve = new THREE.Group();
        valve.name = `valve${i}${kind}${j}`;
        valve.add(
          // The valve with its spring retainer, and the tappet bucket the cam presses on.
          mesh(
            mergeList([
              yRev([
                [0, -0.5],
                [head, -0.5],
                [head, 1.5],
                [4.5, 8],
                [3, 12],
                [3, VALVE_L - 6],
                [0, VALVE_L - 6],
              ]),
              yRev([[3, SPRING_TOP - 3], [13, SPRING_TOP], [13, SPRING_TOP + 2], [3, SPRING_TOP + 2]]),
            ]),
            valveMat,
          ),
          mesh(yRev([[0, VALVE_L + 4], [11, VALVE_L + 4], [11, VALVE_L - 6], [9, VALVE_L - 6], [9, VALVE_L + 2], [0, VALVE_L + 2]]), tappetMat),
        );
        valve.position.copy(at);
        valve.quaternion.setFromUnitVectors(V(0, 1, 0), v);
        valve.userData.rest = at.clone();
        const sp = mesh(spring(SPRING_TOP - SPRING_SEAT), springMat, `spring${i}${kind}${j}`);
        sp.position.copy(at.clone().addScaledVector(v, SPRING_SEAT));
        sp.quaternion.copy(valve.quaternion);
        out.push(valve, sp);
      }
    }
    // Spark plug in the middle of the chamber, along the bore.
    const u = boreAxis(c.bank);
    plugMetal.push(
      along(
        mergeList([
          yRev([[0, VALVE_A - 2], [6, VALVE_A - 2], [7, VALVE_A + 23], [0, VALVE_A + 23]], 16),
          new THREE.CylinderGeometry(9, 9, 10, 6).translate(0, VALVE_A + 28, 0),
        ]),
        u,
        V(0, 0, c.z),
      ),
    );
    plugCeramic.push(along(yRev([[0, VALVE_A + 33], [5.5, VALVE_A + 33], [5.5, VALVE_A + 92], [3, VALVE_A + 96], [0, VALVE_A + 96]], 16), u, V(0, 0, c.z)));
  });
  out.push(mesh(mergeList(plugMetal), k.steel()), mesh(mergeList(plugCeramic), k.paint('#efece4', 0, 0.3)));
  const g = scaledGroup(...out);
  driveValvetrain(g, 0);
  return g;
}

export function driveValvetrain(obj: THREE.Object3D, theta: number): void {
  for (const { bank, kind } of CAMS) {
    const cam = byName(obj, `cam${bank}${kind}`);
    if (cam) cam.rotation.z = theta / 2;
  }
  CYLS.forEach((c, i) => {
    for (const kind of ['I', 'E'] as Kind[]) {
      const lift = valveLift(c, kind, theta);
      const v = valveAxis(c.bank, kind);
      for (const j of [0, 1]) {
        const valve = byName(obj, `valve${i}${kind}${j}`);
        if (valve) valve.position.copy(valve.userData.rest as THREE.Vector3).addScaledVector(v, -lift);
        const sp = byName(obj, `spring${i}${kind}${j}`);
        if (sp) sp.scale.y = (SPRING_TOP - SPRING_SEAT - lift) / (SPRING_TOP - SPRING_SEAT);
      }
    }
  });
}
