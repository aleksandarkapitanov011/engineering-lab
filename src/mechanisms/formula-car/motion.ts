/**
 * Motions of the Model tab: a hump under both wheels of an axle, a kerb under the right wheels only, and steering from lock
 * to lock. The body stays where it is, as if held level; suspension.ts says where every link goes, suspensionParts.ts puts
 * it there. While a motion plays, the covers over the rockers are off.
 */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { AXLES, S, WHEELBASE, type Axle, type Side } from './params';
import { poseSuspension, type CarPose } from './suspensionParts';
import { RACK, TRAVEL, corner } from './suspension';

const L = (bg: string, en: string) => ({ bg, en });
type Pose = MotionDef['pose'];

/** What rides with each wheel, and the drive shafts. */
const RIGS: MotionDef['rigs'] = [
  ...(['front', 'rear'] as Axle[]).flatMap((axle) => (['R', 'L'] as Side[]).map((s) => ({ id: axle + s, parts: ['Upright', 'Ducts', 'Drum'].map((p) => `${axle}${p}${s}`), bodies: [`${axle}Wheel${s}`] }))),
  ...(['R', 'L'] as Side[]).map((s) => ({ id: `shaft${s}`, parts: [], bodies: [`driveShaft${s}`] })),
];
/** Taken off while something moves under them. */
const COVERS = ['hatch', 'engineCover', 'engineFin', 'hoop', 'camera'];

/** Height and length (mm) of the hump, and how it runs back under the car in `CROSS` s. */
export const HUMP = { h: TRAVEL.up, len: 460, width: 460 };
const START = AXLES.front.x + 520;
const END = AXLES.rear.x - 520;
const CROSS = 5;
const DURATION = 6.6;
const humpX = (t: number): number => START - ((START - END) * t) / CROSS;
const humpAt = (u: number): number => (Math.abs(u) < HUMP.len / 2 ? (HUMP.h * (1 + Math.cos((2 * Math.PI * u) / HUMP.len))) / 2 : 0);

/** Travel (mm) of the wheels of an axle at time t: over the hump, then a short, well damped rebound. */
export function travelAt(axle: Axle, t: number): number {
  const { x } = AXLES[axle];
  const left = (CROSS * (START - x + HUMP.len / 2)) / (START - END);
  if (t < left) return humpAt(x - humpX(t));
  const s = t - left;
  return -0.22 * HUMP.h * Math.exp(-6 * s) * Math.sin(2 * Math.PI * 2.4 * s);
}

const LOCK_T = 6;
/** Travel (mm) of the rack at time t: to the right, to the left and back. */
export const rackAt = (t: number): number => RACK * Math.sin((2 * Math.PI * t) / LOCK_T);
/** Angles (°) of the two front wheels at full lock to the right, and the circle (m) the middle of the car drives then. */
export const LOCK = ((): { inner: number; outer: number; radius: number } => {
  const deg = (r: number): number => (r * 180) / Math.PI;
  const [inner, outer] = [corner('front', 0, RACK).steer, -corner('front', 0, -RACK).steer];
  return { inner: deg(inner), outer: deg(outer), radius: WHEELBASE / Math.tan((inner + outer) / 2) / 1000 };
})();

/** The hump under the wheels of the sides `sides`, its middle at x; null: none. */
function placeHump(rig: THREE.Object3D | undefined, sides: Side[], x: number | null): void {
  if (!rig) return;
  let hump = rig.getObjectByName('hump');
  if (!hump) {
    const n = 28;
    const shape = new THREE.Shape([[-HUMP.len / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [(i / n - 0.5) * HUMP.len, (HUMP.h * (1 - Math.cos((2 * Math.PI * i) / n))) / 2])].map(([a, b]) => new THREE.Vector2(a, b)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: HUMP.width, bevelEnabled: false }).translate(0, 0, -HUMP.width / 2).scale(S, S, S);
    const material = new THREE.MeshStandardMaterial({ color: '#8d877d', roughness: 0.95 });
    hump = new THREE.Group();
    hump.name = 'hump';
    for (const s of sides) {
      const m = new THREE.Mesh(geo, material);
      m.position.z = (s === 'R' ? 1 : -1) * 740 * S;
      m.receiveShadow = true;
      hump.add(m);
    }
    rig.add(hump);
  }
  hump.visible = x !== null;
  if (x !== null) hump.position.x = x * S;
}

/** From above and ahead, on the front axle; the rear one stays in sight. */
const VIEW: MotionDef['view'] = { target: [1050 * S, 420 * S, 0], dir: [0.95, 0.62, 0.42], radius: 1150 * S };

const STILL: CarPose = { front: { R: 0, L: 0 }, rear: { R: 0, L: 0 }, rack: 0 };
/** A motion from the pose of the car at each time. */
const play = (at: (t: number) => CarPose, sides: Side[]): Pose => (t, rig, part) => {
  poseSuspension(t === 0 ? STILL : at(t), part, rig);
  for (const id of COVERS) {
    const o = part(id);
    if (o) o.visible = t === 0;
  }
  if (sides.length) placeHump(rig('road'), sides, t > 0 && t < CROSS ? humpX(t) : null);
};

export const motions: MotionDef[] = [
  {
    id: 'bump',
    label: L('Неравност', 'Bump'),
    icon: 'bump',
    caption: L('Двете колела на оста се вдигат заедно: кобилиците усукват торсионните пружини и свиват общия елемент между тях, а щангата се завърта свободно', 'Both wheels of an axle rise together: the rockers twist the torsion springs and squeeze the element between them, while the anti-roll bar turns freely'),
    view: VIEW,
    duration: DURATION,
    rigs: [...RIGS, { id: 'road', parts: [] }],
    pose: play((t) => ({ front: { R: travelAt('front', t), L: travelAt('front', t) }, rear: { R: travelAt('rear', t), L: travelAt('rear', t) }, rack: 0 }), ['R', 'L']),
  },
  {
    id: 'kerb',
    label: L('Бордюр', 'Kerb'),
    icon: 'spring',
    caption: L('Вдигат се само десните колела: единият край на щангата се завърта, другият стои, тя се усуква и предава част от силата на лявото колело', 'Only the right wheels rise: one end of the anti-roll bar turns while the other stands, so it is twisted and passes part of the force to the left wheel'),
    view: VIEW,
    duration: DURATION,
    rigs: [...RIGS, { id: 'road', parts: [] }],
    pose: play((t) => ({ front: { R: travelAt('front', t), L: 0 }, rear: { R: travelAt('rear', t), L: 0 }, rack: 0 }), ['R']),
  },
  {
    id: 'steer',
    label: L('Кормилно', 'Steering'),
    icon: 'cycle',
    caption: L(
      `Валът мести рейката с по ${RACK} mm, а прътите завъртат шенкелите: до ${LOCK.inner.toFixed(0)}° и завой с радиус около ${LOCK.radius.toFixed(0)} m`,
      `The column moves the rack ${RACK} mm each way, and the rods turn the uprights: up to ${LOCK.inner.toFixed(0)}° and a corner of about ${LOCK.radius.toFixed(0)} m radius`,
    ),
    view: { ...VIEW, dir: [0.75, 1.1, 0.3] },
    duration: LOCK_T,
    rigs: RIGS,
    pose: play((t) => ({ ...STILL, rack: rackAt(t) }), []),
  },
];
