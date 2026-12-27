/**
 * The rear shock's mounts and its rising-rate linkage, so that the shock bears on something at both ends.
 * - Top: a forged bracket bolted to the back of the engine (the rear cylinders' casting), two cheeks either
 *   side of the shock's top eye with a through bolt.
 * - Bottom: a triangular rocker – two forged plates – turns on a pin in a boss welded inside the left swingarm
 *   arm (R); the shock's bottom eye bolts between the plates (E), and a tie rod – a pair of dog-bone plates
 *   outside the rocker's – runs from the rocker's third corner (D) forward to a lug cast on the back of the
 *   engine's crankcase (F).
 * As the wheel rises the arm lifts the rocker and the tie rod turns it, pushing the shock's bottom eye up its
 * axis: the geometry (found numerically) keeps the rocker and the tie rod rigid to within 0.3 mm over the
 * whole travel shown, for the shock travel the rising-rate law gives (physics.ts, linkRatio).
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised } from './look';
import { S } from './params';
import { flangeHex, hexNut, place } from './fasteners';
import { PIVOT } from './swingarm';
import { SHOCK_BOTTOM, SHOCK_TOP } from './shock';

/** The rocker's pivot on the swingarm, the shock's bottom eye and the tie rod's pin, at rest (x, y). */
const R0 = new THREE.Vector2(434, 472);
const E0 = new THREE.Vector2(SHOCK_BOTTOM.x, SHOCK_BOTTOM.y);
const D0 = new THREE.Vector2(445, 444);
/** The tie rod's anchor on the crankcase. */
const F = new THREE.Vector2(623, 363);
/** The rocker as its stress analysis takes it (stressParts.ts): its three pins [x, y, radius of the metal round it, of the pin], the tie rod's far end. */
export const ROCKER = { pivot: [R0.x, R0.y, 14, 7], shock: [E0.x, E0.y, 13, 6], rod: [D0.x, D0.y, 12, 6], anchor: [F.x, F.y] } as const;
/** The linkage's middle plane across the bike (the shock's bottom eye). */
const Z = SHOCK_BOTTOM.z;
/** Inside the left swingarm arm, where the rocker's boss is welded. */
const ARM_INNER = -92;
/** The shock's eyes are 26 mm (bottom) and 24 mm (top) wide; the cheeks sit just outside them. */
export const ROCKER_GAP = 14.4;
export const PLATE = 5;
const TOP_GAP = 13.4;
/** The tie rod's plates, just outside the rocker's; the lug on the crankcase fills the gap between them. */
const ROD_GAP = ROCKER_GAP + PLATE + 0.6;
const ROD_PLATE = 4.5;
const LUG_HALF = ROD_GAP - 0.6;
/**
 * Where the brackets meet the back of the engine (x of their back corners, mm): each plate's outline is taken
 * back until it bears on the casting's surface there without going into it. The top bracket's left cheek sits
 * over a hollow in the rear cylinders' casting, so it ends further back than the right one; the crankcase
 * leans back towards the bottom, so the lug's lower corner stands further back than its upper one.
 */
const TOP_BACK = { left: [566, 578.5], right: [580.6, 589.5] } as const;
const LUG_BACK = [635.3, 624.5] as const;
/** The lug's boss round the tie rod's pin: just clear of the crankcase, which leans in close above the pin. */
const LUG_R = 10;

const AXIS = new THREE.Vector2(SHOCK_TOP.x - SHOCK_BOTTOM.x, SHOCK_TOP.y - SHOCK_BOTTOM.y).normalize();

/** The outline round the circles [x, y, r]: their convex hull, anticlockwise. */
export function hullOf(circles: readonly (readonly [number, number, number])[]): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (const [x, y, r] of circles)
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(new THREE.Vector2(x + r * Math.cos(a), y + r * Math.sin(a)));
    }
  pts.sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: THREE.Vector2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: THREE.Vector2[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** A plate round the circles [x, y, r], extruded across the bike from z0 to z1. */
function plate(circles: [number, number, number][], z0: number, z1: number): THREE.BufferGeometry {
  const hull = hullOf(circles);
  const bevel = 0.9;
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(hull), {
    depth: z1 - z0 - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  return g.translate(0, 0, z0 + bevel);
}

/** A pin across the bike at (x, y) from z0 to z1, with a flanged bolt head at z0 and a nut at z1. */
function pin(x: number, y: number, r: number, z0: number, z1: number): THREE.BufferGeometry[] {
  const shank = new THREE.CylinderGeometry(r, r, z1 - z0 + 6, 20).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
  const head = place(flangeHex(2 * r + 4, 6), new THREE.Vector3(x, y, z0), new THREE.Vector3(0, 0, -1));
  const nut = place(hexNut(r + 3.4, 6).translate(0, 3, 0), new THREE.Vector3(x, y, z1), new THREE.Vector3(0, 0, 1));
  return [shank, head, nut];
}

/** A boss across the bike: a short round bar at (x, y), radius r, z0 … z1. */
function boss(x: number, y: number, r: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, z1 - z0, 32).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
}

export function shockLinkage(k: MaterialKit): THREE.Group {
  const forged = anodised(k, '#2b2d31');
  const casting = anodised(k, '#3a3c40');
  const steel = k.darkSteel();
  const add = (parent: THREE.Object3D, name: string, geos: THREE.BufferGeometry[], mat: THREE.Material) => {
    for (const geo of geos) {
      const m = new THREE.Mesh(geo, mat);
      m.name = `linkage:${name}`;
      parent.add(m);
    }
  };
  const g = new THREE.Group();
  g.name = 'shock-linkage';

  // Top bracket: two cheeks from the engine's back to round the top eye, and the through bolt.
  const top = new THREE.Group();
  top.name = 'shock-mount-top';
  const tz = SHOCK_TOP.z;
  const topCircles = ([low, high]: readonly [number, number]): [number, number, number][] => [
    [SHOCK_TOP.x, SHOCK_TOP.y, 13.5], // round the eye, clear of the head below it
    [low, SHOCK_TOP.y - 22, 4],
    [high, SHOCK_TOP.y + 20, 4],
  ];
  add(
    top,
    'bracket',
    [
      plate(topCircles(TOP_BACK.left), tz - TOP_GAP - PLATE, tz - TOP_GAP),
      plate(topCircles(TOP_BACK.right), tz + TOP_GAP, tz + TOP_GAP + PLATE),
    ],
    forged,
  );
  add(top, 'bolt', pin(SHOCK_TOP.x, SHOCK_TOP.y, 6, tz - TOP_GAP - PLATE, tz + TOP_GAP + PLATE), steel);
  g.add(top);

  // The tie rod's lug on the crankcase.
  const lugCircles: [number, number, number][] = [
    [F.x, F.y, LUG_R],
    [LUG_BACK[0], F.y - 22, 4],
    [LUG_BACK[1], F.y + 22, 4],
  ];
  add(g, 'lug', [plate(lugCircles, Z - LUG_HALF, Z + LUG_HALF)], casting);
  add(g, 'lug_bolt', pin(F.x, F.y, 6, Z - ROD_GAP - ROD_PLATE, Z + ROD_GAP + ROD_PLATE), steel);

  // The rocker: two plates round its three pins, the boss on the arm and the pins.
  const rocker = new THREE.Group();
  rocker.name = 'shock-rocker';
  const rockerCircles: [number, number, number][] = [
    [R0.x, R0.y, ROCKER.pivot[2]],
    [E0.x, E0.y, ROCKER.shock[2]],
    [D0.x, D0.y, ROCKER.rod[2]],
  ];
  add(
    rocker,
    'rocker',
    [plate(rockerCircles, Z - ROCKER_GAP - PLATE, Z - ROCKER_GAP), plate(rockerCircles, Z + ROCKER_GAP, Z + ROCKER_GAP + PLATE)],
    forged,
  );
  // The boss welded inside the left arm (round the pivot pin, so it looks the same however the rocker turns).
  add(rocker, 'boss', [boss(R0.x, R0.y, 13, ARM_INNER - 1, Z - ROCKER_GAP - PLATE - 0.4)], casting);
  add(rocker, 'pins', [...pin(E0.x, E0.y, 6, Z - ROCKER_GAP - PLATE, Z + ROCKER_GAP + PLATE), ...pin(D0.x, D0.y, 6, Z - ROD_GAP - ROD_PLATE, Z + ROD_GAP + ROD_PLATE)], steel);
  // The pivot pin comes out of the boss; its nut is on the right plate.
  const [pivotPin, , pivotNut] = pin(R0.x, R0.y, 7, ARM_INNER + 4, Z + ROCKER_GAP + PLATE);
  add(rocker, 'pivot', [pivotPin, pivotNut], steel);
  g.add(rocker);

  // The tie rod: two dog-bone plates from the rocker to the lug.
  const rod = new THREE.Group();
  rod.name = 'shock-tie-rod';
  const rodCircles: [number, number, number][] = [
    [D0.x, D0.y, 11],
    [F.x, F.y, 12],
  ];
  add(rod, 'tie_rod', [plate(rodCircles, Z - ROD_GAP - ROD_PLATE, Z - ROD_GAP), plate(rodCircles, Z + ROD_GAP, Z + ROD_GAP + ROD_PLATE)], forged);
  g.add(rod);

  g.scale.setScalar(S);
  return g;
}

/**
 * Poses the linkage for the swingarm turned by `armAngle` (rad, about its pivot) and the shock compressed by
 * `travel` mm: the rocker rides on the arm and turns to meet the shock's bottom eye; the tie rod follows.
 */
export function poseLinkage(obj: THREE.Object3D, armAngle: number, travel: number): void {
  const rocker = obj.getObjectByName('shock-rocker');
  const rod = obj.getObjectByName('shock-tie-rod');
  if (!rocker || !rod) return;
  const c = Math.cos(armAngle);
  const s = Math.sin(armAngle);
  const R = new THREE.Vector2(PIVOT.x + (R0.x - PIVOT.x) * c - (R0.y - PIVOT.y) * s, PIVOT.y + (R0.x - PIVOT.x) * s + (R0.y - PIVOT.y) * c);
  const E = E0.clone().addScaledVector(AXIS, travel);
  const a = Math.atan2(E.y - R.y, E.x - R.x) - Math.atan2(E0.y - R0.y, E0.x - R0.x);
  rocker.rotation.z = a;
  const r0 = R0.clone().rotateAround(new THREE.Vector2(), a);
  rocker.position.set(R.x - r0.x, R.y - r0.y, 0);
  const D = D0.clone().sub(R0).rotateAround(new THREE.Vector2(), a).add(R);
  const b = Math.atan2(F.y - D.y, F.x - D.x) - Math.atan2(F.y - D0.y, F.x - D0.x);
  rod.rotation.z = b;
  const f0 = F.clone().rotateAround(new THREE.Vector2(), b);
  rod.position.set(F.x - f0.x, F.y - f0.y, 0);
}
