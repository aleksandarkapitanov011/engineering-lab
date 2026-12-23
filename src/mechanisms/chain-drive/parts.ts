/**
 * Parts of the roller chain drive. Fixed: the welded base frame, the two slide rails with their push screws, the
 * inline helical gear unit and the flange-mounted motor on it (common/machines.ts), the two pedestals and the two
 * pillow blocks of the drum shaft. Two turning bodies, both about +z: the gear unit's output with its shaft end, key,
 * small sprocket and end washer – and the chain, which runs round its loop instead of turning; the drum with its
 * shaft, the inner rings of the bearings, the drum, key, large sprocket and end washer.
 *
 * Intended contacts: the rollers of the chain in the seats of the teeth (one roller in each seat round both
 * sprockets), the inner plates on the sides of the teeth with a little play; each sprocket hub on its shaft and key,
 * the end washers on the shaft ends and the hubs; the gear unit feet on the rails, the rails and the pedestals on the
 * base frame; the pillow blocks on the pedestals; the drum shaft in the inner rings.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { circlePath, extrudeCentered, greaseNipple, keyedBorePath, merge, revolve, roundedRect, steppedShaft } from '../../three/geom';
import { block, boltAt, buildMotor, plateX, plateZ, rodX, rodZ } from '../common/machines';
import {
  BASE,
  BASE_TOP,
  BORE,
  CHAIN,
  CHAIN_Z,
  D0,
  DRUM,
  DRUM_SHAFT,
  DRUM_SHELL,
  GEAR,
  HUB1,
  HUB2,
  KEY_DRUM,
  KEY_OUT,
  LINKS,
  LOOP,
  PILLOW,
  PILLOW_Z,
  RAIL,
  RAIL_H,
  TOOTH_W,
  Z1,
  Z2,
  type Drive,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const GEAR_COLOR = '#3a4048';
const FRAME_COLOR = '#3a3f45';
const BLOCK_COLOR = '#4d5966';
const RAIL_COLOR = '#43494f';
const DRUM_COLOR = '#2a4255';

/** Builds in world (or body) coordinates and shifts everything by −at, so the part’s origin is `at`. */
const placed = (at: [number, number, number], build: (ctx: PartBuildContext) => THREE.Object3D) => (ctx: PartBuildContext) => {
  const g = new THREE.Group();
  const inner = build(ctx);
  inner.position.x -= at[0];
  inner.position.y -= at[1];
  inner.position.z -= at[2];
  g.add(inner);
  return g;
};

/** A group of meshes, one per material, from lists of geometries (empty lists are skipped). */
function meshes(list: [THREE.BufferGeometry[], THREE.Material][]): THREE.Group {
  const g = new THREE.Group();
  for (const [geos, m] of list) if (geos.length) g.add(new THREE.Mesh(merge(geos), m));
  return g;
}

type Kit = PartBuildContext['materials'];

/** Rubber and raw castings: the studio kit gives every paint a clear coat, these surfaces have none. */
function matte(m: THREE.Material, roughness: number, metalness = 0): THREE.Material {
  const p = m as THREE.MeshPhysicalMaterial;
  p.metalness = metalness;
  p.roughness = roughness;
  if (p.clearcoat !== undefined) p.clearcoat = 0;
  return m;
}
const rubber = (materials: Kit): THREE.Material => matte(materials.paint('#151619', 0, 0.9), 0.8);

// ------------------------------------------------------------------ Fixed parts

const yB = BASE_TOP;
/** Rows of the gear unit's foot bolts along the shaft (world z) and their half-spacing across it (world x). */
const FOOT_Z = [GEAR.footZ1 - 22, GEAR.footZ0 + 22];
const FOOT_X = GEAR.footW / 2 - 28;
/** The two pedestals under the pillow blocks: their plan and the height of their top plates. */
const PED = { w: 230, d: 150, top: DRUM.y - PILLOW.H - 4 };

/** A channel 80 × 45 running along x (open side towards ±z) or along z (open side towards ±x). */
function channelX(x0: number, x1: number, z: number, open: 1 | -1): THREE.BufferGeometry {
  const c: Pt[] = [[0, 0], [45, 0], [45, 8], [6, 8], [6, BASE.h - 8], [45, BASE.h - 8], [45, BASE.h], [0, BASE.h]];
  return plateX(c.map(([w, h]) => [z + open * w, yB - BASE.h + h] as Pt).reverse(), x0, x1);
}
function channelZ(z0: number, z1: number, x: number, open: 1 | -1): THREE.BufferGeometry {
  const c: Pt[] = [[0, 0], [45, 0], [45, 8], [6, 8], [6, BASE.h - 8], [45, BASE.h - 8], [45, BASE.h], [0, BASE.h]];
  const pts = c.map(([w, h]) => [x + open * w, yB - BASE.h + h] as Pt);
  return plateZ(open > 0 ? pts : pts.reverse(), z0, z1);
}

/** The base frame: a rectangle of channels with cross members under the rails and the pedestals. */
function baseFrame({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [
    channelX(BASE.x0, BASE.x1, BASE.z1, -1),
    channelX(BASE.x0, BASE.x1, BASE.z0, 1),
    channelZ(BASE.z0 + 45, BASE.z1 - 45, BASE.x0, 1),
    channelZ(BASE.z0 + 45, BASE.z1 - 45, BASE.x1, -1),
  ];
  for (const x of [-150, 150, DRUM.x - 60, DRUM.x + 60]) paint.push(channelZ(BASE.z0 + 45, BASE.z1 - 45, x - 22, 1));
  // Top plates where the rails and the pedestals stand.
  for (const z of FOOT_Z) paint.push(block(0, z, RAIL.L + 20, RAIL.w + 30, yB - 12, 12, 3));
  for (const z of PILLOW_Z) paint.push(block(DRUM.x, z, PED.w + 90, PED.d + 70, yB - 12, 12, 3));
  // Corner plates welded over the joints of the channels, with lifting holes.
  for (const [x, z, sx, sz] of [
    [BASE.x0, BASE.z0, 1, 1], [BASE.x1, BASE.z0, -1, 1], [BASE.x0, BASE.z1, 1, -1], [BASE.x1, BASE.z1, -1, -1],
  ] as [number, number, number, number][]) {
    const tri = new THREE.Shape([new THREE.Vector2(x, -z), new THREE.Vector2(x + sx * 110, -z), new THREE.Vector2(x, -z - sz * 110)]);
    const hole = new THREE.Path();
    hole.absarc(x + sx * 30, -z - sz * 30, 11, 0, 2 * Math.PI, false);
    tri.holes.push(hole);
    paint.push(new THREE.ExtrudeGeometry(tri, { depth: 10, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, yB, 0));
  }
  const dark: THREE.BufferGeometry[] = [];
  for (const x of [BASE.x0 + 25, (BASE.x0 + BASE.x1) / 2, BASE.x1 - 25])
    for (const z of [BASE.z0 + 22, BASE.z1 - 22]) dark.push(boltAt(20, [x, yB - BASE.h + 8, z], 'y+'));
  return meshes([
    [paint, materials.paint(FRAME_COLOR, 0.4, 0.55)],
    [dark, materials.darkSteel()],
  ]);
}

/** The two slide rails under the gear unit's feet, each with its push screw on the drum side. */
function rails({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  for (const z of FOOT_Z) {
    const half = RAIL.w / 2;
    for (const s of [-1, 1]) paint.push(block(0, z + s * (half - 4), RAIL.L, 8, yB, RAIL_H - 6, 2));
    for (const s of [-1, 1]) paint.push(block(0, z + s * (half - 12), RAIL.L, 16, yB + RAIL_H - 6, 6, 2));
    for (const s of [-1, 1]) {
      paint.push(block(s * (RAIL.L / 2 + 18), z, 36, RAIL.w + 24, yB, 10, 4));
      dark.push(boltAt(14, [s * (RAIL.L / 2 + 18), yB + 10, z], 'y+'));
    }
    // The block of the push screw on the drum side: turned in, the screw pushes the gearmotor away from the drum.
    paint.push(block(RAIL.L / 2 - 14, z, 28, RAIL.w - 4, yB + RAIL_H, 30, 3));
    const xs0 = GEAR.footW / 2 + 1;
    steel.push(rodX(7.6, xs0, RAIL.L / 2 + 26, yB + RAIL_H + 14, z, 16));
    dark.push(boltAt(16, [RAIL.L / 2 + 26, yB + RAIL_H + 14, z], 'x+'));
    dark.push(new THREE.CylinderGeometry(13, 13, 12, 6).rotateZ(Math.PI / 2).translate(RAIL.L / 2 - 34, yB + RAIL_H + 14, z));
    // A scale beside the foot: a mark every 5 mm over the travel, longer every 20 mm.
    for (let k = 0; k <= RAIL.travel / 5; k++) dark.push(new THREE.BoxGeometry(1, 0.4, k % 4 === 0 ? 9 : 5).translate(-FOOT_X - RAIL.travel / 2 + 5 * k, yB + RAIL_H + 0.2, z + half - 4 - (k % 4 === 0 ? 4.5 : 2.5)));
  }
  return meshes([
    [paint, materials.paint(RAIL_COLOR, 0.45, 0.5)],
    [steel, materials.steel()],
    [dark, materials.darkSteel()],
  ]);
}

/**
 * The inline helical gear unit: a cast housing with rounded edges and side ribs on a foot plate, the bearing cover
 * round the output shaft with its seal, the adapter flange for the motor at the back, an inspection cover with a
 * breather on top, lifting lugs, the oil level and drain plugs and a nameplate.
 */
function gearUnit({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const yF = -GEAR.H;
  const zc = (GEAR.z0 + 12 + GEAR.z1 - 14) / 2;
  const len = GEAR.z1 - 14 - (GEAR.z0 + 12);
  // Foot plate with four bolt bosses.
  paint.push(block(0, (GEAR.footZ0 + GEAR.footZ1) / 2, GEAR.footW, GEAR.footZ1 - GEAR.footZ0, yF, GEAR.footT, 8));
  for (const x of [-FOOT_X, FOOT_X]) for (const z of FOOT_Z) {
    paint.push(block(x, z, 44, 44, yF + GEAR.footT, 4, 10));
    dark.push(boltAt(16, [x, yF + GEAR.footT + 4, z], 'y+'));
  }
  // The body: a rounded box from the foot plate to the top, and the walls flaring into the foot.
  const h = GEAR.top - (yF + GEAR.footT - 2);
  paint.push(extrudeCentered(roundedRect(2 * GEAR.half, h, 46), len, { bevel: 4, curveSegments: 6 }).translate(0, yF + GEAR.footT - 2 + h / 2, zc));
  for (const s of [-1, 1]) paint.push(plateZ([[s * GEAR.half, yF + GEAR.footT], [s * (GEAR.half + 18), yF + GEAR.footT], [s * GEAR.half, yF + GEAR.footT + 40]], GEAR.z0 + 20, GEAR.z1 - 20));
  // Ribs on both sides.
  for (const s of [-1, 1]) for (const z of [-60, -130, -200]) paint.push(block(s * (GEAR.half + 4), z, 10, 12, yF + GEAR.footT, 210, 3));
  // Bearing cover round the output shaft, with its bolts and the seal.
  paint.push(revolve([[27, -16], [104, -16], [104, -8], [100, -3], [64, -1], [60, 0], [27, 0], [27, -16]], 72));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 2 * Math.PI + Math.PI / 8;
    dark.push(boltAt(10, [88 * Math.cos(a), 88 * Math.sin(a), -2], 'z+'));
  }
  dark.push(revolve([[23, 0], [30, 0], [30, 2.5], [23.4, 3.5], [23, 3.5]], 40));
  // Adapter flange for the motor at the back.
  paint.push(revolve([[60, GEAR.z0], [150, GEAR.z0], [150, GEAR.z0 + 14], [146, GEAR.z0 + 18], [60, GEAR.z0 + 18], [60, GEAR.z0]], 96));
  // Inspection cover on top with its bolts and the breather.
  const cz = -150;
  paint.push(block(0, cz, 170, 130, GEAR.top - 2, 9, 8));
  for (const [x, z] of [[-72, cz - 52], [72, cz - 52], [-72, cz + 52], [72, cz + 52], [0, cz - 52], [0, cz + 52]] as [number, number][]) dark.push(boltAt(8, [x, GEAR.top + 7, z], 'y+'));
  steel.push(new THREE.CylinderGeometry(9, 9, 10, 6).translate(45, GEAR.top + 12, cz), new THREE.CylinderGeometry(13, 13, 6, 20).translate(45, GEAR.top + 20, cz));
  // Lifting lugs on the top corners.
  for (const s of [-1, 1]) {
    const lug = new THREE.Shape();
    lug.moveTo(-24, 0);
    lug.lineTo(24, 0);
    lug.lineTo(16, 30);
    lug.absarc(0, 30, 16, 0, Math.PI, false);
    lug.lineTo(-24, 0);
    lug.holes.push(circlePath(8, 0, 30));
    paint.push(extrudeCentered(lug, 14, { bevel: 1, curveSegments: 10 }).rotateY(Math.PI / 2).translate(s * (GEAR.half - 30), GEAR.top - 4, -40));
  }
  // Oil level plug on the drum side, drain plug low down, filler at the back.
  dark.push(boltAt(16, [GEAR.half + 2, -30, -190], 'x+'), boltAt(16, [GEAR.half + 2, yF + GEAR.footT + 22, -80], 'x+'));
  // Nameplate on the drum side between the ribs.
  const plate = [new THREE.BoxGeometry(1, 40, 62).translate(GEAR.half + 2.5, 40, -95)];
  const rows: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) rows.push(new THREE.BoxGeometry(0.4, 2.2, i === 0 ? 34 : 50 - (i % 2) * 12).translate(GEAR.half + 3.2, 54 - i * 6.5, -95 - (i === 0 ? 8 : 0)));
  return meshes([
    [paint, materials.paint(GEAR_COLOR, 0.35, 0.45)],
    [dark, materials.darkSteel()],
    [steel, materials.chrome()],
    [plate, materials.paint('#c9ced3', 0.7, 0.35)],
    [rows, matte(materials.paint('#1a1c1f', 0, 0.7), 0.7)],
  ]);
}

/** The motor of the other drives, flange mounted on the back of the gear unit, its cable down to the base frame. */
function motor({ materials }: PartBuildContext) {
  const m = buildMotor(materials, {
    face: 0,
    flange: true,
    cable: (g) => [
      g,
      new THREE.Vector3(g.x, g.y - 12, g.z + 30),
      new THREE.Vector3(g.x - 20, 0, g.z + 62),
      new THREE.Vector3(g.x - 40, yB + 30, g.z + 72),
      new THREE.Vector3(g.x - 110, yB + 7, g.z + 76),
      new THREE.Vector3(BASE.z0 + 60 - GEAR.z0, yB + 7, g.z + 76),
    ],
  });
  m.rotation.y = -Math.PI / 2;
  m.position.z = GEAR.z0;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

/** A pedestal under one pillow block, welded from plate: foot plate, a box column, a top plate and four gussets. */
function pedestals({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  for (const z of PILLOW_Z) {
    paint.push(block(DRUM.x, z, PED.w + 60, PED.d + 50, yB, 14, 6));
    // The box column: four walls round an opening.
    const yc = yB + 14;
    const hc = PED.top - 16 - yc;
    for (const s of [-1, 1]) paint.push(block(DRUM.x + s * (PED.w / 2 - 25 - 5), z, 10, PED.d - 30, yc, hc, 1));
    for (const s of [-1, 1]) paint.push(block(DRUM.x, z + s * (PED.d / 2 - 15 - 5), PED.w - 50, 10, yc, hc, 1));
    paint.push(block(DRUM.x, z, PED.w, PED.d, PED.top - 16, 16, 4));
    for (const s of [-1, 1]) paint.push(plateZ([[DRUM.x + s * (PED.w / 2 - 20), yc], [DRUM.x + s * (PED.w / 2 + 20), yc], [DRUM.x + s * (PED.w / 2 - 20), yc + 120]], z - 5, z + 5));
    // Machined pad under the pillow block.
    steel.push(block(DRUM.x, z, PILLOW.L * 1.16, PILLOW.A + 8, PED.top, 2, 2));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) dark.push(boltAt(16, [DRUM.x + sx * (PED.w / 2 + 12), yB + 14, z + sz * (PED.d / 2 + 6)], 'y+'));
  }
  return meshes([
    [paint, materials.paint(FRAME_COLOR, 0.4, 0.55)],
    [steel, materials.steel()],
    [dark, materials.darkSteel()],
  ]);
}

/** The pillow blocks are those of the V-belt drive (size 208) drawn 1.29 times larger: size 211 for ø55. */
const PB_SCALE = PILLOW.H / 49.2;
const PB = { bore: 37, outer: 31.5, seal: 26.6, halfW: 12, bossHalf: 19 };

/**
 * Two cast pillow blocks: a foot with two slotted holes, the body rising to the round boss with a grease nipple, and
 * in its bore the bearing insert – outer ring and seals – whose wide inner ring turns with the shaft (part “rings”).
 */
function pillowBlocks({ materials }: PartBuildContext) {
  const cast: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const ring: THREE.BufferGeometry[] = [];
  const seals: THREE.BufferGeometry[] = [];
  // Built about (0, 0, 0) in the size-208 numbers, then scaled and moved to each block.
  const H = 49.2;
  const y0 = -H;
  const footH = 15;
  const depth = 52 - 14;
  const J = 136;
  const one = { cast: [] as THREE.BufferGeometry[], dark: [] as THREE.BufferGeometry[], steel: [] as THREE.BufferGeometry[], ring: [] as THREE.BufferGeometry[], seals: [] as THREE.BufferGeometry[] };
  const foot = roundedRect(196, depth, 9);
  for (const sx of [-1, 1]) {
    const cx = (sx * J) / 2;
    const slot = new THREE.Path();
    slot.absarc(cx + 5, 0, 9, -Math.PI / 2, Math.PI / 2, false);
    slot.absarc(cx - 5, 0, 9, Math.PI / 2, (3 * Math.PI) / 2, false);
    foot.holes.push(slot);
  }
  one.cast.push(extrudeCentered(foot, footH, { bevel: 1.2, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, y0 + footH / 2, 0));
  for (const sx of [-1, 1]) one.cast.push(block((sx * J) / 2, 0, 40, depth - 4, y0 + footH, 2, 8));
  const right: Pt[] = [];
  const xb = 74;
  const xt = 43;
  const yt = -8;
  const ft = y0 + footH;
  for (let k = 0; k <= 10; k++) {
    const u = k / 10;
    right.push([(1 - u) ** 2 * xb + 2 * u * (1 - u) * (xt + 4) + u * u * xt, (1 - u) ** 2 * ft + 2 * u * (1 - u) * (ft + 3) + u * u * yt]);
  }
  const th = Math.atan2(yt, xt);
  const arc: Pt[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = th - ((Math.PI + 2 * th) * k) / 16;
    arc.push([39 * Math.cos(a), 39 * Math.sin(a)]);
  }
  const left = right.map(([x, y]) => [-x, y] as Pt).reverse();
  one.cast.push(plateZ([[-xb, y0 + 2], [xb, y0 + 2], ...right, ...arc, ...left], -13, 13));
  const R = 46;
  const bh = PB.bossHalf;
  one.cast.push(revolve([[PB.bore, -bh + 1], [PB.bore + 1, -bh], [R - 6, -bh], [R - 2, -bh + 4], [R, -bh + 10], [R, bh - 10], [R - 2, bh - 4], [R - 6, bh], [PB.bore + 1, bh], [PB.bore, bh - 1], [PB.bore, -bh + 1]], 64));
  one.cast.push(new THREE.CylinderGeometry(7, 8, 8, 16).translate(0, R + 2, 0));
  one.steel.push(greaseNipple().translate(0, R + 6, 0));
  one.ring.push(revolve([[PB.outer, -PB.halfW], [PB.bore, -PB.halfW], [PB.bore, PB.halfW], [PB.outer, PB.halfW], [PB.outer, -PB.halfW]], 64));
  for (const sz of [-1, 1]) one.seals.push(revolve(sz < 0 ? [[PB.seal, -PB.halfW + 1.5], [PB.outer, -PB.halfW + 1.5]] : [[PB.outer, PB.halfW - 1.5], [PB.seal, PB.halfW - 1.5]], 64));
  for (const sx of [-1, 1]) one.dark.push(boltAt(16, [(sx * J) / 2, y0 + footH + 2, 0], 'y+'));
  const put = (list: THREE.BufferGeometry[], out: THREE.BufferGeometry[]): void => {
    for (const z of PILLOW_Z) for (const g of list) out.push(g.clone().scale(PB_SCALE, PB_SCALE, PB_SCALE).translate(DRUM.x, DRUM.y, z));
    for (const g of list) g.dispose();
  };
  put(one.cast, cast);
  put(one.dark, dark);
  put(one.steel, steel);
  put(one.ring, ring);
  put(one.seals, seals);
  return meshes([
    [cast, materials.paint(BLOCK_COLOR, 0.35, 0.6)],
    [ring, materials.bearingSteel()],
    [seals, rubber(materials)],
    [dark, materials.darkSteel()],
    [steel, materials.chrome()],
  ]);
}

// ------------------------------------------------------------------ Turning parts (body frame: +z = shaft axis)

/** A shaft with a keyway on top (+y). */
const shaft = (segs: { z0: number; z1: number; r: number }[], key: { z0: number; z1: number; b: number; t1: number }) => ({ materials }: PartBuildContext) =>
  new THREE.Mesh(steppedShaft(segs, 1, key).rotateZ(Math.PI / 2), materials.steel());

/** A parallel key form A of b × h × L in the keyway of a shaft of diameter d, centred at z = 0. */
const key = (k: { b: number; h: number; t1: number; L: number }, d: number) => ({ materials }: PartBuildContext) => {
  const g = extrudeCentered(roundedRect(k.b - 0.1, k.L - 0.1, k.b / 2 - 0.06), k.h - 0.05, { bevel: 0.3, curveSegments: 10 }).rotateX(Math.PI / 2);
  return new THREE.Mesh(g.translate(0, d / 2 - k.t1 + k.h / 2, 0), materials.darkSteel());
};

/** Radius of the roller seat (ISO 606, the largest: 0.505·d₁ + 0.069·∛d₁) and the seating angle (140° − 90°/z). */
export const SEAT_R = 0.505 * CHAIN.d1 + 0.069 * Math.cbrt(CHAIN.d1);
export const seatAngle = (z: number): number => ((140 - 90 / z) * Math.PI) / 180;

/**
 * Outline of a sprocket of z teeth with its pitch radius r and tip radius ra, a roller seat on the pitch circle at
 * phase + k·360°/z: the seat (an arc of SEAT_R over the seating angle), a flank curving out from it to a narrow
 * tip land halfway to the next seat, and down the next flank – counter-clockwise.
 */
export function sprocketOutline(z: number, r: number, ra: number, phase: number): [number, number][] {
  const pts: [number, number][] = [];
  const half = seatAngle(z) / 2;
  const land = 0.9 / ra;
  const bez = (p0: [number, number], c: [number, number], p1: [number, number], n: number, skipFirst: boolean): void => {
    for (let j = skipFirst ? 1 : 0; j <= n; j++) {
      const t = j / n;
      pts.push([(1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * c[1] + t * t * p1[1]]);
    }
  };
  for (let k = 0; k < z; k++) {
    const a = phase + (k / z) * Math.PI * 2;
    const u: [number, number] = [Math.cos(a), Math.sin(a)];
    const tt: [number, number] = [-Math.sin(a), Math.cos(a)];
    const C: [number, number] = [r * u[0], r * u[1]];
    const dir = (psi: number): [number, number] => [-u[0] * Math.cos(psi) + tt[0] * Math.sin(psi), -u[1] * Math.cos(psi) + tt[1] * Math.sin(psi)];
    const at = (psi: number): [number, number] => [C[0] + SEAT_R * dir(psi)[0], C[1] + SEAT_R * dir(psi)[1]];
    const tan = (psi: number): [number, number] => [u[0] * Math.sin(psi) + tt[0] * Math.cos(psi), u[1] * Math.sin(psi) + tt[1] * Math.cos(psi)];
    // Down the flank from the tip before this seat to its start.
    const tipIn: [number, number] = [ra * Math.cos(a - Math.PI / z + land), ra * Math.sin(a - Math.PI / z + land)];
    const s0 = at(-half);
    const d0 = Math.hypot(tipIn[0] - s0[0], tipIn[1] - s0[1]) * 0.45;
    const t0 = tan(-half);
    bez(tipIn, [s0[0] - t0[0] * d0, s0[1] - t0[1] * d0], s0, 6, false);
    // The seat.
    for (let j = 1; j <= 12; j++) pts.push(at(-half + (2 * half * j) / 12));
    // Up the flank to the tip after it.
    const s1 = at(half);
    const tipOut: [number, number] = [ra * Math.cos(a + Math.PI / z - land), ra * Math.sin(a + Math.PI / z - land)];
    const d1 = Math.hypot(tipOut[0] - s1[0], tipOut[1] - s1[1]) * 0.45;
    const t1 = tan(half);
    bez(s1, [s1[0] + t1[0] * d1, s1[1] + t1[1] * d1], tipOut, 6, true);
  }
  return pts;
}

/**
 * A sprocket on its hub, centred on the plane of the chain (z = 0 in the part): the toothed plate – teeth
 * induction-hardened and bright, chamfered on both sides – and the hub on the gear unit side with the keyed bore and
 * a set screw over the key; the large one has six lightening holes in the plate.
 */
const sprocket = (z: number, phase: number, hub: { D: number; z0: number; z1: number }, bore: number, k: { b: number; t2: number }) => ({ materials }: PartBuildContext) => {
  const r = (CHAIN.p / Math.sin(Math.PI / z)) / 2;
  const ra = (CHAIN.p * (0.6 + 1 / Math.tan(Math.PI / z))) / 2;
  const s = new THREE.Shape(sprocketOutline(z, r, ra, phase).map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(circlePath(hub.D / 2 - 0.5));
  if (z > 30) for (let j = 0; j < 6; j++) {
    const a = (j / 6) * 2 * Math.PI + Math.PI / 6;
    const rh = (hub.D / 2 + (r - CHAIN.d1 / 2 - 12)) / 2;
    s.holes.push(circlePath(Math.min(32, (r - CHAIN.d1 / 2 - 12 - hub.D / 2) / 2 - 6), rh * Math.cos(a), rh * Math.sin(a)));
  }
  const teeth = extrudeCentered(s, TOOTH_W, { bevel: 1.6, curveSegments: 24 });
  // The hub with its keyed bore: from hub.z0 to hub.z1 in world z, the part's origin on the chain plane.
  const hs = new THREE.Shape();
  hs.absarc(0, 0, hub.D / 2, 0, Math.PI * 2, false);
  hs.holes.push(keyedBorePath(bore / 2 + 0.03, k.b + 0.06, k.t2 + 0.1));
  const hl = hub.z1 - hub.z0;
  const hubG = extrudeCentered(hs, hl, { bevel: 1.2, curveSegments: 48 }).rotateZ(Math.PI / 2).translate(0, 0, (hub.z0 + hub.z1) / 2 - CHAIN_Z);
  // Set screw over the key, flush in the hub: its hexagon socket shows.
  const dark = [new THREE.CylinderGeometry(4.5, 4.5, 0.6, 16).translate(0, hub.D / 2 + 0.05, (hub.z0 + hub.z0 + 30) / 2 - CHAIN_Z)];
  const g = new THREE.Group();
  g.add(new THREE.Mesh(teeth, materials.steel()), new THREE.Mesh(hubG, materials.darkSteel()), new THREE.Mesh(merge(dark), matte(materials.paint('#08090a', 0, 0.8), 0.8)));
  return g;
};

/** End washer with its bolt on the shaft end: it holds the sprocket against the key's push. */
const endWasher = (D: number, bolt: number) => ({ materials }: PartBuildContext) => {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(revolve([[0, 0], [D / 2 - 1, 0], [D / 2, 1], [D / 2, 7], [D / 2 - 1, 8], [0, 8]], 48), materials.darkSteel()));
  g.add(new THREE.Mesh(boltAt(bolt, [0, 0, 8], 'z+'), materials.chrome()));
  return g;
};

/** The inner rings of the two insert bearings with their collars and set screws (they turn with the drum shaft). */
function bearingRings({ materials }: PartBuildContext) {
  const steel: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const ri = BORE.drum / 2;
  for (const z of PILLOW_Z) {
    steel.push(revolve([[ri, z - 40], [ri + 8, z - 40], [ri + 8, z + 24], [ri, z + 24], [ri, z - 40]], 48));
    for (const a of [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3]) dark.push(new THREE.CylinderGeometry(4.5, 4.5, 3, 6).translate(0, ri + 8.6, z - 32).applyMatrix4(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2)));
  }
  return meshes([
    [steel, materials.bearingSteel()],
    [dark, materials.darkSteel()],
  ]);
}

/**
 * The head drum of the conveyor: a welded steel shell with end discs, a rubber lagging a little crowned in the
 * middle (it keeps the belt central), and on each end a locking assembly – a ring of screws – that clamps the hub
 * on the shaft without a key.
 */
function drum({ materials }: PartBuildContext) {
  const { r, lagging, z0, z1 } = DRUM_SHELL;
  const lag: Pt[] = [];
  const n = 24;
  for (let k = 0; k <= n; k++) {
    const z = z1 - 12 - ((z1 - z0 - 24) * k) / n;
    const u = (k / n) * 2 - 1;
    lag.push([r + lagging + 1.5 * (1 - u * u), z]);
  }
  const rub = revolve([[r, z1 - 12], ...lag, [r, z0 + 12], [r, z1 - 12]].map(([a, b]) => [a, b] as Pt).reverse(), 96);
  const shell = revolve([[r - 8, z1], [r, z1], [r, z1 - 12], [r - 8, z1 - 12], [r - 8, z1]].reverse() as Pt[], 96);
  const shell2 = revolve([[r - 8, z0 + 12], [r, z0 + 12], [r, z0], [r - 8, z0], [r - 8, z0 + 12]].reverse() as Pt[], 96);
  const paint: THREE.BufferGeometry[] = [shell, shell2];
  const dark: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  // End discs set in a little, the hubs and the locking assemblies.
  for (const [zd, s] of [[z1 - 6, 1], [z0 + 6, -1]] as [number, number][]) {
    paint.push(revolve(s > 0 ? [[56, zd - 12], [r - 8, zd - 12], [r - 8, zd], [56, zd], [56, zd - 12]] : [[56, zd], [r - 8, zd], [r - 8, zd + 12], [56, zd + 12], [56, zd]], 96));
    steel.push(revolve(s > 0 ? [[DRUM_SHAFT.rIn, zd - 30], [56, zd - 30], [56, zd + 8], [DRUM_SHAFT.rIn, zd + 8], [DRUM_SHAFT.rIn, zd - 30]] : [[DRUM_SHAFT.rIn, zd - 8], [56, zd - 8], [56, zd + 30], [DRUM_SHAFT.rIn, zd + 30], [DRUM_SHAFT.rIn, zd - 8]], 64));
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 2 * Math.PI;
      const bolt = boltAt(8, [0, 0, 0], 'z+');
      if (s < 0) bolt.rotateY(Math.PI);
      dark.push(bolt.translate(46 * Math.cos(a), 46 * Math.sin(a), zd + s * 8));
    }
  }
  return meshes([
    [[rub], rubber(materials)],
    [paint, materials.paint(DRUM_COLOR, 0.4, 0.5)],
    [steel, materials.steel()],
    [dark, materials.darkSteel()],
  ]);
}

// ------------------------------------------------------------------ The chain

/** A figure-of-eight side plate of a link: round ends round the two joints, a waist in the middle. */
function linkPlate(h: number, waist: number, t: number, zc: number): THREE.BufferGeometry {
  const p = CHAIN.p;
  const s = new THREE.Shape();
  const r = h / 2;
  s.moveTo(0, -r);
  s.quadraticCurveTo(p / 2, -waist, p, -r);
  s.absarc(p, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.quadraticCurveTo(p / 2, waist, 0, r);
  s.absarc(0, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return extrudeCentered(s, t, { bevel: 0.4, curveSegments: 7 }).translate(0, 0, zc);
}

/** z of the plates: the inner ones against the rollers, the outer ones outside them. */
const T_IN = (CHAIN.b2 - CHAIN.b1) / 2;
const Z_IN = CHAIN.b1 / 2 + T_IN / 2;
const Z_OUT = CHAIN.b2 / 2 + 0.15 + CHAIN.t / 2;
const PIN_HALF = Z_OUT + CHAIN.t / 2 + 1.2;

/** The pins of an outer link with their riveted heads. */
function pins(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const x of [0, CHAIN.p]) {
    out.push(rodZ(CHAIN.d2 / 2, -PIN_HALF + 0.6, PIN_HALF - 0.6, x, 0, 12));
    for (const s of [-1, 1]) out.push(new THREE.CylinderGeometry(CHAIN.d2 / 2 - 0.3, CHAIN.d2 / 2 + 0.5, 1.2, 12).rotateX((s * Math.PI) / 2).translate(x, 0, s * (PIN_HALF - 0.6)));
  }
  return out;
}

/** The chain: inner links, outer links and the connecting link with its spring clip, moved round the loop. */
function chain({ materials }: PartBuildContext) {
  const innerG = merge([
    linkPlate(CHAIN.h2, CHAIN.h2 * 0.36, T_IN, -Z_IN),
    linkPlate(CHAIN.h2, CHAIN.h2 * 0.36, T_IN, Z_IN),
  ]);
  const rollerG = merge([rodZ(CHAIN.d1 / 2, -CHAIN.b1 / 2 + 0.15, CHAIN.b1 / 2 - 0.15, 0, 0, 18), rodZ(CHAIN.d1 / 2, -CHAIN.b1 / 2 + 0.15, CHAIN.b1 / 2 - 0.15, CHAIN.p, 0, 18)]);
  const outerG = merge([linkPlate(CHAIN.h3, CHAIN.h3 * 0.38, CHAIN.t, -Z_OUT), linkPlate(CHAIN.h3, CHAIN.h3 * 0.38, CHAIN.t, Z_OUT), ...pins()]);
  // The connecting link: its front plate held by a spring clip over the grooved pin ends; the clip’s closed end
  // leads in the direction the chain runs.
  const clip = new THREE.Shape();
  const cr = CHAIN.d2 / 2 + 0.8;
  clip.absarc(0, 0, cr + 1.6, Math.PI / 2, (3 * Math.PI) / 2, false);
  clip.lineTo(CHAIN.p + 2, -cr - 1.6);
  clip.lineTo(CHAIN.p + 2, -cr);
  clip.lineTo(CHAIN.p, -cr);
  clip.absarc(CHAIN.p, 0, cr, -Math.PI / 2, Math.PI / 2, true);
  clip.lineTo(CHAIN.p + 2, cr);
  clip.lineTo(CHAIN.p + 2, cr + 1.6);
  clip.lineTo(0, cr + 1.6);
  clip.holes.push(circlePath(cr, 0, 0));
  const clipG = extrudeCentered(clip, 1, { curveSegments: 8 }).translate(0, 0, Z_OUT + CHAIN.t / 2 + 0.6);
  const nInner = LINKS / 2;
  const nOuter = LINKS / 2 - 1;
  const steel = materials.steel();
  const inner = new THREE.InstancedMesh(innerG, steel, nInner);
  const rollers = new THREE.InstancedMesh(rollerG, materials.bearingSteel(), nInner);
  const outer = new THREE.InstancedMesh(outerG, materials.darkSteel(), nOuter);
  const master = new THREE.InstancedMesh(merge([linkPlate(CHAIN.h3, CHAIN.h3 * 0.38, CHAIN.t, -Z_OUT), linkPlate(CHAIN.h3, CHAIN.h3 * 0.38, CHAIN.t, Z_OUT), ...pins()]), steel, 1);
  const clipM = new THREE.InstancedMesh(clipG, materials.paint('#b48a2c', 0.8, 0.35), 1);
  inner.name = 'links-inner';
  rollers.name = 'links-rollers';
  outer.name = 'links-outer';
  master.name = 'links-master';
  clipM.name = 'links-clip';
  for (const m of [inner, rollers, outer, master, clipM]) {
    // Instanced: a section cap (one plain mesh) would show a single stray link.
    (m.material as THREE.Material).userData.noCap = true;
  }
  const g = new THREE.Group();
  g.add(inner, rollers, outer, master, clipM);
  driveChain(g, 0);
  for (const m of [inner, rollers, outer, master, clipM]) m.computeBoundingSphere();
  return g;
}

const mtx = new THREE.Matrix4();
const q = new THREE.Quaternion();
const one = new THREE.Vector3(1, 1, 1);
const zAxis = new THREE.Vector3(0, 0, 1);
const tmp = new THREE.Vector3();

/**
 * Moves the links round the loop by the angle of the small sprocket: a tooth a link, so the rollers stay in the seats
 * of both sprockets however far they turn. Link k spans the rollers at λ = k and k + 1; the even links are inner
 * links, the odd ones outer links, the last one the connecting link.
 */
export function driveChain(obj: THREE.Object3D, angle: number): void {
  const shift = (angle * Z1) / (2 * Math.PI);
  const get = (n: string): THREE.InstancedMesh | undefined => obj.getObjectByName(n) as THREE.InstancedMesh | undefined;
  const inner = get('links-inner');
  const rollers = get('links-rollers');
  const outer = get('links-outer');
  const master = get('links-master');
  const clip = get('links-clip');
  if (!inner || !outer) return;
  for (let k = 0; k < LINKS; k++) {
    const a = LOOP.at(k + shift);
    const b = LOOP.at(k + 1 + shift);
    q.setFromAxisAngle(zAxis, Math.atan2(b[1] - a[1], b[0] - a[0]));
    mtx.compose(tmp.set(a[0], a[1], CHAIN_Z), q, one);
    if (k % 2 === 0) {
      inner.setMatrixAt(k >> 1, mtx);
      rollers?.setMatrixAt(k >> 1, mtx);
    } else if (k < LINKS - 1) outer.setMatrixAt(k >> 1, mtx);
    else {
      master?.setMatrixAt(0, mtx);
      clip?.setMatrixAt(0, mtx);
    }
  }
  for (const m of [inner, rollers, outer, master, clip]) if (m) m.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------ Part list

export function makeParts(d: Drive = D0): PartDef[] {
  const baseC: [number, number, number] = [(BASE.x0 + BASE.x1) / 2, yB - BASE.h / 2, (BASE.z0 + BASE.z1) / 2];
  const railC: [number, number, number] = [0, yB + RAIL_H / 2, (FOOT_Z[0] + FOOT_Z[1]) / 2];
  const gearC: [number, number, number] = [0, 0, (GEAR.z0 + GEAR.z1) / 2];
  const motorC: [number, number, number] = [0, 0, GEAR.z0 - 190];
  const pedC: [number, number, number] = [DRUM.x, (yB + PED.top) / 2, (PILLOW_Z[0] + PILLOW_Z[1]) / 2];
  const pillowC: [number, number, number] = [DRUM.x, DRUM.y - PILLOW.H / 2, (PILLOW_Z[0] + PILLOW_Z[1]) / 2];
  const deg = (r: number): string => nb((r * 180) / Math.PI, 0);
  return [
    {
      id: 'base',
      position: baseC,
      fixed: true,
      explode: { offset: [0, -120, 0], order: 0 },
      build: placed(baseC, baseFrame),
      meta: {
        name: L('Заварена основна рама', 'Welded base frame'),
        label: L('Рама', 'Frame'),
        material: L('Стоманени U-профили S235, заварени', 'Steel channels S235, welded'),
        func: L(
          'Носи мотор-редуктора и барабана на обща основа, за да остават зъбните колела в една равнина. Веригата дърпа двата вала един към друг.',
          'Carries the gearmotor and the drum on one base so the sprockets stay in one plane. The chain pulls the two shafts towards each other.',
        ),
        dims: [{ label: L('Дължина × ширина', 'Length × width'), value: `${BASE.x1 - BASE.x0} × ${BASE.z1 - BASE.z0} mm` }],
      },
    },
    {
      id: 'rails',
      position: railC,
      fixed: true,
      explode: { offset: [0, -80, 0], order: 0 },
      build: placed(railC, rails),
      meta: {
        name: L('Опъвателни шини с винтове', 'Slide rails with push screws'),
        label: L('Шини', 'Rails'),
        material: L('Стомана, винтове M16', 'Steel, M16 screws'),
        func: L(
          `Мотор-редукторът се плъзга по тях с ±${RAIL.travel} mm: доближава се, за да се сложи веригата, после винтовете го отместват, докато отпуснатият клон провисне с около 2 % от дължината си.`,
          `The gearmotor slides on them by ±${RAIL.travel} mm: it moves closer for the chain to go on, then the screws push it back until the slack side sags by about 2 % of its span.`,
        ),
        dims: [{ label: L('Дължина', 'Length'), value: `${RAIL.L} mm` }],
      },
    },
    {
      id: 'gearUnit',
      position: gearC,
      fixed: true,
      explode: { offset: [-260, 0, 0], order: 1 },
      build: placed(gearC, gearUnit),
      meta: {
        name: L('Цилиндричен редуктор, коаксиален, две степени', 'Inline helical gear unit, two stages'),
        label: L('Редуктор', 'Gear unit'),
        material: L('Корпус от сив чугун, косозъби колела от цементирана стомана', 'Grey cast iron housing, case-hardened helical gears'),
        func: L(
          `Намалява оборотите на двигателя ${d.cfg.gear} пъти: ${nb(d.n1, 1)} min⁻¹ и ${nb(d.T1, 0)} N·m на изходящия вал. Каталогът му дава и допустимата радиална сила на вала – тук от веригата идват около ${nb(d.forces.shaft / 1000, 1)} kN.`,
          `It reduces the motor speed ${d.cfg.gear} times: ${d.n1.toFixed(1)} min⁻¹ and ${d.T1.toFixed(0)} N·m at the output shaft. Its catalogue also gives the radial load the shaft may take – here the chain puts about ${(d.forces.shaft / 1000).toFixed(1)} kN on it.`,
        ),
        dims: [
          { label: L('Предавателно число', 'Ratio'), value: `i = ${d.cfg.gear}` },
          { label: L('Височина на оста', 'Shaft height'), value: `${GEAR.H} mm` },
        ],
      },
    },
    {
      id: 'motor',
      position: motorC,
      fixed: true,
      explode: { offset: [0, 0, -260], order: 1 },
      build: placed(motorC, motor),
      meta: {
        name: L('Асинхронен електродвигател с фланец', 'Flange-mounted induction motor'),
        label: L('Двигател', 'Motor'),
        material: L('Корпус от чугун или алуминий, IEC габарит 132, фланец FF265', 'Cast iron or aluminium frame, IEC frame 132, flange FF265'),
        func: L(
          `Четириполюсен двигател ${nb(d.cfg.power, 1)} kW при ${d.cfg.rpm} min⁻¹. Без крака: виси на фланеца си зад редуктора – заедно са мотор-редуктор.`,
          `A four-pole motor of ${d.cfg.power.toFixed(1)} kW at ${d.cfg.rpm} min⁻¹. No feet: it hangs on its flange behind the gear unit – together they are a gearmotor.`,
        ),
        dims: [{ label: L('Фланец', 'Flange'), value: 'FF265, ø300' }],
      },
    },
    {
      id: 'pedestals',
      position: pedC,
      fixed: true,
      explode: { offset: [120, -60, 0], order: 1 },
      build: placed(pedC, pedestals),
      meta: {
        name: L('Стойки на лагерите', 'Bearing pedestals'),
        label: L('Стойки', 'Pedestals'),
        material: L('Заварена стомана S235', 'Welded steel S235'),
        func: L('Вдигат вала на барабана на височината на транспортьора и носят двата лагерни корпуса.', 'Raise the drum shaft to the height of the conveyor and carry the two pillow blocks.'),
        dims: [{ label: L('Височина', 'Height'), value: `${Math.round(PED.top - yB)} mm` }],
      },
    },
    {
      id: 'pillows',
      position: pillowC,
      fixed: true,
      explode: { offset: [0, 160, 0], order: 3 },
      build: placed(pillowC, pillowBlocks),
      meta: {
        name: L(`Лагерни корпуси с търкалящи лагери ø${BORE.drum}`, `Pillow blocks with ball bearings ø${BORE.drum}`),
        label: L('Лагерни корпуси', 'Pillow blocks'),
        material: L('Чугунен корпус, лагер със сферична външна повърхнина', 'Cast iron housing, bearing with a spherical outer ring'),
        func: L(
          `Носят вала на барабана. Предният поема и силата на веригата – около ${nb(d.forces.shaft / 1000, 1)} kN – и опъна на лентата, който в модела не е показан.`,
          `They carry the drum shaft. The front one also takes the pull of the chain – about ${(d.forces.shaft / 1000).toFixed(1)} kN – and the pull of the belt, which the model leaves out.`,
        ),
        dims: [{ label: L('Височина на оста', 'Centre height'), value: `${nb(PILLOW.H, 1)} mm` }],
      },
    },
    {
      id: 'outShaft',
      body: 'driver',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, -160], order: 1 },
      build: shaft(
        [{ z0: -16, z1: 0, r: 30 }, { z0: 0, z1: HUB1.z1, r: BORE.out / 2 }],
        { z0: (HUB1.z0 + HUB1.z1) / 2 - KEY_OUT.L / 2, z1: (HUB1.z0 + HUB1.z1) / 2 + KEY_OUT.L / 2, b: KEY_OUT.b, t1: KEY_OUT.t1 },
      ),
      meta: {
        name: L(`Изходящ вал на редуктора ø${BORE.out}`, `Output shaft of the gear unit ø${BORE.out}`),
        label: L('Изходящ вал', 'Output shaft'),
        material: L('Стомана 42CrMo4, подобрена', 'Steel 42CrMo4, quenched and tempered'),
        func: L(
          `Върти с ${nb(d.n1, 1)} min⁻¹ и предава ${nb(d.T1, 0)} N·m. Малкото колело стои близо до лагера – колкото по-навън, толкова по-голям огъващ момент от веригата.`,
          `It turns at ${d.n1.toFixed(1)} min⁻¹ and passes ${d.T1.toFixed(0)} N·m. The small sprocket sits close to the bearing – the further out, the more the chain bends the shaft.`,
        ),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.out} k6` }],
      },
    },
    {
      id: 'key1',
      body: 'driver',
      position: [0, 0, (HUB1.z0 + HUB1.z1) / 2],
      explode: { offset: [0, 90, 0], order: 4 },
      approach: [0, 60, 0],
      build: key(KEY_OUT, BORE.out),
      meta: {
        name: L(`Шпонка ${KEY_OUT.b} × ${KEY_OUT.h} × ${KEY_OUT.L}`, `Key ${KEY_OUT.b} × ${KEY_OUT.h} × ${KEY_OUT.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45', 'Steel C45'),
        func: L(
          `Предава целия момент от вала на главината: натискът по страните ѝ е около ${nb(d.keyOutP, 0)} MPa.`,
          `It passes all the torque from the shaft to the hub: the pressure on its sides is about ${d.keyOutP.toFixed(0)} MPa.`,
        ),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${KEY_OUT.b} × ${KEY_OUT.h} × ${KEY_OUT.L} mm` }],
      },
    },
    {
      id: 'sprocket1',
      body: 'driver',
      position: [0, 0, CHAIN_Z],
      explode: { offset: [0, 0, 180], order: 5 },
      build: sprocket(Z1, LOOP.phase1, HUB1, BORE.out, KEY_OUT),
      meta: {
        name: L(`Верижно колело z = ${Z1}, ${CHAIN.name}`, `Sprocket z = ${Z1}, ${CHAIN.name}`),
        label: L('Малко колело', 'Small sprocket'),
        material: L('Стомана C45, зъбите индукционно закалени', 'Steel C45, teeth induction-hardened'),
        func: L(
          `Задвижващото колело. Ролките сядат в гнездата му на делителната окръжност ø${nb(d.d1, 1)}: веригата не може да приплъзне – отношението е точно ${Z2}/${Z1}.`,
          `The driving sprocket. The rollers sit in its seats on the pitch circle ø${d.d1.toFixed(1)}: the chain cannot slip – the ratio is exactly ${Z2}/${Z1}.`,
        ),
        dims: [
          { label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${nb(d.d1, 2)} mm` },
          { label: L('Външен диаметър', 'Tip diameter'), value: `ø${nb(d.da1, 1)} mm` },
          { label: L('Обхват', 'Arc of contact'), value: `${deg(d.beta1)}°` },
        ],
      },
    },
    {
      id: 'washer1',
      body: 'driver',
      position: [0, 0, HUB1.z1],
      explode: { offset: [0, 0, 260], order: 6 },
      approach: [0, 0, 120],
      build: endWasher(62, 12),
      meta: {
        name: L('Челна шайба с болт M12', 'End washer with an M12 bolt'),
        label: L('Челна шайба', 'End washer'),
        material: L('Стомана S355', 'Steel S355'),
        func: L('Затваря колелото на вала по оста – шпонката предава момента, но не го държи да не се изплъзне.', 'Holds the sprocket on the shaft along the axis – the key passes the torque but does not stop it sliding off.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: 'ø62 mm' }],
      },
    },
    {
      id: 'chain',
      body: 'driver',
      position: [0, 0, 0],
      explode: { offset: [0, 140, 260], order: 7 },
      approach: [0, 90, 200],
      build: chain,
      drive: driveChain,
      meta: {
        name: L(`Ролкова верига ISO 606 ${CHAIN.name}, ${LINKS} звена`, `Roller chain ISO 606 ${CHAIN.name}, ${LINKS} links`),
        label: L('Верига', 'Chain'),
        material: L('Закалени стоманени пластини, ролки, втулки и щифтове', 'Hardened steel plates, rollers, bushes and pins'),
        func: L(
          `Горният клон е опънатият: ${nb(d.forces.F, 0)} N при ${nb(d.v, 2)} m/s. Долният виси свободно с ~${nb(0.02 * d.a, 0)} mm – веригата няма нужда от предварително опъване. Звената са четен брой и се затварят със съединително звено.`,
          `The upper side is the tight one: ${d.forces.F.toFixed(0)} N at ${d.v.toFixed(2)} m/s. The lower one hangs free by ~${(0.02 * d.a).toFixed(0)} mm – a chain needs no pretension. The links are an even number, closed by a connecting link.`,
        ),
        dims: [
          { label: L('Стъпка', 'Pitch'), value: `${nb(CHAIN.p, 1)} mm` },
          { label: L('Якост на скъсване', 'Tensile strength'), value: `${nb(CHAIN.Fu / 1000, 1)} kN` },
          { label: L('Дължина', 'Length'), value: `${nb(d.length, 1)} mm` },
        ],
      },
    },
    {
      id: 'drumShaft',
      body: 'drum',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 200], order: 2 },
      build: shaft(
        [
          { z0: DRUM_SHAFT.z0, z1: DRUM_SHELL.z0 - 30, r: BORE.drum / 2 },
          { z0: DRUM_SHELL.z0 - 30, z1: DRUM_SHELL.z1 + 30, r: DRUM_SHAFT.rIn },
          { z0: DRUM_SHELL.z1 + 30, z1: DRUM_SHAFT.z1, r: BORE.drum / 2 },
        ],
        { z0: (HUB2.z0 + HUB2.z1) / 2 - KEY_DRUM.L / 2, z1: (HUB2.z0 + HUB2.z1) / 2 + KEY_DRUM.L / 2, b: KEY_DRUM.b, t1: KEY_DRUM.t1 },
      ),
      meta: {
        name: L(`Вал на барабана ø${BORE.drum}`, `Drum shaft ø${BORE.drum}`),
        label: L('Вал на барабана', 'Drum shaft'),
        material: L('Стомана C45, шлифован', 'Steel C45, ground'),
        func: L(
          `Върти с ${nb(d.n2, 1)} min⁻¹ – наполовина на малкото колело – и носи ${nb(d.T2, 0)} N·m към барабана.`,
          `It turns at ${d.n2.toFixed(1)} min⁻¹ – half the speed of the small sprocket – and carries ${d.T2.toFixed(0)} N·m to the drum.`,
        ),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.drum} h7 / ø${2 * DRUM_SHAFT.rIn}` }],
      },
    },
    {
      id: 'rings',
      body: 'drum',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 120], order: 3 },
      build: bearingRings,
      meta: {
        name: L('Вътрешни пръстени на лагерите', 'Inner rings of the bearings'),
        label: L('Вътрешни пръстени', 'Inner rings'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L('Широките вътрешни пръстени се затягат с по два винта върху вала и се въртят с него.', 'The wide inner rings are locked on the shaft with two set screws each and turn with it.'),
        dims: [{ label: L('Отвор', 'Bore'), value: `ø${BORE.drum} mm` }],
      },
    },
    {
      id: 'drum',
      body: 'drum',
      position: [0, 0, (DRUM_SHELL.z0 + DRUM_SHELL.z1) / 2],
      fixed: true,
      castShadow: true,
      explode: { offset: [0, 0, -300], order: 2 },
      build: placed([0, 0, (DRUM_SHELL.z0 + DRUM_SHELL.z1) / 2], drum),
      meta: {
        name: L('Задвижващ барабан на лентов транспортьор', 'Head drum of a belt conveyor'),
        label: L('Барабан', 'Drum'),
        material: L('Заварена стомана, гумено покритие', 'Welded steel, rubber lagging'),
        func: L(
          `Барабан ø${2 * (DRUM_SHELL.r + DRUM_SHELL.lagging)} – лентата върви с ${nb((Math.PI * 2 * (DRUM_SHELL.r + DRUM_SHELL.lagging) * d.n2) / 60000, 2)} m/s. Гумата увеличава триенето с лентата, а леката бомбе я държи в средата. Самата лента не е показана.`,
          `A ø${2 * (DRUM_SHELL.r + DRUM_SHELL.lagging)} drum – the belt runs at ${((Math.PI * 2 * (DRUM_SHELL.r + DRUM_SHELL.lagging) * d.n2) / 60000).toFixed(2)} m/s. The rubber adds grip on the belt, the slight crown keeps it central. The belt itself is not shown.`,
        ),
        dims: [{ label: L('Диаметър × ширина', 'Diameter × width'), value: `ø${2 * (DRUM_SHELL.r + DRUM_SHELL.lagging)} × ${DRUM_SHELL.z1 - DRUM_SHELL.z0} mm` }],
      },
    },
    {
      id: 'key2',
      body: 'drum',
      position: [0, 0, (HUB2.z0 + HUB2.z1) / 2],
      explode: { offset: [0, 90, 0], order: 4 },
      approach: [0, 60, 0],
      build: key(KEY_DRUM, BORE.drum),
      meta: {
        name: L(`Шпонка ${KEY_DRUM.b} × ${KEY_DRUM.h} × ${KEY_DRUM.L}`, `Key ${KEY_DRUM.b} × ${KEY_DRUM.h} × ${KEY_DRUM.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45', 'Steel C45'),
        func: L(
          `Голямото колело носи двойния момент – шпонката е по-голяма: около ${nb(d.keyDrumP, 0)} MPa по страните ѝ.`,
          `The large sprocket carries twice the torque – the key is larger: about ${d.keyDrumP.toFixed(0)} MPa on its sides.`,
        ),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${KEY_DRUM.b} × ${KEY_DRUM.h} × ${KEY_DRUM.L} mm` }],
      },
    },
    {
      id: 'sprocket2',
      body: 'drum',
      position: [0, 0, CHAIN_Z],
      explode: { offset: [0, 0, 180], order: 5 },
      build: sprocket(Z2, LOOP.phase2, HUB2, BORE.drum, KEY_DRUM),
      meta: {
        name: L(`Верижно колело z = ${Z2}, ${CHAIN.name}`, `Sprocket z = ${Z2}, ${CHAIN.name}`),
        label: L('Голямо колело', 'Large sprocket'),
        material: L('Стомана C45, с олекотяващи отвори', 'Steel C45, with lightening holes'),
        func: L(
          `Задвижваното колело: два пъти повече зъби, наполовина обороти и ${nb(d.T2, 0)} N·m на барабана. Обхватът му е ${deg(d.beta2)}°.`,
          `The driven sprocket: twice the teeth, half the speed and ${d.T2.toFixed(0)} N·m at the drum. Its arc of contact is ${deg(d.beta2)}°.`,
        ),
        dims: [
          { label: L('Делителен диаметър', 'Pitch diameter'), value: `ø${nb(d.d2, 2)} mm` },
          { label: L('Външен диаметър', 'Tip diameter'), value: `ø${nb(d.da2, 1)} mm` },
        ],
      },
    },
    {
      id: 'washer2',
      body: 'drum',
      position: [0, 0, HUB2.z1],
      explode: { offset: [0, 0, 260], order: 6 },
      approach: [0, 0, 120],
      build: endWasher(72, 16),
      meta: {
        name: L('Челна шайба с болт M16', 'End washer with an M16 bolt'),
        label: L('Челна шайба', 'End washer'),
        material: L('Стомана S355', 'Steel S355'),
        func: L('Като на редуктора: държи колелото на вала по оста.', 'As on the gear unit: it holds the sprocket on the shaft along the axis.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: 'ø72 mm' }],
      },
    },
  ];
}
