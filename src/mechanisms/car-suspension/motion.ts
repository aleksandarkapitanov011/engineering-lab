/** The suspension at work: the wheel over bumps, the wheel steered. Every part follows the linkage (wishbones.ts). */
import * as THREE from 'three';
import { poseAtRise, type Rigid, type WishbonePose } from '../../core/engineering/wishbones';
import type { MotionDef } from '../../core/types';
import { bendTo } from './hoses';
import { DAMPER, POINTS, RACK, SPRING, TRAVEL } from './params';
import { BELLOWS } from './parts';

const L = (bg: string, en: string) => ({ bg, en });
type Get = (id: string) => THREE.Object3D | undefined;

export const RIGS: MotionDef['rigs'] = [
  { id: 'lower', parts: ['lowerArm', 'lowerBallJoint', 'damperBolt'] },
  { id: 'upper', parts: ['upperArm', 'upperBallJoint'] },
  { id: 'knuckle', parts: ['knuckle', 'knucklePins', 'bearing', 'caliper', 'pads', 'caliperBolts'], bodies: ['wheel'] },
  { id: 'damperLow', parts: ['damper', 'spring'] },
  { id: 'damperTop', parts: ['damperRod'] },
  { id: 'tie', parts: ['tieRod'] },
  { id: 'rack', parts: ['rackBar'] },
  { id: 'link', parts: ['dropLink'] },
  { id: 'bar', parts: ['antiRollBar'] },
];
const REST = poseAtRise(POINTS, 0);
/** Length of the spring for the length between the eyes of the coil-over. */
export const springLength = (damper: number): number => SPRING.s1 - SPRING.s0 + damper - REST.damper;
/** The piston rod left between the shock absorber and the bump stop. */
export const rodFree = (damper: number): number => 484 - DAMPER.tubeEnd + damper - REST.damper;

const m4 = new THREE.Matrix4();
const one = new THREE.Vector3();
function put(o: THREE.Object3D | undefined, r: Rigid): void {
  if (!o) return;
  m4.set(...r.r[0], r.t[0], ...r.r[1], r.t[1], ...r.r[2], r.t[2], 0, 0, 0, 1).decompose(o.position, o.quaternion, one);
}
/** Puts every rig and the bending parts where the linkage stands. */
export function place(pose: WishbonePose, rack: number, rig: Get, part: Get): void {
  put(rig('lower'), pose.lower);
  put(rig('upper'), pose.upper);
  put(rig('knuckle'), pose.knuckle);
  put(rig('damperLow'), pose.damperLow);
  put(rig('damperTop'), pose.damperTop);
  put(rig('tie'), pose.tie);
  put(rig('link'), pose.link);
  put(rig('bar'), pose.bar);
  rig('rack')?.position.set(rack, 0, 0);
  const squeeze = part('spring')?.getObjectByName('squeeze');
  if (squeeze) squeeze.scale.y = springLength(pose.damper) / springLength(REST.damper);
  const stretch = part('bellows')?.getObjectByName('stretch');
  if (stretch) stretch.scale.x = (BELLOWS.length + rack) / BELLOWS.length;
  const hose = part('hose');
  if (hose) {
    put(hose.getObjectByName('knuckleSide'), pose.knuckle);
    bendTo(hose, pose.knuckle);
  }
}

const nb = (v: number, n = 0): string => v.toFixed(n).replace('.', ',').replace('-', '−');
const ne = (v: number, n = 0): string => v.toFixed(n).replace('-', '−');
/** Height of the wheel over a bumpy road, mm. */
export const roadAt = (t: number): number => TRAVEL.bump * 0.9 * Math.sin((2 * Math.PI * t) / 4) * (0.75 + 0.25 * Math.cos((2 * Math.PI * t) / 8));
export const rackAt = (t: number): number => RACK * Math.sin((2 * Math.PI * t) / 6);

export const motions: MotionDef[] = [
  {
    id: 'bump', label: L('Неравности', 'Bumps'), icon: 'bump', duration: 8, rigs: RIGS,
    pose: (t, rig, part) => place(poseAtRise(POINTS, roadAt(t)), 0, rig, part),
    captionAt(t) {
      const p = poseAtRise(POINTS, roadAt(t));
      const s = springLength(p.damper);
      return L(`Колелото е на ${nb(p.rise)} mm, пружината е дълга ${nb(s)} mm, наклонът на колелото е ${nb(p.camber, 1)}°.`, `The wheel is at ${ne(p.rise)} mm, the spring is ${ne(s)} mm long, the camber is ${ne(p.camber, 1)}°.`);
    },
  },
  {
    id: 'steer', label: L('Завиване', 'Steering'), icon: 'cycle', duration: 6, rigs: RIGS,
    pose: (t, rig, part) => place(poseAtRise(POINTS, 0, rackAt(t)), rackAt(t), rig, part),
    captionAt(t) {
      const p = poseAtRise(POINTS, 0, rackAt(t));
      return L(`Рейката е на ${nb(rackAt(t))} mm, колелото е завито на ${nb(Math.abs(p.toe))}°, наклонът му е ${nb(p.camber, 1)}°.`, `The rack is at ${ne(rackAt(t))} mm, the wheel is steered by ${ne(Math.abs(p.toe))}°, its camber is ${ne(p.camber, 1)}°.`);
    },
  },
];
