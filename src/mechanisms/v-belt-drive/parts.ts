/**
 * Parts of the V-belt drive. Fixed: the welded base frame, the two slide rails with their push screws, the motor
 * (common/machines.ts), the fan pedestal, the two pillow blocks, the spiral fan housing and the idler arm. Three turning
 * bodies, all about +z: the idler pulley on its stub; the motor with its shaft end, key, small pulley and taper bush – and the belts, which run round their
 * loop instead of turning; the fan with its shaft, bearing inner rings, key, large pulley, taper bush and impeller.
 *
 * Intended contacts: each bush in its pulley (taper on taper) and on its shaft and key; the belts on the flanks of
 * the grooves (they never touch the groove bottom); the motor feet on the rails, the rails, the pedestal and the
 * housing feet on the base frame; the pillow blocks on the pedestal; the fan shaft in the bearing inner rings. The
 * shaft passes the front wall of the housing through a hole 5 mm larger than itself.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { circlePath, creased, extrudeCentered, greaseNipple, keyedBorePath, merge, revolve, roundedRect, steppedShaft } from '../../three/geom';
import { block, boltAt, buildMotor, IEC132, MOTOR_LENGTH, plateX, plateZ, rodX, rodZ } from '../common/machines';
import {
  BASE,
  BASE_TOP,
  BELT_Z,
  BORE,
  BUSH,
  D0,
  D1,
  D2,
  FAN,
  FAN_WHEEL,
  HOUSING,
  IDLER,
  IDLER_C,
  KEY_FAN,
  KEY_MOTOR,
  LD,
  PILLOW,
  PILLOW_Z,
  PULLEY_W,
  RAIL,
  RAIL_H,
  SPA,
  SPAN_NORMALS,
  beltLoop,
  type Drive,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = Math.PI / 180;
const FAN_COLOR = '#2c7a4b';
const PEDESTAL_COLOR = '#3a3f45';
const BLOCK_COLOR = '#4d5966';
const RAIL_COLOR = '#43494f';
export const BELT_COLOR = '#1c1d1f';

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

/** A plate in the (x, y) plane with rectangular openings, extruded along z from z0 to z1. */
function framePlate(outline: Pt[], holes: Pt[][], z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}

type Kit = PartBuildContext['materials'];

/** Rubber, raw castings, phosphated steel: the studio kit gives every paint a clear coat, these surfaces have none. */
function matte(m: THREE.Material, roughness: number, metalness = 0): THREE.Material {
  const p = m as THREE.MeshPhysicalMaterial;
  p.metalness = metalness;
  p.roughness = roughness;
  if (p.clearcoat !== undefined) p.clearcoat = 0;
  return m;
}
const rubber = (materials: Kit): THREE.Material => matte(materials.paint('#151619', 0, 0.9), 0.8);

/** A plate in the (z, y) plane with openings, extruded along x from x0 to x1 (as plateX, with holes). */
function plateXHoles(outline: Pt[], holes: Pt[][], x0: number, x1: number): THREE.BufferGeometry {
  const v = ([z, y]: Pt): THREE.Vector2 => new THREE.Vector2(-z, y);
  const sh = new THREE.Shape(outline.map(v));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map(v)));
  return new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, 0, 0);
}

/** Corner points of a rectangle with rounded corners, centred at (cx, cy), counter-clockwise. */
function roundedPts(cx: number, cy: number, w: number, h: number, r: number, n = 5): Pt[] {
  const pts: Pt[] = [];
  const c: [number, number, number][] = [
    [cx + w / 2 - r, cy - h / 2 + r, -Math.PI / 2],
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cy - h / 2 + r, Math.PI],
  ];
  for (const [x, y, a0] of c) for (let k = 0; k <= n; k++) pts.push([x + r * Math.cos(a0 + (k / n) * (Math.PI / 2)), y + r * Math.sin(a0 + (k / n) * (Math.PI / 2))]);
  return pts;
}

/** Text on a plate, drawn as rows of small blocks – the way the motor nameplate does it. */
function textBlocks(text: string, x: number, y: number, z: number, glyph = 2.2, height = 3.2): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  let cx = x;
  for (const ch of text) {
    if (ch !== ' ') out.push(new THREE.BoxGeometry(ch === '1' || ch === 'I' ? glyph * 0.45 : glyph, height, 0.4).translate(cx, y, z));
    cx += glyph * 1.35;
  }
  return out;
}

// ------------------------------------------------------------------ Fixed parts

const yB = BASE_TOP;
/** Rows of motor feet along the shaft (world z) and their half-spacing across it (world x). */
const FOOT_Z = [-IEC132.footC, -IEC132.footC - IEC132.footB];
const FOOT_X = IEC132.footA / 2;
/** Pedestal of the fan bearings: its plan and the height of its top plate. */
const PED = { x0: FAN.x - 110, x1: FAN.x + 110, z0: -345, z1: 20, top: FAN.y - PILLOW.H - 18 };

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

/** The base frame: a rectangle of channels with cross members under the rails, the pedestal and the housing. */
function baseFrame({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [
    channelX(BASE.x0, BASE.x1, BASE.z1, -1),
    channelX(BASE.x0, BASE.x1, BASE.z0, 1),
    channelZ(BASE.z0 + 45, BASE.z1 - 45, BASE.x0, 1),
    channelZ(BASE.z0 + 45, BASE.z1 - 45, BASE.x1, -1),
  ];
  for (const x of [-150, 150, PED.x0 + 20, PED.x1 - 20]) paint.push(channelZ(BASE.z0 + 45, BASE.z1 - 45, x - 22, 1));
  // Top plates where the rails, the pedestal and the housing feet stand.
  for (const z of FOOT_Z) paint.push(block(0, z, RAIL.L + 20, RAIL.w + 30, yB - 12, 12, 3));
  paint.push(block((PED_FOOT.x0 + PED_FOOT.x1) / 2, (PED_FOOT.z0 + PED_FOOT.z1) / 2, PED_FOOT.x1 - PED_FOOT.x0 + 16, PED_FOOT.z1 - PED_FOOT.z0 + 16, yB - 12, 12, 3));
  paint.push(block(FAN.x, (HOUSING.z0 + HOUSING.z1) / 2, 420, HOUSING.z1 - HOUSING.z0 + 50, yB - 12, 12, 3));
  // Corner plates welded over the joints of the channels, and lifting holes through them.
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
  // Anchor bolts into the foundation at the corners and halfway along.
  for (const x of [BASE.x0 + 25, (BASE.x0 + BASE.x1) / 2, BASE.x1 - 25])
    for (const z of [BASE.z0 + 22, BASE.z1 - 22]) dark.push(boltAt(20, [x, yB - BASE.h + 8, z], 'y+'));
  return meshes([
    [paint, materials.paint(PEDESTAL_COLOR, 0.4, 0.55)],
    [dark, materials.darkSteel()],
  ]);
}

/** The two slide rails under the motor feet, each with its push screw at the far end from the fan side. */
function rails({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  for (const z of FOOT_Z) {
    // An inverted U: two webs and a top with a long slot for the foot bolts.
    const half = RAIL.w / 2;
    for (const s of [-1, 1]) paint.push(block(0, z + s * (half - 4), RAIL.L, 8, yB, RAIL_H - 6, 2));
    for (const s of [-1, 1]) paint.push(block(0, z + s * (half - 12), RAIL.L, 16, yB + RAIL_H - 6, 6, 2));
    // Lugs at the ends for the anchor bolts, and the block of the push screw on the right (away from the fan).
    for (const s of [-1, 1]) {
      paint.push(block(s * (RAIL.L / 2 + 18), z, 36, RAIL.w + 24, yB, 10, 4));
      dark.push(boltAt(14, [s * (RAIL.L / 2 + 18), yB + 10, z], 'y+'));
    }
    paint.push(block(RAIL.L / 2 - 14, z, 28, RAIL.w - 4, yB + RAIL_H, 30, 3));
    // Push screw M16 from the block to the foot: turned in, it moves the motor away from the fan and tightens the belts.
    const xs0 = FOOT_X + 22 + 1;
    steel.push(rodX(7.6, xs0, RAIL.L / 2 + 26, yB + RAIL_H + 14, z, 16));
    dark.push(boltAt(16, [RAIL.L / 2 + 26, yB + RAIL_H + 14, z], 'x+'));
    dark.push(new THREE.CylinderGeometry(13, 13, 12, 6).rotateZ(Math.PI / 2).translate(RAIL.L / 2 - 34, yB + RAIL_H + 14, z));
    // A scale on the top of the rail beside the foot: a mark every 5 mm over the travel, longer every 25 mm.
    for (let k = 0; k <= RAIL.travel / 5; k++) dark.push(new THREE.BoxGeometry(1, 0.4, k % 5 === 0 ? 9 : 5).translate(FOOT_X - RAIL.travel / 2 + 5 * k, yB + RAIL_H + 0.2, z + half - 4 - (k % 5 === 0 ? 4.5 : 2.5)));
  }
  return meshes([
    [paint, materials.paint(RAIL_COLOR, 0.45, 0.5)],
    [steel, materials.steel()],
    [dark, materials.darkSteel()],
  ]);
}

const MOTOR_MID = -MOTOR_LENGTH / 2;
/** The motor of the jaw coupling turned so its shaft points to +z, with its cable down to the base frame. */
function motor({ materials }: PartBuildContext) {
  const m = buildMotor(materials, {
    face: 0,
    cable: (g) => [
      g,
      new THREE.Vector3(g.x, g.y - 12, g.z + 30),
      new THREE.Vector3(g.x - 30, 20, 150),
      new THREE.Vector3(g.x - 80, yB + 30, 165),
      new THREE.Vector3(g.x - 160, yB + 7, 168),
      new THREE.Vector3(BASE.z0 + 60, yB + 7, 168),
    ],
  });
  m.rotation.y = -Math.PI / 2;
  return m;
}

/** Foot plate of the pedestal: wider on the free side (−x) and at the back for the gussets; the rails are at +x. */
const PED_FOOT = { x0: PED.x0 - 60, x1: PED.x1 + 15, z0: PED.z0 - 45, z1: PED.z1 + 5, h: 14 };

/**
 * The pedestal under the fan bearings, welded from plate: a foot plate bolted to the frame, two side walls and a
 * front and back wall with rounded openings, gussets on the free sides, the top plate with a machined pad under
 * each pillow block.
 */
function pedestal({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const f = PED_FOOT;
  const yF = yB + f.h;
  const h = PED.top - yF;
  paint.push(block((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, f.x1 - f.x0, f.z1 - f.z0, yB, f.h, 6));
  // Side walls (planes x = const) with a long opening.
  const zc = (PED.z0 + PED.z1) / 2;
  const side: Pt[] = [[PED.z1 - 10, yF], [PED.z0 + 10, yF], [PED.z0 + 10, PED.top], [PED.z1 - 10, PED.top]];
  const sideHole = roundedPts(zc, yF + h / 2, PED.z1 - PED.z0 - 120, h - 100, 26).reverse();
  paint.push(plateXHoles(side, [sideHole], PED.x0, PED.x0 + 12), plateXHoles(side, [sideHole], PED.x1 - 12, PED.x1));
  // Front and back walls (planes z = const) between the side walls.
  const cx = (PED.x0 + PED.x1) / 2;
  const wallPts: Pt[] = [[PED.x0 + 12, yF], [PED.x1 - 12, yF], [PED.x1 - 12, PED.top], [PED.x0 + 12, PED.top]];
  const wallHole = roundedPts(cx, yF + h / 2 - 10, PED.x1 - PED.x0 - 90, h - 120, 22).reverse();
  paint.push(framePlate(wallPts, [wallHole], PED.z0 + 10, PED.z0 + 20), framePlate(wallPts, [wallHole], PED.z1 - 20, PED.z1 - 10));
  // Gussets: two on the free side, two at the back.
  for (const zg of [PED.z0 + 60, PED.z1 - 60]) paint.push(plateZ([[PED.x0, yF], [PED.x0, yF + 130], [PED.x0 - 52, yF]], zg - 5, zg + 5));
  for (const xg of [PED.x0 + 45, PED.x1 - 45]) paint.push(plateX([[PED.z0 + 10, yF], [PED.z0 - 38, yF], [PED.z0 + 10, yF + 120]], xg - 5, xg + 5));
  // The top plate, a little over the walls, and the machined pads the pillow blocks stand on.
  paint.push(block(cx, zc, PED.x1 - PED.x0 + 16, PED.z1 - PED.z0 + 16, PED.top, 16, 4));
  for (const z of PILLOW_Z) steel.push(block(FAN.x, z, PILLOW.L + 8, PILLOW.A - 8, PED.top + 16, 2, 2));
  const dark: THREE.BufferGeometry[] = [];
  for (const [x, z] of [
    [f.x0 + 22, f.z0 + 22], [f.x0 + 22, f.z1 - 22], [f.x0 + 22, zc],
    [cx, f.z0 + 18], [PED.x1 - 12, f.z0 + 18], [PED.x0 + 10, f.z0 + 18],
  ] as [number, number][]) dark.push(boltAt(16, [x, yF, z], 'y+'));
  return meshes([
    [paint, materials.paint(PEDESTAL_COLOR, 0.4, 0.55)],
    [steel, materials.steel()],
    [dark, materials.darkSteel()],
  ]);
}

/** Bore of the pillow block housing and the faces of the bearing insert in it (outer ring, seals). */
const PB = { bore: 37, outer: 31.5, seal: 26.6, halfW: 12, bossHalf: 19 };

/**
 * Two cast pillow blocks: a foot with two slotted holes for the bolts, a body that rises from it with hollow-ground
 * flanks to the round boss, the boss with its grease nipple, and in its bore the bearing insert – outer ring and
 * the two rubber seals – whose wide inner ring turns with the shaft (part “rings”).
 */
function pillowBlocks({ materials }: PartBuildContext) {
  const cast: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const ring: THREE.BufferGeometry[] = [];
  const seals: THREE.BufferGeometry[] = [];
  const y0 = FAN.y - PILLOW.H;
  const footH = 15;
  const depth = PILLOW.A - 14;
  for (const z of PILLOW_Z) {
    // The foot: rounded ends, two slots along its length so the block can be lined up before the bolts are tightened.
    const foot = roundedRect(PILLOW.L, depth, 9);
    for (const sx of [-1, 1]) {
      const cx = (sx * PILLOW.J) / 2;
      const slot = new THREE.Path();
      slot.absarc(cx + 5, 0, 9, -Math.PI / 2, Math.PI / 2, false);
      slot.absarc(cx - 5, 0, 9, Math.PI / 2, (3 * Math.PI) / 2, false);
      foot.holes.push(slot);
    }
    cast.push(extrudeCentered(foot, footH, { bevel: 1.2, curveSegments: 10 }).rotateX(Math.PI / 2).translate(FAN.x, y0 + footH / 2, z));
    // Bosses round the slots, a little proud of the foot, where the washers seat.
    for (const sx of [-1, 1]) cast.push(block(FAN.x + (sx * PILLOW.J) / 2, z, 40, depth - 4, y0 + footH, 2, 8));
    // The body: from the foot up the sides of the boss, its flanks curved in (a cast shape), hollowed under the bore.
    const right: Pt[] = [];
    const n = 10;
    const xb = 74;
    const xt = 43;
    const yt = FAN.y - 8;
    const ft = y0 + footH;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      right.push([FAN.x + (1 - u) ** 2 * xb + 2 * u * (1 - u) * (xt + 4) + u * u * xt, (1 - u) ** 2 * ft + 2 * u * (1 - u) * (ft + 3) + u * u * yt]);
    }
    const th = Math.atan2(yt - FAN.y, xt);
    const arc: Pt[] = [];
    for (let k = 0; k <= 16; k++) {
      const a = th - ((Math.PI + 2 * th) * k) / 16; // from the right, down under the shaft, to the left
      arc.push([FAN.x + 39 * Math.cos(a), FAN.y + 39 * Math.sin(a)]);
    }
    const left = right.map(([x, y]) => [2 * FAN.x - x, y] as Pt).reverse();
    cast.push(plateZ([[FAN.x - xb, y0 + 2], [FAN.x + xb, y0 + 2], ...right, ...arc, ...left], z - 13, z + 13));
    // The boss: a ring about the shaft with a rounded outside, its faces set back from the bearing.
    const R = PILLOW.R;
    const bh = PB.bossHalf;
    cast.push(
      revolve(
        [[PB.bore, -bh + 1], [PB.bore + 1, -bh], [R - 6, -bh], [R - 2, -bh + 4], [R, -bh + 10], [R, bh - 10], [R - 2, bh - 4], [R - 6, bh], [PB.bore + 1, bh], [PB.bore, bh - 1], [PB.bore, -bh + 1]],
        64,
      ).translate(FAN.x, FAN.y, z),
    );
    // A small pad on top for the grease nipple.
    cast.push(new THREE.CylinderGeometry(7, 8, 8, 16).translate(FAN.x, FAN.y + R + 2, z));
    steel.push(greaseNipple().translate(FAN.x, FAN.y + R + 6, z));
    // The bearing insert seen in the bore: the outer ring and a seal on each side.
    ring.push(revolve([[PB.outer, -PB.halfW], [PB.bore, -PB.halfW], [PB.bore, PB.halfW], [PB.outer, PB.halfW], [PB.outer, -PB.halfW]], 64).translate(FAN.x, FAN.y, z));
    for (const sz of [-1, 1]) seals.push(revolve(sz < 0 ? [[PB.seal, -PB.halfW + 1.5], [PB.outer, -PB.halfW + 1.5]] : [[PB.outer, PB.halfW - 1.5], [PB.seal, PB.halfW - 1.5]], 64).translate(FAN.x, FAN.y, z));
    for (const sx of [-1, 1]) dark.push(boltAt(PILLOW.bolt, [FAN.x + (sx * PILLOW.J) / 2, y0 + footH + 2, z], 'y+'));
  }
  return meshes([
    [cast, materials.paint(BLOCK_COLOR, 0.35, 0.6)],
    [ring, materials.bearingSteel()],
    [seals, rubber(materials)],
    [dark, materials.darkSteel()],
    [steel, materials.chrome()],
  ]);
}

/** Radius of the fan housing at angle t (rad, counter-clockwise from +x seen from the front): a log spiral from the tongue. */
const T0 = HOUSING.tongueDeg * deg;
const SPIRAL_K = Math.log(HOUSING.rE / HOUSING.rT) / (2 * Math.PI - (T0 - Math.PI / 2));
export const housingRadius = (t: number): number => HOUSING.rT * Math.exp(SPIRAL_K * (t - T0));

/** Outline of the housing in (x, y): the spiral from the tongue round to the outlet, which leaves to the left at the top. */
function housingOutline(scale = 1): Pt[] {
  const pts: Pt[] = [];
  const t1 = 2 * Math.PI + Math.PI / 2;
  for (let k = 0; k <= 96; k++) {
    const t = T0 + ((t1 - T0) * k) / 96;
    const r = housingRadius(t) * scale;
    pts.push([FAN.x + r * Math.cos(t), FAN.y + r * Math.sin(t)]);
  }
  const top = FAN.y + HOUSING.rE * scale;
  const xEnd = FAN.x - HOUSING.ductL;
  pts.push([xEnd, top], [xEnd, FAN.y + HOUSING.rT * scale - 6]);
  return pts;
}

/**
 * The fan housing: the spiral body round a round chamber for the impeller, the front wall with the shaft hole, the
 * back wall with the inlet ring, the outlet flange, two feet and a cleaning door.
 */
function housing({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const outline = housingOutline();
  const chamber = (r: number): Pt[] => Array.from({ length: 64 }, (_, k) => [FAN.x + r * Math.cos((-k / 64) * 2 * Math.PI), FAN.y + r * Math.sin((-k / 64) * 2 * Math.PI)] as Pt);
  paint.push(framePlate(outline, [chamber(FAN_WHEEL.r + 6)], HOUSING.z0 + 5, HOUSING.z1 - 5));
  // Side walls a little larger than the body, so their edges stand out like the seams of a welded housing.
  const wide = housingOutline(1.015);
  paint.push(framePlate(wide, [chamber(HOUSING.inletR)], HOUSING.z0, HOUSING.z0 + 5));
  paint.push(framePlate(wide, [chamber(BORE.fan / 2 + 5)], HOUSING.z1 - 5, HOUSING.z1));
  // Inlet ring and cone on the back.
  paint.push(revolve(([[HOUSING.inletR, 0], [HOUSING.inletR + 40, 0], [HOUSING.inletR + 40, -10], [HOUSING.inletR + 8, -10], [HOUSING.inletR + 2, -60], [HOUSING.inletR - 6, -60], [HOUSING.inletR - 2, 0], [HOUSING.inletR, 0]] as Pt[]).reverse(), 72).translate(FAN.x, FAN.y, HOUSING.z0));
  // Outlet flange round the end of the duct.
  const xEnd = FAN.x - HOUSING.ductL;
  const yLo = FAN.y + HOUSING.rT - 6;
  const yHi = FAN.y + HOUSING.rE;
  const zc = (HOUSING.z0 + HOUSING.z1) / 2;
  const fw = HOUSING.z1 - HOUSING.z0;
  paint.push(plateX([[HOUSING.z0 - 25, yLo - 25], [HOUSING.z1 + 25, yLo - 25], [HOUSING.z1 + 25, yHi + 25], [HOUSING.z0 - 25, yHi + 25]] as Pt[], xEnd - 10, xEnd));
  // Two feet under the spiral, standing on the base frame.
  const yBottom = FAN.y - housingRadius(1.5 * Math.PI);
  for (const dx of [-130, 130]) {
    paint.push(block(FAN.x + dx, zc, 90, fw + 40, yB, 12, 4));
    paint.push(plateZ([[FAN.x + dx - 40, yB + 12], [FAN.x + dx + 40, yB + 12], [FAN.x + dx + 22, yBottom + 30], [FAN.x + dx - 22, yBottom + 30]], HOUSING.z0 + 10, HOUSING.z1 - 10));
  }
  // A bolted cleaning door on the front wall.
  paint.push(block(FAN.x - 170, HOUSING.z1 + 2, 90, 4, FAN.y + 140, 70, 6));
  const dark: THREE.BufferGeometry[] = [];
  // The opening of the outlet, seen dark.
  dark.push(plateX([[HOUSING.z0 + 4, yLo + 4], [HOUSING.z1 - 4, yLo + 4], [HOUSING.z1 - 4, yHi - 4], [HOUSING.z0 + 4, yHi - 4]] as Pt[], xEnd - 10.6, xEnd - 10.1));
  // Bolts: outlet flange, inlet ring, feet, cleaning door.
  for (let k = 0; k < 4; k++) {
    const z = HOUSING.z0 - 12 + ((fw + 24) * k) / 3;
    dark.push(boltAt(12, [xEnd - 10, yLo - 12, z], 'x-'), boltAt(12, [xEnd - 10, yHi + 12, z], 'x-'));
  }
  for (let k = 0; k < 3; k++) {
    const y = yLo + ((yHi - yLo) * (k + 0.5)) / 3;
    dark.push(boltAt(12, [xEnd - 10, y, HOUSING.z0 - 12], 'x-'), boltAt(12, [xEnd - 10, y, HOUSING.z1 + 12], 'x-'));
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 2 * Math.PI + Math.PI / 8;
    const r = HOUSING.inletR + 26;
    dark.push(boltAt(10, [0, 0, 0], 'z+').rotateY(Math.PI).translate(FAN.x + r * Math.cos(a), FAN.y + r * Math.sin(a), HOUSING.z0 - 10));
  }
  for (const dx of [-130, 130]) for (const dz of [-1, 1]) dark.push(boltAt(14, [FAN.x + dx, yB + 12, zc + dz * (fw / 2 + 8)], 'y+'));
  for (const [dx, dy] of [[-38, 8], [38, 8], [-38, 62], [38, 62]]) dark.push(boltAt(7, [FAN.x - 170 + dx, FAN.y + 140 + dy, HOUSING.z1 + 4], 'z+'));
  // A shaft seal plate on the front wall.
  const seal = [revolve([[BORE.fan / 2 + 1, 0], [46, 0], [46, 6], [BORE.fan / 2 + 1, 6], [BORE.fan / 2 + 1, 0]], 48).translate(FAN.x, FAN.y, HOUSING.z1)];
  // Angle-iron frames round both edges of the spiral, standing proud of the walls.
  // A C-shaped band: out along the spiral and the top of the duct, back along the inside.
  const spiralPts = (scale: number): Pt[] => housingOutline(scale).slice(0, 97);
  const band: Pt[] = [...spiralPts(1.045), [xEnd + 10, FAN.y + HOUSING.rE * 1.045], [xEnd + 10, FAN.y + HOUSING.rE * 0.995], ...spiralPts(0.995).reverse()];
  paint.push(framePlate(band, [], HOUSING.z0 - 4, HOUSING.z0 + 26), framePlate(band, [], HOUSING.z1 - 26, HOUSING.z1 + 4));
  // Two lifting lugs on top: one on the spiral, one on the duct.
  const tl = 2 * Math.PI + (75 * Math.PI) / 180;
  const lugs: [number, number][] = [
    [FAN.x + housingRadius(tl) * Math.cos(tl), FAN.y + housingRadius(tl) * Math.sin(tl)],
    [FAN.x - HOUSING.ductL + 90, FAN.y + HOUSING.rE * 1.045],
  ];
  for (const [x, y] of lugs) {
    const lug: Pt[] = [[x - 34, y - 6], [x + 34, y - 6], [x + 34, y + 20]];
    for (let k = 0; k <= 12; k++) lug.push([x + 34 * Math.cos((k / 12) * Math.PI), y + 20 + 30 * Math.sin((k / 12) * Math.PI)]);
    lug.push([x - 34, y + 20]);
    paint.push(framePlate(lug, [Array.from({ length: 24 }, (_, k) => [x + 14 * Math.cos((-k / 24) * 2 * Math.PI), y + 28 + 14 * Math.sin((-k / 24) * 2 * Math.PI)] as Pt)], zc - 8, zc + 8));
  }
  // The drain at the lowest point of the spiral: a welded socket and a hex plug.
  dark.push(new THREE.CylinderGeometry(16, 16, 18, 24).translate(FAN.x + 40, yBottom - 7, zc));
  dark.push(new THREE.CylinderGeometry(12, 12, 10, 6).translate(FAN.x + 40, yBottom - 21, zc));
  // The inlet guard on the back: rings and cross bars over the inlet cone.
  const guard: THREE.BufferGeometry[] = [];
  const zg = HOUSING.z0 - 62;
  for (const rr of [48, 92, 136, HOUSING.inletR - 2]) guard.push(new THREE.TorusGeometry(rr, rr > 160 ? 4 : 2.5, 8, Math.round(rr / 2.5)).translate(FAN.x, FAN.y, zg));
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4]) guard.push(new THREE.CylinderGeometry(3, 3, 2 * HOUSING.inletR - 6, 10).rotateZ(a).translate(FAN.x, FAN.y, zg - 3));
  // The nameplate and the arrow of the direction of rotation on the front wall.
  const zf = HOUSING.z1;
  const plate = [new THREE.BoxGeometry(96, 58, 1.2).translate(FAN.x + 175, FAN.y - 150, zf + 0.6)];
  const rows: THREE.BufferGeometry[] = textBlocks('RADIAL FAN', FAN.x + 175 - 30, FAN.y - 130, zf + 1.3, 3.6, 5);
  for (let k = 0; k < 4; k++) rows.push(new THREE.BoxGeometry(k % 2 ? 58 : 76, 2.4, 0.4).translate(FAN.x + 175 - (k % 2 ? 9 : 0), FAN.y - 144 - k * 8, zf + 1.4));
  for (const [dx, dy] of [[-42, 23], [42, 23], [-42, -23], [42, -23]]) rows.push(rodZ(2.2, zf + 1.2, zf + 2.4, FAN.x + 175 + dx, FAN.y - 150 + dy, 10));
  // The arrow runs counter-clockwise (as seen from the front), the way the pulleys turn.
  const arrow = new THREE.Shape();
  const r0 = 186;
  const r1 = 200;
  const a0 = (-50 * Math.PI) / 180;
  const a1 = (12 * Math.PI) / 180;
  arrow.absarc(0, 0, r1, a0, a1, false);
  const ah = (14 * Math.PI) / 180;
  arrow.lineTo((r1 + 12) * Math.cos(a1), (r1 + 12) * Math.sin(a1));
  arrow.lineTo(((r0 + r1) / 2) * Math.cos(a1 + ah), ((r0 + r1) / 2) * Math.sin(a1 + ah));
  arrow.lineTo((r0 - 12) * Math.cos(a1), (r0 - 12) * Math.sin(a1));
  arrow.absarc(0, 0, r0, a1, a0, true);
  const decal = [new THREE.ExtrudeGeometry(arrow, { depth: 0.6, bevelEnabled: false, curveSegments: 24 }).translate(FAN.x, FAN.y, zf + 0.1)];
  return meshes([
    [paint, materials.paint(FAN_COLOR, 0.35, 0.5)],
    [dark, materials.darkSteel()],
    [seal, materials.darkSteel()],
    [guard, materials.darkSteel()],
    [plate, materials.paint('#c9ced3', 0.7, 0.35)],
    [rows, matte(materials.paint('#1a1c1f', 0, 0.7), 0.7)],
    [decal, materials.paint('#c8312b', 0, 0.5)],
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

/** Radii of the taper of the bush: large end at the front (+z), the bush 25.4 long, centred at z = 0. */
const bushR = (z: number): number => BUSH.D / 2 - (BUSH.L / 2 - z) * Math.tan(BUSH.halfAngleDeg * deg);

/** A closed kidney-shaped opening between radii ra and rb, from angle a0 to a1 (a spoke gap of a cast pulley). */
function kidney(ra: number, rb: number, a0: number, a1: number, n = 14): THREE.Path {
  const rm = (ra + rb) / 2;
  const re = (rb - ra) / 2;
  const pts: THREE.Vector2[] = [];
  const at = (r: number, a: number): THREE.Vector2 => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
  for (let k = 0; k <= n; k++) pts.push(at(rb, a0 + ((a1 - a0) * k) / n));
  for (let k = 1; k < 6; k++) {
    const t = (k / 6) * Math.PI;
    const c = at(rm, a1);
    pts.push(new THREE.Vector2(c.x + re * Math.cos(a1 + t), c.y + re * Math.sin(a1 + t)));
  }
  for (let k = 0; k <= n; k++) pts.push(at(ra, a1 - ((a1 - a0) * k) / n));
  for (let k = 1; k < 6; k++) {
    const t = (k / 6) * Math.PI;
    const c = at(rm, a0);
    pts.push(new THREE.Vector2(c.x + re * Math.cos(a0 + Math.PI + t), c.y + re * Math.sin(a0 + Math.PI + t)));
  }
  return new THREE.Path(pts);
}

/** A quarter-round fillet (r, z) from p0 to p1 about the centre c, as a profile for revolve(). */
function fillet(c: Pt, rad: number, a0: number, a1: number, n = 5): Pt[] {
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = a0 + ((a1 - a0) * k) / n;
    return [c[0] + rad * Math.cos(a), c[1] + rad * Math.sin(a)] as Pt;
  });
}

export const PULLEY_HUB_R = 40;
const WEB_T = 12;

/**
 * A V-belt pulley SPA with two grooves, centred at z = 0 (the belt plane), cast iron and phosphated black: the grooves
 * and the lands between them machined bright, the rim, the web with cast fillets at the rim and the hub – solid on
 * the small pulley, five spokes on the large one – and the hub with the tapered bore for the bush.
 */
const pulley = (dd: number) => ({ materials }: PartBuildContext) => {
  const r = dd / 2;
  const half = PULLEY_W / 2;
  const t = Math.tan((SPA.angle(dd) / 2) * deg);
  const ro = r + SPA.b;
  const rb = r - SPA.h;
  const rimIn = rb - 7;
  // Machined: from the back corner over both grooves to the front corner.
  const groove: Pt[] = [[ro - 1, -half], [ro, -half + 1]];
  for (const c of [-SPA.e / 2, SPA.e / 2]) {
    const top = SPA.bd / 2 + SPA.b * t;
    const bot = SPA.bd / 2 - SPA.h * t;
    groove.push([ro, c - top - 0.8], [ro - 0.6, c - top], [rb, c - bot], [rb - 0.4, c], [rb, c + bot], [ro - 0.6, c + top], [ro, c + top + 0.8]);
  }
  groove.push([ro, half - 1], [ro - 1, half]);
  const bright = [revolve(groove, 128)];
  // Cast and phosphated: the faces of the rim, its inside, the web and the hub.
  const hubR = PULLEY_HUB_R;
  const z0 = -BUSH.L / 2;
  const z1 = BUSH.L / 2;
  const cast: THREE.BufferGeometry[] = [
    revolve([[rimIn + 1.5, -half], [ro - 1, -half]], 128),
    revolve([[ro - 1, half], [rimIn + 1.5, half], [rimIn, half - 1.5], [rimIn, -half + 1.5], [rimIn + 1.5, -half]], 128),
    revolve([[bushR(z0) + 0.05, z0], [hubR - 1, z0], [hubR, z0 + 1], [hubR, z1 - 1], [hubR - 1, z1], [bushR(z1) + 0.05, z1], [bushR(z0) + 0.05, z0]], 72),
  ];
  // Fillets where the web meets the hub and the rim, on both sides.
  const f = 5;
  const w = WEB_T / 2;
  cast.push(revolve(fillet([hubR + f, -w - f], f, Math.PI, Math.PI / 2), 72), revolve(fillet([hubR + f, w + f], f, -Math.PI / 2, -Math.PI), 72));
  cast.push(revolve(fillet([rimIn - f, -w - f], f, Math.PI / 2, 0), 96), revolve(fillet([rimIn - f, w + f], f, 0, -Math.PI / 2), 96));
  // The web: solid on the small pulley, five spokes with kidney-shaped gaps on the large one.
  const web = new THREE.Shape();
  web.absarc(0, 0, rimIn + 0.5, 0, Math.PI * 2, false);
  web.holes.push(circlePath(hubR - 0.5));
  const ra = hubR + 9;
  const rbk = rimIn - 9;
  if (rbk - ra > 20) {
    const n = 5;
    // Half the angle between two gaps: half a spoke (11) plus the round end of the gap, at the middle radius.
    const spoke = (11 + (rbk - ra) / 2) / ((ra + rbk) / 2);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI + Math.PI / 2;
      web.holes.push(kidney(ra, rbk, a + spoke, a + (2 * Math.PI) / n - spoke));
    }
  }
  cast.push(extrudeCentered(web, WEB_T, { bevel: 1.2, curveSegments: 64 }));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge(cast), matte(materials.paint('#22262b', 0, 0.5), 0.55)));
  g.add(new THREE.Mesh(merge(bright), materials.steel()));
  return g;
};

/** The taper bush 1610: the split cone with its keyed bore, centred at z = 0, and its two grub screws on the front. */
const bush = (bore: number, k: { b: number; t2: number }) => ({ materials }: PartBuildContext) => {
  const z0 = -BUSH.L / 2;
  const z1 = BUSH.L / 2;
  const s = new THREE.Shape();
  s.absarc(0, 0, BUSH.D / 2, 0, Math.PI * 2, false);
  s.holes.push(keyedBorePath(bore / 2 + 0.05, k.b + 0.1, k.t2 + 0.1));
  // Build the cone as an extrusion with the keyed bore and taper it by moving the outer vertices.
  const g = new THREE.ExtrudeGeometry(s, { depth: BUSH.L, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, z0);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let n = 0; n < pos.count; n++) {
    const x = pos.getX(n);
    const y = pos.getY(n);
    const rr = Math.hypot(x, y);
    if (rr > BUSH.D / 2 - 0.01) {
      const R = bushR(pos.getZ(n)) - 0.1;
      pos.setXY(n, (x / rr) * R, (y / rr) * R);
    }
  }
  g.computeVertexNormals();
  const geo = g.rotateZ(Math.PI / 2);
  const screws: THREE.BufferGeometry[] = [];
  const black: THREE.BufferGeometry[] = [];
  // The slot of the split.
  black.push(new THREE.BoxGeometry(1.4, BUSH.D / 2 - bore / 2 - 0.5, BUSH.L + 0.2).translate(0, -(BUSH.D / 2 + bore / 2) / 2, 0));
  // Two socket set screws in their half-holes on the joint with the pulley, each with its hexagon socket.
  const rs = BUSH.D / 2 - 1;
  for (const a of [Math.PI / 6, Math.PI + Math.PI / 6]) {
    const x = rs * Math.cos(a);
    const y = rs * Math.sin(a);
    screws.push(rodZ(BUSH.screwD / 2, z1 - 14, z1 + 0.3, x, y, 20));
    black.push(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 6).rotateX(Math.PI / 2).translate(x, y, z1 + 0.35));
  }
  // The third hole, threaded in the bush only, stays empty: a screw turned into it pushes the bush out.
  const af = -Math.PI / 6;
  black.push(new THREE.CylinderGeometry(BUSH.screwD / 2 - 0.4, BUSH.screwD / 2 - 0.4, 0.2, 20).rotateX(Math.PI / 2).translate(rs * Math.cos(af), rs * Math.sin(af), z1 + 0.06));
  // The size, cast into the face.
  black.push(...textBlocks('1610', -21, 17.5, z1 + 0.1, 1.6, 2.4));
  const out = new THREE.Group();
  out.add(
    new THREE.Mesh(geo, materials.darkSteel()),
    new THREE.Mesh(merge(screws), matte(materials.paint('#2a2c30', 0, 0.4), 0.38, 0.7)),
    new THREE.Mesh(merge(black), matte(materials.paint('#08090a', 0, 0.8), 0.8)),
  );
  return out;
};

/** The inner rings of the two insert bearings with their collars and set screws (they turn with the fan shaft). */
function bearingRings({ materials }: PartBuildContext) {
  const steel: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  for (const z of PILLOW_Z) {
    steel.push(revolve([[20, z - PILLOW.A / 2 - 10], [26, z - PILLOW.A / 2 - 10], [26, z + PILLOW.A / 2 + 4], [20, z + PILLOW.A / 2 + 4], [20, z - PILLOW.A / 2 - 10]], 48));
    for (const a of [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3]) dark.push(new THREE.CylinderGeometry(3.5, 3.5, 3, 6).translate(0, 26.6, z - PILLOW.A / 2 - 4).applyMatrix4(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2)));
  }
  return meshes([
    [steel, materials.bearingSteel()],
    [dark, materials.darkSteel()],
  ]);
}

/** The impeller: a back plate with its hub on the shaft, a front shroud round the eye and ten backward-curved blades. */
function impeller({ materials }: PartBuildContext) {
  const w = FAN_WHEEL;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(revolve([[20, w.z1 - 4], [w.r, w.z1 - 4], [w.r, w.z1 + 2], [44, w.z1 + 2], [44, w.z1 + 40], [20, w.z1 + 40], [20, w.z1 - 4]], 72));
  parts.push(revolve([[HOUSING.inletR - 4, w.z0 - 4], [HOUSING.inletR + 6, w.z0 - 4], [w.r, w.z0 + 18], [w.r, w.z0 + 24], [HOUSING.inletR + 2, w.z0 + 2], [HOUSING.inletR - 4, w.z0 + 2], [HOUSING.inletR - 4, w.z0 - 4]], 72));
  for (let k = 0; k < w.blades; k++) {
    const a0 = (k / w.blades) * 2 * Math.PI;
    const pts: Pt[] = [];
    const back: Pt[] = [];
    // Backward-curved: the blade leans against the turning direction (counter-clockwise) towards the tip.
    for (let j = 0; j <= 8; j++) {
      const r = 110 + ((w.r - 112) * j) / 8;
      const a = a0 - 0.55 * (j / 8) ** 1.2;
      const n = 2.2;
      pts.push([r * Math.cos(a) - n * Math.sin(a), r * Math.sin(a) + n * Math.cos(a)]);
      back.unshift([r * Math.cos(a) + n * Math.sin(a), r * Math.sin(a) - n * Math.cos(a)]);
    }
    parts.push(framePlate([...pts, ...back], [], w.z0 + 2, w.z1 - 4));
  }
  return new THREE.Mesh(merge(parts), materials.paint('#b9c1c8', 0.6, 0.4));
}

// ------------------------------------------------------------------ The idler (tensioner)

/** The slot of the idler arm: the stub can move this far either way along the push. */
const IDLER_SLOT = 18;
/** The arm plate in front of the pedestal (z), and the flange bolted to the pedestal's side wall (y). */
const ARM = { z0: 12, z1: 24, flangeY0: PED.top - 104, flangeY1: PED.top - 14, flangeZ0: -36 };

/** Convex hull of a set of points, counter-clockwise. */
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Pt, a: Pt, b: Pt): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Pt[] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: Pt[] = [];
  for (const q of p.reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}

/** A slot (stadium) of half-width r round the segment from a to b, counter-clockwise. */
function stadium(a: Pt, b: Pt, r: number, n = 10): Pt[] {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const pts: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = ang - Math.PI / 2 + (Math.PI * k) / n;
    pts.push([b[0] + r * Math.cos(t), b[1] + r * Math.sin(t)]);
  }
  for (let k = 0; k <= n; k++) {
    const t = ang + Math.PI / 2 + (Math.PI * k) / n;
    pts.push([a[0] + r * Math.cos(t), a[1] + r * Math.sin(t)]);
  }
  return pts;
}

/**
 * The idler arm: a flange bolted through the pedestal's side wall, welded to a plate in front of the pedestal with a
 * slot along the push, the stub ø25 clamped in the slot by a nut behind the plate, and the nut and washer in front of
 * the idler that hold it on the stub. Built in world coordinates.
 */
function idlerArm({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const n = SPAN_NORMALS[0];
  const c = IDLER_C;
  const a: Pt = [c[0] - n[0] * IDLER_SLOT, c[1] - n[1] * IDLER_SLOT];
  const b: Pt = [c[0] + n[0] * IDLER_SLOT, c[1] + n[1] * IDLER_SLOT];
  const xw = PED.x1 + 12;
  // The plate: round the slot and down to the flange, clear of the top plate of the pedestal.
  const outline = hull([...stadium(a, b, 30), [xw, ARM.flangeY0], [xw, ARM.flangeY1], [xw + 26, ARM.flangeY0]]);
  paint.push(framePlate(outline, [stadium(a, b, IDLER.bore / 2 + 1).reverse()], ARM.z0, ARM.z1));
  // The flange on the outside face of the side wall, and a gusset between it and the plate.
  paint.push(plateX([[ARM.flangeZ0, ARM.flangeY0], [ARM.z1, ARM.flangeY0], [ARM.z1, ARM.flangeY1], [ARM.flangeZ0, ARM.flangeY1]], PED.x1, xw));
  paint.push(plateZ([[xw, ARM.flangeY0 + 8], [xw + 40, ARM.flangeY0 + 8], [xw, ARM.flangeY0 + 48]], ARM.z0 - 30, ARM.z0 - 20));
  for (const y of [ARM.flangeY0 + 22, ARM.flangeY1 - 22]) for (const z of [ARM.flangeZ0 + 16, ARM.z0 - 4]) dark.push(boltAt(12, [xw, y, z], 'x+'));
  // The stub: a collar behind the plate, through the slot, the bearing seat and the threaded end.
  const front = BELT_Z + PULLEY_W / 2;
  steel.push(rodZ(IDLER.bore / 2 + 9, ARM.z0 - 9, ARM.z0, c[0], c[1], 6));
  steel.push(rodZ(IDLER.bore / 2 + 7, ARM.z1, BELT_Z - PULLEY_W / 2 - 1, c[0], c[1], 32));
  steel.push(rodZ(IDLER.bore / 2, ARM.z0 - 9, front + 16, c[0], c[1], 32));
  // Washer and nut in front of the idler.
  steel.push(rodZ(IDLER.bore / 2 + 8, front + 1, front + 4, c[0], c[1], 32));
  dark.push(rodZ(IDLER.bore / 2 + 6, front + 4, front + 15, c[0], c[1], 6));
  return meshes([
    [paint, materials.paint(PEDESTAL_COLOR, 0.4, 0.55)],
    [steel, materials.steel()],
    [dark, materials.darkSteel()],
  ]);
}

/**
 * The idler pulley: SPA ø112 with two grooves like the drive pulleys, a solid web and a hub with the two sealed ball
 * bearings in it, centred at z = 0 (the belt plane).
 */
function idlerPulley({ materials }: PartBuildContext) {
  const r = IDLER.d / 2;
  const half = PULLEY_W / 2;
  const t = Math.tan((SPA.angle(IDLER.d) / 2) * deg);
  const ro = r + SPA.b;
  const rb = r - SPA.h;
  const groove: Pt[] = [[ro - 1, -half], [ro, -half + 1]];
  for (const cz of [-SPA.e / 2, SPA.e / 2]) {
    const top = SPA.bd / 2 + SPA.b * t;
    const bot = SPA.bd / 2 - SPA.h * t;
    groove.push([ro, cz - top - 0.8], [ro - 0.6, cz - top], [rb, cz - bot], [rb - 0.4, cz], [rb, cz + bot], [ro - 0.6, cz + top], [ro, cz + top + 0.8]);
  }
  groove.push([ro, half - 1], [ro - 1, half]);
  const rimIn = rb - 6;
  const hubR = IDLER.bearingD / 2 + 7;
  const bore = IDLER.bearingD / 2;
  const w = 7;
  const cast = [
    revolve([[rimIn + 1.5, -half], [ro - 1, -half]], 96),
    revolve([[ro - 1, half], [rimIn + 1.5, half], [rimIn, half - 1.5], [rimIn, w], [hubR, w], [hubR, half - 1], [hubR - 1, half], [bore, half], [bore, -half], [hubR - 1, -half], [hubR, -half + 1], [hubR, -w], [rimIn, -w], [rimIn, -half + 1.5], [rimIn + 1.5, -half]], 96),
  ];
  // The two bearings, seen on the hub faces: the outer ring, the rubber seal, the inner ring on the stub.
  const bright: THREE.BufferGeometry[] = [revolve(groove, 128)];
  const seal: THREE.BufferGeometry[] = [];
  const ri = IDLER.bore / 2;
  const face = (r0: number, r1: number, z: number): THREE.BufferGeometry => revolve(z > 0 ? [[r1, z], [r0, z]] : [[r0, z], [r1, z]], 48);
  for (const z of [-half + 0.5, half - 0.5]) {
    bright.push(face(bore - 3, bore, z), face(ri, ri + 4, z));
    seal.push(face(ri + 4, bore - 3, z + (z > 0 ? -0.6 : 0.6)));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge(cast), matte(materials.paint('#22262b', 0, 0.5), 0.55)));
  g.add(new THREE.Mesh(merge(bright), materials.steel()));
  g.add(new THREE.Mesh(merge(seal), rubber(materials)));
  return g;
}

/** The belt profile across its width (w) and depth from the datum line (r, outwards positive). */
function beltProfile(): Pt[] {
  const t = Math.tan(19 * deg);
  const top = SPA.datumBelow;
  const bot = top - SPA.height;
  const hw = (r: number): number => SPA.bd / 2 - 0.15 + r * t;
  return [[bot, -hw(bot)], [bot, hw(bot)], [top - 0.8, hw(top)], [top, hw(top) - 0.8], [top, -hw(top) + 0.8], [top - 0.8, -hw(top)]];
}

/** Sweeps the profile along the belt loop at z = zc (world = motor body frame). */
function beltGeometry(zc: number): THREE.BufferGeometry {
  const loop = beltLoop(3);
  const prof = beltProfile();
  const np = prof.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const { p, n } of loop) for (const [r, w] of prof) pos.push(p[0] + n[0] * r, p[1] + n[1] * r, zc + w);
  for (let i = 0; i < loop.length - 1; i++)
    for (let k = 0; k < np; k++) {
      const a = i * np + k;
      const b = i * np + ((k + 1) % np);
      // Wound so that the faces look outwards: the loop runs counter-clockwise, the section round its inside.
      idx.push(a, b, a + np, b, b + np, a + np);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  // Smooth along the loop, hard at the corners of the section.
  return creased(g.toNonIndexed(), 40);
}

/** Marks printed on the back of each belt: they run round with the belt and show it moving. */
export const MARKS_PER_BELT = 7;
const LOOP = beltLoop(3);
const LOOP_LEN = LOOP[LOOP.length - 1].s;
function loopAt(s: number): { p: [number, number]; n: [number, number] } {
  const u = ((s % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
  let lo = 0;
  let hi = LOOP.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (LOOP[mid].s <= u) lo = mid;
    else hi = mid;
  }
  const a = LOOP[lo];
  const b = LOOP[hi];
  const f = (u - a.s) / Math.max(1e-9, b.s - a.s);
  const n0 = a.n[0] + (b.n[0] - a.n[0]) * f;
  const n1 = a.n[1] + (b.n[1] - a.n[1]) * f;
  const nl = Math.hypot(n0, n1);
  return { p: [a.p[0] + (b.p[0] - a.p[0]) * f, a.p[1] + (b.p[1] - a.p[1]) * f], n: [n0 / nl, n1 / nl] };
}

/** The belts: two SPA belts in the grooves, and their printed marks, moved along the loop by the motor angle. */
function belts({ materials }: PartBuildContext) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(merge([beltGeometry(BELT_Z - SPA.e / 2), beltGeometry(BELT_Z + SPA.e / 2)]), rubber(materials)));
  // The print on the back of the belt: section, length and standard, in white.
  const print = merge(textBlocks(`SPA ${LD} ISO 4184`, -22, 0, 0, 1.7, 3.6)).rotateX(Math.PI / 2);
  const marks = new THREE.InstancedMesh(print, matte(materials.paint('#e4e1d8', 0, 0.7), 0.7), 2 * MARKS_PER_BELT);
  marks.name = 'marks';
  g.add(marks);
  placeMarks(g, 0);
  return g;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
/** Places the marks for a motor angle (rad): the belt has moved by angle × the datum radius of the motor pulley. */
function placeMarks(obj: THREE.Object3D, angle: number): void {
  const marks = obj.getObjectByName('marks') as THREE.InstancedMesh | undefined;
  if (!marks) return;
  const shift = angle * (D1 / 2);
  for (let b = 0; b < 2; b++)
    for (let k = 0; k < MARKS_PER_BELT; k++) {
      const { p, n } = loopAt(shift + ((k + 0.37 * b) / MARKS_PER_BELT) * LOOP_LEN);
      tmpQ.setFromUnitVectors(UP, tmpV.set(n[0], n[1], 0));
      const r = SPA.datumBelow + 0.15;
      tmpM.compose(tmpV.set(p[0] + n[0] * r, p[1] + n[1] * r, BELT_Z + (b ? SPA.e / 2 : -SPA.e / 2)), tmpQ, ONE);
      marks.setMatrixAt(b * MARKS_PER_BELT + k, tmpM);
    }
  marks.instanceMatrix.needsUpdate = true;
  marks.computeBoundingSphere();
}

// ------------------------------------------------------------------ Part list

const motorMeta = (d: Drive): PartDef['meta'] => ({
  name: L('Асинхронен електродвигател', 'Induction motor'),
  label: L('Двигател', 'Motor'),
  material: L('Корпус от чугун или алуминий, IEC габарит 132', 'Cast iron or aluminium frame, IEC frame 132'),
  func: L(
    `Четириполюсен двигател ${nb(d.cfg.power, 1)} kW при ${d.cfg.rpm} min⁻¹: T = ${nb(d.T1, 1)} N·m. Стои на две опъвателни шини – с винтовете се отмества от вентилатора и опъва ремъците.`,
    `A four-pole motor of ${d.cfg.power.toFixed(1)} kW at ${d.cfg.rpm} min⁻¹: T = ${d.T1.toFixed(1)} N·m. It stands on two slide rails – the screws move it away from the fan and tension the belts.`,
  ),
  dims: [
    { label: L('Височина на оста', 'Shaft height'), value: `${IEC132.axisH} mm` },
    { label: L('Вал', 'Shaft'), value: `ø${BORE.motor} k6 × 80` },
  ],
});

export function makeParts(d: Drive = D0): PartDef[] {
  const pedC: [number, number, number] = [(PED.x0 + PED.x1) / 2, (yB + PED.top) / 2, (PED.z0 + PED.z1) / 2];
  const housC: [number, number, number] = [FAN.x, FAN.y, (HOUSING.z0 + HOUSING.z1) / 2];
  const baseC: [number, number, number] = [(BASE.x0 + BASE.x1) / 2, yB - BASE.h / 2, (BASE.z0 + BASE.z1) / 2];
  const railC: [number, number, number] = [0, yB + RAIL_H / 2, (FOOT_Z[0] + FOOT_Z[1]) / 2];
  const pillowC: [number, number, number] = [FAN.x, FAN.y - PILLOW.H / 2, (PILLOW_Z[0] + PILLOW_Z[1]) / 2];
  const fanShaftEnd = 80;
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
          'Носи двигателя и вентилатора на обща основа, за да не се разминават шайбите. Ремъците дърпат двата вала един към друг – рамата трябва да не се огъва.',
          'Carries the motor and the fan on one base so the pulleys stay in line. The belts pull the two shafts towards each other – the frame must not bend.',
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
          `Двигателят се плъзга по тях с ±${RAIL.travel} mm: при монтаж се доближава, за да влязат ремъците без насилие, после винтовете го отместват, докато ремъците се опънат. Болтовете на краката се затягат накрая.`,
          `The motor slides on them by ±${RAIL.travel} mm: for fitting it moves closer so the belts go on without force, then the screws push it back until the belts are tight. The foot bolts are tightened last.`,
        ),
        dims: [{ label: L('Дължина', 'Length'), value: `${RAIL.L} mm` }],
      },
    },
    {
      id: 'motor',
      position: [0, 0, MOTOR_MID],
      fixed: true,
      explode: { offset: [280, 0, 0], order: 1 },
      build: placed([0, 0, MOTOR_MID], motor),
      meta: motorMeta(d),
    },
    {
      id: 'pedestal',
      position: pedC,
      fixed: true,
      explode: { offset: [-120, -60, 0], order: 1 },
      build: placed(pedC, pedestal),
      meta: {
        name: L('Стойка на лагерите', 'Bearing pedestal'),
        label: L('Стойка', 'Pedestal'),
        material: L('Заварена стомана S235', 'Welded steel S235'),
        func: L('Вдига вала на вентилатора на височината му и носи двата лагерни корпуса.', 'Raises the fan shaft to its height and carries the two pillow blocks.'),
        dims: [{ label: L('Височина', 'Height'), value: `${Math.round(PED.top - yB)} mm` }],
      },
    },
    {
      id: 'pillows',
      position: pillowC,
      fixed: true,
      explode: { offset: [0, 140, 0], order: 3 },
      build: placed(pillowC, pillowBlocks),
      meta: {
        name: L('Лагерни корпуси с търкалящи лагери ø40', 'Pillow blocks with ball bearings ø40'),
        label: L('Лагерни корпуси', 'Pillow blocks'),
        material: L('Чугунен корпус, лагер със сферична външна повърхнина', 'Cast iron housing, bearing with a spherical outer ring'),
        func: L(
          `Носят вала на вентилатора. Предният поема и силата от ремъците: около ${nb(d.forces.shaftMin / 1000, 2)}–${nb(d.forces.shaftMax / 1000, 2)} kN – повече от теглото на работното колело.`,
          `They carry the fan shaft. The front one also takes the pull of the belts: about ${(d.forces.shaftMin / 1000).toFixed(2)}–${(d.forces.shaftMax / 1000).toFixed(2)} kN – more than the weight of the impeller.`,
        ),
        dims: [
          { label: L('Височина на оста', 'Centre height'), value: `${nb(PILLOW.H, 1)} mm` },
          { label: L('Между болтовете', 'Bolt spacing'), value: `${PILLOW.J} mm` },
        ],
      },
    },
    {
      id: 'housing',
      position: housC,
      fixed: true,
      explode: { offset: [-200, 0, -260], order: 1 },
      build: placed(housC, housing),
      meta: {
        name: L('Спирален корпус на вентилатора', 'Spiral fan housing'),
        label: L('Корпус', 'Housing'),
        material: L('Заварена стоманена ламарина, боядисана', 'Welded steel sheet, painted'),
        func: L(
          'Въздухът влиза по оста отзад, колелото го хвърля навън, а спиралата го събира и го води към изхода горе вляво. Сечението ѝ расте по посоката на въртене.',
          'Air comes in along the axis at the back, the impeller throws it outwards, and the spiral gathers it and leads it to the outlet at the top left. Its section grows in the direction of turning.',
        ),
        dims: [{ label: L('Вход', 'Inlet'), value: `ø${2 * HOUSING.inletR} mm` }],
      },
    },
    {
      id: 'motorShaft',
      body: 'motor',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, -200], order: 1 },
      build: shaft(
        [{ z0: -45, z1: 0, r: 24 }, { z0: 0, z1: 80, r: BORE.motor / 2 }],
        { z0: BELT_Z - KEY_MOTOR.L / 2, z1: BELT_Z + KEY_MOTOR.L / 2, b: KEY_MOTOR.b, t1: KEY_MOTOR.t1 },
      ),
      meta: {
        name: L('Вал на двигателя ø38 × 80', 'Motor shaft end ø38 × 80'),
        label: L('Вал на двигателя', 'Motor shaft'),
        material: L('Стомана C45', 'Steel C45'),
        func: L('Краят на ротора, стандартен за габарит 132. Шайбата стои близо до лагера – колкото по-навън, толкова по-голямо огъване от ремъците.', 'The end of the rotor, standard for frame 132. The pulley sits close to the bearing – the further out, the more the belts bend the shaft.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.motor} k6` }],
      },
    },
    {
      id: 'keyMotor',
      body: 'motor',
      position: [0, 0, BELT_Z],
      explode: { offset: [0, 90, 0], order: 5 },
      approach: [0, 60, 0],
      build: key(KEY_MOTOR, BORE.motor),
      meta: {
        name: L(`Шпонка ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L}`, `Key ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45', 'Steel C45'),
        func: L('Втулката държи с триене; шпонката е резерв – поема момента само ако втулката е недозатегната и превърти.', 'The bush grips by friction; the key is a reserve – it takes the torque only if the bush is undertightened and slips.'),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L} mm` }],
      },
    },
    {
      id: 'pulley1',
      body: 'motor',
      position: [0, 0, BELT_Z],
      explode: { offset: [0, 0, 170], order: 4 },
      build: pulley(D1),
      meta: {
        name: L(`Клиноремъчна шайба SPA ø${D1}, 2 канала`, `V-belt pulley SPA ø${D1}, 2 grooves`),
        label: L('Малка шайба', 'Small pulley'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          `Задвижващата шайба. Ремъците я обхващат по ${nb((d.beta1 * 180) / Math.PI, 0)}° – тя решава колко могат да предадат, преди да приплъзнат.`,
          `The driving pulley. The belts wrap it by ${((d.beta1 * 180) / Math.PI).toFixed(0)}° – it decides how much they can pass before they slip.`,
        ),
        dims: [
          { label: L('Изчислителен диаметър', 'Datum diameter'), value: `ø${D1} mm` },
          { label: L('Външен диаметър', 'Outside diameter'), value: `ø${nb(D1 + 2 * SPA.b, 1)} mm` },
          { label: L('Ъгъл на канала', 'Groove angle'), value: `${SPA.angle(D1)}°` },
        ],
      },
    },
    {
      id: 'bush1',
      body: 'motor',
      position: [0, 0, BELT_Z],
      explode: { offset: [0, 0, 290], order: 6 },
      approach: [0, 0, 140],
      build: bush(BORE.motor, KEY_MOTOR),
      meta: {
        name: L(`Конусна втулка 1610, отвор ø${BORE.motor}`, `Taper bush 1610, bore ø${BORE.motor}`),
        label: L('Втулка', 'Bush'),
        material: L('Чугун, разрязана по дължина', 'Cast iron, split along its length'),
        func: L(
          `Два винта я вкарват в конуса на шайбата; разрезът ѝ се свива и тя стиска вала. Затягане – на ред, до ${BUSH.screwTorque} N·m.`,
          `Two screws draw it into the taper of the pulley; its split closes and it grips the shaft. Tighten in turns, to ${BUSH.screwTorque} N·m.`,
        ),
        dims: [{ label: L('Дължина', 'Length'), value: `${nb(BUSH.L, 1)} mm` }],
      },
    },
    {
      id: 'belts',
      body: 'motor',
      position: [0, 0, 0],
      explode: { offset: [0, 120, 260], order: 7 },
      approach: [0, 80, 200],
      build: belts,
      drive: placeMarks,
      meta: {
        name: L(`Тесни клинови ремъци SPA ${d.cfg.Ld}, ${d.z} бр. (комплект)`, `Narrow V-belts SPA ${d.cfg.Ld}, set of ${d.z}`),
        label: L('Ремъци', 'Belts'),
        material: L('Гума с кордови нишки от полиестер, обвита', 'Rubber with polyester cords, wrapped'),
        func: L(
          `Предават момента с триене по стените на каналите – клинът ги вклинява и те държат около три пъти по-силно от плосък ремък. Долният клон е опънатият (~${nb(d.forces.F1, 0)} N на ремък), горният – отпуснатият (~${nb(d.forces.F2, 0)} N).`,
          `They pass the torque by friction on the walls of the grooves – the wedge jams them in and they grip about three times as hard as a flat belt. The lower strand is the tight side (~${d.forces.F1.toFixed(0)} N a belt), the upper the slack side (~${d.forces.F2.toFixed(0)} N).`,
        ),
        dims: [
          { label: L('Изчислителна дължина', 'Datum length'), value: `${d.cfg.Ld} mm` },
          { label: L('Скорост', 'Speed'), value: `${nb(d.v, 1)} m/s` },
        ],
      },
    },
    {
      id: 'idlerArm',
      position: [IDLER_C[0], IDLER_C[1], (ARM.flangeZ0 + ARM.z1) / 2],
      fixed: true,
      explode: { offset: [90, 40, 0], order: 1 },
      build: placed([IDLER_C[0], IDLER_C[1], (ARM.flangeZ0 + ARM.z1) / 2], idlerArm),
      meta: {
        name: L('Рамо на обтегача с ос ø25', 'Idler arm with its stub ø25'),
        label: L('Рамо на обтегача', 'Idler arm'),
        material: L('Стоманена ламарина S235, заварена; ос C45', 'Steel plate S235, welded; stub C45'),
        func: L(
          `Закрепено с четири болта за стойката на вентилатора. Оста на обтегача минава през слот по посоката на натиска (±${IDLER_SLOT} mm) и се затяга с гайката отзад – така ролката се избутва навън, когато ремъците се поразтегнат.`,
          `Held by four bolts on the fan pedestal. The stub of the idler goes through a slot along the push (±${IDLER_SLOT} mm) and is clamped by the nut behind – so the idler is moved out as the belts stretch.`,
        ),
        dims: [
          { label: L('Слот', 'Slot'), value: `${IDLER.bore + 2} × ${IDLER.bore + 2 + 2 * IDLER_SLOT} mm` },
          { label: L('Болтове', 'Bolts'), value: '4 × M12' },
        ],
      },
    },
    {
      id: 'idler',
      body: 'idler',
      position: [0, 0, BELT_Z],
      explode: { offset: [60, 90, 200], order: 5 },
      approach: [0, 0, 140],
      build: idlerPulley,
      meta: {
        name: L(`Обтяжна ролка SPA ø${IDLER.d}, 2 канала, лагери ${IDLER.bearing}`, `Idler pulley SPA ø${IDLER.d}, 2 grooves, bearings ${IDLER.bearing}`),
        label: L('Обтегач', 'Idler'),
        material: L('Сив чугун EN-GJL-250, два затворени сачмени лагера', 'Grey cast iron EN-GJL-250, two sealed ball bearings'),
        func: L(
          `Натиска отпуснатия клон отвътре с ${IDLER.push} mm и прибира удължението на ремъците, докато се разработват. Канален, защото е вътре в контура: ремъците минават по него като по шайба. Отзад би ги огъвал наобратно и би скъсил живота им.`,
          `It presses the slack strand from inside by ${IDLER.push} mm and takes up the stretch of the belts as they run in. Grooved, because it is inside the loop: the belts run on it as on a pulley. On their backs it would bend them the wrong way and shorten their life.`,
        ),
        dims: [
          { label: L('Изчислителен диаметър', 'Datum diameter'), value: `ø${IDLER.d} mm` },
          { label: L('Натиск', 'Push'), value: `${IDLER.push} mm` },
        ],
      },
    },
    {
      id: 'fanShaft',
      body: 'fan',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 200], order: 2 },
      build: shaft([{ z0: FAN_WHEEL.z1 - 10, z1: fanShaftEnd, r: BORE.fan / 2 }], { z0: BELT_Z - KEY_FAN.L / 2, z1: BELT_Z + KEY_FAN.L / 2, b: KEY_FAN.b, t1: KEY_FAN.t1 }),
      meta: {
        name: L(`Вал на вентилатора ø${BORE.fan}`, `Fan shaft ø${BORE.fan}`),
        label: L('Вал на вентилатора', 'Fan shaft'),
        material: L('Стомана C45, шлифован', 'Steel C45, ground'),
        func: L(
          `Носи работното колело отзад и голямата шайба отпред. Върти с n₂ = ${nb(d.n2, 0)} min⁻¹ – по-бавно от двигателя ${nb(d.i, 2)} пъти и още 1 % от приплъзването.`,
          `Carries the impeller at the back and the large pulley in front. It turns at n₂ = ${d.n2.toFixed(0)} min⁻¹ – ${d.i.toFixed(2)} times slower than the motor, and 1 % more from the slip.`,
        ),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${BORE.fan} h7` }],
      },
    },
    {
      id: 'rings',
      body: 'fan',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 120], order: 3 },
      build: bearingRings,
      meta: {
        name: L('Вътрешни пръстени на лагерите', 'Inner rings of the bearings'),
        label: L('Вътрешни пръстени', 'Inner rings'),
        material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
        func: L('Широките вътрешни пръстени се затягат с по два винта върху вала и се въртят с него.', 'The wide inner rings are locked on the shaft with two set screws each and turn with it.'),
        dims: [{ label: L('Отвор', 'Bore'), value: `ø${BORE.fan} mm` }],
      },
    },
    {
      id: 'impeller',
      body: 'fan',
      position: [0, 0, 0],
      fixed: true,
      castShadow: false,
      explode: { offset: [0, 0, -260], order: 2 },
      build: impeller,
      meta: {
        name: L('Работно колело', 'Impeller'),
        label: L('Колело', 'Impeller'),
        material: L('Стоманена ламарина, заварена и балансирана', 'Steel sheet, welded and balanced'),
        func: L(
          `${FAN_WHEEL.blades} назад извити лопатки. Мощността на вентилатора расте с куба на оборотите: 10 % повече обороти искат 33 % повече мощност.`,
          `${FAN_WHEEL.blades} backward-curved blades. The power of a fan grows with the cube of its speed: 10 % more speed needs 33 % more power.`,
        ),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${2 * FAN_WHEEL.r} mm` }],
      },
    },
    {
      id: 'keyFan',
      body: 'fan',
      position: [0, 0, BELT_Z],
      explode: { offset: [0, 90, 0], order: 5 },
      approach: [0, 60, 0],
      build: key(KEY_FAN, BORE.fan),
      meta: {
        name: L(`Шпонка ${KEY_FAN.b} × ${KEY_FAN.h} × ${KEY_FAN.L}`, `Key ${KEY_FAN.b} × ${KEY_FAN.h} × ${KEY_FAN.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45', 'Steel C45'),
        func: L('Като на двигателя: резерв, ако втулката превърти.', 'As on the motor: a reserve in case the bush slips.'),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${KEY_FAN.b} × ${KEY_FAN.h} × ${KEY_FAN.L} mm` }],
      },
    },
    {
      id: 'pulley2',
      body: 'fan',
      position: [0, 0, BELT_Z],
      explode: { offset: [0, 0, 170], order: 4 },
      build: pulley(D2),
      meta: {
        name: L(`Клиноремъчна шайба SPA ø${D2}, 2 канала`, `V-belt pulley SPA ø${D2}, 2 grooves`),
        label: L('Голяма шайба', 'Large pulley'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          `Задвижваната шайба: ${nb(d.i, 2)} пъти по-голяма, затова вентилаторът върти по-бавно и с ${nb(d.i, 2)} пъти по-голям момент (${nb(d.T2, 1)} N·m).`,
          `The driven pulley: ${d.i.toFixed(2)} times larger, so the fan turns slower and with ${d.i.toFixed(2)} times the torque (${d.T2.toFixed(1)} N·m).`,
        ),
        dims: [
          { label: L('Изчислителен диаметър', 'Datum diameter'), value: `ø${D2} mm` },
          { label: L('Външен диаметър', 'Outside diameter'), value: `ø${nb(D2 + 2 * SPA.b, 1)} mm` },
        ],
      },
    },
    {
      id: 'bush2',
      body: 'fan',
      position: [0, 0, BELT_Z],
      explode: { offset: [0, 0, 290], order: 6 },
      approach: [0, 0, 140],
      build: bush(BORE.fan, KEY_FAN),
      meta: {
        name: L(`Конусна втулка 1610, отвор ø${BORE.fan}`, `Taper bush 1610, bore ø${BORE.fan}`),
        label: L('Втулка', 'Bush'),
        material: L('Чугун, разрязана по дължина', 'Cast iron, split along its length'),
        func: L('Същият размер като на двигателя – една втулка 1610 приема валове до ø42.', 'The same size as on the motor – a 1610 bush takes shafts up to ø42.'),
        dims: [{ label: L('Отвор', 'Bore'), value: `ø${BORE.fan} mm` }],
      },
    },
  ];
}

/** The datum diameter of each pulley part, for the tests. */
export const PULLEY_DD: Record<string, number> = { pulley1: D1, pulley2: D2 };
