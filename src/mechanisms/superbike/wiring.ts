/**
 * The wiring on the right of the engine, behind the clutch cover. The model's loose cables there (glb.ts leaves
 * them out: two of them ended in mid-air) give way to two wires from the crank position sensor under the
 * cylinders, run side by side and held by two cable ties, back to a two-way connector; from it one cable goes
 * on to the gear position sensor screwed into the back of the crankcase. All in mm, on the frame.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised, plastic, rubber } from './look';
import { S } from './params';
import { between, hexAt, hoseAlong, mergeAll } from './rearBrake';

/** The two wires' ends: where each stops (inside its rounded tip), the way it heads, its radius. */
const WIRE_A = { end: new THREE.Vector3(556.6, 476.3, 41.5), dir: new THREE.Vector3(-0.49, -0.28, -0.82), r: 2.6 };
const WIRE_B = { end: new THREE.Vector3(556.4, 479.5, 34.5), dir: new THREE.Vector3(-0.23, -0.34, -0.91), r: 3.6 };
/**
 * The two wires forward from the connector: where they run side by side (their middle line, mm), and the crank
 * position sensor they end in, upright under the engine (its top against the case at 560 mm).
 */
const LOOM = [
  new THREE.Vector3(572, 486, 62),
  new THREE.Vector3(590, 493, 80),
  new THREE.Vector3(612, 501, 95),
  new THREE.Vector3(636, 510, 101),
  new THREE.Vector3(658, 519, 103),
  new THREE.Vector3(677, 530, 106),
  new THREE.Vector3(692, 536, 107),
];
const PICKUP = { x: 698, z: 107, top: 559.9, body: 545, boot: 536 };

/** A flat band w wide round a bundle: an oval a × b across `d`, its long side along `n`. */
function band(c: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, a: number, b: number, w: number): THREE.BufferGeometry {
  const y = d.clone().normalize();
  const x = n.clone().addScaledVector(y, -n.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  const ring = new THREE.CylinderGeometry(1, 1, w, 24, 1, true);
  const inner = new THREE.CylinderGeometry(1, 1, w, 24, 1, true);
  inner.scale(1 - 0.9 / a, 1, 1 - 0.9 / b);
  inner.index!.array.reverse();
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(c);
  const caps = [-1, 1].map((e) => new THREE.RingGeometry(0.75, 1, 24).rotateX(e * -Math.PI / 2).translate(0, (e * w) / 2, 0).scale(a, 1, b));
  return mergeAll([ring.scale(a, 1, b), inner.scale(a, 1, b), ...caps]).applyMatrix4(m);
}

/** The two wires from the connector to the crank sensor, their ties, and the sensor. */
function crankWires(): { wires: THREE.BufferGeometry[]; ties: THREE.BufferGeometry[]; sensor: THREE.BufferGeometry[]; boot: THREE.BufferGeometry[] } {
  const up = new THREE.Vector3(0, 1, 0);
  const spine = new THREE.CatmullRomCurve3(LOOM, false, 'centripetal');
  const side = (u: number): THREE.Vector3 => new THREE.Vector3().crossVectors(spine.getTangentAt(u), up).normalize();
  const gap = (WIRE_A.r + WIRE_B.r) / 2 + 0.3;
  const wires: THREE.BufferGeometry[] = [];
  const P = new THREE.Vector3(PICKUP.x, PICKUP.boot, PICKUP.z);
  ([WIRE_A, WIRE_B] as const).forEach((w, i) => {
    const e = i === 0 ? 1 : -1;
    const along = LOOM.map((p, k) => p.clone().addScaledVector(side(k / (LOOM.length - 1)), e * gap));
    const pts = [w.end.clone(), w.end.clone().addScaledVector(w.dir, -9), ...along, P.clone().add(new THREE.Vector3(e * 2, -2, 0)), P.clone().add(new THREE.Vector3(e * 1.6, 3, 0))];
    wires.push(hoseAlong(pts, w.r, [false, false]).tube);
  });
  const ties = [0.3, 0.68].map((u) => band(spine.getPointAt(u), spine.getTangentAt(u), side(u), gap + WIRE_B.r + 0.9, WIRE_B.r + 0.9, 3));
  const sensor = [
    between(7, new THREE.Vector3(PICKUP.x, PICKUP.body, PICKUP.z), new THREE.Vector3(PICKUP.x, PICKUP.top - 3, PICKUP.z), 24),
    between(10, new THREE.Vector3(PICKUP.x, PICKUP.top - 3, PICKUP.z), new THREE.Vector3(PICKUP.x, PICKUP.top, PICKUP.z), 24),
  ];
  const boot = [between(5.2, new THREE.Vector3(PICKUP.x, PICKUP.boot, PICKUP.z), new THREE.Vector3(PICKUP.x, PICKUP.body + 1, PICKUP.z), 20)];
  return { wires, ties, sensor, boot };
}

/**
 * The sensor: on the back of the crankcase, its plug pointing back. Its flange sits on the case's face, which
 * here leans back a little as it rises (a plane fitted to the model's face round the sensor: x = 611.98 −
 * 0.14 (y − 462) − 0.0195 (z + 15.5)); the flange's back stands 0.97 mm off that plane, which clears the
 * face's facets by 0.1 mm. Its shank goes into the vertical channel in the face, short of the channel's floor.
 */
const FACE = new THREE.Vector3(1, 0.14, 0.0195).normalize();
const SEAT = new THREE.Vector3(611.98 - 0.97, 462, -15.5);
/** Out of the case, along the sensor's axis. */
const OUT = FACE.clone().negate();
/** The middle of the sensor's flange (mm). */
export const GEAR_SENSOR = SEAT.clone().addScaledVector(OUT, 2);

/** A box w × h × l centred at c, its length along `dir` and its height as near `up` as that allows. */
function boxAlong(w: number, h: number, l: number, c: THREE.Vector3, dir: THREE.Vector3, up = new THREE.Vector3(0, 1, 0)): THREE.BufferGeometry {
  const z = dir.clone().normalize();
  const x = new THREE.Vector3().crossVectors(up, z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(c);
  return new THREE.BoxGeometry(w, h, l).applyMatrix4(m);
}

export function gearSensorHarness(k: MaterialKit): THREE.Group {
  const d = WIRE_A.dir.clone().add(WIRE_B.dir).normalize();
  const H = new THREE.Vector3(554.5, 476.5, 32);
  const housing = [boxAlong(13, 11, 16, H, d), boxAlong(14.5, 12.5, 3, H.clone().addScaledVector(d, 5), d)];
  const latch = [boxAlong(4, 2, 9, H.clone().addScaledVector(d, -1).add(new THREE.Vector3(0, 6.2, 0)), d)];
  const F = H.clone().addScaledVector(d, 8);
  const X = OUT;
  const at = (dx: number): THREE.Vector3 => GEAR_SENSOR.clone().addScaledVector(X, dx);
  // Across the flange (nearly along the bike's z).
  const W = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), X).normalize();
  const cable = hoseAlong(
    [
      F.clone().addScaledVector(d, -2),
      F.clone().addScaledVector(d, 7),
      new THREE.Vector3(553, 466, 4),
      new THREE.Vector3(566, 462, -11),
      at(26).add(new THREE.Vector3(-4, 0, -1)),
      at(17),
    ],
    3.4,
    [false, false],
  );
  const boot = [between(4.6, F.clone().addScaledVector(d, -1), F.clone().addScaledVector(d, 6), 16)];
  // The sensor: a shank into the channel in the case, a flange bolted to the face, the body and its plug.
  const shank = [between(4, at(-6.5), at(0), 20)];
  const flange = [boxAlong(32, 12, 4, at(0), X)];
  const bolts = [-12, 12].map((dz) => hexAt(3.5, 3, at(1.5).addScaledVector(W, dz), X));
  const body = [between(7, at(0), at(10), 24)];
  const plug = [between(6.2, at(10), at(18), 20), boxAlong(7, 3, 6, at(14).add(new THREE.Vector3(0, 6.5, 0)), X)];

  const g = new THREE.Group();
  g.name = 'gear-sensor';
  const add = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): void => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `gear-sensor:${name}`;
    g.add(m);
  };
  const crank = crankWires();
  add('housing', [...housing, ...latch, ...body, ...crank.sensor], anodised(k, '#202226'));
  add('metal', [...shank, ...flange, ...bolts], anodised(k, '#3a3d42'));
  add('cable', [cable.tube, ...boot, ...plug, ...crank.wires, ...crank.boot], rubber(k));
  add('ties', crank.ties, plastic(k));
  g.scale.setScalar(S);
  return g;
}
