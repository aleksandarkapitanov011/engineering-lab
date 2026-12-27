/** What moves in the cockpit: the canopy, and the stick with the pedals. */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import type { V3 } from '../fighter-jet/engineShapes';
import { S, scene } from './params';
import { PEDALS } from '../fighter-jet/parts';

const L = (bg: string, en: string) => ({ bg, en });
const rad = Math.PI / 180;
const smooth = (u: number): number => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};

/** The canopy's hinge over its rear edge (x, y, z; the jet's frame, mm), how far it lifts first, and how far it opens (degrees). */
export const HINGE: V3 = [7080, 3142, 0];
export const LIFT = 15;
export const OPEN = 38;
/** Where the stick swings, and its largest angles forwards-backwards and sideways; the pedals' (degrees). */
export const PIVOT: V3 = [8534, 2218, 0];
export const SWING = { back: 10, side: 8, pedal: 12 };

const T = { canopy: 9, controls: 8 };
/** 0 → 1 → 0 once, resting at both ends. */
export const opened = (t: number): number => smooth((t - 0.8) / 2.8) - smooth((t - 5.2) / 2.8);
/** Stick: back (+) and to the right (+), each −1…1. It goes round in a loop from its middle and back to it. */
export function stick(t: number): { back: number; side: number } {
  const u = t / T.controls;
  const k = smooth(u / 0.15) * smooth((1 - u) / 0.15);
  return { back: k * Math.max(-0.25, Math.sin(4 * Math.PI * u)), side: k * Math.sin(2 * Math.PI * u) };
}

/** Turns a rig about a point by a quaternion. */
function about(o: THREE.Object3D | undefined, p: V3, q: THREE.Quaternion): void {
  if (!o) return;
  const at = new THREE.Vector3(...scene(p));
  o.quaternion.copy(q);
  o.position.copy(at).sub(at.clone().applyQuaternion(q));
}
const turn = (x: number, z: number): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * rad, 0, z * rad));

export const motions: MotionDef[] = [
  {
    id: 'canopy',
    label: L('Отваряне', 'Opening'),
    icon: 'expand',
    caption: L(`Капакът се вдига назад на около ${OPEN}°`, `The canopy swings up and back by about ${OPEN}°`),
    duration: T.canopy,
    rigs: [{ id: 'canopy', parts: ['canopy'] }],
    pose(t, rig) {
      const canopy = rig('canopy');
      about(canopy, HINGE, turn(0, OPEN * opened(t)));
      if (canopy) canopy.position.y += LIFT * S * Math.min(1, 8 * opened(t));
    },
  },
  {
    id: 'controls',
    label: L('Управление', 'Controls'),
    icon: 'sliders',
    caption: L('Лостът движи носа и наклона, педалите – посоката', 'The stick moves the nose and the roll, the pedals the heading'),
    duration: T.controls,
    rigs: [{ id: 'stick', parts: ['stick'] }],
    pose(t, rig, part) {
      const { back, side } = stick(t);
      about(rig('stick'), PIVOT, turn(SWING.side * side, SWING.back * back));
      for (const [name, s] of [[PEDALS.R, 1], [PEDALS.L, -1]] as const) {
        const pedal = part('pedals')?.getObjectByName(name);
        if (pedal) pedal.rotation.z = -s * SWING.pedal * side * rad;
      }
    },
  },
];
