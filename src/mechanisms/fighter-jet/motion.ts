/** The jet's motions: taxiing, the landing gear, touch-down, the control surfaces, flaps with slats, intakes, nozzles, canopy. */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { HINGE, LIFT, OPEN, PIVOT, SWING } from '../jet-cockpit/motion';
import type { V3 } from './engineShapes';
import { REST, mainGear, mirrored, noseGear, place, smooth, type Stance } from './gear';
import { DOOR, LOUVRE_OPEN, doorPose, poseLouvres } from './intake';
import { NARROW, poseNozzle } from './nozzles';
import { PLATES, brakePose, type Plate } from './brakes';
import { BODIES } from './engine';
import { AT, ENERGY, LANDING, NOSE_TOUCH, braked, flapped, impact, place as placeJet, rolled, stanceAt } from './landing';
import type { Side } from './lines';
import { R_MAIN, R_NOSE, S } from './params';
import { PEDALS, makeParts } from './parts';
import { TRAVEL, hinge, rodPose, type RodId, type Surface } from './surfaces';

const L = (bg: string, en: string) => ({ bg, en });
/** Where a motion is seen from: what the camera turns to and how much round it is in the picture (mm). */
const from = ([x, y, z]: V3, dir: V3, radius: number): MotionDef['view'] => ({ target: [x * S, y * S, z * S], dir, radius: radius * S });

/** Speed on the way to the runway, km/h. */
export const TAXI = 20;
/** Whole turns of both kinds of wheels in one run (22 × 402 mm ≈ 29 × 305 mm), so that the loop does not jump. */
export const TURNS = { main: 22, nose: 29 };
const DURATION = (TURNS.main * 2 * Math.PI * R_MAIN) / 1000 / (TAXI / 3.6);

/** Angle of a wheel (rad) at time t. */
export const wheelTurn = (kind: keyof typeof TURNS, t: number): number => (t / DURATION) * TURNS[kind] * 2 * Math.PI;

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

/** Moves both legs, their wheels and doors, and the lamps on the doors. */
export function poseGear(part: Find, stance: Stance, right = mainGear(stance)): void {
  for (const w of SIDES) {
    const group = (id: string, name: string): THREE.Object3D | undefined => part(id)?.getObjectByName(name);
    const at = (m: THREE.Matrix4): THREE.Matrix4 => (w === 'R' ? m : mirrored(m));
    for (const name of ['swing', 'strut', 'upperLink', 'lowerLink', 'jackBarrel', 'jackRod'] as const) place(group(`mainLeg${w}`, name), at(right[name]));
    for (const name of ['frontDoor', 'legDoor', 'jackDoor'] as const) place(group(`mainDoor${w}`, name), at(right[name]));
    place(group(`wheel${w}`, 'ride'), at(right.strut));
    place(group('lights', `lamp${w}`), at(right.frontDoor));
  }
  const nose = noseGear(stance);
  for (const name of ['noseBarrel', 'noseTurn', 'noseLever', 'nosePiston', 'noseJackBarrel', 'noseJackRod'] as const) place(part('noseLeg')?.getObjectByName(name), nose[name]);
  for (const w of SIDES) place(part('noseDoors')?.getObjectByName(`noseDoor${w}`), w === 'R' ? nose.noseDoor : mirrored(nose.noseDoor));
  place(part('noseWheels')?.getObjectByName('ride'), nose.noseLever);
}
/** The gear on its way up, `q` from 0 to FOLDING seconds: the leg's door swings aside, the legs fold, the doors close. */
export const FOLDING = 6;
export const folding = (q: number): Stance => ({ ...REST, wide: smooth(q / 0.9) - smooth((q - 4.5) / 0.9), up: smooth((q - 0.8) / 3.8), closed: smooth((q - 4.5) / 1.5) });
/** The motion "gear": up, a rest in between, and down again the same way. */
const GEAR = { wait: 0.6, rest: 2 };
export const gearTime = 2 * GEAR.wait + 2 * FOLDING + GEAR.rest;
export const gearAt = (t: number): Stance => folding(Math.max(0, Math.min(FOLDING, t - GEAR.wait, gearTime - GEAR.wait - t)));

/** Opens the air brakes by k (0…1). */
function poseBrakes(part: Find, k: number): void {
  const o = part('airBrakes');
  for (const w of SIDES)
    for (const id of Object.keys(PLATES) as Plate[]) {
      const m = brakePose(id, w, k);
      place(o?.getObjectByName(id + w), m.plate);
      place(o?.getObjectByName(`${id}Barrel${w}`), m.barrel);
      place(o?.getObjectByName(`${id}Rod${w}`), m.rod);
    }
}
/** The way of the air: 0 on the ground (door shut, louvres open), 1 in flight. */
function poseIntake(part: Find, flight: number): void {
  for (const w of SIDES) place(part(`intake${w}`)?.getObjectByName('door'), doorPose(w, flight));
  poseLouvres(part('louvres'), 1 - flight);
}
/** Take-off and landing for the intakes; the nozzles: drawn in without the afterburner, wide open with it and at rest; the canopy. */
export const AIR = { intake: 10, nozzle: 10, canopy: 9 };
export const inFlight = (t: number): number => smooth((t - 1.5) / 2.4) - smooth((t - 6.2) / 2.4);
export const narrowed = (t: number): number => smooth((t - 0.6) / 2.4) - smooth((t - 5) / 1.8);
export const canopyUp = (t: number): number => smooth((t - 0.8) / 2.8) - smooth((t - 5.2) / 2.8);

/** The whole jet as one group, without what the engines turn (`bodies`) and the flaps and slats, which move in it. */
const FLAPS = (['flap', 'slat'] as const).flatMap((id) => SIDES.map((w) => ({ id: id + w, parts: [id + w] })));
const JET = { id: 'jet', parts: makeParts().filter((p) => !p.body && !FLAPS.some((f) => f.id === p.id)).map((p) => p.id), bodies: BODIES.map((b) => b.id) };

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

function spinWheels(part: Find, main: number, nose: number): void {
  for (const [id, angle] of [['wheelR', main], ['wheelL', main], ['noseWheels', nose]] as const) {
    const axle = part(id)?.getObjectByName('axle');
    if (axle) axle.rotation.z = -angle;
  }
}
const MOST_FORCE = Math.max(...impact.map((i) => i.force));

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
      spinWheels(part, wheelTurn('main', t), wheelTurn('nose', t));
    },
  },
  {
    id: 'gear',
    label: L('Колесник', 'Landing gear'),
    icon: 'mount',
    captionAt(t) {
      const down = t > gearTime / 2;
      const { up, closed } = gearAt(t);
      if (closed > 0.98) return L('Прибран: трите врати на всяка страна и двете отпред затварят нишите и тялото е гладко', 'Folded: three doors on each side and two in front close the bays, and the body is smooth');
      if (down) return L('Спускане: вратите се отварят, краката слизат и цилиндрите се заключват в края', 'Going down: the doors open, the legs come down and the jacks lock at the end');
      if (up < 0.02) return L('Прибиране след излитане: вратата до крака се отдръпва, за да му направи място', 'Folding after take-off: the door beside the leg swings aside to make room for it');
      return L('Основният крак тръгва напред и навътре около един наклонен вал, а буталото се скъсява. Предният се прибира назад', 'The main leg goes forwards and inwards about one slanting shaft, and its strut shortens. The nose leg folds back');
    },
    duration: gearTime,
    rigs: [],
    pose(t, _rig, part) {
      const stance = gearAt(t);
      poseGear(part, stance);
      poseIntake(part, stance.up);
    },
  },
  {
    id: 'landing',
    label: L('Кацане', 'Landing'),
    icon: 'film',
    // From behind and aside: the air brakes, the flaps and the main wheels are all in sight.
    view: from([2500, 1500, 0], [-0.75, 0.4, 0.9], 6200),
    captionAt(t) {
      if (t < AT.down) return L('Отлепване: крилото поема тежестта, амортисьорите се отпускат и колелата увисват', 'Lift-off: the wing takes the weight, the struts grow longer and the wheels hang');
      if (t < AT.touch) return L(`Кацане: носът е вдигнат, задкрилките са спуснати, самолетът слиза с ${LANDING.sink} m/s при около ${LANDING.speed} km/h`, `Landing: the nose is up, the flaps are down, the jet sinks at ${LANDING.sink} m/s at about ${LANDING.speed} km/h`);
      if (t < NOSE_TOUCH) return L(`Първо опират основните колела. Всеки амортисьор се свива и поема до ${Math.round(MOST_FORCE / 1000)} kN; гумите се завъртат за миг (показано два пъти по-бавно)`, `The main wheels touch first. Each strut goes in and takes up to ${Math.round(MOST_FORCE / 1000)} kN; the tyres spin up at once (shown at half speed)`);
      if (t < AT.brake) return L('Носът слиза, предният крак опира. Въздушните спирачки са отворени и бавят самолета, докато е бърз', 'The nose comes down and the nose leg touches. The air brakes are open and slow the jet while it is fast');
      if (t < AT.turn) return L(`Спирачките в колелата притискат дисковете: общо около ${Math.round(ENERGY)} MJ трябва да станат на топлина. Носът леко клюмва`, `The brakes in the wheels press their discs together: about ${Math.round(ENERGY)} MJ in all must turn into heat. The nose dips a little`);
      return L('Завиване: два малки цилиндъра на предния крак обръщат колелата до 30° на всяка страна', 'Steering: two small cylinders on the nose leg turn its wheels by up to 30° to each side');
    },
    duration: AT.end,
    rigs: [JET, ...FLAPS],
    pose(t, rig, part) {
      const jet = placeJet(t);
      place(rig('jet'), jet);
      poseGear(part, stanceAt(t));
      poseBrakes(part, braked(t));
      poseIntake(part, smooth((t - AT.up) / 1.5) - smooth((t - NOSE_TOUCH) / 1.5));
      spinWheels(part, rolled('main', t), rolled('nose', t));
      const k = flapped(t);
      for (const w of SIDES) {
        for (const [id, deg] of [['flap', TRAVEL.flap * k], ['slat', -TRAVEL.slat * k]] as const) {
          turnSurface(rig, id, w, deg);
          const o = rig(id + w);
          if (!o) continue;
          o.updateMatrix();
          const m = new THREE.Matrix4().makeScale(S, S, S).multiply(jet).multiply(new THREE.Matrix4().makeScale(1 / S, 1 / S, 1 / S)).multiply(o.matrix);
          m.decompose(o.position, o.quaternion, o.scale);
        }
        pushRod(part, 'flapRod', w, TRAVEL.flap * k);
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
    id: 'intakes',
    label: L('Въздухозаборник', 'Intakes'),
    icon: 'flow',
    // From the front and low, into the mouth of the right intake. (The louvres are over it, out of sight from here.)
    view: from([5900, 1450, 700], [1, 0.02, 0.06], 1000),
    captionAt(t) {
      if (t < 1.5) return L('На земята: врата затваря входа, за да не влизат камъчета. Двигателят диша през жалузите отгоре', 'On the ground: a door shuts the mouth, so that no stones get in. The engine breathes through the louvres on top');
      if (t < 6.2) return L(`При излитане вратата се вдига с ${DOOR.open}° до тавана на канала, а жалузите се затварят и крилото носи по-добре`, `At take-off the door goes up by ${DOOR.open}° towards the roof of the duct; the louvres close, and the wing carries better`);
      return L(`След кацане: вратата слиза, а плочите отгоре пак се отварят с ${LOUVRE_OPEN}°`, `After landing: the door comes down, and the plates on top open again by ${LOUVRE_OPEN}°`);
    },
    duration: AIR.intake,
    rigs: [],
    pose: (t, _rig, part) => poseIntake(part, inFlight(t)),
  },
  {
    id: 'nozzles',
    label: L('Сопла', 'Nozzles'),
    icon: 'expand',
    view: from([-900, 1750, 0], [-1, 0.25, 0.45], 1900),
    captionAt(t) {
      const wider = (1 / NARROW ** 2).toFixed(1);
      if (t < 5) return L('Тяга без форсаж: пластините се събират и гърлото се стеснява, за да ускори газовете', 'Thrust without the afterburner: the plates draw in and the throat narrows to speed the gases up');
      return L(`Форсаж: газовете са по-горещи и заемат повече място, затова отворът расте ${wider.replace('.', ',')} пъти`, `Afterburner: the gases are hotter and take up more room, so the opening grows ${wider} times`);
    },
    duration: AIR.nozzle,
    rigs: [],
    pose(t, _rig, part) {
      for (const [w, s] of [['R', 1], ['L', -1]] as const) poseNozzle(part(`nozzle${w}`)?.getObjectByName('petals'), s, narrowed(t));
    },
  },
  {
    id: 'canopy',
    label: L('Капак', 'Open canopy'),
    icon: 'ccw',
    view: from([7900, 2900, 0], [0.7, 0.45, 1], 1500),
    caption: L(`Капакът на кабината първо се повдига от уплътнението, после се отваря назад на ${OPEN}°`, `The canopy first lifts off its seal, then swings up and back by ${OPEN}°`),
    duration: AIR.canopy,
    rigs: [{ id: 'canopy', parts: ['canopy'] }],
    pose(t, rig) {
      const k = canopyUp(t);
      about(rig('canopy'), HINGE, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (OPEN * k * Math.PI) / 180));
      const o = rig('canopy');
      if (o) o.position.y += LIFT * S * Math.min(1, 8 * k);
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
