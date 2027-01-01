/**
 * Motions of the Model tab: a hump under both wheels of an axle, a kerb under the right wheels only, steering from lock to
 * lock, a stop from high speed, changing up through the gears, and the steering wheel taken off to let the driver out. The body stays where it is, as if held level; suspension.ts says where every link goes, suspensionParts.ts puts
 * it there. While a motion plays, the covers over the rockers are off.
 */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { BRAKES, poseBrakes } from './brakes';
import { poseDash, posePaddle, poseRelease, poseThrottle, type Dash } from './cockpit';
import { AXLES, R_TYRE, S, WHEELBASE, type Axle, type Side } from './params';
import { P_MACHINE, braking, stop } from './physics';
import { COLUMN, PINION, poseSuspension, type CarPose } from './suspensionParts';
import { RACK, TRAVEL, corner } from './suspension';

/** Decimal comma in Bulgarian. */
const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
type Pose = MotionDef['pose'];

/** What rides with each wheel, and the drive shafts. */
const RIGS: MotionDef['rigs'] = [
  ...(['front', 'rear'] as Axle[]).flatMap((axle) => (['R', 'L'] as Side[]).map((s) => ({ id: axle + s, parts: ['Upright', 'Ducts', 'Drum', 'Caliper', 'Pads'].map((p) => `${axle}${p}${s}`), bodies: [`${axle}Wheel${s}`] }))),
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

/** Turn (°) of the steering wheel from straight ahead to full lock. */
export const TURN = ((RACK / PINION) * 180) / Math.PI;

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

/* ----------------------------------------------------------------- braking */

/** The stop that is shown, km/h; drawn out so that one can follow it. */
export const STOP = { from: 300, to: 80 };
/** Times (s): the pads touch, the brake is let go, the end. */
const BRAKE_T = { on: 1, off: 5, end: 8 };
const rise = (t: number, a: number, b: number): number => THREE.MathUtils.smoothstep(t, a, b);
/** How hard the brake is on (0…1) at time t. */
export const pressAt = (t: number): number => rise(t, BRAKE_T.on - 0.35, BRAKE_T.on) * (1 - rise(t, BRAKE_T.off, BRAKE_T.off + 0.35));
/** Speed of the car at time t as a share of the one before the corner. */
export const speedAt = (t: number): number => {
  const low = STOP.to / STOP.from;
  const down = THREE.MathUtils.clamp((t - BRAKE_T.on) / (BRAKE_T.off - BRAKE_T.on), 0, 1);
  return 1 - (1 - low) * down + (1 - low) * rise(t, BRAKE_T.off + 0.5, BRAKE_T.end);
};
/** Heat in the discs (0…1): it comes quickly and goes slowly. */
const heatAt = (t: number): number => rise(t, BRAKE_T.on, BRAKE_T.off - 0.8) * (1 - 0.98 * rise(t, BRAKE_T.off, BRAKE_T.end));

/** Colours of hot carbon: dull red first, then orange. */
const [DULL, BRIGHT] = [new THREE.Color('#5a0d02'), new THREE.Color('#ff5a14')];
/** Shapes and material of the glow, made once for each axle. */
const glowing = new Map<Axle, [THREE.BufferGeometry, THREE.Material][]>();
function skins(axle: Axle): [THREE.BufferGeometry, THREE.Material][] {
  let list = glowing.get(axle);
  if (!list) {
    const b = BRAKES[axle];
    const material = new THREE.MeshBasicMaterial({ color: DULL, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const face = (s: number): THREE.BufferGeometry => new THREE.RingGeometry((b.pad.r[0] + 2) * S, (b.D / 2 - 2) * S, 72).rotateY(s < 0 ? Math.PI : 0).translate(0, 0, s * (b.t / 2 + 0.35) * S);
    const r = (b.D / 2 + 0.4) * S;
    list = [face(-1), face(1), new THREE.CylinderGeometry(r, r, (b.t - 3) * S, 72, 1, true).rotateX(Math.PI / 2)].map((g) => [g, material]);
    glowing.set(axle, list);
  }
  return list;
}
/** The glow of a hot disc: a skin over its rubbed faces and its rim, in the group that rides with the wheel. */
function glow(rig: THREE.Object3D | undefined, axle: Axle, heat: number): void {
  if (!rig) return;
  let g = rig.getObjectByName('glow') as THREE.Group | undefined;
  if (!g) {
    if (!heat) return;
    const b = BRAKES[axle];
    g = new THREE.Group();
    g.name = 'glow';
    g.add(...skins(axle).map(([shape, material]) => new THREE.Mesh(shape, material)));
    g.position.set(AXLES[axle].x * S, R_TYRE * S, b.z * S);
    rig.add(g);
  }
  g.visible = heat > 0.01;
  const m = (g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
  const h = heat * (axle === 'front' ? 1 : 0.75);
  m.color.copy(DULL).lerp(BRIGHT, h * h);
  m.opacity = 0.92 * Math.sqrt(h);
}
/** Taken off to look over the driver's shoulder. */
const BEHIND = ['headrest', 'halo', 'windscreen', 'engineCover', 'engineFin', 'hoop', 'camera'];
/** Taken off while the car brakes: what stands before the right brakes. */
const BEFORE = ['frontWheelR', 'rearWheelR', 'frontDrumR', 'rearDrumR'];
/** The nose dips: travel (mm) of the front and the rear wheels with the brake on. */
export const DIVE = { front: 9, rear: -6 };

const [HARD, SLOW, WHOLE] = [braking(STOP.from), braking(STOP.to), stop(STOP.from, STOP.to)];
const brakeCaption = (t: number): ReturnType<typeof L> => {
  if (t < BRAKE_T.on) return L(`${STOP.from} km/h: пилотът натиска педала и двете помпи вдигат налягането – предната за предните апарати, задната за задните`, `${STOP.from} km/h: the driver presses the pedal, and two cylinders raise the pressure – one for the front calipers, one for the rear`);
  if (t < 3) return L(`Буталата притискат накладките от двете страни на диска: около ${HARD.bar.front.toFixed(0)} bar отпред и ${HARD.g.toFixed(1)} g забавяне`, `The pistons press the pads on both sides of the disc: about ${HARD.bar.front.toFixed(0)} bar in front and ${HARD.g.toFixed(1)} g`);
  if (t < BRAKE_T.off) return L(`Към ${STOP.to} km/h въздухът вече не притиска колата: пилотът отпуска педала до около ${SLOW.bar.front.toFixed(0)} bar, иначе колелата блокират`, `Towards ${STOP.to} km/h the air no longer presses the car down: the driver eases off to about ${SLOW.bar.front.toFixed(0)} bar, or the wheels lock`);
  return L(`Готово: ${(WHOLE.energy / 1e6).toFixed(1)} MJ за ${WHOLE.t.toFixed(1)} s. ${((100 * WHOLE.machine) / WHOLE.energy).toFixed(0)}% от тях е взела електрическата машина (до ${P_MACHINE / 1000} kW), останалото е топлина в дисковете`, `Done: ${(WHOLE.energy / 1e6).toFixed(1)} MJ in ${WHOLE.t.toFixed(1)} s. The electric machine took ${((100 * WHOLE.machine) / WHOLE.energy).toFixed(0)}% of it (up to ${P_MACHINE / 1000} kW); the rest is heat in the discs`);
};

/* ----------------------------------------------------------- at the wheel */

/** Speed (km/h) at which each gear is changed up, the eighth's being the top speed: assumed, real ones differ with the track. */
export const GEARS = [95, 130, 165, 200, 235, 270, 300, 330];
/** The gear at the start of the run, and the times (s) at which the next ones are taken; then the driver lets go. */
const RUN = { from: 2, shifts: [2.4, 4.4, 6.6], off: 8.4, end: 9.4 };
/** What the display shows at time t. */
export function dashAt(t: number): Dash {
  const times = [0.5, ...RUN.shifts, RUN.off + 0.4];
  const i = Math.max(0, times.findIndex((_, k) => k === times.length - 2 || t < times[k + 1]));
  const gear = RUN.from + i;
  const [low, high] = [GEARS[gear - 2], GEARS[gear - 1]];
  const u = THREE.MathUtils.clamp((t - times[i]) / (times[i + 1] - times[i]), 0, 1);
  const on = rise(t, 0.3, 0.7) * (1 - rise(t, RUN.off, RUN.off + 0.3));
  return { gear, speed: low + (high - low) * u, lights: on ? Math.min(15, Math.floor(16 * u)) : 0, throttle: on };
}
/** How far the right paddle is pulled: a short pull before every change. */
export const pullAt = (t: number): number => Math.max(...RUN.shifts.map((s) => rise(t, s - 0.22, s - 0.04) * (1 - rise(t, s + 0.06, s + 0.28))));
const gasCaption = (t: number): ReturnType<typeof L> => {
  if (t < 0.5) return L('Десният крак натиска педала за газ докрай. Датчиците под него казват на компютъра колко', 'The right foot presses the throttle to the floor. The sensors on it tell the computer how far');
  const near = RUN.shifts.find((s) => t > s - 0.45 && t < s + 0.5);
  if (near) return L(`Всички лампички светят: дясното перо се дърпа с пръсти и влиза ${RUN.from + 1 + RUN.shifts.indexOf(near)}-а предавка. Педалът за газ остава натиснат`, `All the lights are on: the fingers pull the right paddle, and gear ${RUN.from + 1 + RUN.shifts.indexOf(near)} goes in. The throttle stays down`);
  if (t > RUN.off) return L('Кракът отпуска педала и лампичките угасват. Лявото перо връща предавките надолу', 'The foot lets go and the lights go out. The left paddle takes the gears back down');
  return L('Оборотите растат и лампичките светват една след друга: зелени, червени, сини. Така пилотът сменя, без да гледа числа. Скоростите тук са примерни', 'The revs rise and the lights come on one after the other: green, red, blue. So the driver changes gear without reading numbers. The speeds here are an example');
};

/** Taking the steering wheel off: times (s) at which the ring is pulled, the wheel is off the splines, above the car, let back, on. */
const OFF = { ring: [0.5, 1], out: 1.8, above: 4.2, stay: 6, back: 8.4, on: 9.2, end: 10 };
/** The way of the steering wheel (mm, from its place): off the splines along the column, towards the driver, up through the halo. */
const WAY = new THREE.CatmullRomCurve3([[62, 0], [140, 12], [215, 60], [262, 180], [280, 420]].map(([back, up], i) => (i ? new THREE.Vector3(-back, up, 0) : COLUMN.dir.clone().multiplyScalar(back))), false, 'centripetal');
/** Where the steering wheel is at time t (mm from its place), and how far its ring is pulled. */
export function wheelOff(t: number): { at: THREE.Vector3; ring: number } {
  const ring = rise(t, OFF.ring[0], OFF.ring[1]) * (1 - rise(t, OFF.out, OFF.out + 0.3)) + rise(t, OFF.back - 0.3, OFF.back) * (1 - rise(t, OFF.on, OFF.on + 0.3));
  const k = rise(t, OFF.ring[1], OFF.out) * (1 - rise(t, OFF.back, OFF.on));
  const up = rise(t, OFF.out, OFF.above) * (1 - rise(t, OFF.stay, OFF.back));
  return { at: up > 0 ? WAY.getPointAt(up) : COLUMN.dir.clone().multiplyScalar(62 * k), ring };
}
const offCaption = (t: number): ReturnType<typeof L> => {
  if (t < OFF.out) return L('Синият пръстен зад волана се дърпа към пилота и ключалката пуска. Воланът се плъзга от шлиците на вала', 'The blue ring behind the wheel is pulled towards the driver and the lock lets go. The wheel slides off the splines of the column');
  if (t < OFF.stay) return L('Без волана има място за краката. Правилата искат пилотът да излезе за най-много 7 секунди, без чужда помощ', 'Without the wheel there is room for the legs. The rules want the driver out within 7 seconds, without help');
  return L('После воланът се връща на мястото си – общо за 12 секунди, за да може колата да се избута и насочва', 'Then the wheel goes back on – within 12 seconds in all, so that the car can be pushed and steered away');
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
  {
    id: 'brake',
    label: L('Спиране', 'Braking'),
    icon: 'cycle',
    caption: brakeCaption(0),
    captionAt: brakeCaption,
    view: { target: [1400 * S, 350 * S, 680 * S], dir: [-0.35, 0.42, 1], radius: 330 * S },
    duration: BRAKE_T.end,
    rigs: RIGS,
    pose: (t, rig, part) => {
      const k = t === 0 ? 0 : pressAt(t);
      const all = (mm: number): Record<Side, number> => ({ R: mm * k, L: mm * k });
      poseSuspension({ front: all(DIVE.front), rear: all(DIVE.rear), rack: 0 }, part, rig);
      poseBrakes(k, part);
      for (const axle of ['front', 'rear'] as Axle[]) glow(rig(`${axle}R`), axle, t === 0 ? 0 : heatAt(t));
      for (const id of BEFORE) {
        const o = part(id);
        if (o) o.visible = t === 0;
      }
    },
    // (The bodies turn at their own speed again when the motion stops.)
    rates: (t) => Object.fromEntries(['frontWheelR', 'frontWheelL', 'rearWheelR', 'rearWheelL', 'driveShaftR', 'driveShaftL'].map((id) => [id, speedAt(t)])),
  },
  {
    id: 'gears',
    label: L('Газ и предавки', 'Throttle and gears'),
    icon: 'cycle',
    caption: gasCaption(0),
    captionAt: gasCaption,
    view: { target: [440 * S, 618 * S, 0], dir: [-1, 0.5, 0.16], radius: 165 * S },
    duration: RUN.end,
    rigs: [],
    pose: (t, _rig, part) => {
      const d = t === 0 ? null : dashAt(t);
      poseThrottle(part('throttlePedal'), d?.throttle ?? 0);
      posePaddle(part('steeringWheel'), 'up', t === 0 ? 0 : pullAt(t));
      poseDash(part('steeringWheel'), d);
      for (const id of BEHIND) {
        const o = part(id);
        if (o) o.visible = t === 0;
      }
    },
  },
  {
    id: 'wheelOff',
    label: L('Сваляне на волана', 'Wheel off'),
    icon: 'cycle',
    caption: offCaption(0),
    captionAt: offCaption,
    view: { target: [300 * S, 720 * S, 0], dir: [-0.75, 0.75, 0.8], radius: 430 * S },
    duration: OFF.end,
    rigs: [{ id: 'hands', parts: ['steeringWheel'] }],
    pose: (t, rig, part) => {
      const { at, ring } = wheelOff(t);
      rig('hands')?.position.copy(at).multiplyScalar(S);
      poseRelease(part('steeringWheel'), t === 0 ? 0 : ring);
    },
  },
];
