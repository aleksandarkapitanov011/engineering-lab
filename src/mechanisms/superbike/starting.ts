/**
 * The motion "Starting": the bike goes see-through but for what starts the engine and what charges the battery.
 *
 *   1  the button: current from the battery to the starter, the engine still stands
 *   2  the starter turns the clutch basket, that one the crankshaft; the pistons start to move
 *   3  the first spark: the mixture burns and pushes a piston down
 *   4  the engine runs by itself; the starter has stopped, the generator charges the battery (seen from the left)
 *
 * The bike stands in neutral: the wheels, the chain and the gearbox's output shaft stay still. How fast the picture
 * turns follows the slider, like every motion; the readouts and the dash show the engine speeds of a real start.
 */
import * as THREE from 'three';
import type { MotionDef, MotionView } from '../../core/types';
import { beadsAlong, chargePath, phasePaths, starterPath, type Beads } from './beads';
import { STARTER_WHEEL_RATE, turnStarter } from './electrics';
import { CYLS, boreAxis, cycleDeg } from './engine';
import { CRANK, S, shift } from './params';
import { ELECTRIC } from './physicsCurrent';

const L = (bg: string, en: string) => ({ bg, en });
const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** When the starter begins to turn, the mixture burns, the engine runs by itself, and the motion ends (s). */
export const START = { turns: 3, fires: 7.5, runs: 11.5, end: 18 };
/** How fast the starter turns the engine (min⁻¹). */
export const CRANKING = 300;
/** Running by itself with the throttle shut (min⁻¹), as in the heat of the exhaust (heatExhaust.ts). */
export const IDLING = 1500;
/** The picture's crank speed as a share of the slider's: while the starter turns it, and running. */
const SHARE = { cranking: 0.2, running: 0.55 };

/** The engine at time t: its speed (min⁻¹), the picture's share of the slider's, how much current the starter and the battery get (0…1). */
export function startAt(t: number): { rpm: number; share: number; starter: number; charge: number; stage: 1 | 2 | 3 | 4 } {
  const up = smooth((t - START.turns) / 0.5);
  const run = smooth((t - START.runs + 0.6) / 1.2);
  const off = 1 - smooth((t - START.end + 0.7) / 0.6);
  return {
    rpm: Math.round((CRANKING * up + (IDLING - CRANKING) * run) / 10) * 10,
    share: (SHARE.cranking * up + (SHARE.running - SHARE.cranking) * run) * off,
    starter: smooth((t - 0.3) / 0.4) * (1 - smooth((t - START.runs + 0.2) / 0.4)),
    charge: smooth((t - START.runs - 0.5) / 0.6) * off,
    stage: t < START.turns ? 1 : t < START.fires ? 2 : t < START.runs ? 3 : 4,
  };
}

/** What stays as it is; the gearbox's output side is taken away, the rest is only a shape. */
export const STARTS = ['starter', 'clutch', 'idler', 'crankshaft', 'pistons', 'generator'];
export const AWAY = ['countershaft', 'shifter', 'sprocketF'];
export const SHAPES = [
  'frame', 'engine', 'cylinders', 'valvetrain', 'mainshaft', 'radiator', 'exhaust', 'swingarm', 'shock', 'wheelR', 'brakeR', 'sprocketR', 'chain', 'sprocketCover',
  'chainGuard', 'chainFin', 'fork', 'wheelF', 'brakeF', 'fender', 'bars', 'rearsets', 'wiring', 'tank', 'seat', 'tail', 'nose', 'screen', 'sideL', 'sideR', 'belly',
];
/** Of the wiring, the battery, the regulator and the thick cables between them and the engine stay (harness.ts). */
const KEPT = new Set(['harness:power', 'harness:box']);

let shapes: { faint: THREE.Material; clear: THREE.Material } | null = null;
const shapeOf = (id: string): THREE.Material => {
  const make = (opacity: number): THREE.Material => new THREE.MeshBasicMaterial({ color: '#7fa3d6', transparent: true, opacity, depthWrite: false });
  shapes ??= { faint: make(0.03), clear: make(0.09) };
  return id === 'valvetrain' || id === 'mainshaft' ? shapes.clear : shapes.faint;
};

/** Turns a part into a faint shape without a shadow, or gives it its own look back. */
function asShape(id: string, obj: THREE.Object3D | undefined, on: boolean): void {
  obj?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || KEPT.has(m.name)) return;
    if (m.userData.isCap) {
      (m.material as THREE.Material).visible = !on; // (the section's cut faces)
      return;
    }
    const own = m.userData.beforeStart as { material: THREE.Material | THREE.Material[]; cast: boolean; order: number } | undefined;
    if (on && !own) {
      m.userData.beforeStart = { material: m.material, cast: m.castShadow, order: m.renderOrder };
      m.material = shapeOf(id);
      m.castShadow = false;
      m.renderOrder = -1;
    } else if (!on && own) {
      m.material = own.material;
      m.castShadow = own.cast;
      m.renderOrder = own.order;
      delete m.userData.beforeStart;
    }
  });
}

/** The burning in each cylinder and the current in the cables. Made once, on the first start. */
interface Extras {
  group: THREE.Group;
  fire: { cyl: (typeof CYLS)[number]; core: THREE.Mesh<THREE.BufferGeometry, THREE.Material>; glow: THREE.Mesh<THREE.BufferGeometry, THREE.Material> }[];
  starter: Beads;
  charge: Beads;
  phases: Beads[];
}
let extras: Extras | null = null;
/** Middle of the combustion chamber, up the bore from the crank (mm). */
const CHAMBER = 150;
function makeExtras(): Extras {
  const group = new THREE.Group();
  group.name = 'start-extras';
  const ball = (r: number, color: string, order: number): THREE.Mesh<THREE.BufferGeometry, THREE.Material> => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * S, 18, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const fire = CYLS.map((cyl) => {
    const at = boreAxis(cyl.bank).multiplyScalar(CHAMBER).add(new THREE.Vector3(CRANK.x, CRANK.y, cyl.z)).multiplyScalar(S);
    const glow = ball(31, '#ffa52e', 8);
    const core = ball(15, '#fff6cf', 9);
    glow.position.copy(at);
    core.position.copy(at);
    return { cyl, core, glow };
  });
  const starter = beadsAlong(starterPath(), '#ff8a1f', 34, 5);
  const charge = beadsAlong(chargePath(), '#4fc463', 34, 5.5);
  const phases = phasePaths().map((p) => beadsAlong(p, '#4fc463', 20, 4.5));
  group.add(starter.mesh, charge.mesh, ...phases.map((b) => b.mesh));
  return { group, fire, starter, charge, phases };
}

const view = (target: [number, number, number], dir: [number, number, number], radius: number): MotionView => ({ target: [target[0] * S, target[1] * S, target[2] * S], dir, radius: radius * S });
/** The whole way of the current; the gears close up; the generator's side. */
const VIEWS = {
  current: view([650, 590, 0], [-0.45, 0.8, 0.8], 320),
  gears: view([745, 500, 0], [-0.38, 0.7, 0.9], 222),
  charging: view([680, 655, 0], [0.05, 0.5, -1], 315),
};

/** Turn of the starter's own gears: they follow the clutch while the starter turns it and then stand (rad, at the clutch). */
const own = { clutch: 0, last: 0 };

export const starting: MotionDef = {
  id: 'start',
  label: L('Запалване', 'Starting'),
  icon: 'spark',
  caption: L('Натискаш бутона: акумулаторът пуска стартера', 'You press the button: the battery sets the starter going'),
  captionAt(t) {
    const { stage } = startAt(t);
    if (stage === 1) return L(`1 · Натискаш бутона: акумулаторът дава ≈ ${ELECTRIC.starter} A на стартера`, `1 · You press the button: the battery gives the starter ≈ ${ELECTRIC.starter} A`);
    if (stage === 2) return L('2 · Стартерът завърта съединителя, а той – коляновия вал', '2 · The starter turns the clutch basket, and that turns the crankshaft');
    if (stage === 3) return L('3 · Искрата: сместа гори и бута буталото', '3 · The spark: the mixture burns and pushes the piston');
    const v = String(ELECTRIC.regulated);
    return L(`4 · Работи сам: стартерът спря, генераторът зарежда – ${v.replace('.', ',')} V`, `4 · It runs by itself: the starter has stopped, the generator charges – ${v} V`);
  },
  viewAt: (t) => (t < START.turns ? VIEWS.current : t < START.runs + 0.3 ? VIEWS.gears : VIEWS.charging),
  duration: START.end,
  rigs: [{ id: 'extras', parts: [] }],
  pose(t, rig, part) {
    const on = t > 0;
    const now = startAt(t);
    shift.engine = on ? now.rpm : null;
    shift.pace = on ? 0 : 1;
    for (const id of SHAPES) asShape(id, part(id), on);
    for (const id of AWAY) {
      const o = part(id);
      if (o) o.visible = !on;
    }
    const motor = part('starter');
    const wheel = motor?.getObjectByName('starter-wheel');
    if (motor && wheel) {
      const clutch = wheel.rotation.z / STARTER_WHEEL_RATE;
      // The freewheel: driven only while the starter has current.
      own.clutch = on ? own.clutch + (clutch - own.last) * Math.min(1, now.starter) : 0;
      own.last = clutch;
      turnStarter(motor, own.clutch);
    }
    const rigged = rig('extras');
    if (!rigged) return;
    extras ??= makeExtras();
    if (extras.group.parent !== rigged) rigged.add(extras.group);
    extras.group.visible = on;
    if (!on) return;
    extras.starter.run(t, now.starter);
    extras.charge.run(t, now.charge);
    extras.phases.forEach((b, i) => b.run(t + i * 0.23, now.charge, true));
    const theta = part('generator')?.getObjectByName('generator-rotor')?.rotation.z ?? 0;
    for (const f of extras.fire) {
      // Burning from the spark at the top until the piston is well on its way down.
      const a = cycleDeg(theta, f.cyl.fire);
      const k = now.stage >= 3 && now.share > 0.02 && a < 110 ? (1 - a / 110) ** 1.3 : 0;
      f.core.material.opacity = Math.min(1, 1.3 * k);
      f.glow.material.opacity = 0.8 * k;
      f.core.visible = f.glow.visible = k > 0.01;
      f.glow.scale.setScalar(0.75 + 0.35 * (a / 110));
    }
  },
  rates(t) {
    const r = t === 0 ? 1 : startAt(t).share;
    // Never quite 0: the gears that run loose on the shafts work out their own turn from it (mechanismScene.ts).
    const still = t === 0 ? 1 : 1e-4;
    return { crank: Math.max(r, still), idler: Math.max(r, still), main: Math.max(r, still), cs: still, wheelR: still, wheelF: still };
  },
};
