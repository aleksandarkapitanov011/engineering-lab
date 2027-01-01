/**
 * The bike's wiring: the battery and the fuse box on a tray under the seat, the engine computer on the right and
 * the regulator on the left (each on a plate bolted to a leg of the frame), a small box in the nose, the two looms
 * between them and the cables that leave them for the coils, injectors, fans, sensors, lights, dash and switches.
 * Orange carries power, blue signals, black the return. All in mm in the bike's frame; the ways the cables take are
 * in harnessRoutes.ts. (The crank and gear sensors' own short leads, on the frame, are in wiring.ts.)
 *
 * Four leads bend: those of the two switch blocks, which turn with the bars, and those of the two wheel speed
 * sensors, which ride on the fork's foot and on the swingarm. See setHarness.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { STARTER_STUD } from './electrics';
import { STEER_AT, STEER_DIR } from './fork';
import { ABS_R_AT, BRANCHES, CLAMPS, LEADS, LOOMS, SINGLES, STARTER_LEAD } from './harnessRoutes';
import { S } from './params';
import { between, hexAt, mergeAll } from './rearBrake';
import { PIVOT } from './swingarm';

type Colour = 'orange' | 'blue' | 'black';
type Bin = Colour | 'power' | 'box' | 'tie' | 'brass' | 'boot' | 'shell' | 'steel' | 'label';
type LeadId = keyof typeof LEADS;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const vec = (p: readonly number[]): THREE.Vector3 => V(p[0], p[1], p[2]);
const Y = V(0, 1, 0);

/** Radius of a cable in a loom (mm). */
const R = 1.9;
/** What each cable that leaves a loom is, and whether its end is a moulded plug or a brass screw connector. */
const CABLES: Record<string, { colour: Colour; plug: 'boot' | 'brass' }> = {
  coilF1: { colour: 'orange', plug: 'boot' },
  coilF2: { colour: 'orange', plug: 'boot' },
  coilR1: { colour: 'orange', plug: 'boot' },
  coilR2: { colour: 'orange', plug: 'boot' },
  injF1: { colour: 'blue', plug: 'boot' },
  injF2: { colour: 'blue', plug: 'boot' },
  injR1: { colour: 'blue', plug: 'boot' },
  injR2: { colour: 'blue', plug: 'boot' },
  temp: { colour: 'blue', plug: 'boot' },
  gear: { colour: 'black', plug: 'boot' },
  fan: { colour: 'orange', plug: 'brass' },
  tail1: { colour: 'blue', plug: 'brass' },
  tail2: { colour: 'blue', plug: 'brass' },
};
/** What runs the whole length of either loom. */
const THROUGH: Colour[] = ['orange', 'black', 'blue', 'blue'];
const LEAD_COLOUR: Record<LeadId, Colour> = { switchR: 'blue', switchL: 'blue', absF: 'black', absR: 'black' };

/** Places in a round bundle, in cable radii: one in the middle, six round it, then the next ring. */
const SLOTS: [number, number][] = [[0, 0]];
for (const [d, a0] of [[2.08, 0], [3.62, Math.PI / 6]] as const) for (let i = 0; i < 6; i++) SLOTS.push([d * Math.cos(a0 + (i * Math.PI) / 3), d * Math.sin(a0 + (i * Math.PI) / 3)]);
/** The radius of a bundle of n cables. */
const bundle = (n: number): number => R * (n > 7 ? 4.65 : 3.1);

/* ------------------------------------------------------------------ shapes */

/** A cable: a tube along the points, its ends closed (a section shows it solid). */
function cable(pts: THREE.Vector3[], r: number, seg = 7, step = 8): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const n = Math.max(6, Math.round(c.getLength() / step));
  const g = new THREE.TubeGeometry(c, n, r, seg);
  const p = Array.from(g.attributes.position.array);
  const nor = Array.from(g.attributes.normal.array);
  const uv = Array.from(g.attributes.uv.array);
  const idx = Array.from(g.index!.array);
  for (const e of [0, 1]) {
    const at = c.getPointAt(e);
    const t = c.getTangentAt(e).multiplyScalar(e ? 1 : -1);
    const mid = p.length / 3;
    p.push(at.x, at.y, at.z);
    nor.push(t.x, t.y, t.z);
    uv.push(0, 0);
    const ring = e * n * (seg + 1);
    for (let i = 0; i <= seg; i++) {
      p.push(p[3 * (ring + i)], p[3 * (ring + i) + 1], p[3 * (ring + i) + 2]);
      nor.push(t.x, t.y, t.z);
      uv.push(0, 0);
    }
    for (let i = 1; i <= seg; i++) idx.push(mid, mid + (e ? i : i + 1), mid + (e ? i + 1 : i));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

/** A box with rounded upright edges, x × y × z, its middle at c. */
function box(c: THREE.Vector3, size: [number, number, number], r = 4): THREE.BufferGeometry {
  const a = size[0] / 2 - 1;
  const b = size[1] / 2 - 1;
  const s = new THREE.Shape();
  s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  return new THREE.ExtrudeGeometry(s, { depth: size[2] - 2, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 2, curveSegments: 4 }).translate(c.x, c.y, c.z - size[2] / 2 + 1);
}
/** A plain block x × y × z, its middle at (cx, cy, cz). */
const block = (x: number, y: number, z: number, cx: number, cy: number, cz: number): THREE.BufferGeometry => new THREE.BoxGeometry(x, y, z).translate(cx, cy, cz);

/** A loom's middle line, with a frame along it that does not twist. */
class Loom {
  readonly length: number;
  private readonly frames: { p: THREE.Vector3; t: THREE.Vector3; n: THREE.Vector3; b: THREE.Vector3 }[] = [];
  constructor(points: readonly (readonly number[])[]) {
    const curve = new THREE.CatmullRomCurve3(points.map(vec), false, 'centripetal');
    this.length = curve.getLength();
    const n = Math.round(this.length / 6);
    const f = curve.computeFrenetFrames(n, false);
    for (let i = 0; i <= n; i++) this.frames.push({ p: curve.getPointAt(i / n), t: f.tangents[i], n: f.normals[i], b: f.binormals[i] });
  }
  at(u: number): { p: THREE.Vector3; t: THREE.Vector3; n: THREE.Vector3; b: THREE.Vector3 } {
    return this.frames[Math.round(THREE.MathUtils.clamp(u, 0, 1) * (this.frames.length - 1))];
  }
  /** The cable in slot k from u0 to u1. */
  run(u0: number, u1: number, k: number): THREE.Vector3[] {
    const n = Math.max(1, Math.round((Math.abs(u1 - u0) * this.length) / 16));
    return Array.from({ length: n + 1 }, (_, i) => {
      const f = this.at(u0 + ((u1 - u0) * i) / n);
      return f.p.clone().addScaledVector(f.n, SLOTS[k][0] * R).addScaledVector(f.b, SLOTS[k][1] * R);
    });
  }
}

/* ------------------------------------------------------------------ the wiring */

export function harness(k: MaterialKit): THREE.Group {
  const make = (): Record<Bin, THREE.BufferGeometry[]> => ({ orange: [], power: [], box: [], blue: [], black: [], tie: [], brass: [], boot: [], shell: [], steel: [], label: [] });
  const still = make();
  /** What bends (setHarness). */
  const flex = make();

  /** A brass screw connector at p, along d out of what it is screwed into, and the cable's rubber boot behind it. */
  const brass = (to: Record<Bin, THREE.BufferGeometry[]>, p: THREE.Vector3, dir: THREE.Vector3, r: number): void => {
    const d = dir.clone().normalize();
    const at = (s: number): THREE.Vector3 => p.clone().addScaledVector(d, s);
    to.brass.push(hexAt(r + 2.4, 3.5, at(1.7), d), between(r + 1.5, at(0), at(8), 16));
    const m = at(11.4);
    to.boot.push(new THREE.CylinderGeometry(r + 0.2, r + 1.4, 7, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d)).translate(m.x, m.y, m.z));
  };
  /** A moulded plug: just the boot. */
  const moulded = (to: Record<Bin, THREE.BufferGeometry[]>, p: THREE.Vector3, dir: THREE.Vector3, r: number): void => {
    const d = dir.clone().normalize();
    to.boot.push(between(r + 1, p.clone().addScaledVector(d, -1), p.clone().addScaledVector(d, 7), 14));
  };
  const heading = (pts: THREE.Vector3[]): THREE.Vector3 => pts[1].clone().sub(pts[0]);
  /** A band w wide round a cable. */
  const band = (list: THREE.BufferGeometry[], p: THREE.Vector3, t: THREE.Vector3, r: number, w: number): void => {
    list.push(between(r, p.clone().addScaledVector(t, -w / 2), p.clone().addScaledVector(t, w / 2), 16));
  };
  /** The clamps of a cable of radius r(u): a dark band, its foot on the metal and the screw through the foot. */
  const clamps = (to: Record<Bin, THREE.BufferGeometry[]>, id: keyof typeof CLAMPS, tangent: (u: number) => THREE.Vector3, r: (u: number) => number): void => {
    for (const [x, y, z, nx, ny, nz, dist, u] of CLAMPS[id]) {
      const p = V(x, y, z);
      const t = tangent(u).clone().normalize();
      const n = V(nx, ny, nz);
      n.addScaledVector(t, -n.dot(t)).normalize();
      const q = r(u);
      band(to.shell, p, t, q + 1.3, 9);
      const len = Math.max(1, dist - q + 0.4);
      const foot = new THREE.BoxGeometry(6, len, 8).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(n, t), n, t));
      const c = p.clone().addScaledVector(n, q + len / 2);
      to.shell.push(foot.translate(c.x, c.y, c.z));
    }
  };
  const along = (pts: THREE.Vector3[]): ((u: number) => THREE.Vector3) => {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    return (u) => c.getTangentAt(u);
  };

  // The looms and what leaves them. The engine computer is at the end of the rear one and the start of the front one;
  // the cables that run furthest from it lie innermost.
  for (const name of ['rear', 'front'] as const) {
    const loom = new Loom(LOOMS[name]);
    const ecu = name === 'rear' ? 1 : 0;
    const leaving: { id: string; at: number; pts: THREE.Vector3[] }[] = Object.entries(BRANCHES)
      .filter(([, b]) => b.loom === name)
      .map(([id, b]) => ({ id, at: b.at, pts: b.points.map(vec) }));
    if (name === 'rear') leaving.push({ id: 'absR', at: ABS_R_AT, pts: LEADS.absR.map(vec) });
    leaving.sort((a, b) => Math.abs(b.at - ecu) - Math.abs(a.at - ecu));
    THROUGH.forEach((c, i) => still[c].push(cable(loom.run(0, 1, i), R)));
    leaving.forEach(({ id, at, pts }, i) => {
      // Into the bundle a little further on, under a black sleeve.
      const on = Math.sign(ecu - at) * (14 / loom.length);
      const lead = id === 'absR';
      (lead ? flex : still)[lead ? 'black' : CABLES[id].colour].push(cable([...pts.slice(0, -1), ...loom.run(at + on, ecu, THROUGH.length + i)], R));
      if (!lead) (CABLES[id].plug === 'brass' ? brass : moulded)(still, pts[0], heading(pts), R);
      const s = loom.at(at + on / 2);
      band(still.boot, s.p, s.t, bundle(THROUGH.length + i + 1) + 0.6, 18);
    });
    const thick = (u: number): number => bundle(THROUGH.length + leaving.filter((b) => (ecu ? b.at < u : b.at > u)).length);
    for (let s = 34; s < loom.length - 24; s += 48) {
      const f = loom.at(s / loom.length);
      band(still.tie, f.p, f.t, thick(s / loom.length) + 0.6, 3);
    }
    clamps(still, name, (u) => loom.at(u).t, thick);
    brass(still, loom.at(0).p, loom.at(0).t, thick(0.02));
    brass(still, loom.at(1).p, loom.at(1).t.clone().negate(), thick(0.98));
  }

  // The leads that bend.
  for (const [id, points] of Object.entries(LEADS) as [LeadId, (typeof LEADS)[LeadId]][]) {
    const pts = points.map(vec);
    const r = id === 'absR' ? R : 2.1;
    if (id !== 'absR') {
      flex[LEAD_COLOUR[id]].push(cable(pts, r));
      brass(still, pts[pts.length - 1], heading([...pts].reverse()), r);
    }
    (id === 'absF' || id === 'absR' ? moulded : brass)(flex, pts[0], heading(pts), r);
    // None on the front one: the fork's outer tube comes down over all that is near it.
    if (id === 'absR') clamps(flex, id, along(pts), () => r);
  }

  // Cables of their own: from the regulator to the battery, to the starter's terminal, the lights and the dash.
  const lines = { charge: 3.4, starter: 4, lampL: 2, lampR: 2, dash: 2 };
  for (const [id, r] of Object.entries(lines) as [keyof typeof lines, number][]) {
    const pts = SINGLES[id].map(vec);
    still[id === 'charge' || id === 'starter' ? 'power' : 'blue'].push(cable(pts, r, 9));
    brass(still, pts[0], heading(pts), r);
    if (id !== 'starter') brass(still, pts[pts.length - 1], heading([...pts].reverse()), r);
    if (id === 'charge' || id === 'starter') clamps(still, id, along(pts), () => r);
  }
  // The starter's terminal on the crankcase: a stud, the cable's flat lug on it and the nut.
  const stud = V(655, 612, 99.3);
  const end = vec(SINGLES.starter[SINGLES.starter.length - 1]);
  still.brass.push(between(6.5, stud, stud.clone().setZ(103), 20), between(4.4, end, stud.clone().setZ(102.5), 12));
  still.steel.push(hexAt(5, 4, stud.clone().setZ(105), V(0, 0, 1)));
  // From there on in to the motor (electrics.ts): round the back of the rear cylinder block, over the exhaust and
  // down in front of it, to the stud on the starter.
  const inner = [...STARTER_LEAD, STARTER_STUD].map(vec);
  still.power.push(cable(inner, 1.7, 9, 3));
  brass(still, vec(STARTER_STUD), heading([...inner].reverse()), 1.7);
  // Battery to fuse box: a short link.
  const link = [V(341, 812, 18), V(333, 813, 17.6), V(330, 825, 16), V(329, 836, 14.8), V(321, 838, 14)];
  still.orange.push(cable(link, 3, 9));
  // The generator's three phases: out of the engine through insulated posts, to the regulator's back edge.
  ([[808, 540, 574], [818, 526, 558], [830, 512, 542]] as const).forEach(([x, y, y1]) => {
    still.boot.push(between(6.4, V(x, y, -123.6), V(x, y, -131), 18));
    still.steel.push(hexAt(4.2, 3.4, V(x, y, -137.6), V(0, 0, 1)));
    still.brass.push(between(5.2, V(x, y, -131), V(x, y, -136), 18));
    const pts = [V(851, y1, -152), V(836, y1, -152), V(x + 5, y1 - 4, -150), V(x, y1 - 12, -145), V(x, y + 13, -137), V(x, y + 4, -133.6)];
    still.power.push(cable(pts, 3, 9));
    brass(still, V(850.5, y1, -152), V(-1, 0, 0), 3);
  });

  /* Boxes and what holds them. */
  const screws = (list: THREE.BufferGeometry[], c: THREE.Vector3, w: number, h: number, axis: 'y' | 'z', s: number): void => {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const p = axis === 'z' ? V(c.x + i * w, c.y + j * h, c.z) : V(c.x + i * w, c.y, c.z + j * h);
        const d = axis === 'z' ? V(0, 0, s) : V(0, s, 0);
        list.push(between(2.4, p.clone().addScaledVector(d, -1), p.clone().addScaledVector(d, 1.2), 10));
      }
  };
  // The battery on its tray, a rubber strap over it; the tray's arms stand on the tail's rails.
  still.box.push(box(V(392, 804, 0), [104, 40, 74]));
  still.shell.push(block(118, 3, 78, 388, 782.5, 0));
  still.power.push(box(V(392, 827, 0), [104, 8, 74]));
  screws(still.steel, V(392, 831, 0), 46, 31, 'y', 1);
  for (const z of [-1, 1]) {
    still.label.push(block(34, 16, 0.6, 385, 803, z * 37.2));
    still.shell.push(block(16, 3, 54, 425, 782.5, z * 65));
    still.boot.push(between(6, V(425, 776.6, z * 86), V(425, 781.4, z * 86), 16), block(12, 48.6, 1.2, 420, 808.1, z * 37.9));
    still.steel.push(hexAt(4.6, 3, V(425, 785.4, z * 86), Y));
  }
  still.boot.push(block(12, 1.2, 77, 420, 831.9, 0));
  // The fuse box on a shelf behind it: eight blade fuses.
  still.shell.push(box(V(286, 836, 0), [72, 24, 56]), block(3, 41, 36, 330.5, 802.5, -10), block(72, 3, 52, 286, 822.8, 0), block(11, 3, 36, 326.5, 822.8, -10));
  for (let i = 0; i < 4; i++) for (const z of [-14, 14]) still.orange.push(block(8, 3, 14, 262 + i * 16, 849, z));
  // The engine computer, and the regulator with its deep cooling fins.
  still.shell.push(box(V(888, 548, 147), [100, 80, 20]));
  still.box.push(box(V(896, 556, -148), [92, 72, 12]));
  for (let i = -3; i <= 3; i++) still.shell.push(block(74, 3, 4, 884, 548 + i * 9, 158.4));
  still.label.push(block(13, 17, 0.8, 929, 542, 157));
  screws(still.steel, V(888, 548, 157), 44, 34, 'z', 1);
  for (let i = -5; i <= 5; i++) still.box.push(block(2.6, 62, 10, 896 + i * 7.2, 556, -158));
  screws(still.steel, V(896, 556, -154), 41.5, 31, 'z', -1);
  // The plates that hold those two: along the outer face of the frame's leg, which leans out as it rises.
  const lean = Math.atan2(0.32, 0.95);
  for (const s of [-1, 1]) {
    const n = V(0, Math.sin(lean), s * Math.cos(lean));
    const on = (x: number, h: number): THREE.Vector3 => V(x, 538, s * 138.4).addScaledVector(n, h);
    const c = on(958, 1.5);
    still.shell.push(new THREE.BoxGeometry(68, 20, 2.6).rotateX(-s * lean).translate(c.x, c.y, c.z));
    still.steel.push(between(6, on(980, 2.6), on(980, 3.6), 18), hexAt(4.6, 4, on(980, 5.4), n));
  }
  // The box in the nose, on a crossbar between the two sides of the frame's air duct.
  still.shell.push(box(V(1336, 740, 0), [64, 24, 56]), block(14, 3, 118, 1295, 754, 0), block(34, 3, 30, 1318, 753.5, 0));
  for (const z of [-1, 1]) {
    still.shell.push(block(14, 16, 2.6, 1294, 757, z * 59.2));
    still.steel.push(hexAt(4.4, 3.4, V(1294, 760, z * 56.4), V(0, 0, 1)));
  }
  still.label.push(block(0.8, 12, 18, 1368.2, 740, 12));
  // The ignition coils' caps, on the wells of the valve covers.
  for (const [a, z, r0, r1] of [[42, -60, 289.5, 302], [42, 40, 289.5, 302], [132, -40, 274, 286], [132, 60, 274, 286]] as const) {
    const u = V(Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180), 0);
    const at = (r: number): THREE.Vector3 => V(830, 480.5, z).addScaledVector(u, r);
    still.shell.push(between(9, at(r0), at(r1), 20));
  }

  const paint: Record<Bin, () => THREE.Material> = {
    orange: () => k.paint('#e8702a', 0, 0.42),
    // Apart from the rest, so that it stays in sight while the engine is started (starting.ts): the thick cables
    // and the battery's lid; the battery and the regulator with its fins.
    power: () => k.paint('#e8702a', 0, 0.42),
    box: () => k.paint('#26292e', 0.35, 0.5),
    blue: () => k.paint('#4f9fdb', 0, 0.42),
    black: () => k.paint('#17181b', 0, 0.5),
    tie: () => k.paint('#eef0f2', 0, 0.45),
    brass: () => k.paint('#c9973c', 0.85, 0.3),
    boot: () => k.paint('#111214', 0, 0.7),
    shell: () => k.paint('#26292e', 0.35, 0.5),
    steel: () => k.steel(),
    label: () => k.paint('#f2f3f4', 0, 0.6),
  };
  const g = new THREE.Group();
  g.name = 'harness';
  g.scale.setScalar(S);
  for (const bin of Object.keys(paint) as Bin[]) {
    if (!still[bin].length && !flex[bin].length) continue;
    const mat = paint[bin]();
    for (const [list, name] of [[still[bin], 'harness'], [flex[bin], 'harness-flex']] as const) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeAll([...list]), mat);
      m.name = `${name}:${bin}`;
      m.userData.bends = list === flex[bin];
      g.add(m);
    }
  }
  return g;
}

/* ------------------------------------------------------------------ the leads that bend */

/** Where the moving ends are: the bars turned (rad), the fork pushed in (mm), the swingarm turned about its spindle (rad). */
export interface HarnessPose {
  steer: number;
  travel: number;
  arm: number;
}

/**
 * The points of a bending mesh at rest and each one's shares of the motions, from the nearest point of the leads.
 * Taken when they first move, not when the part is built: the scene stores each vertex once (weld), which numbers
 * them anew.
 */
const resting = new WeakMap<THREE.BufferGeometry, { base: Float32Array; share: Float32Array }>();
function restOf(geo: THREE.BufferGeometry): { base: Float32Array; share: Float32Array } {
  let rest = resting.get(geo);
  if (rest) return rest;
  const base = Float32Array.from(geo.attributes.position.array as ArrayLike<number>);
  const share = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 3) {
    let near = Infinity;
    for (const [id, pts] of Object.entries(LEADS))
      for (let j = 0; j + 1 < pts.length; j++) {
        const [a, b] = [pts[j], pts[j + 1]];
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const t = THREE.MathUtils.clamp(((base[i] - a[0]) * d[0] + (base[i + 1] - a[1]) * d[1] + (base[i + 2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1);
        const q = Math.hypot(base[i] - a[0] - d[0] * t, base[i + 1] - a[1] - d[1] * t, base[i + 2] - a[2] - d[2] * t);
        if (q >= near) continue;
        near = q;
        const u = a[3] + (b[3] - a[3]) * t;
        if (id === 'absR') share.set([0, 0, u], i);
        else share.set([u, a[4] + (b[4] - a[4]) * t, 0], i);
      }
  }
  rest = { base, share };
  resting.set(geo, rest);
  return rest;
}

/** A point of the bike frame (mm) moved by its shares [bars, fork, swingarm] of the pose. */
export function bend(p: THREE.Vector3, share: ArrayLike<number>, pose: HarnessPose): THREE.Vector3 {
  if (share[0] && pose.steer) p.sub(STEER_AT).applyAxisAngle(STEER_DIR, share[0] * pose.steer).add(STEER_AT);
  if (share[1] && pose.travel) p.addScaledVector(STEER_DIR, share[1] * pose.travel);
  if (share[2] && pose.arm) {
    const [c, s] = [Math.cos(share[2] * pose.arm), Math.sin(share[2] * pose.arm)];
    const [x, y] = [p.x - PIVOT.x, p.y - PIVOT.y];
    p.set(PIVOT.x + x * c - y * s, PIVOT.y + x * s + y * c, p.z);
  }
  return p;
}

/**
 * Bends the four leads after their moving ends: each point goes along with the end by its share, all the way at the
 * end and not at all where the lead is fixed to the chassis. Only when the pose has changed.
 */
export function setHarness(part: THREE.Object3D | undefined, pose: Partial<HarnessPose>): void {
  if (!part) return;
  const to: HarnessPose = { steer: 0, travel: 0, arm: 0, ...pose };
  const key = `${to.steer} ${to.travel} ${to.arm}`;
  if ((part.userData.bentFor ?? '0 0 0') === key) return;
  part.userData.bentFor = key;
  const v = new THREE.Vector3();
  part.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.bends) return;
    const { base, share } = restOf(m.geometry);
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      bend(v.fromArray(base, 3 * i), [share[3 * i], share[3 * i + 1], share[3 * i + 2]], to);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    p.needsUpdate = true;
    m.geometry.computeBoundingSphere();
  });
}
