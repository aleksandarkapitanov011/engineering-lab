/**
 * The generator and the starter motor, both inside the engine.
 *
 * Generator: on the left end of the crankshaft, under the round cover. A steel cup (the rotor) sits on the
 * crank's end and turns with it, twelve magnets round its inside, alternately north and south; the stator, a
 * laminated core with eighteen coils, stands still inside it on the crankcase's wall. The three phases go
 * through the wall to the posts the regulator's cables start from (harness.ts).
 *
 * Starter: across the bike under the rear cylinders, over the gearbox's lid. Its small gear drives the inner
 * gear of a double wheel; a freewheel between the two lets the outer one, always in mesh with the gear on the
 * clutch basket, run on by itself once the engine has started: then the starter stands still.
 *
 * Built in mm and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { mergeList } from './engine';
import { socketCap, hexNut, place } from './fasteners';
import { MAIN, M_PRIMARY, PHASE_CLUTCH, meshPhase, spur } from './gearbox';
import { CRANK, PRIMARY, S } from './params';
import { MAGNETS } from './physicsCurrent';

/** The generator: radii round the crank, places along it (mm). */
export const GENERATOR = { coils: 18, magnets: MAGNETS, r: 57, z: [-115, -83.5] as const, wall: -119.5 };
/** The rotor's bore, on the crank's end (21 mm round). */
const BORE = 21.15;
/** The three phases' posts on the crankcase's wall (x, y in the bike's frame; harness.ts). */
const POSTS: [number, number][] = [
  [808, 540],
  [818, 526],
  [830, 512],
];

/**
 * The starter's gears: the pinion on its shaft, the double wheel (`inner` driven by the pinion, `outer` in mesh
 * with the clutch basket's gear). The motor's axis and the wheel's lie in line with the clutch's, leaning back.
 */
export const STARTER_GEARS = { pinion: 16, inner: 32, outer: 30, module: 1.5 };
const LEAN = { x: -0.1104, y: Math.sqrt(1 - 0.1104 ** 2) };
const off = (r: number): { x: number; y: number } => ({ x: MAIN.x + LEAN.x * r, y: MAIN.y + LEAN.y * r });
const R_OUTER = ((PRIMARY.z2 + STARTER_GEARS.outer) * M_PRIMARY) / 2;
/** Axis of the double wheel and of the starter motor (mm, bike's frame). */
export const STARTER_WHEEL = off(R_OUTER);
export const STARTER = { ...off(R_OUTER + ((STARTER_GEARS.pinion + STARTER_GEARS.inner) * STARTER_GEARS.module) / 2), r: 19.5, z: [-58, 58] as const };
/** Where the cable is bolted to the motor: the direction round it, the place along it, and the stud's end (bike's frame). */
const TERMINAL = { a: 2.3, z: 33, out: 28.5 };
export const STARTER_STUD: [number, number, number] = [STARTER.x + TERMINAL.out * Math.cos(TERMINAL.a), STARTER.y + TERMINAL.out * Math.sin(TERMINAL.a), TERMINAL.z];
/** Turn of the outer wheel for a turn of the clutch: they mesh, so it turns the other way. */
export const STARTER_WHEEL_RATE = -PRIMARY.z2 / STARTER_GEARS.outer;

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name: string): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.name = name;
  return o;
};
/** A ring or a disc round z from z0 to z1, its edges just broken. */
const ring = (r0: number, r1: number, z0: number, z1: number, seg = 48): THREE.BufferGeometry => {
  const b = Math.min(0.6, (r1 - r0) / 5, (z1 - z0) / 5);
  const pts: [number, number][] = [[r0, z0], [r1 - b, z0], [r1, z0 + b], [r1, z1 - b], [r1 - b, z1], [r0, z1]];
  if (r0 > 0) pts.push([r0, z0]);
  // The profile runs round the section with the solid on its left, so the faces look out.
  return new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, -z)).reverse(), seg).rotateX(-Math.PI / 2);
};
const tube = (pts: THREE.Vector3[], r: number, seg = 40, sides = 10): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, sides);
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const copper = (k: MaterialKit): THREE.Material => k.paint('#d9772f', 0.75, 0.28);
const orange = (k: MaterialKit): THREE.Material => k.paint('#e8702a', 0, 0.45);

// ------------------------------------------------------------------ generator

/** The stator's core: a pole for each coil, its foot round the inside and its shoe facing the magnets. */
function core(): THREE.BufferGeometry {
  const n = GENERATOR.coils;
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    const profile = [[-1.9, 30], [-1.9, 43], [-5.6, 44.2], [-5.4, 46.6], [5.4, 46.6], [5.6, 44.2], [1.9, 43], [1.9, 30]];
    profile.forEach(([w, r], j) => {
      const x = r * Math.cos(a) - w * Math.sin(a);
      const y = r * Math.sin(a) + w * Math.cos(a);
      if (i || j) s.lineTo(x, y);
      else s.moveTo(x, y);
    });
  }
  s.closePath();
  s.holes.push(new THREE.Path().absarc(0, 0, 24, 0, 2 * Math.PI, true));
  return new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -109);
}

/** The windings: round each pole, wider towards the magnets, where there is more room between the poles. */
function coils(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const turns = 6;
  for (let i = 0; i < GENERATOR.coils; i++)
    for (let j = 0; j < turns; j++) {
      const w = 0.8 + j * 0.05;
      const loop = [[-3.4, -9.6], [3.4, -9.6], [4, -8], [4, 8], [3.4, 9.6], [-3.4, 9.6], [-4, 8], [-4, -8]].map(([y, z]) => V(0, y * w, z));
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true, 'catmullrom', 0.2), 16, 1.05, 5, true);
      out.push(g.translate(31.6 + j * 2, 0, -102).rotateZ((i / GENERATOR.coils) * 2 * Math.PI));
    }
  return out;
}

/** The generator, in the crank's frame: the rotor is the child `generator-rotor` (driveGenerator). */
export function generator(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'generator';
  g.scale.setScalar(S);
  const [z0, z1] = GENERATOR.z;
  // The carrier holds the core off the wall, three screws through it.
  const screws = [0, 1, 2].map((i) => {
    const a = (i * 2 * Math.PI) / 3 + 0.5;
    return place(socketCap(4), V(27 * Math.cos(a), 27 * Math.sin(a), -95), V(0, 0, 1));
  });
  const leads = POSTS.map(([x, y]) => {
    const p = { x: x - CRANK.x, y: y - CRANK.y };
    const r = Math.hypot(p.x, p.y);
    const at = (rr: number, z: number): THREE.Vector3 => V((p.x / r) * rr, (p.y / r) * rr, z);
    // From its post in the wall, flat along the wall over the cup's rim, down onto its coil.
    const end = 36.5;
    const far = r > end + 6 ? [at(r - 1.8, -117.7), at(r - 4, -117.5), at((r + end) / 2 + 1, -117.4)] : [at((r + end) / 2, -117.4)];
    return tube([at(r, -119.4), at(r, -118.9), ...far, at(end + 1.5, -114.6), at(end, -111.4)], 1.3, 40, 8);
  });
  const stator = new THREE.Group();
  stator.name = 'generator-stator';
  stator.add(
    mesh(core(), k.darkSteel(), 'generator:core'),
    mesh(mergeList(coils()), copper(k), 'generator:coils'),
    mesh(ring(23.4, 30, GENERATOR.wall + 0.1, -108.9), k.paint('#c3c8ce', 0.85, 0.3), 'generator:carrier'),
    mesh(mergeList(screws), k.steel(), 'generator:screws'),
    mesh(mergeList(leads), orange(k), 'generator:leads'),
  );
  const rotor = new THREE.Group();
  rotor.name = 'generator-rotor';
  // Cup: the rim round the magnets, the back towards the crank's web, the hub on the crank's end; holes in the
  // back let the oil out.
  const back = new THREE.Shape().absarc(0, 0, GENERATOR.r - 0.3, 0, 2 * Math.PI);
  back.holes.push(new THREE.Path().absarc(0, 0, BORE, 0, 2 * Math.PI, true));
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * 2 * Math.PI;
    back.holes.push(new THREE.Path().absarc(38 * Math.cos(a), 38 * Math.sin(a), 6, 0, 2 * Math.PI, true));
  }
  rotor.add(
    mesh(mergeList([ring(51.4, GENERATOR.r, z0, z1 - 1, 72), new THREE.ExtrudeGeometry(back, { depth: 4, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, z1 - 4.4)]), k.steel(), 'generator:cup'),
    mesh(ring(BORE, 26, -90, z1, 72), k.darkSteel(), 'generator:hub'),
  );
  const poles: THREE.BufferGeometry[][] = [[], []];
  for (let i = 0; i < GENERATOR.magnets; i++) {
    const step = (2 * Math.PI) / GENERATOR.magnets;
    const a0 = i * step + 0.03;
    const a1 = (i + 1) * step - 0.03;
    const s = new THREE.Shape();
    s.absarc(0, 0, 51.3, a0, a1, false);
    s.absarc(0, 0, 48, a1, a0, true);
    s.closePath();
    poles[i % 2].push(new THREE.ExtrudeGeometry(s, { depth: 24, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -113));
  }
  rotor.add(mesh(mergeList(poles[0]), k.paint('#c43a2c', 0.4, 0.4), 'generator:north'), mesh(mergeList(poles[1]), k.paint('#3c78c8', 0.4, 0.4), 'generator:south'));
  g.add(stator, rotor);
  return g;
}

/** The rotor turns with the crankshaft; the coils stand still. */
export function driveGenerator(obj: THREE.Object3D, theta: number): void {
  const r = obj.getObjectByName('generator-rotor');
  if (r) r.rotation.z = theta;
}

// ------------------------------------------------------------------ starter

/** The starter, in the clutch's frame: the wheel in mesh with the clutch is the child `starter-wheel` (driveStarter). */
export function starter(k: MaterialKit): THREE.Group {
  const root = new THREE.Group();
  root.name = 'starter';
  root.scale.setScalar(S);
  const alu = k.paint('#c3c8ce', 0.85, 0.3);
  const black = k.paint('#1c1e22', 0, 0.6);
  const G = STARTER_GEARS;
  const { r } = STARTER;
  const [z0, z1] = STARTER.z;
  const line = Math.atan2(LEAN.y, LEAN.x);
  const phaseOuter = meshPhase(PRIMARY.z2, PHASE_CLUTCH, G.outer, line);
  const phasePinion = meshPhase(G.inner, 0, G.pinion, line);

  // The motor: its body, a cap at each end held by two long bolts, the nose with the shaft's bearing.
  const motor = new THREE.Group();
  motor.name = 'starter-motor';
  motor.position.set(STARTER.x - MAIN.x, STARTER.y - MAIN.y, 0);
  const bolts: THREE.BufferGeometry[] = [];
  const ears: THREE.BufferGeometry[] = [];
  for (const a of [2.7, 2.7 + Math.PI]) {
    const [x, y] = [(r + 1.6) * Math.cos(a), (r + 1.6) * Math.sin(a)];
    bolts.push(ring(0, 1.7, z0 + 1, z1 + 2, 14).translate(x, y, 0), hexNut(3.6, 3).translate(x, y, z0 - 2), hexNut(3.6, 3).translate(x, y, z1));
    for (const [a0, a1] of [[z0 + 1, z0 + 9], [z1 - 9, z1]]) ears.push(ring(1.75, 4.2, a0, a1, 24).translate(x, y, 0));
  }
  motor.add(
    mesh(ring(0, r - 0.5, z0 + 9, z1 - 9), black, 'starter:body'),
    mesh(mergeList([ring(0, r, z0, z0 + 10), ring(0, r, z1 - 10, z1), ring(0, 13, z1, 76), ...ears]), alu, 'starter:caps'),
    mesh(mergeList(bolts), k.steel(), 'starter:bolts'),
    mesh(ring(0, 5, 75, 84, 28), k.bearingSteel(), 'starter:shaft'),
  );
  // In a group of its own: the scene joins the pieces of one group that share a material, and the bolts stand still.
  const pinion = new THREE.Group();
  pinion.name = 'starter-pinion';
  pinion.add(mesh(spur(G.pinion, G.module, 77.6, 81.6, 4.9, phasePinion), k.steel(), 'starter:pinion'));
  motor.add(pinion);
  // Terminal: an insulating boot on the body's back, a brass stud and nut.
  const t = TERMINAL.a;
  const out = V(Math.cos(t), Math.sin(t), 0);
  const on = (d: number): THREE.Vector3 => out.clone().multiplyScalar(d).setZ(TERMINAL.z);
  motor.add(
    mesh(mergeList([place(new THREE.CylinderGeometry(4, 5, 4, 24).translate(0, 2, 0), on(r - 1.4), out)]), k.paint('#303338', 0, 0.7), 'starter:boot'),
    mesh(mergeList([place(new THREE.CylinderGeometry(1.8, 1.8, 7, 16).translate(0, 3.5, 0), on(TERMINAL.out - 7), out)]), k.paint('#c9973c', 0.85, 0.3), 'starter:stud'),
  );

  // The double wheel on its pin: the inner gear and its hub stand still with the motor, the outer one turns.
  const at = V(STARTER_WHEEL.x - MAIN.x, STARTER_WHEEL.y - MAIN.y, 0);
  const inner = new THREE.Group();
  inner.name = 'starter-inner';
  inner.position.copy(at);
  inner.add(mesh(spur(G.inner, G.module, 77.6, 81.4, 6, 0), k.steel(), 'starter:inner'), mesh(ring(0, 5.9, 76.6, 90.5, 28), k.bearingSteel(), 'starter:pin'), mesh(ring(6, 12, 81.3, 89.6, 36), k.chrome(), 'starter:freewheel'));
  const wheel = new THREE.Group();
  wheel.name = 'starter-wheel';
  wheel.position.copy(at);
  wheel.add(mesh(spur(G.outer, M_PRIMARY, 82, 89.6, 12.2, phaseOuter), k.darkSteel(), 'starter:outer'));
  root.add(motor, inner, wheel);
  return root;
}

/** While it starts the engine, the motor's gear and the inner wheel turn with the clutch (at `theta`) too. */
export function turnStarter(obj: THREE.Object3D, theta: number): void {
  const w = obj.getObjectByName('starter-inner');
  const p = obj.getObjectByName('starter-pinion');
  if (w) w.rotation.z = theta * STARTER_WHEEL_RATE;
  if (p) p.rotation.z = (-theta * STARTER_WHEEL_RATE * STARTER_GEARS.inner) / STARTER_GEARS.pinion;
}
/** The outer wheel turns with the clutch basket; the freewheel in it lets the motor stand. */
export function driveStarter(obj: THREE.Object3D, theta: number): void {
  const w = obj.getObjectByName('starter-wheel');
  if (w) w.rotation.z = theta * STARTER_WHEEL_RATE;
}
