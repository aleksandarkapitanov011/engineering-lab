/**
 * The front headers' flange: where the two pipes go into their ports in the front head, a stainless twin-port
 * flange plate lies on the head's face, held by three studs and flanged nuts, so the pipes are seen bolted to the
 * engine instead of vanishing into it. (The rear headers go into the rear head behind the frame, under a V-band
 * clamp.)
 *
 * Built in mm in the bike's frame, shown at the scale S, as part of the exhaust. Measured on the model: the
 * front head's exhaust face lies square to n = (0.669, −0.743, 0) (the front bank's outward side), at
 * n·p = 313 mm round the ports, give or take 4 mm; the pipes cross n·p = 320 at A and B below.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { flangeHex, place } from './fasteners';
import { between, mergeAll } from './rearBrake';
import { S } from './params';

const N = new THREE.Vector3(0.669, -0.743, 0).normalize();
/** Up the face (square to n, in the bike's middle plane), and across it. */
const E2 = new THREE.Vector3(0.743, 0.669, 0).normalize();
const E1 = new THREE.Vector3(0, 0, 1);
/** Where the pipes cross n·p = 320 (mm): A on the right, B on the left. */
const A = new THREE.Vector3(1041.3, 506.9, 24.9);
const B_Z = -43.2;
/**
 * One plate for both ports, as a twin-port flange: its back off the face's mean plane (the face stands up to
 * 4 mm proud within it; below it the cylinder block's deck flange stands 9 mm proud, so the plate keeps above
 * that), its thickness, how far up the face its middle line is from the pipes' centres, the round over each
 * pipe, the ears, and three studs: one at each end and one between the pipes.
 */
const PLATE = { back: 4.6, t: 7, up: 6, r: 20, ear: 9, studs: [B_Z - 30, (A.z + B_Z) / 2, A.z + 30] };

/** The plate's outline, in (−z, up the face) from A's centre: the hull of the rounds and the ears. */
function outline(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const ring = (z: number, r: number): void => {
    for (let i = 0; i < 48; i++) pts.push(new THREE.Vector2(-(z - A.z) + r * Math.cos((i / 48) * 2 * Math.PI), PLATE.up + r * Math.sin((i / 48) * 2 * Math.PI)));
  };
  ring(A.z, PLATE.r);
  ring(B_Z, PLATE.r);
  ring(PLATE.studs[0], PLATE.ear);
  ring(PLATE.studs[2], PLATE.ear);
  // Convex hull (monotone chain), anticlockwise.
  pts.sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (list: THREE.Vector2[]): THREE.Vector2[] => {
    const h: THREE.Vector2[] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half([...pts].reverse())];
}

export function portFlanges(k: MaterialKit): THREE.Group {
  const plates: THREE.BufferGeometry[] = [];
  const nuts: THREE.BufferGeometry[] = [];
  const shape = new THREE.Shape(outline());
  // Shape x → across (−E1: the outline is symmetric), y → up the face (E2), depth → out along n: right-handed.
  const frame = new THREE.Matrix4().makeBasis(E1.clone().negate(), E2, N);
  const base = A.clone().addScaledVector(N, -(320 - 313 - PLATE.back)); // the plate's back, at A's centre
  plates.push(
    new THREE.ExtrudeGeometry(shape, { depth: PLATE.t - 1.2, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelSegments: 2, curveSegments: 12 })
      .translate(0, 0, 0.6)
      .applyMatrix4(frame)
      .translate(base.x, base.y, base.z),
  );
  const top = base.clone().addScaledVector(N, PLATE.t).addScaledVector(E2, PLATE.up);
  for (const z of PLATE.studs) {
    const at = top.clone().setZ(z);
    nuts.push(place(flangeHex(8, 5), at.clone(), N));
    nuts.push(between(3.4, at.clone().addScaledVector(N, 4), at.clone().addScaledVector(N, 9), 14)); // the stud's end
  }
  const g = new THREE.Group();
  g.name = 'port-flanges';
  const plate = new THREE.Mesh(mergeAll(plates), k.steel());
  plate.name = 'port-flanges';
  const nut = new THREE.Mesh(mergeAll(nuts), k.darkSteel());
  nut.name = 'port-flanges:nuts';
  g.add(plate, nut);
  g.scale.setScalar(S);
  return g;
}
