/**
 * Motions for the Model tab. The bump: a hump of road runs back under the bike, first under the front tyre,
 * then under the rear one. At the front the wheel pushes the fork in (the inner tubes slide up into the outer
 * ones, along the steering axis); at the back it swings the swingarm (with the wheel, the sprocket, the chain,
 * the caliper and the guards) about its spindle and pushes the shock in through the linkage. Past the hump the
 * dampers let each wheel back down with a small, quickly dying rebound. The rest of the bike stays put, as if
 * held level.
 */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { FORK_OFFSET, FW, F_ROLL, RAKE_DEG, RW, R_ROLL, S, STEER_LOCK_DEG, TRAIL } from './params';
import { AXLE_TRAVEL, PIVOT, armTurn } from './swingarm';
import { linkRatio } from './physics';
import { setShockTravel } from './shock';
import { poseLinkage } from './linkage';
import { forkTravel, setForkTravel } from './fork';
import { DRUM_GEARS, gearRate, gearRatio, setDogRings, setShifter } from './gearbox';
import { shift } from './params';
import { LEVER_TRAVEL, setGearLever } from './gearLever';
import { poseDamper } from './damper';
import { setClutch } from './cockpit';
import { setHoseTravel, setPads } from './brakes';
import { setMasterRod, setPedal } from './rearBrake';
import { setChainArm } from './chain';
import { wheelLoads } from './physics';

const L = (bg: string, en: string) => ({ bg, en });

const _m = new THREE.Matrix4();
const _p = new THREE.Matrix4();

/**
 * Puts `obj` at its rest pose in the root frame, turned by `angle` about the axis through `point` along `axis`
 * (root frame, scene units), whatever its parents (rigs, bodies) are doing. angle 0 holds it still.
 */
export function holdInRoot(obj: THREE.Object3D, root: THREE.Object3D, angle = 0, point?: THREE.Vector3, axis?: THREE.Vector3): void {
  root.updateWorldMatrix(true, false);
  obj.parent?.updateWorldMatrix(true, false);
  const rootInv = _m.copy(root.matrixWorld).invert();
  // Parent in the root frame.
  const parent = _p.multiplyMatrices(rootInv, obj.parent ? obj.parent.matrixWorld : root.matrixWorld);
  let rest = obj.userData.restInRoot as THREE.Matrix4 | undefined;
  if (!rest) {
    obj.updateMatrix();
    rest = obj.userData.restInRoot = parent.clone().multiply(obj.matrix);
  }
  const turned = rest.clone();
  if (angle && point && axis) {
    const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    const pos = point.clone().sub(point.clone().applyQuaternion(q));
    turned.premultiply(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1)));
  }
  turned.premultiply(parent.invert());
  turned.decompose(obj.position, obj.quaternion, obj.scale);
}

/**
 * The hump: height and length (mm). Lower than the 48 mm the rear axle has room for (AXLE_TRAVEL.up): there the front
 * mudguard would touch the air duct in the nose (it is clear up to 47 mm).
 */
const HUMP = { h: 44, len: 520, width: 380 };
/** The hump's middle runs from ahead of the front wheel to behind the rear one (mm, along x). */
const START = FW.x + 600;
const END = RW.x - 600;
/** Seconds: the hump crossing (both wheels), then the wheels settling. */
const CROSS = 5;
const DURATION = 7.4;

/** How far the swingarm turns (rad, about its spindle) when the axle rises by w mm. */
const armAngle = armTurn;

/** Height of the hump (mm) at distance u from its middle. */
const humpAt = (u: number): number => (Math.abs(u) < HUMP.len / 2 ? (HUMP.h * (1 + Math.cos((2 * Math.PI * u) / HUMP.len))) / 2 : 0);

/** Where the hump's middle is (mm, along x) at time t. */
const humpX = (t: number): number => START - ((START - END) * Math.min(t, CROSS)) / CROSS - (t > CROSS ? 1e5 : 0);

/**
 * Travel (mm) of the wheel whose axle is at x: on the hump, then a damped rebound once it has passed; the
 * front wheel (lighter, softer) bounces a little more.
 */
function travelAt(t: number, x: number, bounce: number): number {
  // The hump's back edge passes the axle.
  const tLeave = (CROSS * (START - x + HUMP.len / 2)) / (START - END);
  if (t < tLeave) return humpAt(x - humpX(t));
  const s = t - tLeave;
  return -bounce * HUMP.h * Math.exp(-5 * s) * Math.sin(2 * Math.PI * 2.2 * s);
}

/** Rear wheel travel (mm) at time t. */
export const wheelTravel = (t: number): number => travelAt(t, RW.x, 0.16);
/** Front wheel travel (mm, upright) at time t. */
export const frontTravel = (t: number): number => travelAt(t, FW.x, 0.2);

/** Shock travel (mm) for a wheel travel (mm), through the rising-rate linkage. */
export const shockTravel = (w: number): number => w / linkRatio(Math.max(0, w));

function humpMesh(h: number, len: number): THREE.Mesh {
  const shape = new THREE.Shape();
  const n = 32;
  shape.moveTo(-len / 2, 0);
  for (let i = 0; i <= n; i++) shape.lineTo(-len / 2 + (i / n) * len, (h * (1 - Math.cos((2 * Math.PI * i) / n))) / 2);
  shape.lineTo(len / 2, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: HUMP.width, bevelEnabled: false }).translate(0, 0, -HUMP.width / 2);
  geo.scale(S, S, S);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8d877d', roughness: 0.95, metalness: 0 }));
  m.name = 'road-hump';
  m.receiveShadow = true;
  return m;
}

/** Puts a hump of road (height and length, mm) into the rig `road`, its middle at x (mm), under the tyres; null: none is seen. */
export function placeHump(road: THREE.Object3D, size: { h: number; len: number }, x: number | null, wheelR: THREE.Object3D | undefined): void {
  let hump = road.getObjectByName('road-hump');
  if (!hump) {
    road.add((hump = humpMesh(size.h, size.len)));
    // On the road under the tyre: the lowest point of the wheel, in the mechanism's frame.
    const y = wheelR && road.parent ? road.parent.worldToLocal(new THREE.Vector3(0, new THREE.Box3().setFromObject(wheelR, true).min.y, 0)).y : (RW.y - R_ROLL) * S;
    hump.userData.y = y;
  }
  hump.visible = x !== null;
  if (x !== null) hump.position.set(x * S, hump.userData.y as number, 0);
}

/* ------------------------------------------------------------------ steering */

const RAKE = THREE.MathUtils.degToRad(RAKE_DEG);
/** The steering axis (mm): up and back at the rake, FORK_OFFSET behind the front axle. */
const STEER_DIR = new THREE.Vector3(-Math.sin(RAKE), Math.cos(RAKE), 0);
const STEER_AT = new THREE.Vector3(FW.x, FW.y, 0).addScaledVector(new THREE.Vector3(Math.cos(RAKE), Math.sin(RAKE), 0), -FORK_OFFSET);
/** Lock to lock, and one full swing (s). */
const LOCK = THREE.MathUtils.degToRad(STEER_LOCK_DEG);
const STEER_T = 5;
export const steerAngle = (t: number): number => LOCK * Math.sin((2 * Math.PI * t) / STEER_T) * Math.min(1, t / 0.6);

/** Lines that show the geometry: the steering axis down to the road, the upright through the axle, the trail. */
function steerGeometry(groundY: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'steer-geometry';
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, color: string): THREE.Mesh => {
    const len = a.distanceTo(b);
    const geo = new THREE.CylinderGeometry(r, r, len, 10).translate(0, len / 2, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.position.copy(a);
    m.renderOrder = 10;
    return m;
  };
  const sToGround = (groundY - STEER_AT.y) / STEER_DIR.y;
  const foot = STEER_AT.clone().addScaledVector(STEER_DIR, sToGround);
  const top = STEER_AT.clone().addScaledVector(STEER_DIR, 560);
  const contact = new THREE.Vector3(FW.x, groundY, 0);
  const z = -150; // on the left of the wheel, where it is seen
  const at = (v: THREE.Vector3): THREE.Vector3 => new THREE.Vector3(v.x, v.y, z);
  g.add(rod(at(foot), at(top), 3.2, '#ff7a1a'));
  g.add(rod(at(contact), at(new THREE.Vector3(FW.x, FW.y + 40, 0)), 2.2, '#3c9dff'));
  g.add(rod(at(contact), at(foot), 5, '#ff3c3c'));
  // Dots where the lines meet the road.
  for (const [p, c] of [
    [foot, '#ff7a1a'],
    [contact, '#3c9dff'],
  ] as const) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 12), new THREE.MeshBasicMaterial({ color: c, depthTest: false }));
    d.position.copy(at(p));
    d.renderOrder = 11;
    g.add(d);
  }
  g.scale.setScalar(S);
  return g;
}

/* ------------------------------------------------------------------ braking */

/** Seconds: cruising, the brakes on, released, and speeding up again. */
const BRAKE_ON = 0.8;
const BRAKE_OFF = 3.6;
const BRAKE_T = 7;
/** Lowest share of the speed reached (1 g for 2.7 s from about 100 km/h). */
const BRAKE_LOW = 0.15;
/**
 * At full braking: the front axle rises this much towards the chassis, the rear drops away from it (mm). The
 * mudguard over the tyre then stays clear of the nose's air duct above it (≈ 49 mm at rest).
 */
export const DIVE = 43;
export const LIFT = AXLE_TRAVEL.down;
/** Wheel loads at rest and braking at 1 g (shares of the weight, %). */
const STILL = wheelLoads(0);
const STOP = wheelLoads(-1);
const share = (l: { front: number; rear: number }): [number, number] => {
  const f = Math.round((100 * l.front) / (l.front + l.rear));
  return [f, 100 - f];
};
const [F0, R0] = share(STILL);
const [F1, R1] = share(STOP);

/** The braking at time t: pads (0 off … 1 gripping), load transfer (1 = full, with a rebound after), drive speed. */
export function brakeAt(t: number): { pads: number; load: number; pace: number } {
  const pads = t < BRAKE_OFF ? ease((t - BRAKE_ON) / 0.25) : 1 - ease((t - BRAKE_OFF) / 0.25);
  let load: number;
  if (t < BRAKE_OFF) load = ease((t - BRAKE_ON - 0.1) / 0.45);
  else {
    const s = t - BRAKE_OFF;
    load = Math.exp(-4 * s) * Math.cos(2 * Math.PI * 1.3 * s);
  }
  let pace = 1;
  if (t > BRAKE_ON + 0.1 && t <= BRAKE_OFF) pace = 1 - ((1 - BRAKE_LOW) * (t - BRAKE_ON - 0.1)) / (BRAKE_OFF - BRAKE_ON - 0.1);
  else if (t > BRAKE_OFF) pace = BRAKE_LOW + (1 - BRAKE_LOW) * ease((t - BRAKE_OFF - 0.3) / (BRAKE_T - BRAKE_OFF - 0.6));
  return { pads, load, pace };
}

/** Parts that pitch with the chassis when the bike moves on its wheels (the rest ride on the swingarm or the fork). */
const CHASSIS = ['frame', 'engine', 'cylinders', 'shifter', 'sprocketCover', 'radiator', 'exhaust', 'shock', 'fork', 'rearsets', 'tank', 'seat', 'tail', 'nose', 'screen', 'sideL', 'sideR', 'belly'];

/** The rigs of a motion in which the whole bike moves on its wheels, for `poseBike`. */
export const BIKE_RIGS: MotionDef['rigs'] = [
  { id: 'chassis', parts: CHASSIS, bodies: ['crank', 'idler', 'main', 'cs'] },
  { id: 'arm', parts: ['swingarm', 'brakeR', 'chainGuard', 'chainFin'], bodies: ['wheelR'] },
  { id: 'front', parts: ['brakeF', 'fender'], bodies: ['wheelF'] },
];

/** Heights (mm) over where they are drawn: of the bike over each axle, and of each wheel. */
export interface BikePose {
  body: { front: number; rear: number };
  wheel: { front: number; rear: number };
}

/** Puts the chassis, the swingarm with the shock, its linkage and the chain, and the fork where the pose has them. */
export function poseBike(p: BikePose, rig: Parameters<MotionDef['pose']>[1], part: Parameters<MotionDef['pose']>[2]): void {
  // The chassis turns about the rear axle and rises there.
  const theta = (p.body.front - p.body.rear) / (FW.x - RW.x);
  const rx = RW.x * S;
  const ry = RW.y * S;
  _mc
    .makeTranslation(rx, ry + p.body.rear * S, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(theta))
    .multiply(new THREE.Matrix4().makeTranslation(-rx, -ry, 0));
  const chassis = rig('chassis');
  if (chassis) setMatrix(chassis, _mc.clone());
  // The swingarm turns about its spindle (in the chassis), the shock and its linkage follow.
  const w = p.wheel.rear - p.body.rear;
  const ang = armTurn(w);
  const arm = rig('arm');
  if (arm) {
    const px = PIVOT.x * S;
    const py = PIVOT.y * S;
    _ma.makeTranslation(px, py, 0).multiply(new THREE.Matrix4().makeRotationZ(ang)).multiply(new THREE.Matrix4().makeTranslation(-px, -py, 0));
    setMatrix(arm, _mc.clone().multiply(_ma));
    const ch = part('chain');
    if (ch) setChainArm(ch, ang, PIVOT);
  }
  const shock = part('shock');
  if (shock) {
    setShockTravel(shock, shockTravel(w));
    poseLinkage(shock, ang, shockTravel(w));
  }
  // The fork is pushed in: the wheel, the calipers and the mudguard rise along the legs.
  const f = forkTravel(p.wheel.front - p.body.front);
  const front = rig('front');
  if (front) setMatrix(front, _mc.clone().multiply(new THREE.Matrix4().makeTranslation(STEER_DIR.x * f * S, STEER_DIR.y * f * S, 0)));
  const fk = part('fork');
  if (fk) setForkTravel(fk, f);
  const hoses = part('brakeF');
  if (hoses) bendHoses(hoses, f);
  // The bars ride on the rear wheel's body (for the dash): keep them with the chassis.
  const bars = part('bars');
  if (bars && chassis) holdInRoot(bars, chassis);
}

/** See-through caliper bodies (to show the pads inside) while braking; null puts the own material back. */
function seeThrough(obj: THREE.Object3D | undefined, on: boolean): void {
  obj?.traverse((o) => {
    if (o.name !== 'caliper-body') return;
    const m = o as THREE.Mesh;
    const own = (m.userData.own ??= m.material) as THREE.Material;
    if (!on) {
      m.material = own;
      return;
    }
    if (!m.userData.ghost) {
      const g = (own as THREE.MeshStandardMaterial).clone();
      g.transparent = true;
      g.opacity = 0.3;
      g.depthWrite = false;
      m.userData.ghost = g;
    }
    m.material = m.userData.ghost as THREE.Material;
  });
}

/** The brake light: brighter while the brakes are on. */
function brakeLight(tail: THREE.Object3D | undefined, k: number): void {
  tail?.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || !o.name.endsWith(':glass.004')) return;
    const base = (m.userData.baseGlow ??= m.emissiveIntensity) as number;
    m.emissiveIntensity = base * (1 + 5 * k);
  });
}

const _mc = new THREE.Matrix4();
const _ma = new THREE.Matrix4();
const setMatrix = (o: THREE.Object3D, m: THREE.Matrix4): void => {
  m.decompose(o.position, o.quaternion, o.scale);
};

/* ------------------------------------------------------------------ gear change */

/** Drum positions in turn (0 = 1st, 1 = N, 2 … 6 = 2nd … 6th): down from 6th to 1st, through N, and back up. */
const SHIFT_SEQ = [6, 5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6];
/** Each gear is held, then the pedal turns the drum one step (s). */
const SHIFT_HOLD = 1.1;
const SHIFT_MOVE = 0.5;
const SHIFT_STEP = SHIFT_HOLD + SHIFT_MOVE;
const SHIFT_T = (SHIFT_SEQ.length - 1) * SHIFT_STEP;
const ease = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The drum's position at time t. */
export function drumAt(t: number): number {
  const i = Math.min(SHIFT_SEQ.length - 2, Math.floor(t / SHIFT_STEP));
  const u = t - i * SHIFT_STEP;
  const from = SHIFT_SEQ[i];
  const to = SHIFT_SEQ[i + 1];
  return from + (to - from) * ease((u - SHIFT_HOLD) / SHIFT_MOVE);
}

/**
 * The clutch lever at time t (0 … 1 pulled in): the quickshifter changes gear without it, but not into or out of
 * neutral – there the rider pulls the clutch, a little before the toe moves, and lets it out after.
 */
export function clutchAt(t: number): number {
  const i = Math.min(SHIFT_SEQ.length - 2, Math.floor(t / SHIFT_STEP));
  const neutral = (j: number): boolean => j >= 0 && (SHIFT_SEQ[j] === 1 || SHIFT_SEQ[j + 1] === 1);
  const v = t - i * SHIFT_STEP;
  // In before this step's move; out at the start of the next step, once the gear is in.
  const pull = neutral(i) ? ease((v - SHIFT_HOLD + 0.35) / 0.25) : 0;
  const release = neutral(i - 1) ? 1 - ease((v - 0.1) / 0.3) : 0;
  return Math.max(pull, release);
}

/**
 * The gear lever's angle at time t (rad): while the drum turns, the toe goes down for a lower gear and up for a
 * higher one, and springs back.
 */
export function leverAt(t: number): number {
  const i = Math.min(SHIFT_SEQ.length - 2, Math.floor(t / SHIFT_STEP));
  const u = (t - i * SHIFT_STEP - SHIFT_HOLD + 0.1) / (SHIFT_MOVE + 0.2);
  if (u <= 0 || u >= 1) return 0;
  return Math.sign(SHIFT_SEQ[i + 1] - SHIFT_SEQ[i]) * LEVER_TRAVEL * Math.sin(Math.PI * u);
}

/** The gear in use at time t ('N' while no dogs are in) and the output shaft's speed as a multiple of 6th's. */
export function gearAt(t: number): { gear: string; gearNo: number; rate: number } {
  const p = drumAt(t);
  const near = Math.round(p);
  const inGear = Math.abs(p - near) < 0.2 ? DRUM_GEARS[near] : 0;
  // The drive keeps the last gear's speed through neutral; a new gear takes over as its dogs go in.
  let last = 6;
  const i = Math.min(SHIFT_SEQ.length - 2, Math.floor(t / SHIFT_STEP));
  for (let j = 0; j <= i; j++) if (DRUM_GEARS[SHIFT_SEQ[j]]) last = DRUM_GEARS[SHIFT_SEQ[j]];
  const next = DRUM_GEARS[SHIFT_SEQ[i + 1]];
  const k = next ? ease((t - i * SHIFT_STEP - SHIFT_HOLD - 0.6 * SHIFT_MOVE) / (0.4 * SHIFT_MOVE)) : 0;
  const rate = gearRate(last) + (next ? (gearRate(next) - gearRate(last)) * k : 0);
  return { gear: inGear ? `${inGear}` : 'N', gearNo: inGear || (k >= 1 ? next : last), rate };
}

/** The front brake hoses follow the fork (pushed in by f mm). They are bent anew point by point: only when it has moved. */
function bendHoses(hoses: THREE.Object3D, f: number): void {
  if (hoses.userData.bentFor === f) return;
  setHoseTravel(hoses, f);
  hoses.userData.bentFor = f;
}

export const motions: MotionDef[] = [
  {
    id: 'bump',
    label: L('Неравност', 'Bump'),
    caption: L(
      'Неравността минава под двете колела: отпред вилката се свива (вътрешните тръби влизат във външните); отзад махалото се люлее около оста си и свива амортисьора',
      'The bump runs under both wheels: at the front the fork is pushed in (the inner tubes slide into the outer ones); at the back the swingarm swings about its spindle and pushes the shock in',
    ),
    duration: DURATION,
    rigs: [
      { id: 'arm', parts: ['swingarm', 'brakeR', 'chainGuard', 'chainFin'], bodies: ['wheelR'] },
      { id: 'front', parts: ['brakeF', 'fender'], bodies: ['wheelF'] },
      { id: 'road', parts: [] },
    ],
    pose(t, rig, part) {
      const w = t === 0 ? 0 : wheelTravel(t);
      // Swingarm: about the spindle, so the axle rises by w.
      const arm = rig('arm');
      if (arm) {
        const d = armTurn(w);
        const px = PIVOT.x * S;
        const py = PIVOT.y * S;
        arm.rotation.z = d;
        arm.position.set(px - (px * Math.cos(d) - py * Math.sin(d)), py - (px * Math.sin(d) + py * Math.cos(d)), 0);
        const ch = part('chain');
        if (ch) setChainArm(ch, d, PIVOT); // round the front sprocket, which stays on the engine
      }
      const shock = part('shock');
      if (shock) {
        setShockTravel(shock, shockTravel(w));
        poseLinkage(shock, armAngle(w), shockTravel(w));
      }
      // Front: the wheel, the calipers and the mudguard ride on the fork's feet, up along the legs.
      const f = t === 0 ? 0 : forkTravel(frontTravel(t));
      const front = rig('front');
      if (front) front.position.copy(STEER_DIR).multiplyScalar(f * S);
      const fk = part('fork');
      if (fk) setForkTravel(fk, f);
      const hoses = part('brakeF');
      if (hoses) bendHoses(hoses, f);
      // The bars ride on the rear wheel's body (for the dash): keep them with the frame.
      const bars = part('bars');
      if (bars && arm?.parent) holdInRoot(bars, arm.parent);
      // The hump, under the tyre, running back.
      const road = rig('road');
      if (road) placeHump(road, HUMP, t > 0 && t < CROSS ? humpX(t) : null, part('wheelR'));
    },
  },
  {
    id: 'brake',
    label: L('Спиране', 'Braking'),
    icon: 'caliper',
    caption: L(
      `Спиране с 1 g: накладките стискат дисковете; отпред ${F1} % от тежестта, отзад ${R1} % (в покой ${F0} / ${R0})`,
      `Braking at 1 g: the pads grip the discs; ${F1} % of the weight on the front, ${R1} % on the rear (at rest ${F0} / ${R0})`,
    ),
    duration: BRAKE_T,
    rigs: BIKE_RIGS,
    pose(t, rig, part) {
      const b = t === 0 ? { pads: 0, load: 0, pace: 1 } : brakeAt(t);
      shift.pace = b.pace;
      const d = DIVE * b.load;
      const e = LIFT * b.load;
      // Nose down: the front drops by d, the rear rises by e; both wheels stay on the road.
      poseBike({ body: { front: -d, rear: e }, wheel: { front: 0, rear: 0 } }, rig, part);
      const bf = part('brakeF');
      const br = part('brakeR');
      for (const o of [bf, br]) if (o) setPads(o, b.pads);
      seeThrough(bf, t > 0);
      seeThrough(br, t > 0);
      brakeLight(part('tail'), b.pads);
      // The rear pedal is pressed and pushes the rod into the master cylinder.
      setPedal(part('rearsets'), b.pads);
      setMasterRod(part('exhaust'), b.pads);
    },
    rates(t) {
      const r = t === 0 ? 1 : brakeAt(t).pace;
      return { crank: r, idler: r, main: r, cs: r, wheelR: r, wheelF: r };
    },
  },
  {
    id: 'shift',
    label: L('Предавки', 'Gears'),
    icon: 'mesh',
    caption: L(
      'Барабанът се завърта с една стъпка, каналите му местят вилките, а те – пръстените с кулачета',
      'The drum turns one step, its grooves move the forks, and they slide the dog rings',
    ),
    duration: SHIFT_T,
    rigs: [],
    pose(t, _rig, part) {
      const p = t === 0 ? 6 : drumAt(t);
      const g = t === 0 ? { gear: '6', gearNo: 6 } : gearAt(t);
      shift.gear = g.gear;
      shift.ratio = gearRatio(g.gearNo);
      shift.auto = t === 0;
      // The quickshifter feels the push on the rod and cuts the ignition for the shift: the dash shows QS. Into
      // and out of neutral the rider uses the clutch instead.
      const clutch = t === 0 ? 0 : clutchAt(t);
      shift.cut = t > 0 && clutch === 0 && Math.abs(leverAt(t)) > LEVER_TRAVEL * 0.5;
      setClutch(part('bars'), clutch);
      const cs = part('countershaft');
      if (cs) setDogRings(cs, p);
      const sel = part('shifter');
      if (sel) setShifter(sel, p);
      setGearLever(part('rearsets'), t === 0 ? 0 : leverAt(t));
      // The crankcase and the fairings in front of it are out of the way while the gears change.
      for (const id of ['engine', 'sideL', 'sideR', 'belly', 'sprocketCover']) {
        const o = part(id);
        if (o) o.visible = t === 0;
      }
    },
    rates(t) {
      const r = t === 0 ? 1 : gearAt(t).rate;
      return { cs: r, wheelR: r, wheelF: r };
    },
  },
  {
    id: 'steer',
    label: L('Кормилно', 'Steering'),
    caption: L(
      `Вилката завива около оста на кормилото: наклон ${RAKE_DEG}°, следа ${Math.round(TRAIL)} mm (червеното – от петното на гумата до мястото, където оста опира пътя)`,
      `The fork turns about the steering axis: rake ${RAKE_DEG}°, trail ${Math.round(TRAIL)} mm (red: from the tyre's contact patch to where the axis meets the road)`,
    ),
    duration: STEER_T,
    rigs: [
      { id: 'steer', parts: ['fork', 'brakeF', 'fender'], bodies: ['wheelF'] },
      { id: 'geometry', parts: [] },
    ],
    pose(t, rig, part) {
      const d = t === 0 ? 0 : steerAngle(t);
      const steer = rig('steer');
      const root = steer?.parent;
      const point = STEER_AT.clone().multiplyScalar(S);
      if (steer) {
        const q = new THREE.Quaternion().setFromAxisAngle(STEER_DIR, d);
        steer.quaternion.copy(q);
        steer.position.copy(point).sub(point.clone().applyQuaternion(q));
      }
      // The bars turn with the fork; the dash, on the fairing stay, does not.
      const bars = part('bars');
      if (bars && root) {
        holdInRoot(bars, root, d, point, STEER_DIR);
        const dash = bars.getObjectByName('dash');
        if (dash) holdInRoot(dash, root);
        // The steering damper's bracket is on the frame; its body and rod follow the bars.
        const mount = bars.getObjectByName('damper-mount');
        if (mount) holdInRoot(mount, root);
        poseDamper(bars);
      }
      const geo = rig('geometry');
      if (geo) {
        let lines = geo.getObjectByName('steer-geometry');
        if (!lines) {
          const wheel = part('wheelF');
          const y = wheel && root ? root.worldToLocal(new THREE.Vector3(0, new THREE.Box3().setFromObject(wheel, true).min.y, 0)).y / S : FW.y - F_ROLL;
          geo.add((lines = steerGeometry(y)));
        }
        lines.visible = t > 0;
      }
    },
  },
];
