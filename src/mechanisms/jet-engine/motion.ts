/** The engine's two controls that change its shape: the nozzle opening for the afterburner, and the vanes turning. */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { DRY, REHEAT } from '../fighter-jet/cycle';
import { setPlaces } from './build';
import { RING_Z, SETS, places, stand } from './nozzle';
import { S } from './params';
import { CLOSED, ROWS, ringMove, vanePlaces } from './vanes';

const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const T = 9;
// (The captions stand on one line, on a phone too.)
const WIDER = (REHEAT.throat / DRY.throat).toFixed(1);
const SHUT = Math.round((CLOSED * 180) / Math.PI);
/** 0 → 1 → 0 once in T seconds, resting at both ends. */
export function there(t: number): number {
  const s = (u: number): number => {
    const k = Math.min(1, Math.max(0, u));
    return k * k * (3 - 2 * k);
  };
  return s((t - 0.8) / 2.6) - s((t - 5) / 2.6);
}
type Part = (id: string) => THREE.Object3D | undefined;
const copies = (part: Part, id: string, name: string): THREE.InstancedMesh | undefined => part(id)?.getObjectByName(name) as THREE.InstancedMesh | undefined;

export function poseNozzle(open: number, part: Part): void {
  const owner = { innerPlate: 'nozzleInner', innerSeal: 'nozzleInner', exitPlate: 'nozzleExit', exitSeal: 'nozzleExit', outerPlate: 'nozzleOuter', outerSeal: 'nozzleOuter', link: 'nozzleLinks' };
  for (const s of SETS) {
    const mesh = copies(part, owner[s], s);
    if (mesh) setPlaces(mesh, places(s, open));
  }
  const ring = part('nozzleLinks')?.getObjectByName('nozzleRing');
  if (ring) ring.position.z = (stand(open).ring - RING_Z) * S;
}
export function poseVanes(closed: number, part: Part): void {
  ROWS.forEach((_, i) => {
    const mesh = copies(part, 'variableVanes', `vanes${i}`);
    if (mesh) setPlaces(mesh, vanePlaces(i, closed));
  });
  const ring = part('vaneRings')?.getObjectByName('vaneRings');
  const m = ringMove(closed);
  if (ring) {
    ring.rotation.z = m.turn;
    ring.position.z = m.along * S;
  }
}

export const motions: MotionDef[] = [
  {
    id: 'nozzle',
    label: L('Сопло', 'Nozzle'),
    icon: 'expand',
    caption: L(`За форсажа отворът расте ×${WIDER}`, `With the afterburner it opens ×${WIDER}`),
    duration: T,
    rigs: [],
    pose: (t, _rig, part) => poseNozzle(there(t), part),
  },
  {
    id: 'vanes',
    label: L('Лопатки', 'Vanes'),
    icon: 'sliders',
    caption: L(`При малки обороти: затворени с ${SHUT}°`, `At low speed they close by ${SHUT}°`),
    duration: T,
    rigs: [],
    pose: (t, _rig, part) => poseVanes(there(t), part),
  },
];
