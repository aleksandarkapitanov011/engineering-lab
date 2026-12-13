/**
 * Motions for the Model tab: the rear wheel riding over a bump. A hump of road runs under the rear tyre; the
 * wheel follows it, so the swingarm (with the wheel, the sprocket, the chain, the caliper and the guards) swings
 * about its spindle and the shock is pushed in through the linkage; past the hump the damper lets the wheel back
 * down with a small, quickly dying rebound. The rest of the bike stays put, as if held level.
 */
import * as THREE from 'three';
import type { MotionDef } from '../../core/types';
import { FORK_OFFSET, FW, F_ROLL, RAKE_DEG, RW, R_ROLL, S, TRAIL } from './params';
import { PIVOT } from './swingarm';
import { linkRatio } from './physics';
import { setShockTravel } from './shock';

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

/** The hump: height and length (mm), and how far it runs under the bike in one go. */
const HUMP = { h: 48, len: 520, width: 380 };
const RUN = 1500;
/** Seconds: the hump crossing, then the wheel settling. */
const CROSS = 3.2;
const DURATION = 5.4;

const ARM_LEN = Math.hypot(RW.x - PIVOT.x, RW.y - PIVOT.y);
const ARM0 = Math.atan2(RW.y - PIVOT.y, RW.x - PIVOT.x);

/** Height of the hump (mm) at distance u from its middle. */
const humpAt = (u: number): number => (Math.abs(u) < HUMP.len / 2 ? (HUMP.h * (1 + Math.cos((2 * Math.PI * u) / HUMP.len))) / 2 : 0);

/** Where the hump's middle is (mm, along x) at time t. */
const humpX = (t: number): number => RW.x + RUN / 2 - (RUN * Math.min(t, CROSS)) / CROSS - (t > CROSS ? 1e5 : 0);

/** Wheel travel (mm) at time t: on the hump, then a damped rebound once it has passed. */
export function wheelTravel(t: number): number {
  const u = RW.x - humpX(t);
  const onHump = humpAt(u);
  // Time since the wheel left the hump (its back edge passed the axle).
  const tLeave = (CROSS * (RUN / 2 + HUMP.len / 2)) / RUN;
  if (t < tLeave) return onHump;
  const s = t - tLeave;
  return -0.16 * HUMP.h * Math.exp(-5 * s) * Math.sin(2 * Math.PI * 2.2 * s);
}

/** Shock travel (mm) for a wheel travel (mm), through the rising-rate linkage. */
export const shockTravel = (w: number): number => w / linkRatio(Math.max(0, w));

function humpMesh(): THREE.Mesh {
  const shape = new THREE.Shape();
  const n = 32;
  shape.moveTo(-HUMP.len / 2, 0);
  for (let i = 0; i <= n; i++) {
    const u = -HUMP.len / 2 + (i / n) * HUMP.len;
    shape.lineTo(u, humpAt(u));
  }
  shape.lineTo(HUMP.len / 2, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: HUMP.width, bevelEnabled: false }).translate(0, 0, -HUMP.width / 2);
  geo.scale(S, S, S);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8d877d', roughness: 0.95, metalness: 0 }));
  m.name = 'road-hump';
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ steering */

const RAKE = THREE.MathUtils.degToRad(RAKE_DEG);
/** The steering axis (mm): up and back at the rake, FORK_OFFSET behind the front axle. */
const STEER_DIR = new THREE.Vector3(-Math.sin(RAKE), Math.cos(RAKE), 0);
const STEER_AT = new THREE.Vector3(FW.x, FW.y, 0).addScaledVector(new THREE.Vector3(Math.cos(RAKE), Math.sin(RAKE), 0), -FORK_OFFSET);
/** Lock to lock, and one full swing (s). */
const LOCK = THREE.MathUtils.degToRad(22);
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

export const motions: MotionDef[] = [
  {
    id: 'bump',
    label: L('Неравност', 'Bump'),
    caption: L('Колелото минава през неравност: махалото се люлее около оста си, амортисьорът се свива', 'The wheel rides over a bump: the swingarm swings about its spindle and the shock is pushed in'),
    duration: DURATION,
    rigs: [
      { id: 'arm', parts: ['swingarm', 'brakeR', 'sprocketCover', 'chainGuard', 'chainFin'], bodies: ['wheelR'] },
      { id: 'road', parts: [] },
    ],
    pose(t, rig, part) {
      const w = t === 0 ? 0 : wheelTravel(t);
      // Swingarm: about the spindle, so the axle rises by w.
      const arm = rig('arm');
      if (arm) {
        const dy = (RW.y + w - PIVOT.y) / ARM_LEN;
        const ang = Math.atan2(dy, -Math.sqrt(Math.max(0, 1 - dy * dy)));
        const d = ang - ARM0;
        const px = PIVOT.x * S;
        const py = PIVOT.y * S;
        arm.rotation.z = d;
        arm.position.set(px - (px * Math.cos(d) - py * Math.sin(d)), py - (px * Math.sin(d) + py * Math.cos(d)), 0);
      }
      const shock = part('shock');
      if (shock) setShockTravel(shock, shockTravel(w));
      // The bars ride on the rear wheel's body (for the dash): keep them with the frame.
      const bars = part('bars');
      if (bars && arm?.parent) holdInRoot(bars, arm.parent);
      // The hump, under the tyre, running back.
      const road = rig('road');
      if (road) {
        let hump = road.getObjectByName('road-hump');
        if (!hump) {
          road.add((hump = humpMesh()));
          // On the road under the tyre: the lowest point of the wheel, in the mechanism's frame.
          const wheel = part('wheelR');
          const y = wheel && road.parent ? road.parent.worldToLocal(new THREE.Vector3(0, new THREE.Box3().setFromObject(wheel, true).min.y, 0)).y : (RW.y - R_ROLL) * S;
          hump.userData.y = y;
        }
        hump.visible = t > 0 && t < CROSS;
        hump.position.set(humpX(t) * S, hump.userData.y as number, 0);
      }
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
