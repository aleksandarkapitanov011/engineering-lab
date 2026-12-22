/**
 * The gear lever on the left rearset and its linkage: the model's lever is taken out to turn on its pivot; an arm
 * on its hub, a rod with a rod end at each end, and an arm on the shift shaft where it comes out through the
 * sprocket cover. Pressing the toe down pushes the rod forward and turns the shaft (all in mm).
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { aluminium, anodised, plastic, rubber } from './look';
import { S } from './params';
import { between, hexAt, hoseAlong, mergeAll, takeOut } from './rearBrake';
import { xLathe } from './clipOn';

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

/**
 * The quickshifter: a load cell screwed into the rod (from x0 to x1 along it, mm from the lever's pin), its
 * plug on the inboard side. Its lead runs back beside the rod (inboard, held by two ties), leaves it at LEAD_OFF
 * and hangs free to a connector on the rearset hanger's face; the harness goes on from there round the
 * hanger's lower edge, behind it.
 */
const QS = { x0: 92, x1: 128, r: 9, plug: 100 };
const LEAD_Z = ROD_Z + 5.7;
const LEAD_OFF = 26;
const LEAD_R = 2.3;
/** The connector on the hanger (its back 0.3 mm off the face's most outboard point under it). */
const PLUG = { c: new THREE.Vector3(515, 399, -183.5), l: 14, h: 9, w: 8 };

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

/** A cable tie round the rod and the lead beside it, at c on the rod: a flat band, 2.5 mm wide. */
function tie(c: THREE.Vector3): THREE.BufferGeometry {
  const stadium = (r0: number, r1: number): THREE.Path => {
    const p = new THREE.Path();
    p.absarc(0, 0, r0, Math.PI / 2, (3 * Math.PI) / 2, false);
    p.absarc(LEAD_Z - ROD_Z, 0, r1, -Math.PI / 2, Math.PI / 2, false);
    p.closePath();
    return p;
  };
  const shape = new THREE.Shape(stadium(4.2, 3.3).getPoints(12));
  shape.holes.push(stadium(3.2, 2.3));
  // (shape x = along z from the rod's axis, shape y = up; turned so the extrusion runs back along the rod)
  return new THREE.ExtrudeGeometry(shape, { depth: 2.5, bevelEnabled: false, curveSegments: 12 })
    .rotateY(-Math.PI / 2)
    .translate(c.x + 1.25, c.y, c.z);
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
  const at = (u: number, v = 0, z = ROD_Z): THREE.Vector3 => new THREE.Vector3(u, v, z);
  // The quickshifter splits the rod: two rods, a lock nut each side of the load cell, its plug and lead.
  const cell = xLathe([[0, QS.x0], [QS.r - 1.5, QS.x0], [QS.r, QS.x0 + 1.5], [QS.r, QS.x1 - 1.5], [QS.r - 1.5, QS.x1], [0, QS.x1]], 28).translate(0, 0, ROD_Z);
  const band = xLathe([[0, 106], [QS.r + 0.3, 106], [QS.r + 0.3, 114], [0, 114]], 28).translate(0, 0, ROD_Z);
  const lead = hoseAlong([at(QS.plug - 9, 0, ROD_Z + 16), at(84, 0, ROD_Z + 14), at(74, 0, LEAD_Z), at(40, 0, LEAD_Z), at(LEAD_OFF, 0, LEAD_Z)], LEAD_R, [false, false]);
  const ties = [66, 40].map((u) => tie(at(u)));
  rod.add(
    meshOf('shift-rod:ends', [...rodEnd(at(0), x), ...rodEnd(at(ROD_LEN), x.clone().negate())], k.chrome()),
    meshOf('shift-rod:rod', [between(3.2, at(16), at(QS.x0 - 4), 14), between(3.2, at(QS.x1 + 4), at(ROD_LEN - 16), 14), ...ties], black),
    meshOf('shift-rod:nuts', [hexAt(5.2, 4, at(QS.x0 - 2), x), hexAt(5.2, 4, at(QS.x1 + 2), x)], k.darkSteel()),
    meshOf('quickshifter:cell', [cell, between(4.5, at(QS.plug, 0, ROD_Z + QS.r - 0.5), at(QS.plug, 0, ROD_Z + 12.5), 16)], aluminium(k)),
    meshOf('quickshifter:plug', [band, between(5.6, at(QS.plug, 0, ROD_Z + 12.5), at(QS.plug, 0, ROD_Z + 19.5), 18), between(4.6, at(QS.plug, 0, ROD_Z + 16), at(QS.plug - 9.5, 0, ROD_Z + 16), 16)], plastic(k)),
    meshOf('quickshifter:lead', [lead.tube], rubber(k)),
  );
  // The connector on the hanger and the harness on from it, round the hanger's lower edge (rearsets frame).
  const { c, l, h, w } = PLUG;
  const harness = hoseAlong([c.clone().add(new THREE.Vector3(l / 2 - 1, 0, 0)), new THREE.Vector3(528, 393, -182.5), new THREE.Vector3(531.5, 384.5, -174), new THREE.Vector3(530, 390, -160)], LEAD_R, [false, false]);
  const fixed = [
    meshOf('quickshifter:connector', [new THREE.BoxGeometry(l, h, w).translate(c.x, c.y, c.z), new THREE.BoxGeometry(3, h + 1.5, w + 1.5).translate(c.x - 1, c.y, c.z)], plastic(k)),
    meshOf('quickshifter:harness', [harness.tube, between(LEAD_R + 0.8, new THREE.Vector3(530, 388, -161.5), new THREE.Vector3(530, 390.5, -159), 12)], rubber(k)),
  ];
  const free = new THREE.Mesh(new THREE.BufferGeometry(), rubber(k));
  free.name = 'quickshifter:free-lead';
  free.userData.solo = true; // bends with the lever
  part.add(shaft, seal, rod, ...fixed, free);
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
  // The quickshifter's lead hangs free from where it leaves the rod to the connector on the hanger.
  const free = part.getObjectByName('quickshifter:free-lead') as THREE.Mesh | undefined;
  if (free) {
    const t = rod.rotation.z;
    const u = new THREE.Vector3(Math.cos(t), Math.sin(t), 0);
    const off = new THREE.Vector3(p.x, p.y, LEAD_Z).addScaledVector(u, LEAD_OFF);
    const end = PLUG.c.clone().add(new THREE.Vector3(-PLUG.l / 2 + 1, 0, 0));
    const lead = hoseAlong([off.clone().addScaledVector(u, 1), off, off.clone().addScaledVector(u, -6).add(new THREE.Vector3(0, -3, 6)), end.clone().add(new THREE.Vector3(-7, 1, -1)), end], LEAD_R, [false, false]);
    free.geometry.dispose();
    free.geometry = lead.tube.scale(S, S, S);
  }
}
