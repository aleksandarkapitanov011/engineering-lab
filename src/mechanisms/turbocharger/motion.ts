/** The wastegate at work: the boost climbs, beats the spring of the actuator, the rod moves out and the valve opens. */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { DEFAULT_CONFIG, GATE } from './params';

const L = (bg: string, en: string) => ({ bg, en });
const smooth = (u: number): number => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};
const RUN = 9;
/** Boost at time t as a share of the set point, and how far the valve is open, 0…1. */
export const boostShare = (t: number): number => 1.03 * (smooth((t - 0.4) / 2.6) - smooth((t - 6.4) / 1.6));
export const gateOpen = (t: number): number => smooth((t - 2.6) / 1.2) - smooth((t - 6.2) / 1);

/** The rod for a valve open by `angle`: how far its eye has moved (y, z) and how much the rod has turned about it. */
export function rodPose(angle: number): { y: number; z: number; turn: number } {
  const r = GATE.pinY - GATE.y;
  const y = r * Math.cos(angle) - r;
  const z = -r * Math.sin(angle);
  // The far end stays on the axis of the actuator, so the rod tilts a little.
  const [dy, dz] = [GATE.rodY - GATE.pinY, GATE.rodZ - GATE.z];
  const len = Math.hypot(dy, dz);
  return { y, z, turn: Math.asin(dy / len) - Math.asin((dy - y) / len) };
}
export function pose(angle: number, valve?: THREE.Object3D, rod?: THREE.Object3D): void {
  // (the parts stand at their own points, so the rigs turn about those)
  about(valve, new THREE.Vector3(0, GATE.y, GATE.z), -angle);
  const p = rodPose(angle);
  about(rod, new THREE.Vector3(GATE.rodX, GATE.pinY, GATE.z), p.turn);
  if (rod) rod.position.add(new THREE.Vector3(0, p.y, p.z));
}
function about(o: THREE.Object3D | undefined, at: THREE.Vector3, turn: number): void {
  if (!o) return;
  o.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), turn);
  o.position.copy(at).sub(at.clone().applyQuaternion(o.quaternion));
}

const nb = (v: number): string => v.toFixed(2).replace('.', ',');
export const motions: MotionDef[] = [{
  id: 'wastegate',
  label: L('Клапан', 'Wastegate'),
  icon: 'cycle',
  duration: RUN,
  view: { target: [-45, -5, -50], dir: [-1, 0.35, -0.9], radius: 75 },
  rigs: [{ id: 'valve', parts: ['wastegate'] }, { id: 'rod', parts: ['rod'] }],
  pose: (t, rig) => pose(GATE.open * gateOpen(t), rig('valve'), rig('rod')),
  captionAt(t) {
    const p = DEFAULT_CONFIG.gateBar * boostShare(t);
    if (t < 2.6) return L(`Налягането расте: ${nb(p)} bar. Пружината държи клапана затворен и целият газ минава през колелото.`, `The boost rises: ${p.toFixed(2)} bar. The spring holds the valve shut and all the gas goes through the wheel.`);
    if (t < 6.2) return L(`${nb(p)} bar: мембраната надви пружината и пръчката отвори клапана. Част от газа минава покрай колелото, затова оборотите спират да растат.`, `${p.toFixed(2)} bar: the diaphragm has beaten the spring and the rod has opened the valve. Part of the gas goes past the wheel, so the speed stops rising.`);
    return L('Водачът отпуска газта: налягането пада и пружината затваря клапана.', 'The driver lifts off: the boost falls and the spring shuts the valve.');
  },
}];
