/**
 * Front fork: an upside-down (USD) telescopic fork, as on the real bike, in place of the model's plain gold
 * tubes. Each leg has a thick outer tube on top, held by the triple clamps, and a thinner hard-coated inner
 * tube below that slides up into it on bushes, behind an oil seal and a dust wiper; it ends in the foot that
 * clamps the axle and carries the radial caliper lugs. The thick tube up where the bending is largest, and
 * the light inner tube down with the wheel (less unsprung mass), is why sports bikes use them upside down.
 *
 * Built in the leg frame: origin on the front axle, Y up the steering axis (rake), X square to it forwards,
 * Z across the bike; `LEG` turns it into the bike's frame (mm) and the part shows it at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { FORK_OFFSET, FW, RAKE_DEG, S } from './params';
import { aluminium, anodised } from './look';

/**
 * Legs either side of the middle (on the holes of the model's top clamp: 112 mm out, 5 mm ahead of the
 * axle), the fork offset (legs ahead of the steering stem) and the tube sizes.
 */
export const LEG_Z = 112;
export const LEG_X = 5;
const OFFSET = FORK_OFFSET;
const R_OUTER = 27.5;
const R_INNER = 21.5;
/** Along the leg from the axle (mm): top of the foot, bottom of the outer tube, lower clamp, top. */
const FOOT_TOP = 62;
const OUTER_BOTTOM = 178;
const CLAMP = [392, 448];
const TOP = 662; // just under the top face of the top clamp: the cap sits in its hole

const rake = THREE.MathUtils.degToRad(RAKE_DEG);
const AXIS = new THREE.Vector3(-Math.sin(rake), Math.cos(rake), 0);
const FWD = new THREE.Vector3(Math.cos(rake), Math.sin(rake), 0);
/** Leg frame → bike frame (mm). */
export const LEG = new THREE.Matrix4().makeBasis(FWD, AXIS, new THREE.Vector3(0, 0, 1)).setPosition(FW.x, FW.y, 0);
/** A point given in the leg frame, in the bike's frame. */
export const legPoint = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(LEG);

/** A round section along Y from y0 to y1 at (x, z), radius r0 at the bottom and r1 at the top. */
const yCyl = (r0: number, r1: number, y0: number, y1: number, x: number, z: number, seg = 40): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r1, r0, y1 - y0, seg).translate(x, (y0 + y1) / 2, z);
const zCyl = (r: number, z0: number, z1: number, x: number, y: number, seg = 32): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const xCyl = (r: number, x0: number, x1: number, y: number, z: number, seg = 6): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);
/** A flat outline drawn in the X–Z plane (shape x → X, shape y → Z), thick along Y from y0 to y1. */
const plate = (shape: THREE.Shape, y0: number, y1: number, bevel = 2): THREE.BufferGeometry =>
  extrudeCentered(shape, y1 - y0, { bevel, curveSegments: 24 })
    .rotateX(Math.PI / 2)
    .translate(0, (y0 + y1) / 2, 0);

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
    return n;
  });
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.applyMatrix4(LEG);
  out.userData.smooth = true;
  return out;
}

/** Lower triple clamp: rings round both legs joined to the steering stem boss by a bridge. */
function lowerClamp(): THREE.BufferGeometry[] {
  const ring = R_OUTER + 9;
  // The bridge, drawn in the X–Z plane: from behind the stem to just ahead of the legs, leg to leg.
  const x0 = -OFFSET - 24;
  const x1 = LEG_X + 10;
  const r = 16;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, -LEG_Z);
  s.lineTo(x1 - r, -LEG_Z);
  s.quadraticCurveTo(x1, -LEG_Z, x1, -LEG_Z + r);
  s.lineTo(x1 - 8, 0); // a shallow vee at the front, between the legs
  s.lineTo(x1, LEG_Z - r);
  s.quadraticCurveTo(x1, LEG_Z, x1 - r, LEG_Z);
  s.lineTo(x0 + r, LEG_Z);
  s.quadraticCurveTo(x0, LEG_Z, x0, LEG_Z - r);
  s.lineTo(x0, -LEG_Z + r);
  s.quadraticCurveTo(x0, -LEG_Z, x0 + r, -LEG_Z);
  const body = plate(s, CLAMP[0] + 8, CLAMP[1] - 8);
  // The clamping rings stand a little taller than the bridge; the steering stem rises from the middle.
  const rings = [-1, 1].map((e) => yCyl(ring, ring, CLAMP[0], CLAMP[1], LEG_X, e * LEG_Z));
  const stem = yCyl(24, 24, CLAMP[0] - 6, CLAMP[1] + 30, -OFFSET, 0);
  return [body, ...rings, stem];
}

/** Clamp pinch bolts, axle pinch bolts and the adjusters on the caps and feet. */
function hardware(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z = e * LEG_Z;
    // Two pinch bolts across the split of each lower clamp ring.
    for (const y of [CLAMP[0] + 14, CLAMP[1] - 14]) out.push(xCyl(5.5, LEG_X + R_OUTER + 6, LEG_X + R_OUTER + 14, y, z + e * 14));
    // Axle pinch bolts on the outside of the foot.
    for (const y of [-12, 12]) out.push(xCyl(5, 18, 30, y, z + e * 14));
  }
  return out;
}

/**
 * Top caps, in the holes of the top clamp: a hex cap nut, the preload adjuster (a hex too, turned with a
 * spanner) and the slotted rebound screw in its middle.
 */
function caps(): { nut: THREE.BufferGeometry[]; adjuster: THREE.BufferGeometry[]; screw: THREE.BufferGeometry[] } {
  const nut: THREE.BufferGeometry[] = [];
  const adjuster: THREE.BufferGeometry[] = [];
  const screw: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z = e * LEG_Z;
    nut.push(yCyl(22.5, 22.5, TOP - 2, TOP + 9, LEG_X, z, 6), yCyl(21.5, 22.5, TOP + 9, TOP + 10.5, LEG_X, z, 6));
    adjuster.push(yCyl(12.5, 12.5, TOP + 10.5, TOP + 17, LEG_X, z, 6), yCyl(11.5, 12.5, TOP + 17, TOP + 18, LEG_X, z, 6));
    screw.push(yCyl(6, 6, TOP + 18, TOP + 21, LEG_X, z, 20));
  }
  return { nut, adjuster, screw };
}

/** The fork: both legs, the lower clamp and its hardware. (The top clamp is the model's own.) */
export function fork(k: MaterialKit): THREE.Group {
  const outer: THREE.BufferGeometry[] = [];
  const inner: THREE.BufferGeometry[] = [];
  const black: THREE.BufferGeometry[] = [...lowerClamp()];
  // What moves with the wheel when the fork is pushed in: the inner tubes and the feet.
  const feet: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z = e * LEG_Z;
    const x = LEG_X;
    // Outer tube with a slightly thicker, chamfered bottom where the bushes and the seal sit.
    outer.push(yCyl(R_OUTER + 2, R_OUTER + 2, OUTER_BOTTOM, OUTER_BOTTOM + 34, x, z));
    outer.push(yCyl(R_OUTER + 2, R_OUTER, OUTER_BOTTOM + 34, OUTER_BOTTOM + 40, x, z));
    outer.push(yCyl(R_OUTER, R_OUTER, OUTER_BOTTOM + 40, TOP, x, z));
    // Inner tube, from the foot up into the outer tube.
    inner.push(yCyl(R_INNER, R_INNER, FOOT_TOP - 4, OUTER_BOTTOM + 30, x, z));
    // Dust wiper at the mouth of the outer tube.
    black.push(yCyl(R_INNER + 2.5, R_OUTER + 1.5, OUTER_BOTTOM - 7, OUTER_BOTTOM + 1, x, z));
    // Foot: a boss round the inner tube, the axle clamp across it.
    feet.push(yCyl(29, R_INNER + 4, -24, FOOT_TOP, x, z));
    feet.push(zCyl(25, z - e * 22, z + e * 22, 0, 0));
    feet.push(yCyl(27, 29, -36, -24, x, z));
  }
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const c = caps();
  // Gold anodised outer tubes, darker titanium-nitride inner tubes, black feet and clamp, dark bolts.
  const dark = anodised(k, '#1c1d20');
  const lower = new THREE.Group();
  lower.name = 'fork-lower';
  lower.add(new THREE.Mesh(merge(inner), anodised(k, '#7d6236')), new THREE.Mesh(merge(feet), dark));
  g.add(
    new THREE.Mesh(merge(outer), anodised(k, '#c08d1c')),
    lower,
    new THREE.Mesh(merge(black), dark),
    new THREE.Mesh(merge(hardware()), k.darkSteel()),
    new THREE.Mesh(merge(c.nut), anodised(k, '#2c2e33')),
    new THREE.Mesh(merge(c.adjuster), anodised(k, '#c9961e')),
    new THREE.Mesh(merge(c.screw), aluminium(k)),
  );
  return g;
}

/** Pushes the fork in by `travel` mm (along the legs): the inner tubes and the feet slide up into the outer tubes. */
export function setForkTravel(obj: THREE.Object3D, travel: number): void {
  const lower = obj.getObjectByName('fork-lower');
  if (lower) lower.position.copy(AXIS).multiplyScalar(travel);
}

/** Fork travel (mm, along the legs) for a rise of the front axle (mm, upright). */
export const forkTravel = (w: number): number => w / Math.cos(rake);
