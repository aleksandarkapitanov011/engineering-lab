/**
 * The gearbox's case where the model's crankcase leaves it open: behind the cylinders the case's top had a
 * window over the shafts (x 656–722, z −70…+80, measured) and on the right, between the case's back wall and
 * the clutch cover, the countershaft's gears stood in the open. A cast lid closes the top, sloping down
 * forwards from the back wall's top to the crankcase's top between the cylinder banks, with three ribs on it
 * and bolted round its edges; a cast side cover closes the right, from the back wall round the clutch cover's
 * rim, bolted round its edge. Both stand clear of the gears inside: the countershaft's gears reach 482 mm up
 * and 81 mm out to the right, the clutch basket (inside the clutch cover's rim) 53 mm round the main shaft.
 * Built in mm in the bike's frame, on the engine, and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { castCase } from './look';
import { flangeHex, place } from './fasteners';
import { mergeAll } from './rearBrake';
import { S } from './params';
import { DRUM, MAIN, R_DRUM } from './gearbox';

/** The lid's top along x (mm): from the back wall's top down to the crankcase's top in front. */
const LID = { x0: 648, x1: 727, y0: 519, slope: -0.22, z0: -77, z1: 87, t: 6 };
const lidTop = (x: number): number => LID.y0 + LID.slope * (x - LID.x0);
/** The side cover: its plane (inner and outer face), its back and bottom edges, and the clutch cover's rim. */
const SIDE = { zIn: 83, zOut: 87, back: 612, bottom: 430 };
const RIM = { x: 709, y: 410, r: 84 };

/** A box between two corners (mm). */
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** The lid: a slab under the sloping top, its edges rounded over, and three ribs along it. */
function lid(): THREE.BufferGeometry[] {
  const { x0, x1, z0, z1, t } = LID;
  // Drawn in the x–y plane as the slab's side view (rounded at its top corners), pushed along z.
  const s = new THREE.Shape();
  const r = 3;
  s.moveTo(x0, lidTop(x0) - t);
  s.lineTo(x1, lidTop(x1) - t);
  s.lineTo(x1, lidTop(x1) - r);
  s.quadraticCurveTo(x1, lidTop(x1), x1 - r, lidTop(x1 - r));
  s.lineTo(x0 + r, lidTop(x0 + r));
  s.quadraticCurveTo(x0, lidTop(x0), x0, lidTop(x0) - r);
  s.closePath();
  const slab = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelOffset: -1.5, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, z0);
  // A skirt down the left edge onto the left wall's top (about 496 mm there).
  const skirt = box(x0 + 4, 490, z0, x1 - 2, lidTop(x1) - t + 1, z0 + 4);
  // Ribs: along x, 4 mm wide and 3.5 high, stopped short of the bolts at the ends.
  const ribs = [-30, 12, 54].map((z) => {
    const rs = new THREE.Shape();
    const a = x0 + 14;
    const b = x1 - 14;
    rs.moveTo(a, lidTop(a) - 1);
    rs.lineTo(b, lidTop(b) - 1);
    rs.lineTo(b - 3, lidTop(b) + 3.5);
    rs.lineTo(a + 3, lidTop(a) + 3.5);
    rs.closePath();
    return new THREE.ExtrudeGeometry(rs, { depth: 4, bevelEnabled: false }).translate(0, 0, z - 2);
  });
  return [slab, skirt, ...ribs];
}

/** The side cover's outline (x, y): from the back wall up and along under the lid, then round the clutch cover's rim. */
function sideOutline(): THREE.Shape {
  const { back, bottom } = SIDE;
  const s = new THREE.Shape();
  const a0 = Math.PI - Math.asin((bottom - RIM.y) / RIM.r); // where the rim meets the bottom edge
  const xEnd = LID.x1 - 1;
  const a1 = Math.acos((xEnd - RIM.x) / RIM.r); // where it meets the front edge
  s.moveTo(back, bottom);
  s.lineTo(RIM.x + RIM.r * Math.cos(a0), bottom);
  s.absarc(RIM.x, RIM.y, RIM.r, a0, a1, true);
  s.lineTo(xEnd, lidTop(xEnd) - 3);
  s.lineTo(back + 10, lidTop(back + 10) - 3);
  s.quadraticCurveTo(back, lidTop(back) - 3, back, lidTop(back) - 13);
  s.closePath();
  return s;
}

function side(): THREE.BufferGeometry[] {
  const { zIn, zOut } = SIDE;
  return [
    new THREE.ExtrudeGeometry(sideOutline(), { depth: zOut - zIn, bevelEnabled: true, bevelThickness: 1, bevelSize: 1.2, bevelOffset: -1.2, bevelSegments: 2, curveSegments: 24 }).translate(0, 0, zIn),
  ];
}

/**
 * The back wall: the model's crankcase is open behind the gearbox (x 612–616 there, from 306 to 500 mm up and
 * z −72…+85, measured: the shafts, forks and shift drum showed through). Its face carries on the plane the gear
 * sensor sits on (wiring.ts, FACE: x = 611.98 − 0.14 (y − 462) − 0.0195 (z + 15.5)), 3.5 mm thick, with a hole
 * for the sensor's shank; under the countershaft it steps forwards, clear of the shock's linkage behind it
 * (back to 640 mm) and of the shift drum and forks inside (from 673 mm), down to the sump; over the shafts a
 * roof runs from the face's top to the lid's back edge. The countershaft's 1st gear (34 mm tip radius round
 * x 652, y 448) runs 2.3 mm inside it. It stops 2 mm short of the clutch (its left face at z 82) and, right of
 * z 25, the step stops above the belly pan's inner sheet (sloping from 349 mm up at x 650 to 327 at x 680),
 * which closes it from there down.
 */
const BACK = { z0: -72, z1: 80, t: 3.5, face: [420, 504] as const, hole: { y: 462, z: -15.5, r: 4.8 }, sheet: { z: 25, y: 352 } };
const faceX = (y: number, z: number): number => 611.98 - 0.14 * (y - 462) - 0.0195 * (z + 15.5);

function back(): THREE.BufferGeometry[] {
  const { z0, z1, t, face, hole } = BACK;
  // The face, drawn in (−z, y) and pushed in along x, leaning as the plane does (a right-handed map).
  const s = new THREE.Shape();
  s.moveTo(-z1, face[0]);
  s.lineTo(-z0, face[0]);
  s.lineTo(-z0, face[1]);
  s.lineTo(-z1, face[1]);
  s.closePath();
  const h = new THREE.Path();
  h.absarc(-hole.z, hole.y, hole.r, 0, 2 * Math.PI, true);
  s.holes.push(h);
  const c = faceX(0, 0);
  const lean = new THREE.Matrix4().set(0.0195, -0.14, 1, c, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);
  const plate = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 24 }).applyMatrix4(lean);
  // A boss round the sensor's hole would foul its flange: the face stays flat there.
  // Under the countershaft: forwards and down to the sump (drawn in x–y, pushed along z).
  const xb = faceX(face[0], 0);
  const lower = (bottom: number): THREE.Shape =>
    new THREE.Shape([
      new THREE.Vector2(xb - 0.5, face[0] + 2),
      new THREE.Vector2(xb, face[0] - 3),
      new THREE.Vector2(658.5, 388),
      new THREE.Vector2(658.5, bottom),
      new THREE.Vector2(663, bottom),
      new THREE.Vector2(663, 390.5),
      new THREE.Vector2(xb + t + 0.5, face[0] + 2),
    ]);
  const { sheet } = BACK;
  const steps = [
    new THREE.ExtrudeGeometry(lower(306), { depth: sheet.z - z0, bevelEnabled: false }).translate(0, 0, z0),
    new THREE.ExtrudeGeometry(lower(sheet.y), { depth: z1 - sheet.z, bevelEnabled: false }).translate(0, 0, sheet.z),
  ];
  // The roof: from the face's top to the lid's back edge, over the shafts.
  const xt = faceX(face[1], 30);
  const roof = new THREE.Shape([
    new THREE.Vector2(xt + 0.3, face[1] - 3),
    new THREE.Vector2(xt - 0.3, face[1] + 1.5),
    new THREE.Vector2(LID.x0 + 3, lidTop(LID.x0 + 3) - 1),
    new THREE.Vector2(LID.x0 + 3, lidTop(LID.x0 + 3) - LID.t),
    new THREE.Vector2(xt + t, face[1] - 3),
  ]);
  const top = new THREE.ExtrudeGeometry(roof, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
  // Ribs across the lower step's back (3 mm proud), as cast.
  const ribs = [
    ...[326, 343].map((y) => box(655.5, y - 2, z0 + 10, 658.6, y + 2, sheet.z - 4)),
    ...[361, 377].map((y) => box(655.5, y - 2, z0 + 10, 658.6, y + 2, z1 - 8)),
  ];
  // Right of z 25, under the step's end: down behind the belly pan's inner sheet (it reaches back to x 645)
  // to the sump, and a shelf forwards to the step.
  const tail = [
    box(636, 306, sheet.z, 640.5, sheet.y + 4, z1),
    box(636, sheet.y, sheet.z, 663, sheet.y + 4, z1),
  ];
  // Behind the clutch (its basket comes back to 628 mm, at z 82 and out): the face carried on out to z 100 down
  // to 340 mm, clear of the frame's arm above (from 498 mm up, z 98 out).
  const corner = [box(faceX(490, 90), 340, z1 - 1, faceX(490, 90) + t + 2, 490, 100)];
  return [plate, ...steps, top, ...ribs, ...tail, ...corner];
}

/**
 * The gearbox's floor: the model's case is open under the shift drum and the forks (they come down to 305 mm).
 * A cast plate from the back wall's lower step forwards to the crankcase, from the left wall to where the belly
 * pan's inner sheet comes up under the gearbox (20 mm right of the middle). Right of that the floor runs at the
 * back wall's lower step's bottom (352 mm), over the sheet, either side of the shift drum, whose forks and detent
 * star hang down to the sheet itself.
 */
const FLOOR = { x0: 658.5, x1: 752, y: 300, t: 3, z: [-82, 20] as const, slot: { gap: 8, y: 352, z1: 80 } };
function floor(): THREE.BufferGeometry[] {
  const { slot } = FLOOR;
  return [
    box(FLOOR.x0, FLOOR.y, FLOOR.z[0], FLOOR.x1, FLOOR.y + FLOOR.t, FLOOR.z[1]),
    // Up onto the back wall's lower step (its bottom 306 mm).
    box(FLOOR.x0, FLOOR.y, FLOOR.z[0], FLOOR.x0 + 4.5, 309, FLOOR.z[1]),
    box(663, slot.y, FLOOR.z[1] - 1, DRUM.x - R_DRUM - slot.gap, slot.y + FLOOR.t, slot.z1),
    box(DRUM.x + R_DRUM + slot.gap, slot.y, FLOOR.z[1] - 1, FLOOR.x1, slot.y + FLOOR.t, slot.z1),
  ];
}

/**
 * Round the clutch, between the side cover and the clutch cover: the model's crankcase there was cut away round
 * the clutch basket (its room 70 mm round the main shaft), and from behind and above the basket showed. A cast
 * wall round it (CLUTCH_WALL: mm round the main shaft, thick, along the crank from the side cover's outer face
 * to under the clutch cover), over the top, down the back and on under the basket, where it starts at the back
 * wall's end (80 mm out); in front, as far out as the primary drive's idler turns (to 96 mm right of the middle),
 * the idler.
 */
const CLUTCH_WALL = { r: 63.5, t: 3, z: [86, 131] as const, idlerZ: 97, from: 45, to: 190, frontFrom: -20, low: { to: 335, z0: 80, z1: 131 } };
function clutchWall(): THREE.BufferGeometry[] {
  const { r, t, z, idlerZ, from, to, frontFrom, low } = CLUTCH_WALL;
  const deg = Math.PI / 180;
  const ring = (a0: number, a1: number, z0: number, z1: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.absarc(MAIN.x, MAIN.y, r + t, a0 * deg, a1 * deg, false);
    s.absarc(MAIN.x, MAIN.y, r, a1 * deg, a0 * deg, true);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, z0);
  };
  // In front the idler (forward of the main shaft, a little up) turns to 96 mm out: that stretch stands right of it.
  // Its open end under the basket, between the back wall's lower step and the wall, closed (the countershaft's
  // gears end 418 mm up, the clutch 82 mm out).
  const end = new THREE.BoxGeometry(50, 59, 3).translate(637, 386.5, 80);
  return [ring(from, to, z[0], z[1]), ring(frontFrom, from + 1, idlerZ, z[1]), ring(to - 1, low.to, low.z0, low.z1), end];
}

/**
 * The left side of the gearbox: the model's case is open there round the shafts behind the sprocket (the
 * countershaft's gears showed through, 76 mm left of the middle). A cast wall at z −82…−78 from the back wall
 * forwards to the crank's side, the sprocket's shaft (12 mm round, from z −70 out) through a hole in it.
 */
const LEFT = { z: [-82, -78] as const, x: [612, 752] as const, y: [380, 506] as const, shaft: { x: 652, y: 448, r: 14 } };
function leftWall(): THREE.BufferGeometry[] {
  const s = new THREE.Shape();
  const [x0, x1] = LEFT.x;
  const [y0, y1] = LEFT.y;
  const r = 8;
  s.moveTo(x0 + r, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const h = new THREE.Path();
  h.absarc(LEFT.shaft.x, LEFT.shaft.y, LEFT.shaft.r, 0, 2 * Math.PI, true);
  s.holes.push(h);
  // A boss round the shaft's seal, on the outside.
  const boss = new THREE.Shape();
  boss.absarc(LEFT.shaft.x, LEFT.shaft.y, LEFT.shaft.r + 7, 0, 2 * Math.PI, false);
  const bh = new THREE.Path();
  bh.absarc(LEFT.shaft.x, LEFT.shaft.y, LEFT.shaft.r, 0, 2 * Math.PI, true);
  boss.holes.push(bh);
  return [
    // Below it, from the back wall's lower step forwards (the shock's linkage is behind the step).
    box(FLOOR.x0, FLOOR.y + FLOOR.t - 1, LEFT.z[0], LEFT.x[1], LEFT.y[0] + 1, LEFT.z[1]),
    new THREE.ExtrudeGeometry(s, { depth: LEFT.z[1] - LEFT.z[0], bevelEnabled: false, curveSegments: 24 }).translate(0, 0, LEFT.z[0]),
    new THREE.ExtrudeGeometry(boss, { depth: 4, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, LEFT.z[0] - 4),
    // The shaft's seal in the hole, its lip just clear of the sprocket's hub (12 mm round).
    new THREE.RingGeometry(12.4, LEFT.shaft.r + 0.2, 48).translate(LEFT.shaft.x, LEFT.shaft.y, LEFT.z[0] - 2),
    new THREE.RingGeometry(12.4, LEFT.shaft.r + 0.2, 48).rotateY(Math.PI).translate(LEFT.shaft.x, LEFT.shaft.y, LEFT.z[0] - 2),
  ];
}

/** Flange bolts round the lid's edges (heads up) and the side cover's (heads out to the right). */
function bolts(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(-LID.slope, 1, 0).normalize(); // square to the sloping top
  for (const x of [LID.x0 + 7, LID.x1 - 7])
    for (const z of [-62, -20, 24, 70]) out.push(place(flangeHex(8, 5), new THREE.Vector3(x, lidTop(x) - 0.2, z), up));
  const right = new THREE.Vector3(0, 0, 1);
  // Along the roof (heads up, square to its slope) and along the bottom of the back's step (heads back).
  const roofUp = new THREE.Vector3(-(lidTop(LID.x0 + 3) - 1 - (BACK.face[1] + 1.5)), LID.x0 + 3 - faceX(BACK.face[1], 30), 0).normalize();
  for (const z of [-55, -20, 20, 55]) {
    const x = 628;
    const y = BACK.face[1] + 1.5 + ((lidTop(LID.x0 + 3) - 1 - (BACK.face[1] + 1.5)) * (x - faceX(BACK.face[1], 30))) / (LID.x0 + 3 - faceX(BACK.face[1], 30));
    out.push(place(flangeHex(8, 5), new THREE.Vector3(x, y - 0.2, z), roofUp));
  }
  for (const z of [-55, -20, 10]) out.push(place(flangeHex(8, 5), new THREE.Vector3(658.3, 314, z), new THREE.Vector3(-1, 0, 0)));
  for (const [x, y] of [
    [SIDE.back + 7, SIDE.bottom + 9],
    [SIDE.back + 7, 476],
    [630, lidTop(630) - 10],
    [672, lidTop(672) - 9],
    [LID.x1 - 8, lidTop(LID.x1 - 8) - 7],
  ])
    out.push(place(flangeHex(8, 5), new THREE.Vector3(x, y, SIDE.zOut + 0.8), right));
  return out;
}

export function gearCase(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'gearbox-case';
  g.scale.setScalar(S);
  const shell = new THREE.Mesh(mergeAll([...lid(), ...side(), ...back(), ...leftWall(), ...clutchWall(), ...floor()]), castCase(k));
  shell.name = 'gearbox-case:shell';
  const heads = new THREE.Mesh(mergeAll(bolts()), k.darkSteel());
  heads.name = 'gearbox-case:bolts';
  g.add(shell, heads);
  return g;
}
