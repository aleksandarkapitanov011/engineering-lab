/**
 * Parts of the worm gearbox. Fixed: the housing (painted grey cast iron: walls, fins, feet, bearing bosses, the closed
 * cap of the wheel shaft, lifting eyes, breather, drain plug and the oil in its sump). Placed in world coordinates and
 * removable: the two worm bearing caps with their seals, the clear acrylic cover with the cap of bearing A, the B5
 * lantern, the flange motor and the fan cowl. Two turning bodies: the worm (about +x) with its two tapered roller
 * bearings and the fan; the wheel (about +z) with its shaft, key, steel hub, bronze rim and two tapered roller bearings.
 *
 * Intended contacts: the worm thread in the tooth spaces of the wheel at the mid-plane z = 0 (a thread flank on a
 * tooth flank, 1 mm clearance at tip and root); the bearing cups in the bosses, the cones on the shaft seats; the rim
 * on the spigot of the hub, held by eight fitted bolts through the flange; the hub on the shaft and its key; the fan
 * hub on the shaft end and its key; the cover on the front face of the housing, the lantern on the input face, the
 * motor flange on the lantern.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { WormPairGeometry } from '../../core/engineering';
import { gearOutline, type Pt } from '../../core/involute';
import { circlePath, creased, extrudeCentered, hexBolt, keyedBorePath, merge, revolve, ringProfile, steppedShaft } from '../../three/geom';
import { block, boltAt, buildMotor, lathe } from '../common/machines';
import { helicalGear, wallPlate } from '../helical-bevel/geometry';
import {
  A,
  BRG_30208,
  BRG_30211,
  COVER,
  D0,
  FAN,
  FAN_KEY,
  FLANGE_X,
  HOUSING,
  HUB,
  HUB_KEY,
  INPUT_BORE,
  OIL_Y,
  OUT_KEY,
  R1,
  WHEEL_B,
  WHEEL_BRG,
  WHEEL_SHAFT,
  WORM_BRG,
  WORM_L,
  WORM_SHAFT,
  wormDrive,
  type WormDrive,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
type Kit = PartBuildContext['materials'];
type V3 = [number, number, number];

const HOUSING_COLOR = '#3f5f73';
const COWL_COLOR = '#55768a';
const BRONZE = '#b8843f';
const STARTS_BG: Record<number, string> = { 1: 'Еднозаходен', 2: 'Двузаходен', 3: 'Тризаходен', 4: 'Четиризаходен' };
const STARTS_EN: Record<number, string> = { 1: 'single-start', 2: 'two-start', 3: 'three-start', 4: 'four-start' };

/** Builds in world (or body) coordinates and shifts everything by −at, so the part’s origin is `at`. */
const placed = (at: V3, build: (ctx: PartBuildContext) => THREE.Object3D) => (ctx: PartBuildContext) => {
  const g = new THREE.Group();
  const inner = build(ctx);
  inner.position.set(-at[0], -at[1], -at[2]);
  g.add(inner);
  return g;
};

/** A group of meshes, one per material, from lists of geometries (empty lists are skipped). */
function meshes(list: [THREE.BufferGeometry[], THREE.Material][]): THREE.Group {
  const g = new THREE.Group();
  for (const [geos, m] of list) if (geos.length) g.add(new THREE.Mesh(merge(geos), m));
  return g;
}

/** Rubber and raw castings: the studio kit gives every paint a clear coat, these surfaces have none. */
function matte(m: THREE.Material, roughness: number, metalness = 0): THREE.Material {
  const p = m as THREE.MeshPhysicalMaterial;
  p.metalness = metalness;
  p.roughness = roughness;
  if (p.clearcoat !== undefined) p.clearcoat = 0;
  return m;
}

/** Clear acrylic of the teaching cover. */
const acrylic = (): THREE.Material =>
  new THREE.MeshStandardMaterial({ color: '#cfe6f5', metalness: 0, roughness: 0.06, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.4 });

/** A hex bolt head (with washer) seated at `at`, its axis along `dir`. */
function bolt(size: number, at: V3, dir: V3): THREE.BufferGeometry {
  const h = size * 0.7;
  const g = hexBolt(size / Math.sqrt(3), h, { washer: true }).translate(0, h / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()));
  return g.translate(...at);
}

/** Rectangle u0…u1 × v0…v1 with rounded corners, as a shape. */
function rrect(u0: number, u1: number, v0: number, v1: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(u0 + r, v0);
  s.lineTo(u1 - r, v0);
  s.quadraticCurveTo(u1, v0, u1, v0 + r);
  s.lineTo(u1, v1 - r);
  s.quadraticCurveTo(u1, v1, u1 - r, v1);
  s.lineTo(u0 + r, v1);
  s.quadraticCurveTo(u0, v1, u0, v1 - r);
  s.lineTo(u0, v0 + r);
  s.quadraticCurveTo(u0, v0, u0 + r, v0);
  return s;
}

/** A ring about the z axis through (cx, cy): radii ri…ro from z0 to z1. */
const ringZ = (ri: number, ro: number, z0: number, z1: number, cx = 0, cy = 0, c = 0.8, seg = 64): THREE.BufferGeometry =>
  revolve(ringProfile(ri, ro, z0, z1, c), seg).translate(cx, cy, 0);
/** A ring about the world x axis: radii ri…ro from x0 to x1. */
const ringX = (ri: number, ro: number, x0: number, x1: number, c = 0.8, seg = 64): THREE.BufferGeometry => lathe(ringProfile(ri, ro, x0, x1, c), 0, seg);

// ------------------------------------------------------------------ Tapered roller bearing

/**
 * Tapered roller bearing about local z, from −T/2 to T/2, the wide end of the rollers (and the back face of the cone)
 * at −T/2; `flip` turns it end for end (a rotation, so the faces stay outward). Children: 'outer' (the cup) and
 * 'rollers'; the cone turns with the part.
 */
function taperedBearing(b: { d: number; D: number; T: number }, kit: Kit, flip = false): THREE.Group {
  const { d, D, T } = b;
  const rm = (d + D) / 4;
  const rr = 0.21 * ((D - d) / 2);
  const ta = Math.tan((11 * Math.PI) / 180);
  const cupIn = (z: number): number => rm + rr - z * ta;
  const coneOut = (z: number): number => rm - rr - z * ta;
  const zc0 = -T / 2 + 2;
  const cup: Pt[] = [
    [cupIn(zc0), zc0],
    [D / 2 - 0.6, zc0],
    [D / 2, zc0 + 0.6],
    [D / 2, T / 2 - 0.6],
    [D / 2 - 0.6, T / 2],
    [cupIn(T / 2), T / 2],
    [cupIn(zc0), zc0],
  ];
  const zr = -T / 2 + 2.8;
  const zi1 = T / 2 - 1.5;
  const cone: Pt[] = [
    [d / 2 + 0.5, -T / 2],
    [rm - 1.2, -T / 2],
    [rm - 1.2, zr],
    [coneOut(zr), zr],
    [coneOut(zi1), zi1],
    [coneOut(zi1) + 1, zi1],
    [coneOut(zi1) + 1, T / 2 - 0.8],
    [d / 2 + 0.5, T / 2 - 0.8],
    [d / 2, T / 2 - 1.3],
    [d / 2, -T / 2 + 0.5],
    [d / 2 + 0.5, -T / 2],
  ];
  const n = Math.floor((2 * Math.PI * rm) / (2.5 * rr));
  const len = 0.6 * T;
  const tilt = Math.atan(ta);
  const rollers: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const e = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const dir = e.clone().multiplyScalar(-Math.sin(tilt)).add(new THREE.Vector3(0, 0, Math.cos(tilt)));
    const r = new THREE.CylinderGeometry(rr * 0.86, rr * 1.04, len, 12);
    r.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    rollers.push(r.translate(rm * Math.cos(a), rm * Math.sin(a), 1));
  }
  const turn = (g: THREE.BufferGeometry): THREE.BufferGeometry => (flip ? g.rotateX(Math.PI) : g);
  const g = new THREE.Group();
  const outer = new THREE.Mesh(turn(revolve(cup, 64)), kit.bearingSteel());
  outer.name = 'outer';
  const rollerMesh = new THREE.Mesh(turn(merge(rollers)), kit.bearingSteel());
  rollerMesh.name = 'rollers';
  // The cage: a thin pressed-steel cone between the rollers.
  const cage = new THREE.Mesh(turn(revolve(ringProfile(rm - 0.6, rm + 0.6, -len / 2 + 1, len / 2 + 1, 0.2), 48)), matte(kit.paint('#6b5a3c', 0.6, 0.5), 0.5, 0.6));
  rollerMesh.add(cage);
  g.add(outer, rollerMesh, new THREE.Mesh(turn(revolve(cone, 64)), kit.bearingSteel()));
  return g;
}

// ------------------------------------------------------------------ Housing

function housing({ materials }: PartBuildContext): THREE.Object3D {
  const H = HOUSING;
  const t = H.wall;
  const r11 = BRG_30211.D / 2 + 0.15;
  const r08 = BRG_30208.D / 2 + 0.15;
  const iron: THREE.BufferGeometry[] = [];
  // Walls: the back wall between the side walls, the side walls between the bottom and the top; the front is open.
  const back = rrect(H.x0 + t, H.x1 - t, H.y0 + t, H.y1 - t, 2);
  back.holes.push(circlePath(r11, 0, A));
  iron.push(wallPlate(back, t, 'z', H.z0 + t / 2));
  const sideIn = rrect(-H.z1, -H.z0, H.y0 + t, H.y1 - t, 1);
  sideIn.holes.push(circlePath(r11, 0, 0));
  iron.push(wallPlate(sideIn, t, 'x', H.x0 + t / 2));
  const sideOut = rrect(-H.z1, -H.z0, H.y0 + t, H.y1 - t, 1);
  sideOut.holes.push(circlePath(r08, 0, 0));
  iron.push(wallPlate(sideOut, t, 'x', H.x1 - t / 2));
  iron.push(block(0, 0, H.x1 - H.x0, H.z1 - H.z0, H.y0, t, 6), block(0, 0, H.x1 - H.x0, H.z1 - H.z0, H.y1 - t, t, 6));
  // Bearing bosses: the wheel shaft through the back wall, the worm through the side walls (inside and out).
  iron.push(ringZ(r11, 70, H.z0 - 12, H.z0 + 0.5, 0, A, 1.5), ringZ(r11, 64, H.z0 + t - 0.5, H.z0 + t + 6, 0, A, 1));
  iron.push(ringX(r11, 66, H.x0 - 4, H.x0 + 0.5, 1), ringX(r11, 64, H.x0 + t - 0.5, -122, 1));
  iron.push(ringX(r08, 60, H.x1 - 0.5, H.x1 + 10, 1.2), ringX(r08, 56, 122, H.x1 - t + 0.5, 1));
  // Cooling fins: horizontal on the back (the fan blows along them) and along the top.
  for (let y = H.y0 + 32; y < H.y1 - 20; y += 28) {
    const spans = Math.abs(y - A) < 80 ? [[H.x0 + 10, -76], [76, H.x1 - 10]] : [[H.x0 + 10, H.x1 - 10]];
    for (const [x0, x1] of spans) iron.push(block((x0 + x1) / 2, H.z0 - 7, x1 - x0, 14, y - 2.5, 5, 1.2));
  }
  for (const z of [-60, -36, -12, 12, 36, 60]) iron.push(block(0, z, 200, 5, H.y1, 12, 1.2));
  // Feet: a pad along each side with gussets, standing on the floor at footY.
  const footH = H.y0 - H.footY;
  for (const s of [-1, 1]) {
    iron.push(block(0, s * (H.z1 + 12), H.x1 - H.x0, 40, H.footY, footH, 3));
    for (const x of [-110, -40, 40, 110]) {
      const g: Pt[] = [[s * (H.z1 - 1), H.y0], [s * (H.z1 + 24), H.y0], [s * (H.z1 - 1), H.y0 + 34]];
      const sh = new THREE.Shape(g.map(([z, y]) => new THREE.Vector2(-z, y)));
      iron.push(new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 4, 0, 0));
    }
  }
  // Lifting eyes cast on the top.
  for (const x of [-122, 122]) {
    iron.push(new THREE.CylinderGeometry(10, 13, 14, 20).translate(x, H.y1 + 7, 0));
    iron.push(new THREE.TorusGeometry(14, 4.5, 12, 32).rotateY(Math.PI / 2).translate(x, H.y1 + 26, 0));
  }
  // Steel: the closed cap of the wheel shaft with its bolts, the foot bolts, the breather and the drain plug.
  const steel: THREE.BufferGeometry[] = [];
  const zCap = H.z0 - 12;
  const cap: THREE.BufferGeometry[] = [ringZ(0, 72, zCap - 6, zCap, 0, A, 1.2), ringZ(0, 40, zCap - 9, zCap - 6, 0, A, 1)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    steel.push(bolt(8, [62 * Math.cos(a), A + 62 * Math.sin(a), zCap - 6], [0, 0, -1]));
  }
  for (const s of [-1, 1]) for (const x of [-125, 125]) steel.push(boltAt(16, [x, H.y0, s * (H.z1 + 16)], 'y+'));
  steel.push(new THREE.CylinderGeometry(7, 7, 10, 16).translate(60, H.y1 + 5, 24), hexBolt(9, 6, { nut: true }).translate(60, H.y1 + 9, 24));
  steel.push(new THREE.SphereGeometry(11, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(60, H.y1 + 13, 24));
  steel.push(bolt(18, [H.x1, H.y0 + 24, 50], [1, 0, 0]));
  // The oil: its surface at about the worm axis, inside the walls.
  const oil = new THREE.BoxGeometry(H.x1 - H.x0 - 2 * t - 2, 1, H.z1 - H.z0 - t - 2).translate(0, OIL_Y - 0.5, (H.z0 + t + H.z1) / 2);
  const g = meshes([
    [iron, materials.paint(HOUSING_COLOR, 0.25, 0.62)],
    [cap, materials.paint('#35505f', 0.3, 0.5)],
    [steel, materials.darkSteel()],
  ]);
  const oilMesh = new THREE.Mesh(oil, materials.translucent('#b8862b', 0.45));
  oilMesh.raycast = () => undefined;
  g.add(oilMesh);
  return g;
}

/** The clear cover on the open front with the steel cap of bearing A, its seal and the bolts round the edge. */
function cover({ materials }: PartBuildContext): THREE.Object3D {
  const H = HOUSING;
  const s = rrect(H.x0, H.x1, H.y0, H.y1, 6);
  s.holes.push(circlePath(BRG_30211.D / 2 + 0.15, 0, A));
  const z0 = H.z1;
  const z1 = z0 + COVER.t;
  const plate = [wallPlate(s, COVER.t, 'z', z0 + COVER.t / 2)];
  const shaftR = WHEEL_SHAFT.find(([a]) => a === 92)![2] / 2;
  const cap = [ringZ(shaftR + 6, COVER.capR, z1 - 0.2, z1 + COVER.capT, 0, A, 1.2), ringZ(shaftR + 6, 48, z1 + COVER.capT - 0.2, z1 + COVER.capT + 3, 0, A, 0.8)];
  const seal = [ringZ(shaftR + 0.1, shaftR + 6.2, z1 + 1, z1 + COVER.capT + 3, 0, A, 0.6)];
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bolts.push(bolt(8, [62 * Math.cos(a), A + 62 * Math.sin(a), z1 + COVER.capT], [0, 0, 1]));
  }
  // Fourteen M10 round the edge, on the middle of the wall: four on each upright edge, three along the top and bottom.
  const xe = H.x1 - H.wall / 2;
  const ye0 = H.y0 + H.wall / 2;
  const ye1 = H.y1 - H.wall / 2;
  const at: [number, number][] = [];
  for (let k = 0; k <= 3; k++) for (const x of [-xe, xe]) at.push([x, ye0 + ((ye1 - ye0) * k) / 3]);
  for (const x of [-48, 48]) for (const y of [ye0, ye1]) at.push([x, y]);
  for (const [x, y] of at.slice(0, COVER.bolts)) bolts.push(bolt(10, [x, y, z1], [0, 0, 1]));
  return meshes([
    [plate, acrylic()],
    [cap, materials.paint('#35505f', 0.3, 0.5)],
    [seal, matte(materials.paint('#1b1d20', 0, 0.8), 0.8)],
    [bolts, materials.darkSteel()],
  ]);
}

/** Bearing cap with a lip seal on a side wall of the housing: `side` −1 the input end, +1 the fan end. */
const wormCap = (side: -1 | 1) => ({ materials }: PartBuildContext): THREE.Object3D => {
  const x0 = side < 0 ? HOUSING.x0 - 4 : HOUSING.x1 + 10;
  const shaftR = side < 0 ? WORM_SHAFT[0][2] / 2 : WORM_SHAFT.find(([a]) => a === 147)![2] / 2;
  const R = side < 0 ? 64 : 58;
  const xs = (a: number, b: number): [number, number] => (side < 0 ? [x0 - b, x0 - a] : [x0 + a, x0 + b]);
  const cap = [ringX(shaftR + 6, R, ...xs(-0.2, 7), 1)];
  const seal = [ringX(shaftR + 0.1, shaftR + 6.2, ...xs(1, 10), 0.6)];
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    bolts.push(bolt(8, [side < 0 ? x0 - 7 : x0 + 7, (R - 9) * Math.sin(a), (R - 9) * Math.cos(a)], [side, 0, 0]));
  }
  return meshes([
    [cap, materials.paint('#35505f', 0.3, 0.5)],
    [seal, matte(materials.paint('#1b1d20', 0, 0.8), 0.8)],
    [bolts, materials.darkSteel()],
  ]);
};

/**
 * Part of a solid of revolution about the world x axis: the (r, x) profile turned from phi0 through phiLen, with its
 * two end faces closed, so the windows of the lantern have walls.
 */
function latheArc(profile: Pt[], phi0: number, phiLen: number, seg: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, x0] = profile[i];
    const [r1, x1] = profile[i + 1];
    parts.push(new THREE.LatheGeometry([new THREE.Vector2(r0, x0), new THREE.Vector2(r1, x1)], seg, phi0, phiLen).rotateX(Math.PI / 2).rotateY(Math.PI / 2));
  }
  // A lathe point (r, h) at angle φ ends up at (h, −r cos φ, −r sin φ).
  const contour = profile.slice(0, -1).map(([r, x]) => new THREE.Vector2(r, x));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  for (const [phi, flip] of [[phi0, true], [phi0 + phiLen, false]] as [number, boolean][]) {
    const pos: number[] = [];
    for (const tri of tris) for (const k of flip ? [tri[0], tri[2], tri[1]] : tri) pos.push(contour[k].y, -contour[k].x * Math.cos(phi), -contour[k].x * Math.sin(phi));
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cap.computeVertexNormals();
    parts.push(cap);
  }
  return merge(parts);
}

/** The B5 lantern between the housing and the motor: a cast bell with four windows over the hollow input end. */
function lantern({ materials }: PartBuildContext): THREE.Object3D {
  const xh = HOUSING.x0;
  const xm = FLANGE_X;
  const geo: THREE.BufferGeometry[] = [];
  // The two flanges as full rings, the bell between them in four arcs.
  geo.push(ringX(72, 84, xh - 12, xh, 1));
  geo.push(ringX(116, 150, xm, xm + 12, 1.2));
  const bell: Pt[] = [
    [76, xh - 12],
    [134, xm + 12],
    [142, xm + 12],
    [84, xh - 12],
    [76, xh - 12],
  ];
  for (let i = 0; i < 4; i++) geo.push(latheArc(bell, (i / 4) * Math.PI * 2 + Math.PI / 8, Math.PI / 4, 16));
  // Ribs over the windows' pillars and the bolts into the housing.
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    bolts.push(bolt(10, [xh - 12, 78 * Math.sin(a), 78 * Math.cos(a)], [-1, 0, 0]));
  }
  return meshes([
    [geo, materials.paint(HOUSING_COLOR, 0.25, 0.62)],
    [bolts, materials.darkSteel()],
  ]);
}

function motor({ materials }: PartBuildContext): THREE.Object3D {
  return buildMotor(materials, {
    face: FLANGE_X,
    flange: true,
    cable: (g) => [g, g.clone().add(new THREE.Vector3(0, 0, 70)), new THREE.Vector3(g.x - 30, HOUSING.footY + 40, g.z + 150), new THREE.Vector3(g.x - 60, HOUSING.footY + 8, g.z + 320)],
  });
}

/** Sheet steel cowl round the fan, held off the housing by four brackets, with the grille at its outer end. */
function cowl({ materials }: PartBuildContext): THREE.Object3D {
  const F = FAN;
  const sheet: THREE.BufferGeometry[] = [lathe([[F.cowlR, F.cowlX0], [F.cowlR + 2.5, F.cowlX0], [F.cowlR + 2.5, F.cowlX1 - 6], [F.cowlR - 6, F.cowlX1], [F.cowlR - 8.5, F.cowlX1 - 2.5], [F.cowlR, F.cowlX1 - 7], [F.cowlR, F.cowlX0]], 0, 72)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    sheet.push(new THREE.BoxGeometry(F.cowlX0 + 16 - HOUSING.x1, 3, 22).translate((HOUSING.x1 + F.cowlX0 + 16) / 2, F.cowlR + 1, 0).rotateX(a));
  }
  const grille: THREE.BufferGeometry[] = [];
  for (const r of [16, 30, 44, 58, 72]) grille.push(new THREE.TorusGeometry(r, 1.4, 6, 56).rotateY(Math.PI / 2).translate(F.cowlX1 - 2, 0, 0));
  for (let i = 0; i < 8; i++) grille.push(new THREE.BoxGeometry(2.4, F.cowlR - 12, 3).translate(F.cowlX1 - 2, (F.cowlR - 12) / 2 + 6, 0).rotateX((i / 8) * Math.PI * 2));
  const bolts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    bolts.push(bolt(6, [F.cowlX0 + 8, (F.cowlR + 2.5) * Math.cos(a), (F.cowlR + 2.5) * Math.sin(a)], [0, Math.cos(a), Math.sin(a)]));
  }
  return meshes([
    [sheet, materials.paint(COWL_COLOR, 0.35, 0.45)],
    [grille, materials.steel()],
    [bolts, materials.darkSteel()],
  ]);
}

// ------------------------------------------------------------------ Worm (body frame: local z = world x)

/**
 * The thread of the worm: z₁ helical strips of the axial tooth profile (a trapezoid with the axial pressure angle,
 * root to tip), right hand. A point of the profile at axial offset s and radius r lies at z = s + p_z·θ/2π + k·p_x.
 * The tips are chamfered down to the neck of the shaft at both ends of the thread. The centre of a thread crosses the
 * mesh (θ = 90°, world +y) at z = p_x/2: the wheel tooth at x = 0 sits in the space between two threads.
 */
function wormThread(P: WormPairGeometry): THREE.BufferGeometry {
  const { px, pz, z1, alphaX } = P;
  const ra = P.da1 / 2;
  const rf = P.df1 / 2;
  const ta = Math.tan(alphaX);
  const hT = px / 4 - (ra - R1) * ta;
  const hR = px / 4 + (R1 - rf) * ta;
  const prof: Pt[] = [];
  const line = (a: Pt, b: Pt, n: number): void => {
    for (let k = 0; k < n; k++) prof.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  };
  line([-hR, rf], [-hT, ra], 5);
  line([-hT, ra], [hT, ra], 3);
  line([hT, ra], [hR, rf], 5);
  line([hR, rf], [px - hR, rf], 2);
  prof.push([px - hR, rf]);
  const half = WORM_L / 2;
  const neck = WORM_SHAFT.find(([, x1]) => x1 === -half)![2] / 2;
  const run = 6;
  const rMax = (z: number): number => Math.max(rf, ra - (Math.max(0, Math.abs(z) - (half - run)) * (ra - neck)) / run);
  const perTurn = 72;
  const th0 = (2 * Math.PI * (-half - 2 * px)) / pz;
  const th1 = (2 * Math.PI * (half + px)) / pz;
  const nTh = Math.ceil(((th1 - th0) / (2 * Math.PI)) * perTurn);
  const pos: number[] = [];
  const idx: number[] = [];
  const cols = prof.length;
  for (let k = 0; k < z1; k++) {
    const base = pos.length / 3;
    for (let i = 0; i <= nTh; i++) {
      const th = th0 + ((th1 - th0) * i) / nTh;
      for (const [s, r0] of prof) {
        const z = s + (pz * th) / (2 * Math.PI) + k * px;
        const r = Math.min(r0, rMax(z));
        pos.push(r * Math.cos(th), r * Math.sin(th), Math.max(-half, Math.min(half, z)));
      }
    }
    for (let i = 0; i < nTh; i++)
      for (let j = 0; j < cols - 1; j++) {
        const a = base + i * cols + j;
        const b = a + cols;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return creased(g.toNonIndexed(), 28);
}

/** The worm shaft in one piece with its thread: hollow input end with its keyway, the bearing seats, the fan seat. */
const wormOf = (P: WormPairGeometry) => ({ materials }: PartBuildContext): THREE.Object3D => {
  const B = INPUT_BORE;
  const xb = B.x0 + B.depth;
  const r = (k: number): number => WORM_SHAFT[k][2] / 2;
  const fanSeat = WORM_SHAFT[WORM_SHAFT.length - 1];
  const prof: Pt[] = [
    [0, xb],
    [B.d / 2 + 0.1, xb],
    [B.d / 2 + 0.1, B.x0 + 1],
    [B.d / 2 + 1.1, B.x0],
    [r(0) - 1, B.x0],
    [r(0), B.x0 + 1],
  ];
  for (let k = 0; k < WORM_SHAFT.length - 1; k++) {
    const [, x1, d] = WORM_SHAFT[k];
    prof.push([d / 2, x1]);
    const next = k + 1 < WORM_SHAFT.length - 1 ? WORM_SHAFT[k + 1][2] / 2 : 0;
    if (x1 === -WORM_L / 2) prof.push([P.df1 / 2, x1], [P.df1 / 2, WORM_L / 2], [WORM_SHAFT[k + 1][2] / 2, WORM_L / 2]);
    else prof.push([next, x1]);
  }
  const body = [revolve(prof, 64)];
  body.push(steppedShaft([{ z0: fanSeat[0], z1: fanSeat[1], r: fanSeat[2] / 2 }], 1, { z0: FAN_KEY.x - FAN_KEY.L / 2, z1: FAN_KEY.x + FAN_KEY.L / 2, b: FAN_KEY.b, t1: FAN_KEY.t1 }));
  // The keyway of the hollow end for the key of the motor shaft (dark: it is a slot, seen from inside).
  const slot = [new THREE.BoxGeometry(B.key.b, B.key.t2 + 0.6, 0.4).translate(0, B.d / 2 + B.key.t2 / 2, B.x0 + 0.1)];
  return meshes([
    [body, materials.steel()],
    [[wormThread(P)], materials.chrome()],
    [slot, materials.paint('#15181b', 0.2, 0.8)],
  ]);
};

/** The fan: hub, backplate and nine radial blades, with its key and the end washer and bolt that hold it. */
function fan({ materials }: PartBuildContext): THREE.Object3D {
  const F = FAN;
  const seat = WORM_SHAFT[WORM_SHAFT.length - 1][2] / 2;
  const hub = [revolve(ringProfile(seat + 0.1, seat + 9, F.x0, F.x1, 1), 48), ringZ(seat + 9, F.r, F.x0, F.x0 + 3.5, 0, 0, 0.6, 72)];
  for (let i = 0; i < F.blades; i++) {
    const a = (i / F.blades) * Math.PI * 2;
    hub.push(new THREE.BoxGeometry(F.r - seat - 9, 3, F.x1 - F.x0 - 6).rotateX(0.35).translate((F.r + seat + 9) / 2, 0, (F.x0 + F.x1) / 2 + 1).rotateZ(a));
  }
  const key = [new THREE.BoxGeometry(FAN_KEY.h, FAN_KEY.b, FAN_KEY.L).translate(seat - FAN_KEY.t1 + FAN_KEY.h / 2, 0, FAN_KEY.x)];
  const end = WORM_SHAFT[WORM_SHAFT.length - 1][1];
  const washer = [ringZ(5.5, 22, end, end + 4, 0, 0, 0.6, 40), hexBolt(16 / Math.sqrt(3), 7).rotateX(Math.PI / 2).translate(0, 0, end + 7.5)];
  return meshes([
    [hub, matte(materials.paint('#2c3135', 0.1, 0.55), 0.55)],
    [key, materials.steel()],
    [washer, materials.darkSteel()],
  ]);
}

// ------------------------------------------------------------------ Wheel (body frame: local = world − (0, A, 0))

/**
 * The bronze rim: the helical teeth of the wheel (right hand, helix angle = the lead angle of the worm) with the
 * throat that wraps the worm – the tip and root surfaces are tori about the worm axis, the tips cut off at the
 * outside diameter d_ae2 at the edges. Bore on the spigot of the hub and eight holes for the fitted bolts.
 */
function rimGeometry(P: WormPairGeometry): THREE.BufferGeometry {
  const { m, z2, gamma } = P;
  const outline = gearOutline({ m, z: z2, alphaDeg: 20, backlash: 0.3, phase: -Math.PI / 2, flankSegments: 6 });
  const holes = [circlePath(HUB.spigot)];
  for (let i = 0; i < HUB.bolts; i++) {
    const a = ((i + 0.5) / HUB.bolts) * Math.PI * 2;
    holes.push(circlePath(4.3, HUB.boltR * Math.cos(a), HUB.boltR * Math.sin(a)));
  }
  const g = helicalGear(outline, WHEEL_B, Math.tan(gamma) / (P.d2 / 2), holes, 16);
  const rf0 = P.df2 / 2;
  const ra0 = P.da2 / 2;
  const tipT = A - ra0; // tube radius of the tip torus
  const rootT = A - rf0;
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, y);
    if (r < rf0 - 0.3) continue;
    const u = (r - rf0) / (ra0 - rf0);
    const rRoot = A - Math.sqrt(rootT * rootT - z * z);
    const rTip = Math.min(A - Math.sqrt(tipT * tipT - z * z), P.dae2 / 2);
    const k = (rRoot + u * (rTip - rRoot)) / r;
    p.setXY(i, x * k, y * k);
  }
  return creased(g, 32);
}

const rimOf = (P: WormPairGeometry) => ({ materials }: PartBuildContext): THREE.Object3D => {
  const bolts: THREE.BufferGeometry[] = [];
  const nuts: THREE.BufferGeometry[] = [];
  const zf = WHEEL_B / 2 + HUB.flangeW;
  for (let i = 0; i < HUB.bolts; i++) {
    const a = ((i + 0.5) / HUB.bolts) * Math.PI * 2;
    const x = HUB.boltR * Math.cos(a);
    const y = HUB.boltR * Math.sin(a);
    bolts.push(bolt(8, [x, y, zf], [0, 0, 1]), new THREE.CylinderGeometry(4, 4, zf + WHEEL_B / 2 + 4, 12).rotateX(Math.PI / 2).translate(x, y, (zf - WHEEL_B / 2 - 4) / 2));
    nuts.push(hexBolt(13 / Math.sqrt(3), 6.5, { nut: true }).rotateX(Math.PI / 2).translate(x, y, -WHEEL_B / 2 - 3.25));
  }
  return meshes([
    [[rimGeometry(P)], materials.paint(BRONZE, 0.85, 0.32)],
    [[...bolts, ...nuts], materials.darkSteel()],
  ]);
};

/** The steel hub: the keyed sleeve, the web, the spigot the rim sits on and the flange the bolts go through. */
function hub({ materials }: PartBuildContext): THREE.Object3D {
  const s = new THREE.Shape();
  s.absarc(0, 0, HUB.r, 0, Math.PI * 2, false);
  s.holes.push(keyedBorePath(HUB.bore / 2 + 0.05, HUB_KEY.b + 0.2, HUB_KEY.t2 + 0.2));
  const sleeve = extrudeCentered(s, HUB.w, { bevel: 1, curveSegments: 64 });
  const zf = WHEEL_B / 2;
  const web: Pt[] = [
    [HUB.r - 0.5, -9],
    [HUB.spigot - 10, -9],
    [HUB.spigot - 10, -zf],
    [HUB.spigot - 0.1, -zf],
    [HUB.spigot - 0.1, zf],
    [HUB.flangeR, zf],
    [HUB.flangeR, zf + HUB.flangeW - 1],
    [HUB.flangeR - 1, zf + HUB.flangeW],
    [HUB.r - 0.5, zf + HUB.flangeW],
    [HUB.r - 0.5, -9],
  ];
  const body = [sleeve, revolve(web, 96)];
  return meshes([[body, materials.paint('#59616a', 0.75, 0.38)]]);
}

function wheelShaft({ materials }: PartBuildContext): THREE.Object3D {
  const segs = WHEEL_SHAFT.map(([z0, z1, d]) => ({ z0, z1, r: d / 2 }));
  const outR = segs[segs.length - 1].r;
  const keys = [
    { z0: -HUB_KEY.L / 2, z1: HUB_KEY.L / 2, b: HUB_KEY.b, t1: HUB_KEY.t1 },
    { z0: OUT_KEY.z - OUT_KEY.L / 2, z1: OUT_KEY.z + OUT_KEY.L / 2, b: OUT_KEY.b, t1: OUT_KEY.t1 },
  ];
  const shaft = steppedShaft(segs, 1.5, keys);
  const key = new THREE.BoxGeometry(OUT_KEY.h, OUT_KEY.b, OUT_KEY.L - 2).translate(outR - OUT_KEY.t1 + OUT_KEY.h / 2, 0, OUT_KEY.z);
  return meshes([
    [[shaft], materials.steel()],
    [[key], materials.darkSteel()],
  ]);
}

function hubKey({ materials }: PartBuildContext): THREE.Object3D {
  const r = HUB.bore / 2;
  return new THREE.Mesh(extrudeCentered(rrect(r - HUB_KEY.t1, r - HUB_KEY.t1 + HUB_KEY.h, -HUB_KEY.b / 2, HUB_KEY.b / 2, 0.6), HUB_KEY.L, { bevel: 0.5, curveSegments: 4 }), materials.steel());
}

// ------------------------------------------------------------------ Part list

const bearingMeta = (b: typeof BRG_30211, where: LText, func: LText): PartDef['meta'] => ({
  name: L(`Конично-ролков лагер ${b.code}`, `Tapered roller bearing ${b.code}`),
  label: where,
  material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
  func,
  dims: [
    { label: L('d × D × T', 'd × D × T'), value: `${b.d} × ${b.D} × ${nb(b.T, 2)} mm` },
    { label: L('C / C₀', 'C / C₀'), value: `${nb(b.C / 1000, 1)} / ${nb(b.C0 / 1000, 0)} kN` },
  ],
});

export function makeParts(d: WormDrive = D0): PartDef[] {
  const P = d.pair;
  const still = wormDrive({ ...d.cfg, fan: false });
  const H = HOUSING;
  const housingC: V3 = [0, (H.y0 + H.y1) / 2, 0];
  const coverC: V3 = [0, (H.y0 + H.y1) / 2, H.z1 + COVER.t / 2];
  const lanternC: V3 = [(H.x0 + FLANGE_X) / 2, 0, 0];
  const motorC: V3 = [FLANGE_X - 190, 0, 0];
  const cowlC: V3 = [(FAN.cowlX0 + FAN.cowlX1) / 2, 0, 0];
  const capInC: V3 = [H.x0 - 10, 0, 0];
  const capOutC: V3 = [H.x1 + 15, 0, 0];
  const kN = (v: number): string => nb(v / 1000, 1);
  return [
    {
      id: 'housing',
      position: housingC,
      fixed: true,
      explode: { offset: [0, 0, 0], order: 0 },
      build: placed(housingC, housing),
      meta: {
        name: L('Корпус на червячния редуктор', 'Worm gearbox housing'),
        label: L('Корпус', 'Housing'),
        material: L('Сив чугун EN-GJL-250, боядисан', 'Grey cast iron EN-GJL-250, painted'),
        func: L(
          `Държи осите на червяка и колелото на ${P.a} mm една от друга и под прав ъгъл, а маслото – около оста на червяка. Ребрата увеличават повърхността, през която излизат ~${nb(d.lossW, 0)} W топлина.`,
          `It holds the worm and wheel axes ${P.a} mm apart and square to each other, and the oil up to about the worm axis. The fins add to the surface through which ~${d.lossW.toFixed(0)} W of heat leave.`,
        ),
        dims: [
          { label: L('Междуосие', 'Centre distance'), value: `a = ${P.a} mm` },
          { label: L('Габарит', 'Overall size'), value: `${H.x1 - H.x0} × ${H.y1 - H.footY} × ${H.z1 - H.z0} mm` },
        ],
      },
    },
    {
      id: 'worm',
      body: 'worm',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 0], order: 3 },
      approach: [0, 0, 320],
      build: wormOf(P),
      meta: {
        name: L(`Червяк z₁ = ${P.z1}, m = ${P.m}, q = ${P.q}`, `Worm z₁ = ${P.z1}, m = ${P.m}, q = ${P.q}`),
        label: L('Червяк', 'Worm'),
        material: L('Стомана 16MnCr5, цементирана и шлифована', 'Steel 16MnCr5, case-hardened and ground'),
        func: L(
          `${STARTS_BG[P.z1] ?? `${P.z1}-заходен`} десен винт: за един оборот колелото се завърта с ${P.z1 === 1 ? '1 зъб' : `${P.z1} зъба`}, затова i = ${P.z2}/${P.z1} = ${P.i}. Ъгълът на подема е ${nb((P.gamma * 180) / Math.PI, 1)}°. Нарезката се плъзга по зъбите с ${nb(d.vs, 2)} m/s – оттам и загубите. Входният край е кух: валът на двигателя влиза направо в него.`,
          `A ${STARTS_EN[P.z1] ?? `${P.z1}-start`} right-hand screw: one turn moves the wheel by ${P.z1 === 1 ? '1 tooth' : `${P.z1} teeth`}, so i = ${P.z2}/${P.z1} = ${P.i}. The lead angle is ${((P.gamma * 180) / Math.PI).toFixed(1)}°. The thread slides over the teeth at ${d.vs.toFixed(2)} m/s – hence the losses. The input end is hollow: the motor shaft goes straight into it.`,
        ),
        dims: [
          { label: L('d₁ / dₐ₁ / d_f1', 'd₁ / dₐ₁ / d_f1'), value: `${P.d1} / ${P.da1} / ${P.df1} mm` },
          { label: L('Ход на нарезката', 'Lead'), value: `p_z = ${nb(P.pz, 2)} mm` },
        ],
      },
    },
    {
      id: 'wormBrgIn',
      body: 'worm',
      position: [0, 0, WORM_BRG.in],
      spin: { outer: 0, rollers: 0.42 },
      explode: { offset: [0, 0, -70], order: 2 },
      build: (ctx) => taperedBearing(BRG_30211, ctx.materials),
      meta: bearingMeta(
        BRG_30211,
        L('Лагер на червяка (вход)', 'Worm bearing (input)'),
        L(
          `Двата конични лагера на червяка са „в Х“: всеки поема осовата сила в една посока. Тя е най-голямата сила в редуктора – ${kN(d.forces.Fa1)} kN, колкото обиколната сила на колелото.`,
          `The two tapered bearings of the worm face each other: each takes the axial force one way. It is the largest force in the gearbox – ${kN(d.forces.Fa1)} kN, as large as the tangential force on the wheel.`,
        ),
      ),
    },
    {
      id: 'wormBrgOut',
      body: 'worm',
      position: [0, 0, WORM_BRG.out],
      spin: { outer: 0, rollers: 0.42 },
      explode: { offset: [0, 0, 70], order: 2 },
      build: (ctx) => taperedBearing(BRG_30208, ctx.materials, true),
      meta: bearingMeta(
        BRG_30208,
        L('Лагер на червяка (вентилатор)', 'Worm bearing (fan end)'),
        L(
          'Поема осовата сила, когато двигателят се върти обратно. Радиалната сила е малка, затова е по-малък от входния лагер.',
          'It takes the axial force when the motor turns the other way. The radial load is small, so it is smaller than the input bearing.',
        ),
      ),
    },
    {
      id: 'capIn',
      position: capInC,
      explode: { offset: [-60, 0, 0], order: 1 },
      build: placed(capInC, wormCap(-1)),
      meta: {
        name: L('Капак с уплътнение – вход', 'Cap with lip seal – input end'),
        label: L('Капак (вход)', 'Cap (input)'),
        material: L('Чугун, уплътнение от NBR', 'Cast iron, NBR lip seal'),
        func: L('Притиска външния пръстен на лагера и задава хлабината на двата конични лагера с подложки под фланеца си. Уплътнението държи маслото вътре.', 'It holds the cup of the bearing and sets the play of the two tapered bearings with shims under its flange. The seal keeps the oil in.'),
        dims: [{ label: L('Уплътнение', 'Seal'), value: `${WORM_SHAFT[0][2]} × 62 × 8` }],
      },
    },
    {
      id: 'capOut',
      position: capOutC,
      explode: { offset: [60, 0, 0], order: 1 },
      build: placed(capOutC, wormCap(1)),
      meta: {
        name: L('Капак с уплътнение – вентилатор', 'Cap with lip seal – fan end'),
        label: L('Капак (вентилатор)', 'Cap (fan end)'),
        material: L('Чугун, уплътнение от NBR', 'Cast iron, NBR lip seal'),
        func: L('Затваря отвора на лагера и уплътнява вала, който излиза към вентилатора.', 'It closes the bearing bore and seals the shaft where it comes out to the fan.'),
        dims: [{ label: L('Уплътнение', 'Seal'), value: '38 × 52 × 7' }],
      },
    },
    {
      id: 'fan',
      body: 'worm',
      position: [0, 0, FAN_KEY.x],
      explode: { offset: [0, 0, 130], order: 1 },
      build: placed([0, 0, FAN_KEY.x], fan),
      meta: {
        name: L('Вентилатор на червячния вал', 'Fan on the worm shaft'),
        label: L('Вентилатор', 'Fan'),
        material: L('Полиамид PA6 с фибростъкло', 'Glass-filled polyamide PA6'),
        func: L(
          `Духа по ребрата на корпуса. Без него маслото би стигнало ~${nb(still.oil, 0)} °C – вместо ${nb(d.oil, 0)} °C. Червячната предавка губи около ${nb((1 - d.eta) * 100, 0)} % от мощността си като топлина.`,
          `It blows along the fins of the housing. Without it the oil would reach ~${still.oil.toFixed(0)} °C – instead of ${d.oil.toFixed(0)} °C. A worm gear loses about ${((1 - d.eta) * 100).toFixed(0)} % of its power as heat.`,
        ),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${2 * FAN.r} mm` }],
      },
    },
    {
      id: 'cowl',
      position: cowlC,
      explode: { offset: [200, 0, 0], order: 0 },
      build: placed(cowlC, cowl),
      meta: {
        name: L('Кожух на вентилатора', 'Fan cowl'),
        label: L('Кожух', 'Cowl'),
        material: L('Стоманена ламарина, боядисана', 'Sheet steel, painted'),
        func: L('Насочва въздуха от вентилатора назад по корпуса и пази ръцете от перките.', 'It turns the air from the fan back along the housing and keeps hands off the blades.'),
        dims: [{ label: L('Диаметър', 'Diameter'), value: `ø${2 * FAN.cowlR + 5} mm` }],
      },
    },
    {
      id: 'lantern',
      position: lanternC,
      explode: { offset: [-120, 0, 0], order: 1 },
      build: placed(lanternC, lantern),
      meta: {
        name: L('Междинен фланец B5 (фенер)', 'B5 adaptor (lantern)'),
        label: L('Фенер', 'Lantern'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          'Центрира фланеца на двигателя спрямо червяка: валът на двигателя влиза в кухия край на червяка без съединител. През прозорците се вижда сглобката и се затяга.',
          'It centres the motor flange on the worm: the motor shaft goes into the hollow end of the worm without a coupling. Through the windows the joint can be seen and tightened.',
        ),
        dims: [{ label: L('Фланец', 'Flange'), value: 'FF265, ø300' }],
      },
    },
    {
      id: 'motor',
      position: motorC,
      explode: { offset: [-280, 0, 0], order: 0 },
      build: placed(motorC, motor),
      meta: {
        name: L('Асинхронен електродвигател с фланец', 'Flange-mounted induction motor'),
        label: L('Двигател', 'Motor'),
        material: L('IEC габарит 132S, фланец FF265', 'IEC frame 132S, flange FF265'),
        func: L(
          `Четириполюсен двигател ${nb(d.cfg.power, 1)} kW при ${d.cfg.rpm} min⁻¹: ${nb(d.T1, 1)} N·m на вала. Виси на фланеца си – редукторът го носи.`,
          `A four-pole motor of ${d.cfg.power.toFixed(1)} kW at ${d.cfg.rpm} min⁻¹: ${d.T1.toFixed(1)} N·m at the shaft. It hangs on its flange – the gearbox carries it.`,
        ),
        dims: [{ label: L('Вал', 'Shaft'), value: `ø${INPUT_BORE.d} × 80 mm` }],
      },
    },
    {
      id: 'wheelShaft',
      body: 'wheel',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 60], order: 5 },
      build: wheelShaft,
      meta: {
        name: L('Изходящ вал', 'Output shaft'),
        label: L('Изходящ вал', 'Output shaft'),
        material: L('Стомана 42CrMo4, подобрена', 'Steel 42CrMo4, quenched and tempered'),
        func: L(
          `Върти с ${nb(d.n2, 1)} min⁻¹ и предава ${nb(d.T2, 0)} N·m – ${P.i} пъти по-бавно и ${nb(d.T2 / d.T1, 1)} пъти по-силно от двигателя (не ${P.i}: к.п.д. е ${nb(d.eta, 2)}).`,
          `It turns at ${d.n2.toFixed(1)} min⁻¹ and passes ${d.T2.toFixed(0)} N·m – ${P.i} times slower and ${(d.T2 / d.T1).toFixed(1)} times stronger than the motor (not ${P.i}: the efficiency is ${d.eta.toFixed(2)}).`,
        ),
        dims: [{ label: L('Изходящ край', 'Output end'), value: `ø${WHEEL_SHAFT[WHEEL_SHAFT.length - 1][2]} k6` }],
      },
    },
    {
      id: 'wheelBrgB',
      body: 'wheel',
      position: [0, 0, WHEEL_BRG.b],
      spin: { outer: 0, rollers: 0.42 },
      explode: { offset: [0, 0, 60], order: 5 },
      build: (ctx) => taperedBearing(BRG_30211, ctx.materials),
      meta: bearingMeta(BRG_30211, L('Лагер B на колелото', 'Wheel bearing B'), L('В задната стена. Поема радиалната сила и осовата сила от колелото в едната посока.', 'In the back wall. It takes the radial force and the axial force of the wheel one way.')),
    },
    {
      id: 'hubKey',
      body: 'wheel',
      position: [0, 0, 0],
      explode: { offset: [60, 0, 120], order: 4 },
      approach: [60, 0, 0],
      build: hubKey,
      meta: {
        name: L(`Шпонка ${HUB_KEY.b} × ${HUB_KEY.h} × ${HUB_KEY.L}`, `Key ${HUB_KEY.b} × ${HUB_KEY.h} × ${HUB_KEY.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45', 'Steel C45'),
        func: L(`Предава ${nb(d.T2, 0)} N·m от главината на вала.`, `It passes ${d.T2.toFixed(0)} N·m from the hub to the shaft.`),
        dims: [{ label: L('b × h × L', 'b × h × L'), value: `${HUB_KEY.b} × ${HUB_KEY.h} × ${HUB_KEY.L} mm` }],
      },
    },
    {
      id: 'hub',
      body: 'wheel',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 120], order: 3 },
      build: hub,
      meta: {
        name: L('Главина на колелото', 'Wheel hub'),
        label: L('Главина', 'Hub'),
        material: L('Стомана C45', 'Steel C45'),
        func: L('Носи бронзовия венец. Бронзът е скъп и мек – затова само зъбите са от него, а главината е стоманена.', 'It carries the bronze rim. Bronze is costly and soft – so only the teeth are bronze, the hub is steel.'),
        dims: [{ label: L('Отвор', 'Bore'), value: `ø${HUB.bore} H7` }],
      },
    },
    {
      id: 'rim',
      body: 'wheel',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 190], order: 2 },
      build: rimOf(P),
      meta: {
        name: L(`Венец на червячното колело z₂ = ${P.z2}`, `Worm wheel rim z₂ = ${P.z2}`),
        label: L('Бронзов венец', 'Bronze rim'),
        material: L('Калаен бронз CuSn12Ni2, центробежно лят', 'Tin bronze CuSn12Ni2, centrifugally cast'),
        func: L(
          `Зъбите му обхващат червяка (вдлъбнат връх). Стомана по бронз се плъзга с малко триене и не се заварява. Средното контактно напрежение е ${nb(d.sigmaH, 0)} MPa при допустими ${nb(d.sigmaHG, 0)} MPa.`,
          `Its teeth wrap round the worm (a hollow tip). Steel on bronze slides with little friction and does not seize. The mean contact stress is ${d.sigmaH.toFixed(0)} MPa against ${d.sigmaHG.toFixed(0)} MPa allowed.`,
        ),
        dims: [
          { label: L('d₂ / dₐ₂ / d_ae2', 'd₂ / dₐ₂ / d_ae2'), value: `${P.d2} / ${P.da2} / ${P.dae2} mm` },
          { label: L('Ширина', 'Face width'), value: `b₂ = ${WHEEL_B} mm` },
        ],
      },
    },
    {
      id: 'wheelBrgA',
      body: 'wheel',
      position: [0, 0, WHEEL_BRG.a],
      spin: { outer: 0, rollers: 0.42 },
      explode: { offset: [0, 0, 260], order: 1 },
      build: (ctx) => taperedBearing(BRG_30211, ctx.materials, true),
      meta: bearingMeta(BRG_30211, L('Лагер A на колелото', 'Wheel bearing A'), L(`В капака. Двата лагера на колелото поемат ${kN(d.forces.Fr)} kN радиална и ${kN(d.forces.Fa2)} kN осова сила.`, `In the cover. The two wheel bearings take ${kN(d.forces.Fr)} kN radial and ${kN(d.forces.Fa2)} kN axial force.`)),
    },
    {
      id: 'cover',
      position: coverC,
      explode: { offset: [0, 0, 330], order: 0 },
      build: placed(coverC, cover),
      meta: {
        name: L('Преден капак с лагерен капак', 'Front cover with bearing cap'),
        label: L('Капак', 'Cover'),
        material: L('Прозрачен акрил (учебен модел; истинският е чугунен), стоманен капак на лагера', 'Clear acrylic (a teaching model; a real one is cast iron), steel bearing cap'),
        func: L('Затваря отвора, през който влиза колелото, и носи лагер A. Уплътнението на капака на лагера пази маслото около изходящия вал.', 'It closes the opening the wheel goes in through and carries bearing A. The seal in the bearing cap keeps the oil in round the output shaft.'),
        dims: [{ label: L('Болтове', 'Bolts'), value: `${COVER.bolts} × M10` }],
      },
    },
  ];
}
