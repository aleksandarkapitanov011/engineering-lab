/**
 * The steering damper: a small hydraulic damper lying across behind the top clamp. Its body hangs on a rose
 * joint on a bracket from the frame (left); its rod's rose joint is bolted to a tab on the steering head's
 * housing, which turns with the bars. Turning the bars pushes the rod in or pulls it out; the oil forced through
 * the valving slows the fast flicks of the bars (a tank-slapper) and leaves slow steering free. The red wheel
 * sets the damping.
 *
 * Built in the bike's frame (mm) inside the bars (cockpit.ts); motion.ts holds the bracket on the frame as the
 * bars turn and `poseDamper` swings the body and the rod after them.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { aluminium, anodised } from './look';
import { hexNut, place, socketCap } from './fasteners';
import { knurled, xLathe, yLathe } from './clipOn';
import { mergeAll } from './rearBrake';

/** The rose joints' centres: the body's on the frame bracket, the rod's on the steering head housing (bike frame). */
const B = new THREE.Vector3(1101, 942, -68);
const R = new THREE.Vector3(1085, 942, 20);
/** The joints' housings stand ±4 mm about the centres (their bolts upright). */
const EYE = 4;

/**
 * The frame's top under the bracket's foot (x 1094–1104.5, z −74…−65, step 3.5 / 3) and the housing's top
 * under the tab (x 1077–1093, z 12–28, step 4), as measured on the model (mm).
 */
const FRAME = { x0: 1094, dx: 3.5, z0: -74, dz: 3, h: [[823.6, 823.1, 819.0, 791.8], [828.0, 827.8, 826.0, 820.9], [832.7, 831.4, 829.6, 827.9], [835.1, 835.1, 833.4, 831.5]] };
const HOUSING = {
  x0: 1077,
  dx: 4,
  z0: 12,
  dz: 4,
  h: [
    [923.5, 923.8, 925.1, 926.1, 926.5],
    [920.5, 922.3, 923.5, 924.3, 924.6],
    [918.6, 920.3, 921.4, 922.1, 923.6],
    [914.7, 917.2, 919.1, 919.7, 921.1],
    [914.7, 915.7, 915.5, 917.3, 918.7],
  ],
};

/** Bilinear in a grid of heights h[iz][ix]. */
function heightAt(g: typeof FRAME, x: number, z: number): number {
  const fx = Math.min(g.h[0].length - 1.001, Math.max(0, (x - g.x0) / g.dx));
  const fz = Math.min(g.h.length - 1.001, Math.max(0, (z - g.z0) / g.dz));
  const [i, j] = [Math.floor(fx), Math.floor(fz)];
  const [u, v] = [fx - i, fz - j];
  const a = g.h[j][i] * (1 - u) + g.h[j][i + 1] * u;
  const b = g.h[j + 1][i] * (1 - u) + g.h[j + 1][i + 1] * u;
  return a * (1 - v) + b * v;
}

/**
 * A block on a measured surface: its foot follows the heights (+ lift) over x0…x1 × z0…z1, its top is flat at
 * `top`, its sides straight up.
 */
function seated(g: typeof FRAME, x0: number, x1: number, z0: number, z1: number, top: number, lift: number, n = 6): THREE.BufferGeometry {
  const P = (i: number, j: number, up: boolean): number[] => {
    const x = x0 + ((x1 - x0) * i) / n;
    const z = z0 + ((z1 - z0) * j) / n;
    return [x, up ? top : heightAt(g, x, z) + lift, z];
  };
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]): void => {
    pos.push(...a, ...b, ...c);
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      tri(P(i, j, false), P(i + 1, j, false), P(i + 1, j + 1, false));
      tri(P(i, j, false), P(i + 1, j + 1, false), P(i, j + 1, false));
      tri(P(i, j, true), P(i + 1, j + 1, true), P(i + 1, j, true));
      tri(P(i, j, true), P(i, j + 1, true), P(i + 1, j + 1, true));
    }
  }
  for (let k = 0; k < n; k++) {
    // z = z0 (out −z), z = z1 (out +z), x = x0 (out −x), x = x1 (out +x)
    tri(P(k, 0, false), P(k, 0, true), P(k + 1, 0, true));
    tri(P(k, 0, false), P(k + 1, 0, true), P(k + 1, 0, false));
    tri(P(k, n, false), P(k + 1, n, true), P(k, n, true));
    tri(P(k, n, false), P(k + 1, n, false), P(k + 1, n, true));
    tri(P(0, k, false), P(0, k + 1, false), P(0, k + 1, true));
    tri(P(0, k, false), P(0, k + 1, true), P(0, k, true));
    tri(P(n, k, false), P(n, k + 1, true), P(n, k + 1, false));
    tri(P(n, k, false), P(n, k, true), P(n, k + 1, true));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A rose joint at the origin, its bolt upright: the housing, the ball, the bolt's head on top. */
function roseJoint(alu: THREE.BufferGeometry[], steel: THREE.BufferGeometry[]): void {
  alu.push(yLathe([[5.8, -EYE], [8.5, -EYE], [9, -EYE + 0.5], [9, EYE - 0.5], [8.5, EYE], [5.8, EYE]], 28));
  steel.push(new THREE.SphereGeometry(6.4, 20, 12).scale(1, 0.72, 1), place(socketCap(6), new THREE.Vector3(0, EYE, 0), new THREE.Vector3(0, 1, 0)));
}

/** The span between the joints at rest (mm). */
export const DAMPER_SPAN = R.clone().sub(B).length();

export function steeringDamper(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'steering-damper';
  const alu = aluminium(k);
  const black = anodised(k, '#1e1f22');
  const red = anodised(k, '#c4141a');
  const mesh = (list: THREE.BufferGeometry[], mat: THREE.Material, name: string): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = `damper:${name}`;
    return m;
  };
  // The frame bracket: a foot seated on the frame's top, a post up past the tank's front, a pad under the joint.
  const mount = new THREE.Group();
  mount.name = 'damper-mount';
  // (clear of the steep edge of the frame's top at its front left corner)
  const foot = seated(FRAME, B.x - 3.5, B.x + 1.5, B.z - 1.5, B.z + 3.5, 846, 1.2);
  const post = [foot, new THREE.BoxGeometry(5, B.y - EYE - 6 - 845, 4).translate(B.x - 1, (845 + B.y - EYE - 6) / 2, B.z + 1)];
  const pad = yLathe([[0, B.y - EYE - 7], [8, B.y - EYE - 7], [9, B.y - EYE - 6], [9, B.y - EYE - 0.6], [8.5, B.y - EYE], [0, B.y - EYE]], 28).translate(B.x, 0, B.z);
  mount.add(mesh([...post, pad], alu, 'bracket'));
  // The tab on the steering head's housing (turns with the bars).
  const tab = new THREE.Group();
  tab.name = 'damper-tab';
  tab.add(mesh([seated(HOUSING, R.x - 6, R.x + 6, R.z - 6, R.z + 6, R.y - EYE, 0.6)], alu, 'tab'));
  // The body, built along +x from its joint: shank, end cap, the anodised body, the seal head, the red adjuster.
  const body = new THREE.Group();
  body.name = 'damper-body';
  const bAlu: THREE.BufferGeometry[] = [xLathe([[0, 7], [4.5, 7], [4.5, 14], [10.5, 16.5], [11.5, 18], [11.5, 19], [0, 19]], 28), xLathe([[0, 47], [11.5, 47], [11.5, 51], [10.5, 52], [6, 52], [6, 54], [0, 54]], 28)];
  const bSteel: THREE.BufferGeometry[] = [];
  roseJoint(bAlu, bSteel);
  body.add(
    mesh(bAlu, alu, 'ends'),
    mesh(bSteel, k.darkSteel(), 'joint'),
    mesh([xLathe([[0, 18.5], [11, 18.5], [11, 30], [10.4, 30.6], [10.4, 31.6], [11, 32.2], [11, 36], [10.4, 36.6], [10.4, 37.6], [11, 38.2], [11, 47.5], [0, 47.5]], 32)], black, 'body'),
    mesh([knurled(6.5, 5, 16).translate(26, 13, 0)], red, 'adjuster'),
  );
  // The rod, built along −x from its joint: the joint, its shank and lock nut, the chromed rod into the body.
  const rod = new THREE.Group();
  rod.name = 'damper-rod';
  const rAlu: THREE.BufferGeometry[] = [xLathe([[0, -14], [4.5, -14], [4.5, -7], [0, -7]], 20)];
  const rSteel: THREE.BufferGeometry[] = [hexNut(5.5, 4).rotateZ(Math.PI / 2).translate(-16, 0, 0)];
  roseJoint(rAlu, rSteel);
  rod.add(mesh(rAlu, alu, 'rod-end'), mesh(rSteel, k.darkSteel(), 'rod-joint'), mesh([xLathe([[0, -74], [4, -74], [4, -17.5], [0, -17.5]], 20)], k.chrome(), 'rod'));
  g.add(mount, tab, body, rod);
  place2(body, rod, B, R);
  return g;
}

/** Sets the body at b and the rod at r, both along b → r, upright as `up`. */
function place2(body: THREE.Object3D, rod: THREE.Object3D, b: THREE.Vector3, r: THREE.Vector3, up = new THREE.Vector3(0, 1, 0)): void {
  const x = r.clone().sub(b).normalize();
  const y = up.clone().addScaledVector(x, -up.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  body.position.copy(b);
  body.quaternion.setFromRotationMatrix(m);
  rod.position.copy(r);
  rod.quaternion.setFromRotationMatrix(m);
}

/**
 * After the bars have turned (and the bracket been held on the frame): the body swings on its joint towards
 * the rod's joint, and the rod follows its joint in or out of the body. Returns the span (mm).
 */
export function poseDamper(bars: THREE.Object3D): number {
  const g = bars.getObjectByName('steering-damper');
  const mount = g?.getObjectByName('damper-mount');
  const tab = g?.getObjectByName('damper-tab');
  const body = g?.getObjectByName('damper-body');
  const rod = g?.getObjectByName('damper-rod');
  if (!g || !mount || !tab || !body || !rod) return DAMPER_SPAN;
  g.updateWorldMatrix(true, true);
  const b = g.worldToLocal(mount.localToWorld(B.clone()));
  const r = g.worldToLocal(tab.localToWorld(R.clone()));
  place2(body, rod, b, r, new THREE.Vector3(0, 1, 0).applyQuaternion(mount.quaternion));
  return r.distanceTo(b);
}
