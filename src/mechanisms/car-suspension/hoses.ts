/** The brake hose and the sensor's cable between the knuckle and the body: they bend with the wheel. */
import * as THREE from 'three';
import { apply, turn, type Rigid, type V3 } from '../../core/engineering/wishbones';
import sizes from './sizes.json';

/** Both ends and the way a line leaves them (its length sets how far it bulges). */
const LINES = Object.values(sizes.lines) as unknown as { r: number; from: V3; out: V3; to: V3; into: V3 }[];
type Line = (typeof LINES)[number];
const N = 28;
const SIDES = 10;

/** Fills the positions and normals of a hose for the knuckle's pose (rest when none). */
function lay(line: Line, g: THREE.BufferGeometry, knuckle?: Rigid): void {
  const a = knuckle ? apply(knuckle, line.from) : line.from;
  const u = knuckle ? turn(knuckle, line.out) : line.out;
  const [p0, p1] = [new THREE.Vector3(...a), new THREE.Vector3(...line.to)];
  const [c0, c1] = [p0.clone().add(new THREE.Vector3(...u)), p1.clone().add(new THREE.Vector3(...line.into))];
  const curve = new THREE.CubicBezierCurve3(p0, c0, c1, p1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const n = new THREE.Vector3(0, 0, 1);
  const [p, t, b, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i <= N; i++) {
    curve.getPoint(i / N, p);
    curve.getTangent(i / N, t);
    n.addScaledVector(t, -n.dot(t)).normalize();
    b.crossVectors(t, n);
    for (let j = 0; j <= SIDES; j++) {
      const f = (2 * Math.PI * j) / SIDES;
      d.copy(n).multiplyScalar(Math.cos(f)).addScaledVector(b, Math.sin(f));
      const k = i * (SIDES + 1) + j;
      nor.setXYZ(k, d.x, d.y, d.z);
      pos.setXYZ(k, p.x + line.r * d.x, p.y + line.r * d.y, p.z + line.r * d.z);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  g.computeBoundingSphere();
}

export function flexible(m: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  group.name = 'flex';
  for (const line of LINES) {
    const g = new THREE.BufferGeometry();
    const n = (N + 1) * (SIDES + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * n), 3));
    const index: number[] = [];
    for (let i = 0; i < N; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = i * (SIDES + 1) + j;
        const b = a + SIDES + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    g.setIndex(index);
    g.userData.smooth = true;
    lay(line, g);
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}
/** Bends the hoses of a part made with `flexible` to the knuckle's pose. */
export function bendTo(part: THREE.Object3D, knuckle?: Rigid): void {
  part.getObjectByName('flex')?.children.forEach((c, i) => lay(LINES[i], (c as THREE.Mesh).geometry, knuckle));
}
