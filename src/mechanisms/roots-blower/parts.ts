/**
 * Parts of the engine-driven supercharger. Fixed: the casing, its end plates, the gear cover with the snout, the
 * adapter, the scoop with its throttles and the bolts. Turning: the drive rotor with its timing gear, the input shaft
 * and the pulley; the driven rotor with its gear.
 *
 * Intended contacts: the timing gears on their flanks; the bearings on their seats and in their bores; the seals on
 * the shafts; the pins of the input shaft in the drive gear. The two rotors never touch each other or the casing.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import { cageSpeedRatio, lobeProfile } from '../../core/engineering';
import { gearOutline, type Pt } from '../../core/involute';
import { ballBearing, circlePath, creased, extrudeCentered, hexBolt, merge, revolve, ringProfile, shapeFromPoints, steppedShaft } from '../../three/geom';
import { helicalGear } from '../helical-bevel/geometry';
import { A, BRG_FRONT, BRG_REAR, CASE, COVER, DISPLACEMENT, GEAR, HAT, INPUT, PLATE, PULLEY, ROTOR, SNOUT, X_DRIVE } from './params';
import { scoopSection, scoopShell } from './scoop';

const L = (bg: string, en: string): LText => ({ bg, en });
type V3 = [number, number, number];

const ALU = '#c3c8cd';
const DARK = '#2b3036';
const RED = '#b3141c';

const DEG = Math.PI / 180;
const up = new THREE.Vector3(0, 1, 0);

function meshes(list: [THREE.BufferGeometry[], THREE.Material][]): THREE.Group {
  const g = new THREE.Group();
  for (const [geos, m] of list) if (geos.length) g.add(new THREE.Mesh(merge(geos), m));
  return g;
}

/** Hex bolt head with its washer, seated at `at`, pointing along `dir` (there are fifty of them: 150 triangles each). */
function bolt(size: number, at: V3, dir: V3): THREE.BufferGeometry {
  const h = size * 0.65;
  const r = size * 0.93;
  const t = size * 0.2;
  const cut = size * 0.12;
  const g = merge([
    new THREE.CylinderGeometry(size, size, t, 20).translate(0, t / 2, 0),
    new THREE.CylinderGeometry(r, r, h - cut, 6).translate(0, t + (h - cut) / 2, 0),
    new THREE.CylinderGeometry(r * 0.84, r, cut, 6).translate(0, t + h - cut / 2, 0),
  ].map((c) => creased(c.toNonIndexed(), 25)));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...dir)));
  return g.translate(...at);
}

/** Extrudes a shape in the xy plane from z0 to z1. */
const slab = (s: THREE.Shape, z0: number, z1: number, bevel = 0): THREE.BufferGeometry => extrudeCentered(s, z1 - z0, { bevel, curveSegments: 40 }).translate(0, 0, (z0 + z1) / 2);
const ring = (ri: number, ro: number, z0: number, z1: number, x = 0, c = 0.5, seg = 64): THREE.BufferGeometry => revolve(ringProfile(ri, ro, z0, z1, c), seg).translate(x, 0, 0);

/** The outline round both rotor axes at distance r. */
function stadium(r: number, holes: THREE.Path[] = []): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(X_DRIVE, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-X_DRIVE, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  s.closePath();
  s.holes.push(...holes);
  return s;
}
const onBoth = (r: number): THREE.Path[] => [circlePath(r, X_DRIVE), circlePath(r, -X_DRIVE)];
const stadiumHole = (r: number): THREE.Path => new THREE.Path(stadium(r).getPoints(40).reverse());

/** The two overlapping bores of the chamber. */
function chamber(): THREE.Path {
  const t = Math.acos(-X_DRIVE / CASE.bore);
  const pts: THREE.Vector2[] = [];
  const n = 60;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const a = t - (2 * t * i) / n;
    pts.push(new THREE.Vector2(s * (X_DRIVE + CASE.bore * Math.cos(a)), s * CASE.bore * Math.sin(a)));
  }
  return new THREE.Path(pts);
}

// ------------------------------------------------------------------ Casing

const FINS = [-38, -19, 0, 19, 38];
/** Right half of the outside of the casing, from the foot up to its flat top. */
function caseSide(fins = true): Pt[] {
  const F = CASE.footX;
  const pts: Pt[] = [[F, CASE.foot], [F, CASE.foot + CASE.footT]];
  const at = (r: number, deg: number): Pt => [X_DRIVE + r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];
  let d = -70;
  for (const f of fins ? [...FINS, Infinity] : [Infinity]) {
    for (; d < Math.min(76, f - 3.4); d += 4) pts.push(at(CASE.wall, d));
    if (f === Infinity) break;
    pts.push(at(CASE.wall, f - 2.4), at(CASE.wall + 6, f - 1.5), at(CASE.wall + 6, f + 1.5), at(CASE.wall, f + 2.4));
    d = f + 5;
  }
  pts.push(at(CASE.wall, 76), [64, CASE.top]);
  return pts;
}

function casing({ materials: m }: PartBuildContext): THREE.Object3D {
  const side = caseSide();
  const mirror = (p: Pt[]): Pt[] => p.map(([x, y]) => [-x, y] as Pt).reverse();
  const closed = shapeFromPoints([...side, ...mirror(side)]);
  closed.holes.push(chamber());
  // Between the windows the casing is two separate walls round the rotors.
  const w = CASE.windowX;
  const a = Math.acos((w - X_DRIVE) / CASE.bore);
  const inside: Pt[] = Array.from({ length: 61 }, (_, i) => {
    const t = a - (2 * a * i) / 60;
    return [X_DRIVE + CASE.bore * Math.cos(t), CASE.bore * Math.sin(t)];
  });
  const wall: Pt[] = [...side, [w, CASE.top], ...inside, [w, CASE.foot]];
  const { windowZ: zw, half } = CASE;
  const geos = [
    slab(closed, -half, -zw),
    slab(closed, zw, half),
    slab(shapeFromPoints(wall), -zw, zw),
    slab(shapeFromPoints(mirror(wall)), -zw, zw),
    slab(stadium(CASE.flangeR, [stadiumHole(CASE.wall)]), half - 8, half),
    slab(stadium(CASE.flangeR, [stadiumHole(CASE.wall)]), -half, -half + 8),
  ].map((g) => creased(g, 25));
  return meshes([[geos, m.paint(ALU, 0.8, 0.42)]]);
}

const FLANGE_BOLTS: Pt[] = [
  ...[-72, -36, 0, 36, 72].flatMap((d) => [1, -1].map((s) => [s * (X_DRIVE + 73.5 * Math.cos(d * DEG)), 73.5 * Math.sin(d * DEG)] as Pt)),
];

function frontPlate({ materials: m }: PartBuildContext): THREE.Object3D {
  const z = PLATE.front0;
  const R = CASE.flangeR;
  return meshes([[[
    slab(stadium(R, onBoth(14.6)), z, z + 1),
    slab(stadium(R, onBoth(23.5)), z + 1, z + 7),
    slab(stadium(R, onBoth(22)), z + 7, BRG_FRONT.z0),
    slab(stadium(R, onBoth(BRG_FRONT.D / 2)), BRG_FRONT.z0, PLATE.front1),
  ], m.paint(ALU, 0.8, 0.42)]]);
}

function rearPlate({ materials: m }: PartBuildContext): THREE.Object3D {
  const R = CASE.flangeR;
  const z = PLATE.rear1;
  const geos = [
    slab(stadium(R), PLATE.rear0, BRG_REAR.z0),
    slab(stadium(R, onBoth(BRG_REAR.D / 2)), BRG_REAR.z0, z - 6),
    slab(stadium(R, onBoth(22)), z - 6, z - 1),
    slab(stadium(R, onBoth(13)), z - 1, z),
  ];
  // Round bosses over the blind bearing bores, with ribs between them
  for (const s of [1, -1]) {
    geos.push(revolve([[0, -131], [29, -131], [32, -128], [32, PLATE.rear0]], 64).translate(s * X_DRIVE, 0, 0));
    for (const d of [55, 90, 125, 235, 270, 305]) geos.push(new THREE.BoxGeometry(34, 5, 5).translate(47, 0, -126.8).rotateZ(d * DEG).translate(s * X_DRIVE, 0, 0));
  }
  geos.push(new THREE.BoxGeometry(26, 5, 5).translate(0, 0, -126.8));
  return meshes([[geos, m.paint(ALU, 0.8, 0.42)]]);
}

// ------------------------------------------------------------------ Rotors and gears

function rotor(hand: 1 | -1, color: string) {
  return ({ materials: m }: PartBuildContext): THREE.Object3D => {
    const lobes = helicalGear(lobeProfile(ROTOR, 16), ROTOR.L, (hand * ROTOR.twist) / ROTOR.L, [circlePath(15)], 40);
    const shaft = steppedShaft([
      { z0: -120.4, z1: -107, r: BRG_REAR.d / 2 },
      { z0: -107, z1: -100, r: 12.5 },
      { z0: -100, z1: 100, r: 15 },
      { z0: 100, z1: BRG_FRONT.z0, r: 14 },
      { z0: BRG_FRONT.z0, z1: 146, r: BRG_FRONT.d / 2 },
      { z0: 146, z1: 157, r: 10 },
    ], 0.8);
    return meshes([[[lobes], m.paint(color, 0.55, 0.36)], [[shaft], m.steel()]]);
  };
}

/** The two gears are cut alike; the driven one has a gap where the drive gear has a tooth. */
function timingGear(pins: boolean) {
  return ({ materials: m }: PartBuildContext): THREE.Object3D => {
    const s = shapeFromPoints(gearOutline({ m: GEAR.m, z: GEAR.z, phase: pins ? 0 : Math.PI / GEAR.z, backlash: GEAR.backlash }));
    s.holes.push(circlePath(BRG_FRONT.d / 2));
    if (pins) for (let i = 0; i < INPUT.pins; i++) {
      const a = (2 * Math.PI * i) / INPUT.pins;
      s.holes.push(circlePath(INPUT.pinD / 2, INPUT.pinR * Math.cos(a), INPUT.pinR * Math.sin(a)));
    }
    const z1 = GEAR.z0 + GEAR.b;
    return meshes([
      [[creased(slab(s, GEAR.z0, z1), 30), ring(BRG_FRONT.d / 2, 16.5, BRG_FRONT.z0 + BRG_FRONT.B, GEAR.z0)], m.steel()],
      [[hexBolt(17, 10, { nut: true }).rotateX(Math.PI / 2).translate(0, 0, z1 + 5)], m.darkSteel()],
    ]);
  };
}

const bearing = (b: { d: number; D: number; B: number; n: number; ball: number }) => ({ materials: m }: PartBuildContext): THREE.Object3D =>
  ballBearing(b.d, b.D, b.B, b.n, b.ball, { ring: () => m.bearingSteel(), ball: () => m.chrome() });

const seal = (ri: number, ro: number, w: number) => ({ materials: m }: PartBuildContext): THREE.Object3D =>
  new THREE.Mesh(revolve([[ri, -0.6], [ri + 3, -w / 2], [ro, -w / 2], [ro, w / 2], [ri + 5, w / 2], [ri + 3, 0.8], [ri, 0.4], [ri, -0.6]], 56), m.paint('#25282c', 0, 0.8));

// ------------------------------------------------------------------ Drive

function gearCover({ materials: m }: PartBuildContext): THREE.Object3D {
  const { R, cavityR, flange1, cavity1, wall1 } = COVER;
  const x = X_DRIVE;
  const wall = stadium(R, [circlePath(22, x)]);
  const geos = [
    slab(stadium(CASE.flangeR, [stadiumHole(R)]), PLATE.front1, flange1),
    slab(stadium(R, [stadiumHole(cavityR)]), PLATE.front1, cavity1),
    slab(wall, cavity1, wall1),
    // Snout: a tube over the input shaft with a bearing at each end and a seal at the nose
    revolve([
      [22, wall1], [47, wall1], [41, 186], [36, 204], [34, 232], [36, 238], [36, SNOUT.end - 1.5], [34.5, SNOUT.end], [26, SNOUT.end],
      [26, SNOUT.brgB], [23.5, SNOUT.brgB], [23.5, SNOUT.brgA + 15], [26, SNOUT.brgA + 15], [26, SNOUT.brgA], [22, SNOUT.brgA], [22, wall1],
    ], 72).translate(x, 0, 0),
  ];
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Shape([new THREE.Vector2(33, 0), new THREE.Vector2(56, 0), new THREE.Vector2(56, 3), new THREE.Vector2(35.5, 40), new THREE.Vector2(33, 40)]);
    // (r, z) → a 5 mm web standing on the wall
    const g = new THREE.ExtrudeGeometry(rib, { depth: 5, bevelEnabled: false }).translate(0, 0, -2.5).rotateX(Math.PI / 2).translate(0, 0, wall1);
    geos.push(g.rotateZ((i * 60 + 30) * DEG).translate(x, 0, 0));
  }
  const plug = (at: V3, dir: V3): THREE.BufferGeometry => bolt(14, at, dir);
  // Sight glass of the gear oil on the front wall, filler on top, drain below
  const glass = revolve([[0, wall1 + 3], [9, wall1 + 3], [9, wall1]], 40).translate(-x, -18, 0);
  const bezel = ring(9, 13, wall1, wall1 + 5).translate(-x, -18, 0);
  return meshes([
    [geos.map((g) => creased(g, 32)), m.paint(ALU, 0.8, 0.42)],
    [[plug([-20, R, 150], [0, 1, 0]), plug([-20, -R, 150], [0, -1, 0]), bezel], m.paint('#c9a54e', 0.85, 0.28)],
    [[glass], m.paint('#d08a1c', 0.1, 0.15)],
  ]);
}

function inputShaft({ materials: m }: PartBuildContext): THREE.Object3D {
  const pins = Array.from({ length: INPUT.pins }, (_, i) => {
    const a = (2 * Math.PI * i) / INPUT.pins;
    return revolve([[0, 131], [3.2, 131], [INPUT.pinD / 2 - 0.05, 132], [INPUT.pinD / 2 - 0.05, INPUT.flange0]], 24).translate(INPUT.pinR * Math.cos(a), INPUT.pinR * Math.sin(a), 0);
  });
  return meshes([
    [[steppedShaft([
      { z0: INPUT.flange0, z1: INPUT.flange1, r: INPUT.flangeR },
      { z0: INPUT.flange1, z1: SNOUT.brgA, r: 16 },
      { z0: SNOUT.brgA, z1: PULLEY.z0, r: 12.5 },
      { z0: PULLEY.z0, z1: INPUT.end, r: 11 },
    ], 0.8), ring(12.5, 16, SNOUT.brgA + 15, SNOUT.brgB)], m.steel()],
    [pins, m.darkSteel()],
  ]);
}

function pulley({ materials: m }: PartBuildContext): THREE.Object3D {
  const { R, ribs, pitch, z0, w } = PULLEY;
  const depth = 2.85;
  const first = z0 + (w - ribs * pitch) / 2;
  const web0 = z0 + 6;
  // Outside: a V groove between neighbouring ribs, a low shoulder at both ends
  const rim: Pt[] = [[41, z0], [R + 1.4, z0], [R + 1.4, first - 0.6]];
  for (let i = 0; i < ribs; i++) rim.push([R, first + i * pitch + 0.55], [R - depth, first + (i + 0.5) * pitch - 0.25], [R - depth, first + (i + 0.5) * pitch + 0.25], [R, first + (i + 1) * pitch - 0.55]);
  rim.push([R + 1.4, z0 + w - first + z0 + 0.6], [R + 1.4, z0 + w], [43, z0 + w], [41, z0 + w - 2], [41, z0]);
  const web = new THREE.Shape();
  web.absarc(0, 0, 41.5, 0, 2 * Math.PI, false);
  web.holes.push(circlePath(11));
  for (let i = 0; i < 6; i++) web.holes.push(circlePath(6.5, 31 * Math.cos((i * 60 + 30) * DEG), 31 * Math.sin((i * 60 + 30) * DEG)));
  const heads = Array.from({ length: 6 }, (_, i) => bolt(6, [21 * Math.cos(i * 60 * DEG), 21 * Math.sin(i * 60 * DEG), web0 + 11], [0, 0, 1]));
  return meshes([
    [[creased(revolve(rim, 64), 12), slab(web, web0, web0 + 8, 0.6), ring(11, 26, web0 + 8, web0 + 11), ring(11, 16, web0 + 11, INPUT.end)], m.paint(DARK, 0.75, 0.3)],
    [[...heads, ring(5, 15, INPUT.end, INPUT.end + 3), bolt(12, [0, 0, INPUT.end + 3], [0, 0, 1])], m.steel()],
  ]);
}

// ------------------------------------------------------------------ Inlet

function adapter({ materials: m }: PartBuildContext): THREE.Object3D {
  const frame = (hx: number, hz: number, r: number, y0: number, y1: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-hx + r, -hz);
    s.lineTo(hx - r, -hz).quadraticCurveTo(hx, -hz, hx, -hz + r);
    s.lineTo(hx, hz - r).quadraticCurveTo(hx, hz, hx - r, hz);
    s.lineTo(-hx + r, hz).quadraticCurveTo(-hx, hz, -hx, hz - r);
    s.lineTo(-hx, -hz + r).quadraticCurveTo(-hx, -hz, -hx + r, -hz);
    const { windowX: x, windowZ: z } = CASE;
    s.holes.push(new THREE.Path([new THREE.Vector2(-x, -z), new THREE.Vector2(-x, z), new THREE.Vector2(x, z), new THREE.Vector2(x, -z)]));
    return extrudeCentered(s, y1 - y0, { bevel: 0.8, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, (y0 + y1) / 2, 0);
  };
  const bolts = [-66, -22, 22, 66].flatMap((z) => [1, -1].map((s) => bolt(8, [s * 55.5, CASE.top + 9, z], [0, 1, 0])));
  return meshes([
    [[frame(63, 90, 8, CASE.top, CASE.top + 9), frame(47, 87, 5, CASE.top + 9, HAT.floor)], m.paint(DARK, 0.6, 0.45)],
    [bolts, m.steel()],
  ]);
}

function scoop({ materials: m }: PartBuildContext): THREE.Object3D {
  // The wall across the mouth with the three throttle bores
  const s = shapeFromPoints(scoopSection(HAT.throttleZ, 3));
  for (const x of HAT.throttleX) s.holes.push(circlePath(HAT.throttleR, x, HAT.throttleY));
  const bosses = HAT.throttleX.map((x) => ring(HAT.throttleR, HAT.throttleR + 3, HAT.throttleZ + 5, HAT.throttleZ + 9, x).translate(0, HAT.throttleY, 0));
  return meshes([
    [[scoopShell()], m.paint(RED, 0.35, 0.28)],
    [[slab(s, HAT.throttleZ - 5, HAT.throttleZ + 5), ...bosses], m.paint(ALU, 0.8, 0.42)],
  ]);
}

function throttles({ materials: m }: PartBuildContext): THREE.Object3D {
  const { throttleX, throttleR, open } = HAT;
  const discs = throttleX.map((x) => new THREE.CylinderGeometry(throttleR - 0.25, throttleR - 0.25, 1.6, 64).rotateX(Math.PI / 2 + open).translate(x, 0, 0));
  const spindle = new THREE.CylinderGeometry(4, 4, 226, 24).rotateZ(Math.PI / 2);
  const arm = new THREE.Shape();
  arm.absarc(0, 0, 8, 0, Math.PI, false);
  arm.lineTo(-5, -30);
  arm.absarc(0, -30, 5, Math.PI, 2 * Math.PI, false);
  arm.closePath();
  const lever = extrudeCentered(arm, 4, { bevel: 0.5, curveSegments: 20 }).rotateY(Math.PI / 2).translate(110, 0, 0);
  return meshes([[discs, m.paint('#c9a54e', 0.85, 0.3)], [[spindle, lever], m.steel()]]);
}

const bolts = (z: number, dir: 1 | -1) => ({ materials: m }: PartBuildContext): THREE.Object3D =>
  new THREE.Mesh(merge(FLANGE_BOLTS.map(([x, y]) => bolt(8, [x, y, z], [0, 0, dir]))), m.steel());

const footBolts = ({ materials: m }: PartBuildContext): THREE.Object3D =>
  new THREE.Mesh(merge([-78, -39, 0, 39, 78].flatMap((z) => [1, -1].map((s) => bolt(8, [s * 82, CASE.foot + CASE.footT, z], [0, 1, 0])))), m.steel());

// ------------------------------------------------------------------ The list

type Entry = Omit<PartDef, 'meta' | 'position'> & { position?: V3; name: LText; label: LText; material: LText; func: LText; dims?: PartDef['meta']['dims'] };
const part = ({ name, label, material, func, dims, position, ...p }: Entry): PartDef => ({ position: position ?? [0, 0, 0], ...p, meta: { name, label, material, func, dims: dims ?? [] } });

/** The balls run at the speed of the cage, the outer ring stands still in its bore. */
const rolling = (b: { d: number; D: number; ball: number }): Record<string, number> => ({ outer: 0, balls: cageSpeedRatio(b.ball, (b.d + b.D) / 2) });

/**
 * The turning bodies have their axis towards the back (−z), so that a positive speed is clockwise seen from the
 * pulley. Their parts are drawn in the directions of the world frame and turned round here.
 */
function facingBack(p: PartDef): PartDef {
  if (!p.body) return p;
  const turn = ([x, y, z]: V3): V3 => [-x || 0, y, -z || 0];
  const build = p.spin
    ? p.build // (a bearing looks the same from both ends)
    : (ctx: PartBuildContext): THREE.Object3D => {
        const inner = p.build(ctx);
        inner.rotation.y = Math.PI;
        return new THREE.Group().add(inner);
      };
  return { ...p, build, position: turn(p.position), approach: p.approach && turn(p.approach), explode: { ...p.explode, offset: turn(p.explode.offset) } };
}

const ALLOY = L('Лята алуминиева сплав', 'Cast aluminium alloy');
const STEEL = L('Легирана стомана', 'Alloy steel');
const nb = (v: number, d: number): [string, string] => [v.toFixed(d).replace('.', ','), v.toFixed(d)];
const [vBg, vEn] = nb(DISPLACEMENT, 2);

export function makeParts(): PartDef[] {
  const mid = (b: { B: number; z0: number }): V3 => [0, 0, b.z0 + b.B / 2];
  const list: PartDef[] = [
    part({
      id: 'casing', fixed: true, build: casing, explode: { offset: [0, 0, 0], order: 0 },
      name: L('Корпус с двата отвора за роторите', 'Casing with the two rotor bores'), label: L('Корпус', 'Casing'), material: ALLOY,
      func: L('Обгръща роторите с хлабина под две десети. Въздухът влиза през прозореца отгоре и излиза през прозореца отдолу; ребрата отвеждат топлината.', 'Wraps the rotors with a gap below two tenths of a millimetre. The air comes in through the window on top and leaves through the one below; the fins carry the heat away.'),
      dims: [{ label: L('Отвори', 'Bores'), value: `2 × ø${(2 * CASE.bore).toFixed(1)}` }],
    }),
    part({
      id: 'rearPlate', fixed: true, build: rearPlate, explode: { offset: [0, 0, -190], order: 2 }, approach: [0, 0, -80],
      name: L('Задна плоча', 'Rear end plate'), label: L('Задна плоча', 'Rear plate'), material: ALLOY,
      func: L('Затваря камерата отзад и носи задните лагери на двата ротора.', 'Closes the chamber at the back and carries the rear bearings of both rotors.'),
    }),
    part({
      id: 'frontPlate', fixed: true, build: frontPlate, explode: { offset: [0, 0, 130], order: 2 }, approach: [0, 0, 80],
      name: L('Предна плоча', 'Front end plate'), label: L('Предна плоча', 'Front plate'), material: ALLOY,
      func: L('Отделя камерата с въздуха от маслото на зъбните колела и носи предните лагери.', 'Keeps the air chamber apart from the oil of the gears and carries the front bearings.'),
    }),
    part({
      id: 'gearCover', fixed: true, build: gearCover, explode: { offset: [0, 0, 265], order: 5 }, approach: [0, 0, 110],
      name: L('Капак на зъбните колела с носач', 'Gear cover with the snout'), label: L('Капак с носач', 'Cover and snout'), material: ALLOY,
      func: L('Затваря зъбните колела в масло. Дългият носач изнася шайбата напред, в равнината на ремъка.', 'Closes the gears in oil. The long snout brings the pulley forward into the plane of the belt.'),
    }),
  ];
  for (const s of [1, -1] as const) {
    const drive = s === 1;
    const id = drive ? 'Drive' : 'Driven';
    const body = drive ? 'drive' : 'driven';
    const bg = drive ? 'водещия' : 'водимия';
    const en = drive ? 'drive' : 'driven';
    const side = s * 120;
    list.push(
      part({
        id: `rotor${id}`, body, build: rotor(s, drive ? '#6f8da6' : '#b58a5a'), explode: { offset: [side, 0, 0], order: 1 }, approach: [0, 0, 220],
        name: drive ? L('Водещ ротор с вал', 'Drive rotor with its shaft') : L('Водим ротор с вал', 'Driven rotor with its shaft'), label: drive ? L('Водещ ротор', 'Drive rotor') : L('Водим ротор', 'Driven rotor'),
        material: L('Алуминиева сплав върху стоманен вал', 'Aluminium alloy on a steel shaft'),
        func: L(`Трите усукани гърбици пренасят въздуха по външната стена, отгоре надолу. Двата ротора заедно местят ${vBg} l за оборот.`, `Its three twisted lobes carry the air round the outer wall from top to bottom. The two rotors together move ${vEn} l per turn.`),
        dims: [{ label: L('Гърбици × дължина', 'Lobes × length'), value: `${ROTOR.lobes} × ${ROTOR.L} mm` }, { label: L('Усукване', 'Twist'), value: `${Math.round(ROTOR.twist / DEG)}°` }],
      }),
      part({
        id: `gear${id}`, body, build: timingGear(drive), explode: { offset: [side, 0, 200], order: 4 }, approach: [0, 0, 60],
        name: L(`Синхронизиращо зъбно колело на ${bg} ротор`, `Timing gear of the ${en} rotor`), label: drive ? L('Колело на водещия', 'Drive gear') : L('Колело на водимия', 'Driven gear'), material: L('Цементована стомана', 'Case-hardened steel'),
        func: L('Двете колела са еднакви: роторите се въртят с еднаква скорост в обратни посоки и гърбиците никога не се допират.', 'The two gears are equal: the rotors turn at the same speed in opposite directions and the lobes never touch.'),
        dims: [{ label: L('m × z', 'm × z'), value: `${GEAR.m} × ${GEAR.z}` }, { label: L('Междуосово разстояние', 'Centre distance'), value: `${A} mm` }],
      }),
      part({
        id: `bearingFront${id}`, body, position: mid(BRG_FRONT), build: bearing(BRG_FRONT), spin: rolling(BRG_FRONT), explode: { offset: [side, 0, 75], order: 3 }, approach: [0, 0, 60],
        name: L(`Преден лагер на ${bg} ротор 6205`, `Front bearing of the ${en} rotor 6205`), label: L('Лагер 6205', 'Bearing 6205'), material: L('Лагерна стомана', 'Bearing steel'),
        func: L('Държи ротора на място и по радиус, и по дължина.', 'Holds the rotor both across and along its axis.'),
        dims: [{ label: L('d × D × B', 'd × D × B'), value: `${BRG_FRONT.d} × ${BRG_FRONT.D} × ${BRG_FRONT.B}` }],
      }),
      part({
        id: `bearingRear${id}`, body, position: mid(BRG_REAR), build: bearing(BRG_REAR), spin: rolling(BRG_REAR), explode: { offset: [side, 0, -75], order: 3 }, approach: [0, 0, -60],
        name: L(`Заден лагер на ${bg} ротор 6204`, `Rear bearing of the ${en} rotor 6204`), label: L('Лагер 6204', 'Bearing 6204'), material: L('Лагерна стомана', 'Bearing steel'),
        func: L('Носи задния край на ротора; може да се плъзга в отвора си, когато роторът се удължи от топлината.', 'Carries the rear end of the rotor; it can slide in its bore when the rotor grows with the heat.'),
        dims: [{ label: L('d × D × B', 'd × D × B'), value: `${BRG_REAR.d} × ${BRG_REAR.D} × ${BRG_REAR.B}` }],
      }),
      part({
        id: `sealFront${id}`, fixed: true, position: [s * X_DRIVE, 0, CASE.half + 4], build: seal(14, 23.5, 6), explode: { offset: [side, 0, 45], order: 3 }, approach: [0, 0, 60],
        name: L('Предно уплътнение на вала', 'Front shaft seal'), label: L('Уплътнение', 'Seal'), material: L('Гума FKM', 'FKM rubber'),
        func: L('Не пуска маслото от зъбните колела при въздуха.', 'Keeps the oil of the gears out of the air.'),
      }),
      part({
        id: `sealRear${id}`, fixed: true, position: [s * X_DRIVE, 0, -CASE.half - 3.5], build: seal(12.5, 22, 5), explode: { offset: [side, 0, -45], order: 3 }, approach: [0, 0, -60],
        name: L('Задно уплътнение на вала', 'Rear shaft seal'), label: L('Уплътнение', 'Seal'), material: L('Гума FKM', 'FKM rubber'),
        func: L('Пази греста в задния лагер от налягането в камерата.', 'Protects the grease of the rear bearing from the pressure in the chamber.'),
      }),
    );
  }
  list.push(
    part({
      id: 'inputShaft', body: 'drive', build: inputShaft, explode: { offset: [0, 0, 400], order: 5 }, approach: [0, 0, 120],
      name: L('Входящ вал с три щифта', 'Input shaft with three pins'), label: L('Входящ вал', 'Input shaft'), material: STEEL,
      func: L('Трите му щифта влизат в зъбното колело и въртят водещия ротор.', 'Its three pins enter the gear and turn the drive rotor.'),
    }),
    ...[SNOUT.brgA, SNOUT.brgB].map((z, i) => part({
      id: `bearingSnout${i + 1}`, body: 'drive', position: [0, 0, z + BRG_FRONT.B / 2], build: bearing(BRG_FRONT), spin: rolling(BRG_FRONT), explode: { offset: [0, 0, 425 + 25 * i], order: 6 }, approach: [0, 0, 100],
      name: i ? L('Преден лагер в носача 6205', 'Front snout bearing 6205') : L('Заден лагер в носача 6205', 'Rear snout bearing 6205'), label: L('Лагер 6205', 'Bearing 6205'), material: L('Лагерна стомана', 'Bearing steel'),
      func: L('Поема опъна на ремъка заедно с другия лагер в носача.', 'Takes the pull of the belt together with the other bearing in the snout.'),
    })),
    part({
      id: 'sealSnout', fixed: true, position: [X_DRIVE, 0, SNOUT.seal + 3.5], build: seal(12.5, 26, 7), explode: { offset: [0, 0, 475], order: 6 }, approach: [0, 0, 60],
      name: L('Уплътнение в носача', 'Snout seal'), label: L('Уплътнение', 'Seal'), material: L('Гума FKM', 'FKM rubber'),
      func: L('Затваря маслото в носача откъм шайбата.', 'Closes the oil in the snout at the pulley end.'),
    }),
    part({
      id: 'pulley', body: 'drive', build: pulley, explode: { offset: [0, 0, 500], order: 7 }, approach: [0, 0, 80],
      name: L('Ремъчна шайба с осем канала', 'Ribbed belt pulley, eight ribs'), label: L('Шайба', 'Pulley'), material: L('Алуминий, твърдо анодиран', 'Aluminium, hard anodised'),
      func: L('Ремъкът от коляновия вал я върти. По-малка шайба значи по-бързи ротори и повече въздух.', 'The belt from the crankshaft turns it. A smaller pulley means faster rotors and more air.'),
      dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${2 * PULLEY.R}` }, { label: L('Профил', 'Section'), value: `${PULLEY.ribs}PK` }],
    }),
    part({
      id: 'adapter', fixed: true, build: adapter, explode: { offset: [0, 70, 0], order: 3 }, approach: [0, 60, 0],
      name: L('Междинна рамка с болтове', 'Adapter frame with its bolts'), label: L('Рамка', 'Adapter'), material: ALLOY,
      func: L('Свързва въздухозаборника с входния прозорец на корпуса.', 'Joins the scoop to the inlet window of the casing.'),
    }),
    part({
      id: 'scoop', fixed: true, build: scoop, explode: { offset: [0, 150, 0], order: 4 }, approach: [0, 90, 0],
      name: L('Въздухозаборник с три дроселни отвора', 'Scoop with three throttle bores'), label: L('Въздухозаборник', 'Scoop'), material: L('Алуминиева ламарина, боядисана', 'Aluminium sheet, painted'),
      func: L('Хваща въздуха отпред и го завърта надолу към роторите.', 'Takes the air from the front and turns it down to the rotors.'),
    }),
    part({
      id: 'throttles', fixed: true, position: [0, HAT.throttleY, HAT.throttleZ], build: throttles, explode: { offset: [0, 150, 90], order: 5 }, approach: [0, 0, 80],
      name: L('Три дроселни клапи на общ вал', 'Three throttle plates on one spindle'), label: L('Дроселни клапи', 'Throttles'), material: L('Месинг и стомана', 'Brass and steel'),
      func: L('Педалът ги отваря заедно и определя колко въздух влиза.', 'The pedal opens them together and sets how much air comes in.'),
    }),
    part({
      id: 'boltsFront', fixed: true, build: bolts(COVER.flange1, 1), explode: { offset: [0, 0, 330], order: 6 }, approach: [0, 0, 60],
      name: L('Предни болтове M8', 'Front bolts M8'), label: L('Болтове M8', 'Bolts M8'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Стягат капака и предната плоча към корпуса.', 'Clamp the cover and the front plate to the casing.'),
    }),
    part({
      id: 'boltsRear', fixed: true, build: bolts(PLATE.rear0, -1), explode: { offset: [0, 0, -240], order: 3 }, approach: [0, 0, -60],
      name: L('Задни болтове M8', 'Rear bolts M8'), label: L('Болтове M8', 'Bolts M8'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Стягат задната плоча към корпуса.', 'Clamp the rear plate to the casing.'),
    }),
    part({
      id: 'boltsFoot', fixed: true, build: footBolts, explode: { offset: [0, 40, 0], order: 1 }, approach: [0, 60, 0],
      name: L('Болтове към двигателя M8', 'Bolts to the engine M8'), label: L('Болтове M8', 'Bolts M8'), material: L('Стомана 8.8', 'Steel 8.8'),
      func: L('Закрепват компресора върху всмукателния колектор на двигателя.', 'Hold the supercharger on the intake manifold of the engine.'),
    }),
  );
  return list.map(facingBack);
}
