/**
 * The ABS wheel speed sensors. Each wheel carries a tone ring, a thin steel ring with a row of windows, and
 * an inductive sensor held still beside it reads the windows going past: from how fast they pass the ABS knows
 * how fast each wheel turns, and when one starts to slow much faster than the other under braking (about to
 * lock) it eases the brake on it for a moment.
 *
 * - Front, on the left: the ring on the left disc's carrier (its face at z −69, measured), under its bolts;
 *   the sensor on the left fork foot's lug behind the axle, whose inner face is at z −98, pointing across at it.
 *   It rides on the foot (fork-lower), so it moves with the wheel as the fork is pushed in and as it steers.
 * - Rear, on the right: the ring on the hub's face at z 133, inside the disc; the sensor through the brake
 *   caliper's carrier plate (z 145.5–149.5), which sits on the axle and swings with the swingarm.
 *
 * The rings are built in their wheel's frame (axle at the origin) and turn with it.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised, plastic } from './look';
import { S, FW, RW } from './params';
import { place, socketCap } from './fasteners';
import { mergeAll } from './rearBrake';

type Ring = { r0: number; r1: number; w0: number; w1: number; n: number; z: number; t: number; dir: 1 | -1; bolts?: { r: number; n: number; hole: number } };

/**
 * Front: on the left disc's carrier, facing out (−z), clamped under the heads of the disc's six bolts (r 50.3,
 * standing 4.5 mm proud of the carrier: measured), its windows outside them. Rear: on the hub's right face,
 * facing out (+z), where nothing stands proud of the face.
 */
export const TONE = {
  front: { r0: 42, r1: 69, w0: 60, w1: 66, n: 48, z: -69, t: 2.5, dir: -1, bolts: { r: 50.3, n: 6, hole: 5.8 } } as Ring,
  rear: { r0: 44, r1: 58, w0: 47.5, w1: 54.5, n: 40, z: 133, t: 2.5, dir: 1 } as Ring,
};

/** A tone ring: a flat ring with n windows, from 0.4 mm into the face it sits on out to t. */
export function toneRing(k: MaterialKit, ring: Ring): THREE.Mesh {
  const s = new THREE.Shape();
  s.absarc(0, 0, ring.r1, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, ring.r0, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const half = (Math.PI / ring.n) * 0.5;
  for (let i = 0; i < ring.n; i++) {
    const a = (i / ring.n) * Math.PI * 2;
    const w = new THREE.Path();
    const p = (r: number, b: number): [number, number] => [r * Math.cos(b), r * Math.sin(b)];
    w.moveTo(...p(ring.w0, a - half));
    w.lineTo(...p(ring.w0, a + half));
    w.lineTo(...p(ring.w1, a + half));
    w.lineTo(...p(ring.w1, a - half));
    w.closePath();
    s.holes.push(w);
  }
  if (ring.bolts)
    for (let i = 0; i < ring.bolts.n; i++) {
      const a = (i / ring.bolts.n) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(ring.bolts.r * Math.cos(a), ring.bolts.r * Math.sin(a), ring.bolts.hole, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
  const g = new THREE.ExtrudeGeometry(s, { depth: ring.t + 0.4, bevelEnabled: false, curveSegments: 48 });
  // (extruded along +z from 0: turned to face the ring's way, then onto its face, 0.4 mm into it)
  if (ring.dir < 0) g.scale(1, 1, -1);
  g.translate(0, 0, ring.z - ring.dir * 0.4);
  const m = new THREE.Mesh(g.scale(S, S, S), k.steel());
  m.name = 'abs-tone-ring';
  return m;
}

/**
 * A sensor: a black plastic body on axis `dir` from its foot at `foot` (on the face it is bolted to) to its tip
 * 1.5 mm short of the ring, the steel bush through its flange and the flange's ear with a cap screw. The face is
 * upright and faces +z (the fork foot's inner face, the carrier plate's outer one): the flange lies on it.
 */
function sensor(k: MaterialKit, foot: THREE.Vector3, dir: THREE.Vector3, len: number, ear: THREE.Vector3, back = 0): THREE.Mesh[] {
  const d = dir.clone().normalize();
  const along = (g: THREE.BufferGeometry, at: THREE.Vector3): THREE.BufferGeometry => place(g, at, d);
  const lathe = (pts: number[][], seg = 28): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const body = along(lathe([[0, -back], [6, -back], [6, len - 4], [5.2, len - 1], [4, len], [0, len]]), foot);
  // The flange: a disc round the body and an ear out to the screw, 3 mm thick, 0.3 mm into the face.
  const flangeShape = new THREE.Shape();
  const e = ear.clone().sub(foot);
  const ang = Math.atan2(e.y, e.x);
  const L = Math.hypot(e.x, e.y);
  flangeShape.absarc(0, 0, 9.5, ang + Math.PI / 2, ang + (3 * Math.PI) / 2, false);
  flangeShape.absarc(L * Math.cos(ang), L * Math.sin(ang), 6, ang - Math.PI / 2, ang + Math.PI / 2, false);
  flangeShape.closePath();
  const flange = new THREE.ExtrudeGeometry(flangeShape, { depth: 3, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 1, curveSegments: 12 });
  flange.translate(foot.x, foot.y, foot.z - 0.3);
  const f = new THREE.Vector3(0, 0, 1);
  const bush = place(lathe([[0, 2.6], [7.2, 2.6], [7.2, 4.2], [0, 4.2]], 28), foot, f);
  const screw = place(socketCap(5), ear.clone().addScaledVector(f, 3.1), f);
  const mesh = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = name;
    return m;
  };
  return [mesh('abs-sensor:body', [body], plastic(k)), mesh('abs-sensor:flange', [flange], anodised(k, '#2c2e33')), mesh('abs-sensor:steel', [bush, screw], k.darkSteel())];
}

/** Front sensor (fork-lower's frame: mm, bike frame at rest): on the left foot's lug, behind the axle. */
export function frontWheelSensor(k: MaterialKit): THREE.Group {
  const r = (TONE.front.w0 + TONE.front.w1) / 2;
  const foot = new THREE.Vector3(FW.x - r, FW.y, -98);
  const tip = TONE.front.z - TONE.front.t - 1.5; // −73
  const g = new THREE.Group();
  g.name = 'abs-sensor-front';
  g.add(...sensor(k, foot, new THREE.Vector3(0, 0, 1), tip - foot.z, new THREE.Vector3(foot.x - 13, foot.y, foot.z)));
  return g;
}

/** Rear sensor (bike frame, scaled): through the caliper carrier plate, its flange on the plate's outer face. */
export function rearWheelSensor(k: MaterialKit): THREE.Group {
  const r = (TONE.rear.w0 + TONE.rear.w1) / 2;
  const a = THREE.MathUtils.degToRad(-60);
  const face = 149.5;
  const tip = TONE.rear.z + TONE.rear.t + 1.5; // 137
  const foot = new THREE.Vector3(RW.x + r * Math.cos(a), RW.y + r * Math.sin(a), face);
  const ear = foot.clone().add(new THREE.Vector3(12, 7, 0));
  const g = new THREE.Group();
  g.name = 'abs-sensor-rear';
  g.scale.setScalar(S);
  // The body runs from inside the plate (through its hole) out past the flange, its tip towards the ring.
  g.add(...sensor(k, foot, new THREE.Vector3(0, 0, -1), face - tip, ear, 8));
  return g;
}
