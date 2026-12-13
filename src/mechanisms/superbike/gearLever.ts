/**
 * The gear lever on the left rearset and its linkage: the model's lever is taken out to turn on its pivot; an arm
 * on its hub, a rod with a rod end at each end, and an arm on the shift shaft where it comes out through the
 * sprocket cover. Pressing the toe down pushes the rod forward and turns the shaft (all in mm).
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { anodised } from './look';
import { S } from './params';
import { between, hexAt, mergeAll, takeOut } from './rearBrake';

/** The lever's pivot (the same as the brake pedal's, on the other side). */
export const LEVER_PIVOT = new THREE.Vector2(476, 388);
const LEVER_BOX = { x: [440, 560], y: [325, 410], z: [-215, -160] };
/** The shift shaft's axis, through the sprocket cover. */
export const SHIFT_SHAFT = new THREE.Vector2(645, 482);
/** Both arms are this long, pointing up; the linkage lies in this plane. */
const ARM = 26;
const ARM_Z = -210;
const ROD_Z = -218;
/** The lever's travel each way at a gear change (rad). */
export const LEVER_TRAVEL = 0.2;

const ROD_LEN = new THREE.Vector2(LEVER_PIVOT.x, LEVER_PIVOT.y + ARM).distanceTo(new THREE.Vector2(SHIFT_SHAFT.x, SHIFT_SHAFT.y + ARM));

/** End of an arm of length ARM, pointing up at rest, turned by a (rad) about c. */
function armEnd(c: THREE.Vector2, a: number): THREE.Vector2 {
  return new THREE.Vector2(c.x - ARM * Math.sin(a), c.y + ARM * Math.cos(a));
}

/** The shift arm's angle when the lever is at `lever` (rad): the rod keeps its length. */
export function shiftArmAngle(lever: number): number {
  const a = armEnd(LEVER_PIVOT, lever);
  const gap = (s: number): number => armEnd(SHIFT_SHAFT, s).distanceTo(a) - ROD_LEN;
  // Turning the shift arm back (s > 0) brings its pin nearer the lever: bisect for where the gap closes.
  let lo = -0.8;
  let hi = 0.8;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function arm(c: THREE.Vector3, len: number, z: number): THREE.BufferGeometry[] {
  const end = c.clone().add(new THREE.Vector3(0, len, 0));
  return [
    new THREE.BoxGeometry(9, len, 5).translate(c.x, c.y + len / 2, z),
    between(8, new THREE.Vector3(c.x, c.y, z - 3), new THREE.Vector3(c.x, c.y, z + 3), 20),
    between(5.5, new THREE.Vector3(end.x, end.y, z - 2.5), new THREE.Vector3(end.x, end.y, z + 2.5), 16),
  ];
}

/** A rod end: a ball joint's eye on the pin, its body turned along the rod (u). */
function rodEnd(c: THREE.Vector3, u: THREE.Vector3): THREE.BufferGeometry[] {
  return [
    between(6, new THREE.Vector3(c.x, c.y, c.z - 3.5), new THREE.Vector3(c.x, c.y, c.z + 3.5), 20),
    between(4, c.clone().addScaledVector(u, 4), c.clone().addScaledVector(u, 14), 14),
    hexAt(4.6, 4, c.clone().addScaledVector(u, 16.5), u),
  ];
}

const meshOf = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
  const m = new THREE.Mesh(mergeAll(list).scale(S, S, S), mat);
  m.name = name;
  return m;
};

/** Takes the lever out of the left rearset and adds the linkage to the part. */
export function splitGearLever(part: THREE.Object3D, k: MaterialKit): void {
  const black = anodised(k, '#17181b');
  const lever = takeOut(part, LEVER_BOX, LEVER_PIVOT, 'gear-lever');
  // The lever's own arm, up from its hub, and the pin through it (in the lever's frame).
  const o = new THREE.Vector3(0, 0, 0);
  const pin = (z0: number, z1: number, c: THREE.Vector3): THREE.BufferGeometry => between(2.6, new THREE.Vector3(c.x, c.y, z0), new THREE.Vector3(c.x, c.y, z1), 12);
  lever.add(meshOf('gear-lever:arm', arm(o, ARM, ARM_Z), black), meshOf('gear-lever:pin', [pin(ARM_Z + 4, ROD_Z - 6, new THREE.Vector3(0, ARM, 0))], k.chrome()));
  // The shift shaft out through the cover, with its seal, and the arm on its splines.
  const shaft = new THREE.Group();
  shaft.name = 'shift-arm';
  shaft.position.set(SHIFT_SHAFT.x * S, SHIFT_SHAFT.y * S, 0);
  shaft.add(
    meshOf('shift-arm:shaft', [between(6, new THREE.Vector3(0, 0, -150), new THREE.Vector3(0, 0, ARM_Z - 4), 20), hexAt(6.5, 4, new THREE.Vector3(0, 0, ARM_Z - 5), new THREE.Vector3(0, 0, -1))], k.chrome()),
    meshOf('shift-arm:arm', arm(o, ARM, ARM_Z), black),
    meshOf('shift-arm:pin', [pin(ARM_Z + 4, ROD_Z - 6, new THREE.Vector3(0, ARM, 0))], k.chrome()),
  );
  const seal = meshOf('shift-arm:seal', [between(11, new THREE.Vector3(SHIFT_SHAFT.x, SHIFT_SHAFT.y, -160), new THREE.Vector3(SHIFT_SHAFT.x, SHIFT_SHAFT.y, -169), 24)], black);
  // The rod: a group from the lever's pin, turned to point at the shift arm's pin.
  const rod = new THREE.Group();
  rod.name = 'shift-rod';
  const x = new THREE.Vector3(1, 0, 0);
  rod.add(
    meshOf('shift-rod:ends', [...rodEnd(new THREE.Vector3(0, 0, ROD_Z), x), ...rodEnd(new THREE.Vector3(ROD_LEN, 0, ROD_Z), x.clone().negate())], k.chrome()),
    meshOf('shift-rod:rod', [between(3.2, new THREE.Vector3(16, 0, ROD_Z), new THREE.Vector3(ROD_LEN - 16, 0, ROD_Z), 14)], black),
  );
  part.add(shaft, seal, rod);
  setGearLever(part, 0);
}

/** Lever turned by a (rad; less than 0 = toe down), the rod and the shift arm with it. */
export function setGearLever(part: THREE.Object3D | undefined, a: number): void {
  if (!part) return;
  const lever = part.getObjectByName('gear-lever');
  const shaft = part.getObjectByName('shift-arm');
  const rod = part.getObjectByName('shift-rod');
  if (!lever || !shaft || !rod) return;
  const s = shiftArmAngle(a);
  lever.rotation.z = a;
  shaft.rotation.z = s;
  const p = armEnd(LEVER_PIVOT, a);
  const q = armEnd(SHIFT_SHAFT, s);
  rod.position.set(p.x * S, p.y * S, 0);
  rod.rotation.z = Math.atan2(q.y - p.y, q.x - p.x);
}
