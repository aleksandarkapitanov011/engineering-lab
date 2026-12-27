/** The jet's motions: taxiing, the control surfaces, flaps with slats. */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { PIVOT, SWING } from '../jet-cockpit/motion';
import type { V3 } from './engineShapes';
import type { Side } from './lines';
import { R_MAIN, R_NOSE, S } from './params';
import { PEDALS } from './parts';
import { TRAVEL, hinge, rodPose, type RodId, type Surface } from './surfaces';

const L = (bg: string, en: string) => ({ bg, en });

/** Speed on the way to the runway, km/h. */
export const TAXI = 20;
/** Whole turns of both kinds of wheels in one run (22 × 402 mm ≈ 29 × 305 mm), so that the loop does not jump. */
export const TURNS = { main: 22, nose: 29 };
const DURATION = (TURNS.main * 2 * Math.PI * R_MAIN) / 1000 / (TAXI / 3.6);

/** Angle of a wheel (rad) at time t. */
export const wheelTurn = (kind: keyof typeof TURNS, t: number): number => (t / DURATION) * TURNS[kind] * 2 * Math.PI;

const smooth = (u: number): number => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};
const SIDES: Side[] = ['R', 'L'];
type Find = (id: string) => THREE.Object3D | undefined;

/** Turns a rig about a line through p (the jet's frame, mm). */
function about(o: THREE.Object3D | undefined, p: V3, q: THREE.Quaternion): void {
  if (!o) return;
  const at = new THREE.Vector3(...p).multiplyScalar(S);
  o.quaternion.copy(q);
  o.position.copy(at).sub(at.clone().applyQuaternion(q));
}
/** Turns a surface about its hinge: `deg` > 0 is the trailing edge down, the rudder's to the right. */
function turnSurface(rig: Find, id: Surface, w: Side, deg: number): void {
  const { p, d } = hinge(id, w);
  about(rig(id + w), p, new THREE.Quaternion().setFromAxisAngle(d, (deg * Math.PI) / 180));
}
/** A servo's rod follows the eye on its surface. */
function pushRod(part: Find, id: RodId, w: Side, deg: number): void {
  const o = part(`${id === 'flapRod' || id === 'aileronRod' ? 'wing' : 'tail'}Servos${w}`)?.getObjectByName(id);
  if (!o) return;
  const { at, q } = rodPose(id, w, deg);
  o.position.set(at[0] * S, at[1] * S, at[2] * S);
  o.quaternion.copy(q);
}

/** What the pilot does in the motion "controls", each −1…1: stick to the right, stick back, right pedal forward. */
export interface Command {
  roll: number;
  pitch: number;
  yaw: number;
}
/** One after another: roll, pitch, yaw; each to one side and to the other. */
const STEP = 5;
export function command(t: number): Command {
  const swing = (from: number): number => {
    const u = (t - from) / STEP;
    return u <= 0 || u >= 1 ? 0 : Math.sin(2 * Math.PI * u) * smooth(u / 0.12) * smooth((1 - u) / 0.12);
  };
  return { roll: swing(0), pitch: swing(STEP), yaw: swing(2 * STEP) };
}
/** Angles of the surfaces, degrees: trailing edge down > 0, the rudders' to the right > 0. */
export function deflections({ roll, pitch, yaw }: Command): Record<`${'aileron' | 'stab' | 'rudder'}${Side}`, number> {
  const [a, { up, down, roll: help }] = [TRAVEL.aileron, TRAVEL.stab];
  const nose = -(pitch > 0 ? up : down) * pitch;
  return { aileronR: -a * roll, aileronL: a * roll, stabR: nose - help * roll, stabL: nose + help * roll, rudderR: TRAVEL.rudder * yaw, rudderL: TRAVEL.rudder * yaw };
}
/** How far the flaps and the slats are out, 0…1: out, a pause, and in again. */
export const extended = (t: number): number => smooth((t - 0.6) / 3) - smooth((t - 6) / 3);

export const motions: MotionDef[] = [
  {
    id: 'taxi',
    label: L('Рулиране', 'Taxiing'),
    caption: L(
      `Самолетът отива към пистата с около ${TAXI} km/h. Колелата не са задвижвани: бута го тягата на двигателите. Предните колела са по-малки (${R_NOSE} mm радиус срещу ${R_MAIN} mm) и се въртят по-бързо`,
      `The jet goes to the runway at about ${TAXI} km/h. Nothing drives the wheels: the thrust of the engines pushes it. The nose wheels are smaller (radius ${R_NOSE} mm against ${R_MAIN} mm) and turn faster`,
    ),
    duration: DURATION,
    rigs: [],
    pose(t, _rig, part) {
      for (const [id, kind] of [['wheelR', 'main'], ['wheelL', 'main'], ['noseWheels', 'nose']] as const) {
        const axle = part(id)?.getObjectByName('axle');
        if (axle) axle.rotation.z = -wheelTurn(kind, t);
      }
    },
  },
  {
    id: 'controls',
    label: L('Кормила', 'Controls'),
    icon: 'sliders',
    captionAt(t) {
      if (t < STEP) return L(`Наклон: лостът отива настрани, елероните се движат обратно един на друг (до ${TRAVEL.aileron}°), стабилизаторите помагат`, `Roll: the stick goes sideways, the ailerons move in opposite ways (up to ${TRAVEL.aileron}°), the stabilisers help`);
      if (t < 2 * STEP) return L('Нос нагоре и надолу: лостът отива назад и напред, двата стабилизатора се въртят цели около вала си', 'Nose up and down: the stick goes back and forward, both stabilisers turn whole about their shafts');
      return L(`Посока: педалите движат кормилата на двата кила (до ${TRAVEL.rudder}°)`, `Heading: the pedals move the rudders on both fins (up to ${TRAVEL.rudder}°)`);
    },
    duration: 3 * STEP,
    rigs: [...(['aileron', 'stab', 'rudder'] as const).flatMap((id) => SIDES.map((w) => ({ id: id + w, parts: [id + w] }))), { id: 'stick', parts: ['stick'] }],
    pose(t, rig, part) {
      const c = command(t);
      const deg = deflections(c);
      for (const w of SIDES) {
        for (const id of ['aileron', 'stab', 'rudder'] as const) turnSurface(rig, id, w, deg[`${id}${w}`]);
        pushRod(part, 'aileronRod', w, deg[`aileron${w}`]);
        pushRod(part, 'rudderRod', w, deg[`rudder${w}`]);
        pushRod(part, 'stabRod', w, deg[`stab${w}`]);
        part(`tailServos${w}`)?.getObjectByName('stabLever')?.quaternion.setFromAxisAngle(hinge('stab', w).d, (deg[`stab${w}`] * Math.PI) / 180);
        const pedal = part('cockpit')?.getObjectByName(PEDALS[w]);
        if (pedal) pedal.rotation.z = (-(w === 'R' ? 1 : -1) * SWING.pedal * c.yaw * Math.PI) / 180;
      }
      about(rig('stick'), PIVOT, new THREE.Quaternion().setFromEuler(new THREE.Euler((SWING.side * c.roll * Math.PI) / 180, 0, (SWING.back * c.pitch * Math.PI) / 180)));
    },
  },
  {
    id: 'flaps',
    label: L('Задкрилки', 'Flaps'),
    icon: 'layers',
    caption: L(
      `За излитане и кацане: задкрилките слизат на ${TRAVEL.flap}°, предкрилниците излизат напред и надолу на ${TRAVEL.slat}°. Крилото става по-извито и носи и при ниска скорост`,
      `For take-off and landing: the flaps go down by ${TRAVEL.flap}°, the slats forwards and down by ${TRAVEL.slat}°. The wing is more curved and carries at low speed, too`,
    ),
    duration: 10,
    rigs: (['flap', 'slat'] as const).flatMap((id) => SIDES.map((w) => ({ id: id + w, parts: [id + w] }))),
    pose(t, rig, part) {
      const k = extended(t);
      for (const w of SIDES) {
        turnSurface(rig, 'flap', w, TRAVEL.flap * k);
        turnSurface(rig, 'slat', w, -TRAVEL.slat * k);
        pushRod(part, 'flapRod', w, TRAVEL.flap * k);
      }
    },
  },
];
