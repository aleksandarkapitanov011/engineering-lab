/**
 * Parts of the V-belt drive. Fixed: the welded base frame, the two slide rails with their push screws, the motor
 * (common/machines.ts), the fan pedestal, the two pillow blocks and the spiral fan housing. Two turning bodies, both
 * about +z: the motor with its shaft end, key, small pulley and taper bush – and the belts, which run round their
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
import { circlePath, extrudeCentered, greaseNipple, keyedBorePath, merge, revolve, roundedRect, steppedShaft } from '../../three/geom';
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
  KEY_FAN,
  KEY_MOTOR,
  PILLOW,
  PILLOW_Z,
  PULLEY_W,
  RAIL,
  RAIL_H,
  SPA,
  beltLoop,
  type Drive,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = Math.PI / 180;
const FAN_COLOR = '#2c7a4b';
const PEDESTAL_COLOR = '#3a3f45';
const BLOCK_COLOR = '#2a2e33';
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
  paint.push(block((PED.x0 + PED.x1) / 2, (PED.z0 + PED.z1) / 2, PED.x1 - PED.x0 + 40, PED.z1 - PED.z0 + 40, yB - 12, 12, 3));
  paint.push(block(FAN.x, (HOUSING.z0 + HOUSING.z1) / 2, 420, HOUSING.z1 - HOUSING.z0 + 50, yB - 12, 12, 3));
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

/** The pedestal under the fan bearings: a top plate on two side plates, open front and back walls, gussets. */
function pedestal({ materials }: PartBuildContext) {
  const paint: THREE.BufferGeometry[] = [];
  const h = PED.top - yB;
  paint.push(block((PED.x0 + PED.x1) / 2, (PED.z0 + PED.z1) / 2, PED.x1 - PED.x0, PED.z1 - PED.z0, PED.top, 16, 4));
  for (const x of [PED.x0 + 6, PED.x1 - 6]) paint.push(block(x, (PED.z0 + PED.z1) / 2, 12, PED.z1 - PED.z0 - 30, yB, h, 2));
  // Front and back walls with a large opening.
  const wall = (z0: number, z1: number): THREE.BufferGeometry => {
    const o: Pt[] = [[PED.x0 + 12, yB], [PED.x1 - 12, yB], [PED.x1 - 12, PED.top], [PED.x0 + 12, PED.top]];
    const hole: Pt[] = [[PED.x0 + 40, yB + 40], [PED.x0 + 40, PED.top - 40], [PED.x1 - 40, PED.top - 40], [PED.x1 - 40, yB + 40]];
    return framePlate(o, [hole], z0, z1);
  };
  paint.push(wall(PED.z0 + 15, PED.z0 + 25), wall(PED.z1 - 25, PED.z1 - 15));
  // A foot plate with its bolts.
  paint.push(block((PED.x0 + PED.x1) / 2, (PED.z0 + PED.z1) / 2, PED.x1 - PED.x0 + 30, PED.z1 - PED.z0 + 10, yB, 12, 4));
  const dark: THREE.BufferGeometry[] = [];
  for (const x of [PED.x0 - 4, PED.x1 + 4]) for (const z of [PED.z0 + 10, (PED.z0 + PED.z1) / 2, PED.z1 - 10]) dark.push(boltAt(16, [x, yB + 12, z], 'y+'));
  return meshes([
    [paint, materials.paint(PEDESTAL_COLOR, 0.4, 0.55)],
    [dark, materials.darkSteel()],
  ]);
}

/** Two pillow blocks: a cast housing on a foot with two bolts, the ball-shaped seat, a grease nipple on top. */
function pillowBlocks({ materials }: PartBuildContext) {
  const cast: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const y0 = FAN.y - PILLOW.H;
  for (const z of PILLOW_Z) {
    cast.push(block(FAN.x, z, PILLOW.L, PILLOW.A - 14, y0, 16, 6));
    // The seat round the bearing: a bulged ring about the shaft.
    const prof: Pt[] = [[21, -PILLOW.A / 2 + 6], [PILLOW.R - 8, -PILLOW.A / 2 + 6], [PILLOW.R - 2, -PILLOW.A / 4], [PILLOW.R, 0], [PILLOW.R - 2, PILLOW.A / 4], [PILLOW.R - 8, PILLOW.A / 2 - 6], [21, PILLOW.A / 2 - 6], [21, -PILLOW.A / 2 + 6]];
    cast.push(revolve(prof, 48).translate(FAN.x, FAN.y, z));
    // The web from the seat down to the foot, wider at the bottom.
    cast.push(plateZ([[FAN.x - 62, y0 + 15], [FAN.x + 62, y0 + 15], [FAN.x + 34, FAN.y - 14], [FAN.x - 34, FAN.y - 14]], z - 12, z + 12));
    for (const s of [-1, 1]) {
      cast.push(block(FAN.x + (s * PILLOW.J) / 2, z, 30, PILLOW.A - 14, y0 + 14, 6, 6));
      dark.push(boltAt(PILLOW.bolt, [FAN.x + (s * PILLOW.J) / 2, y0 + 20, z], 'y+'));
    }
    steel.push(greaseNipple().translate(FAN.x, FAN.y + PILLOW.R - 1, z));
  }
  return meshes([
    [cast, materials.paint(BLOCK_COLOR, 0.35, 0.6)],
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
  return meshes([
    [paint, materials.paint(FAN_COLOR, 0.35, 0.5)],
    [dark, materials.darkSteel()],
    [seal, materials.darkSteel()],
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

/**
 * A V-belt pulley SPA with two grooves, centred at z = 0 (the belt plane): the rim with its grooves (revolved), the
 * web – solid on the small pulley, with four holes on the large one – and the hub with the tapered bore for the bush.
 */
const pulley = (dd: number) => ({ materials }: PartBuildContext) => {
  const r = dd / 2;
  const half = PULLEY_W / 2;
  const t = Math.tan((SPA.angle(dd) / 2) * deg);
  const ro = r + SPA.b;
  const rb = r - SPA.h;
  const rimIn = rb - 7;
  const prof: Pt[] = [[rimIn, -half], [ro - 1, -half], [ro, -half + 1]];
  for (const c of [-SPA.e / 2, SPA.e / 2]) {
    const top = SPA.bd / 2 + SPA.b * t;
    const bot = SPA.bd / 2 - SPA.h * t;
    prof.push([ro, c - top - 0.8], [ro - 0.6, c - top], [rb, c - bot], [rb, c + bot], [ro - 0.6, c + top], [ro, c + top + 0.8]);
  }
  prof.push([ro, half - 1], [ro - 1, half], [rimIn, half], [rimIn, -half]);
  const rim = revolve(prof, 96);
  const hubR = 40;
  const z0 = -BUSH.L / 2;
  const z1 = BUSH.L / 2;
  const hub = revolve([[bushR(z0) + 0.05, z0], [hubR, z0], [hubR + 1, z0 + 1], [hubR + 1, z1 - 1], [hubR, z1], [bushR(z1) + 0.05, z1], [bushR(z0) + 0.05, z0]], 64);
  // The web: an annulus from the hub to the rim, 12 mm thick, with lightening holes on the large pulley.
  const s = new THREE.Shape();
  s.absarc(0, 0, rimIn + 0.5, 0, Math.PI * 2, false);
  s.holes.push(circlePath(hubR - 0.5));
  if (rimIn - hubR > 30) for (let k = 0; k < 4; k++) s.holes.push(circlePath((rimIn - hubR) * 0.32, ((hubR + rimIn) / 2) * Math.cos(k * Math.PI / 2 + Math.PI / 4), ((hubR + rimIn) / 2) * Math.sin(k * Math.PI / 2 + Math.PI / 4)));
  const web = extrudeCentered(s, 12, { bevel: 1, curveSegments: 48 });
  return new THREE.Mesh(merge([rim, hub, web]), materials.paint('#30353a', 0.55, 0.45));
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
  const dark: THREE.BufferGeometry[] = [];
  // The slot of the split, and the two grub screws in their half-holes on the joint with the pulley.
  dark.push(new THREE.BoxGeometry(1.4, BUSH.D / 2 - bore / 2 - 0.5, BUSH.L + 0.2).translate(0, -(BUSH.D / 2 + bore / 2) / 2, 0));
  for (const a of [Math.PI / 6, Math.PI + Math.PI / 6]) dark.push(rodZ(BUSH.screwD / 2, z1 - 14, z1 + 0.3, (BUSH.D / 2 - 1) * Math.cos(a), (BUSH.D / 2 - 1) * Math.sin(a), 6));
  const out = new THREE.Group();
  out.add(new THREE.Mesh(geo, materials.steel()), new THREE.Mesh(merge(dark), materials.darkSteel()));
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
      idx.push(a, a + np, b, b, a + np, b + np);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g.toNonIndexed();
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
  g.add(new THREE.Mesh(merge([beltGeometry(BELT_Z - SPA.e / 2), beltGeometry(BELT_Z + SPA.e / 2)]), materials.paint(BELT_COLOR, 0.05, 0.8)));
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(16, 0.4, 6), materials.paint('#d8d4c8', 0.1, 0.7), 2 * MARKS_PER_BELT);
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
