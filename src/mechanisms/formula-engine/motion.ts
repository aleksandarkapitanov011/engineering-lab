/**
 * Motions of the Model tab: the four strokes slowed down until the eye can follow them, with the gas in the cylinders
 * coloured; the throttles; the wastegates that hold the turbocharger back.
 */
import * as THREE from 'three';
import type { MotionDef, Vec3 } from '../../core/types';
import { fmt } from '../../i18n';
import { BODIES, SIDES, TURNS } from './build';
import * as P from './params';
import { CYLINDERS, S } from './params';
import { AIR, partBodies } from './parts';
import { ASSUMED, intakeBar } from './physics';

const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
type Part = (id: string) => THREE.Object3D | undefined;
const TAU = 2 * Math.PI;

const everyBody = (rate: number): Record<string, number> => Object.fromEntries(BODIES.map((b) => [b.id, rate]));

/** Hides parts while a motion plays. */
function hide(part: Part, ids: string[], hidden: boolean): void {
  for (const id of ids) {
    const o = part(id);
    if (o) o.visible = !hidden;
  }
}

// ----------------------------------------------------------------------------------------------------- four strokes
/** What stays in sight: everything that turns or goes up and down between the crankshaft and the valves. */
const DRIVEN = SIDES.flatMap((s) => ['pistons', 'rings', 'pins', 'rods', 'valves', 'springs', 'followers', 'plunger'].map((n) => n + s));
const SHOWN = new Set([...DRIVEN, 'crankshaft', 'crankGears', 'centreGear', ...SIDES.flatMap((s) => [`idler${s}`, ...['camI', 'camE', 'camGearI', 'camGearE', 'plugs'].map((n) => n + s)])]);
const CYCLE = 24;

/** Stroke of a cylinder at a crank angle (0 burning, 1 exhaust, 2 intake, 3 compression) and how far into it (0…1). */
export function strokeAt(c: P.Cylinder, theta: number): { stroke: number; at: number } {
  const a = ((((theta - c.fire) / Math.PI) % 4) + 4) % 4;
  return { stroke: Math.floor(a) % 4, at: a % 1 };
}
/** Colour of the gas and how much of it one sees: fire that cools, spent gas, fresh air, air being squeezed. */
const GAS: [string, string, number, number][] = [
  ['#ffd75a', '#d8551c', 0.92, 0.6],
  ['#a85f3a', '#77706a', 0.5, 0.35],
  ['#6fb1e6', '#6fb1e6', 0.35, 0.4],
  ['#6fb1e6', '#3a62d8', 0.4, 0.75],
];
let column: THREE.CylinderGeometry | null = null;
function gas(rig: THREE.Object3D | undefined, theta: number | null): void {
  if (!rig) return;
  if (!rig.children.length) {
    column ??= new THREE.CylinderGeometry(1, 1, 1, 40).translate(0, 0.5, 0);
    for (const c of CYLINDERS) {
      const m = new THREE.Mesh(column, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.name = `gas${c.n}`;
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...P.bank(c.side, 0, 1, 0)));
      rig.add(m);
    }
  }
  CYLINDERS.forEach((c, i) => {
    const m = rig.children[i] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    m.visible = theta !== null;
    if (theta === null) return;
    const crown = P.pistonPin(c, theta) + P.COMP;
    const { stroke, at } = strokeAt(c, theta);
    const [from, to, a, b] = GAS[stroke];
    m.position.set(...(P.bank(c.side, c.x, crown + 0.4, 0).map((v) => v * S) as Vec3));
    m.scale.set((P.BORE / 2) * S, (P.DECK + 5 - crown) * S, (P.BORE / 2) * S);
    m.material.color.set(from).lerp(new THREE.Color(to), Math.min(1, at * 1.4));
    m.material.opacity = a + (b - a) * at;
  });
}
/** Pressure at the end of the compression, bar: p₁·εⁿ with n = 1.32 (some heat goes into the walls). */
export const SQUEEZED = { bar: Math.round((intakeBar(P.RPM.best) * P.RATIO ** 1.32) / 10) * 10, celsius: Math.round((ASSUMED.intakeK * P.RATIO ** 0.32 - 273) / 10) * 10 };
const STROKES: ((next: number) => ReturnType<typeof L>)[] = [
  (n) => L(`Цилиндър ${n}, работен ход: горящият газ тласка буталото надолу. Само този ход дава мощност`, `Cylinder ${n}, power stroke: the burning gas pushes the piston down. Only this stroke gives power`),
  (n) => L(`Цилиндър ${n}, изпускане: буталото се качва и изтласква газа към турбината през двата изпускателни клапана`, `Cylinder ${n}, exhaust: the piston rises and pushes the gas to the turbine through the two exhaust valves`),
  (n) => L(`Цилиндър ${n}, всмукване: през двата всмукателни клапана влиза въздух под налягане около ${intakeBar(P.RPM.best).toFixed(1)} bar`, `Cylinder ${n}, intake: air comes in through the two intake valves at about ${intakeBar(P.RPM.best).toFixed(1)} bar`),
  (n) => L(`Цилиндър ${n}, сгъстяване: въздухът се свива ${P.RATIO} пъти – до около ${SQUEEZED.bar} bar и ${SQUEEZED.celsius} °C. Горивото вече е вътре`, `Cylinder ${n}, compression: the air is squeezed ${P.RATIO} times – to about ${SQUEEZED.bar} bar and ${SQUEEZED.celsius} °C. The fuel is already in`),
];
const crankAt = (t: number): number => (2 * TAU * t) / CYCLE;

// -------------------------------------------------------------------------------------------------------- throttles
/** Middle line of the three butterflies of a bank, (d, w): 33 mm up the pipe from the port's face. */
export const THROTTLE: P.P2 = [218 + 33 * Math.cos((55 * Math.PI) / 180), -68 - 33 * Math.sin((55 * Math.PI) / 180)];
const SHUT = (78 * Math.PI) / 180;
const PEDAL = 9;
/** How far the pedal is down (0…1): off, down, held, up again. */
export const pedalAt = (t: number): number => {
  const s = (x: number): number => THREE.MathUtils.smoothstep(x, 0, 1);
  return t < 1.2 ? 1 - s(t / 1.2) : t < 3 ? 0 : t < 4.6 ? s((t - 3) / 1.6) : 1;
};
export function poseThrottles(part: Part, open: number): void {
  for (const s of SIDES) {
    const o = part(`butterflies${s}`)?.getObjectByName(`butterflies${s}`);
    if (!o) continue;
    const at = new THREE.Vector3(...P.bank(s, 0, THROTTLE[0], THROTTLE[1])).multiplyScalar(S);
    o.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (s === 'R' ? 1 : -1) * SHUT * (1 - open));
    o.position.copy(at).sub(at.clone().applyQuaternion(o.quaternion));
  }
}
const OVER_THROTTLES = [...AIR, 'compressorHousing', 'breathers', 'fuelFeed'];

// --------------------------------------------------------------------------------------------------------- wastegate
/** How far a wastegate opens, mm. */
export const GATE_LIFT = 7;
const BOOST = 10;
export const gateAt = (t: number): number => THREE.MathUtils.smoothstep(t, 3, 4.2) * (1 - THREE.MathUtils.smoothstep(t, 7.6, 8.8));
export function poseGates(part: Part, open: number): void {
  for (const s of SIDES) part(`gateValve${s}`)?.getObjectByName(`gateValve${s}`)?.position.set(...(P.GATE[s].dir.map((v) => v * GATE_LIFT * open * S) as Vec3));
}

const ALL = [...partBodies().keys()];
export const motions: MotionDef[] = [
  {
    id: 'cycle',
    label: L('Работен цикъл', 'Four strokes'),
    icon: 'cycle',
    captionAt: (t) => {
      const theta = crankAt(t);
      const { stroke } = strokeAt(CYLINDERS[0], theta);
      return STROKES[stroke](CYLINDERS[0].n);
    },
    // From the front, a little from above and from the right bank, on the first cylinder.
    view: { target: [40 * S, 120 * S, 10 * S], dir: [0.95, 0.35, 0.5], radius: 250 * S },
    duration: CYCLE,
    rigs: [{ id: 'gas', parts: [] }],
    rates: () => everyBody(0),
    pose(t, rig, part) {
      const on = t > 0;
      const theta = crankAt(t);
      hide(part, ALL.filter((id) => !SHOWN.has(id)), on);
      for (const id of SHOWN) {
        const o = part(id);
        if (!o) continue;
        const body = partBodies().get(id);
        if (DRIVEN.includes(id)) o.userData.held = on ? theta : undefined;
        // (the content holds the angle at which the engine stood when the motion began)
        else if (body) o.rotation.z = on ? theta * TURNS.get(body)! - (o.parent?.rotation.z ?? 0) : 0;
      }
      gas(rig('gas'), on ? theta : null);
    },
  },
  {
    id: 'throttle',
    label: L('Газ', 'Throttle'),
    icon: 'flow',
    captionAt: (t) =>
      pedalAt(t) < 0.5
        ? L('Педалът е отпуснат: клапите почти затварят шестте тръби и двигателят върти бавно', 'The pedal is up: the butterflies nearly close the six pipes, and the engine turns slowly')
        : L('Педалът е натиснат: клапите застават по посока на въздуха и всеки цилиндър диша направо от колектора', 'The pedal is down: the butterflies line up with the air, and every cylinder breathes straight from the plenum'),
    view: { target: [16 * S, 215 * S, 0], dir: [0.55, 1, 0.3], radius: 170 * S },
    duration: PEDAL,
    rigs: [],
    rates: (t) => everyBody(0.3 + 0.7 * pedalAt(Math.max(0, t - 0.4))),
    pose(t, _rig, part) {
      hide(part, OVER_THROTTLES, t > 0);
      poseThrottles(part, t === 0 ? 1 : pedalAt(t));
    },
  },
  {
    id: 'boost',
    label: L('Налягане', 'Boost'),
    icon: 'sliders',
    captionAt: (t) =>
      gateAt(t) > 0.5
        ? L('Налягането стигна нужното: двата клапана се отварят, част от газа заобикаля турбината и тя спира да се ускорява', 'The pressure has reached its target: the two valves open, part of the gas goes round the turbine, and it stops gathering speed')
        : L(`Клапаните са затворени: целият газ минава през турбината, а тя върти компресора – до ${fmt(P.TURBO.maxRpm)} min⁻¹`, `The valves are shut: all the gas goes through the turbine, which turns the compressor – up to ${fmt(P.TURBO.maxRpm)} min⁻¹`),
    view: { target: [-390 * S, 260 * S, 0], dir: [-0.8, 0.55, 0.75], radius: 220 * S },
    duration: BOOST,
    rigs: [],
    rates: (t) => ({ turbo: t < 3 ? 0.5 + t / 6 : 1 - 0.35 * gateAt(t) }),
    pose(t, _rig, part) {
      hide(part, ['wastegateR', 'wastegateL', 'turbineHousing', 'clamps', 'tailPipe'], t > 0);
      poseGates(part, gateAt(t));
    },
  },
];
