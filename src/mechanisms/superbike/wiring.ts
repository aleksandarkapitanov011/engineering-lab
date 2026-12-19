/**
 * Wiring the model leaves loose behind the engine: two wires from the front end side by side in mid-air. They
 * go into one two-way connector, and on from it one cable to the gear position sensor screwed into the back of
 * the crankcase. All in mm, on the frame.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised, rubber } from './look';
import { S } from './params';
import { between, hexAt, hoseAlong, mergeAll } from './rearBrake';

/** The two wires' ends: where each stops (inside its rounded tip), the way it heads, its radius. */
const WIRE_A = { end: new THREE.Vector3(556.6, 476.3, 41.5), dir: new THREE.Vector3(-0.49, -0.28, -0.82), r: 2.6 };
const WIRE_B = { end: new THREE.Vector3(556.4, 479.5, 34.5), dir: new THREE.Vector3(-0.23, -0.34, -0.91), r: 3.6 };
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
  add('housing', [...housing, ...latch, ...body], anodised(k, '#202226'));
  add('metal', [...shank, ...flange, ...bolts], anodised(k, '#3a3d42'));
  add('cable', [cable.tube, ...boot, ...plug], rubber(k));
  g.scale.setScalar(S);
  return g;
}
