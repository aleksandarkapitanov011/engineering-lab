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
import { FORK_OFFSET, FW, RAKE_DEG, S, STEER_LOCK_DEG } from './params';
import { aluminium, anodised } from './look';
import { caliperEars } from './brakes';
import { buttonScrew, hexNut, place } from './fasteners';

/**
 * Legs either side of the middle (on the holes of the model's top clamp: 112 mm out, 5 mm ahead of the
 * axle), the fork offset (legs ahead of the steering stem) and the tube sizes.
 */
export const LEG_Z = 112;
export const LEG_X = 5;
const OFFSET = FORK_OFFSET;
export const R_OUTER = 27.5;
export const R_INNER = 21.5;
/** Along the leg from the axle (mm): top of the foot, bottom of the outer tube, lower clamp, top. */
export const FOOT_TOP = 62;
export const OUTER_BOTTOM = 178;
export const CLAMP = [350, 406];
export const TOP = 662; // just under the top face of the top clamp: the cap sits in its hole

const rake = THREE.MathUtils.degToRad(RAKE_DEG);
const AXIS = new THREE.Vector3(-Math.sin(rake), Math.cos(rake), 0);
const FWD = new THREE.Vector3(Math.cos(rake), Math.sin(rake), 0);
/** The steering axis (bike frame, mm): its direction, up and back at the rake, and a point on it, FORK_OFFSET behind the axle. */
export const STEER_DIR: THREE.Vector3 = AXIS;
export const STEER_AT = new THREE.Vector3(FW.x, FW.y, 0).addScaledVector(FWD, -FORK_OFFSET);
/** Leg frame → bike frame (mm). */
export const LEG = new THREE.Matrix4().makeBasis(FWD, AXIS, new THREE.Vector3(0, 0, 1)).setPosition(FW.x, FW.y, 0);
/** A point given in the leg frame, in the bike's frame. */
export const legPoint = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(LEG);

/** A round section along Y from y0 to y1 at (x, z), radius r0 at the bottom and r1 at the top. */
const yCyl = (r0: number, r1: number, y0: number, y1: number, x: number, z: number, seg = 40, rings = 1): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, rings).translate(x, (y0 + y1) / 2, z);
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

/** Bike frame → leg frame. */
const TO_LEG = LEG.clone().invert();

/**
 * The foot's axle clamp, drawn in the leg's side view (round the axle, up to the collar) and 50 mm across the
 * bike, bored for the axle (22.3 mm: the axle is 21.5). Centred on the axle; the leg stands LEG_X off it.
 */
function footBody(): THREE.BufferGeometry {
  const R = 32;
  const W = 29; // wide enough for the collar round the inner tube (LEG_X off the axle)
  const y0 = Math.sqrt(R * R - W * W);
  const s = new THREE.Shape();
  s.moveTo(W, 46);
  s.lineTo(W, y0);
  s.absarc(0, 0, R, Math.atan2(y0, W), Math.PI - Math.atan2(y0, W) - 2 * Math.PI, true);
  s.lineTo(-W, 46);
  s.quadraticCurveTo(-W, 52, -W + 6, 52);
  s.lineTo(W - 6, 52);
  s.quadraticCurveTo(W, 52, W, 46);
  const bore = new THREE.Path();
  bore.absarc(0, 0, 22.3, 0, Math.PI * 2, true);
  s.holes.push(bore);
  return extrudeCentered(s, 50, { bevel: 3, curveSegments: 40 });
}

/** Lower triple clamp: rings round both legs joined to the steering stem boss by a bridge. */
function lowerClamp(): THREE.BufferGeometry[] {
  const ring = R_OUTER + 9;
  // The bridge, drawn in the X–Z plane: from the stem's back, tapering out to the rings, to just ahead of the
  // legs. (Square, its back corners swung out behind the rings at full lock, into the covers there.)
  const x0 = -OFFSET - 24;
  const x1 = LEG_X + 10;
  const r = 16;
  const s = new THREE.Shape();
  s.moveTo(x0 + 8, -28);
  s.lineTo(LEG_X - 22, -LEG_Z);
  s.lineTo(x1 - r, -LEG_Z);
  s.quadraticCurveTo(x1, -LEG_Z, x1, -LEG_Z + r);
  s.lineTo(x1 - 8, 0); // a shallow vee at the front, between the legs
  s.lineTo(x1, LEG_Z - r);
  s.quadraticCurveTo(x1, LEG_Z, x1 - r, LEG_Z);
  s.lineTo(LEG_X - 22, LEG_Z);
  s.lineTo(x0 + 8, 28);
  s.quadraticCurveTo(x0, 28, x0, 20);
  s.lineTo(x0, -20);
  s.quadraticCurveTo(x0, -28, x0 + 8, -28);
  // The bridge and the stem's foot stop at 372 mm up the legs: the mudguard, riding on the sliders, comes up to
  // 367 mm when the fork is pushed in all the way while braking (60 mm along the legs; its top is at 307).
  const low = 372;
  const body = plate(s, low, CLAMP[1] - 8);
  // The clamping rings stand taller than the bridge; the steering stem rises from the middle.
  const rings = [-1, 1].map((e) => yCyl(ring, ring, CLAMP[0], CLAMP[1], LEG_X, e * LEG_Z));
  const stem = yCyl(24, 24, low, CLAMP[1] + 30, -OFFSET, 0);
  return [body, ...rings, stem];
}

/**
 * Top triple clamp (leg frame, mm): machined from a billet. Rings round both legs, a boss round the steering
 * stem and the bridge between them, its back swept in between the stem and the legs and its front in a
 * shallow vee. Two pockets milled into the top either side lighten it; their floors are left black. Each ring
 * is split outwards from its bore, an ear there closed by a pinch bolt from behind; the stem nut sits on the
 * boss. Under it the bars' plate (629–636) and the clip-on rings (up to 632); behind the boss the housing that
 * carries the steering damper's tab rises from 661.
 */
const CLAMP_TOP = { y0: 636, floor: 660, y1: 667, ring: 37, stem: 23, bore: R_OUTER + 0.3, ear: [-14, 24, 152] as const };

/** The clamp's outline in the X–Z plane (shape x → X, shape y → Z). */
function topOutline(): THREE.Shape {
  const { ring, stem, ear } = CLAMP_TOP;
  const s = new THREE.Shape();
  const deg = THREE.MathUtils.degToRad;
  const sx = -OFFSET;
  // An ear crosses the ring where x = ear[0] (rear) and x = ear[1] (front).
  const at = (x: number): number => Math.acos((x - LEG_X) / ring);
  const r = 3;
  // Right ring (+Z): from the front-inner edge round the front, the ear, the back, to the rear-inner edge.
  s.moveTo(LEG_X + ring * Math.cos(deg(-40)), LEG_Z + ring * Math.sin(deg(-40)));
  s.absarc(LEG_X, LEG_Z, ring, deg(-40), at(ear[1]), false);
  s.lineTo(ear[1], ear[2] - r);
  s.quadraticCurveTo(ear[1], ear[2], ear[1] - r, ear[2]);
  s.lineTo(ear[0] + r, ear[2]);
  s.quadraticCurveTo(ear[0], ear[2], ear[0], ear[2] - r);
  s.lineTo(ear[0], LEG_Z + ring * Math.sin(at(ear[0])));
  s.absarc(LEG_X, LEG_Z, ring, at(ear[0]), deg(215), false);
  // The back, swept in to the stem's boss, round it, and out to the left ring.
  s.quadraticCurveTo(-38, 50, sx + stem * Math.cos(deg(145)), stem * Math.sin(deg(145)));
  s.absarc(sx, 0, stem, deg(145), deg(215), false);
  s.quadraticCurveTo(-38, -50, LEG_X + ring * Math.cos(deg(145)), -LEG_Z + ring * Math.sin(deg(145)));
  // Left ring (−Z), mirrored.
  s.absarc(LEG_X, -LEG_Z, ring, deg(145), 2 * Math.PI - at(ear[0]), false);
  s.lineTo(ear[0], -ear[2] + r);
  s.quadraticCurveTo(ear[0], -ear[2], ear[0] + r, -ear[2]);
  s.lineTo(ear[1] - r, -ear[2]);
  s.quadraticCurveTo(ear[1], -ear[2], ear[1], -ear[2] + r);
  s.lineTo(ear[1], -LEG_Z - ring * Math.sin(at(ear[1])));
  s.absarc(LEG_X, -LEG_Z, ring, 2 * Math.PI - at(ear[1]), 2 * Math.PI + deg(40), false);
  // The front: a shallow vee between the rings.
  s.quadraticCurveTo(14, 0, LEG_X + ring * Math.cos(deg(-40)), LEG_Z + ring * Math.sin(deg(-40)));
  return s;
}

/** A closed outline through `pts` (X, Z) with its corners rounded to `r`. */
function roundedPath(pts: [number, number][], r: number, into: THREE.Path): THREE.Path {
  const n = pts.length;
  const v = pts.map(([x, z]) => new THREE.Vector2(x, z));
  for (let i = 0; i < n; i++) {
    const p = v[i];
    const a = v[(i + n - 1) % n].clone().sub(p).normalize();
    const b = v[(i + 1) % n].clone().sub(p).normalize();
    const p0 = p.clone().addScaledVector(a, r);
    const p1 = p.clone().addScaledVector(b, r);
    if (i === 0) into.moveTo(p0.x, p0.y);
    else into.lineTo(p0.x, p0.y);
    into.quadraticCurveTo(p.x, p.y, p1.x, p1.y);
  }
  into.closePath();
  return into;
}

/** The pockets milled into the clamp's top, right side (mirrored for the left). */
const POCKET: [number, number][] = [[-30, 40], [12, 32], [16, 66], [-22, 68]];
const pocketPath = (e: 1 | -1, grow = 0): THREE.Path => {
  const c = POCKET.reduce((m, [x, z]) => m.add(new THREE.Vector2(x, z)), new THREE.Vector2()).multiplyScalar(1 / POCKET.length);
  const pts = POCKET.map(([x, z]): [number, number] => {
    const d = new THREE.Vector2(x, z).sub(c);
    const q = c.clone().add(d.setLength(d.length() + grow));
    return [q.x, e * q.y];
  });
  return roundedPath(e > 0 ? pts : pts.reverse(), 6, new THREE.Path());
};

/** The top clamp in the plane of the plate (X forwards, Z across; leg frame, mm), for its stress analysis: the outline, the pockets, the bores round the legs, the stem, the heights. */
export const topPlate = (): { outline: [number, number][]; pockets: [number, number][][]; bores: [number, number, number][]; stem: [number, number]; y: [number, number, number] } => ({
  outline: topOutline().getPoints(16).map((p) => [p.x, p.y]),
  pockets: ([1, -1] as const).map((e) => pocketPath(e).getPoints(8).map((p) => [p.x, p.y])),
  bores: [-1, 1].map((e) => [LEG_X, e * LEG_Z, CLAMP_TOP.bore]),
  stem: [-OFFSET, 0],
  y: [CLAMP_TOP.y0, CLAMP_TOP.floor, CLAMP_TOP.y1],
});

function topClamp(): { body: THREE.BufferGeometry[]; floors: THREE.BufferGeometry[]; slits: THREE.BufferGeometry[]; bolts: THREE.BufferGeometry[]; nut: THREE.BufferGeometry[] } {
  const { y0, floor, y1, bore, ear } = CLAMP_TOP;
  const bores = [-1, 1].map((e) => {
    const h = new THREE.Path();
    h.absarc(LEG_X, e * LEG_Z, bore, 0, Math.PI * 2, true);
    return h;
  });
  // The lower slab, solid up to the pockets' floor, and the upper one with the pockets through it; the bevel of
  // each hides in the other where they meet.
  const lower = topOutline();
  lower.holes.push(...bores);
  const upper = topOutline();
  upper.holes.push(...bores.map((b) => b), pocketPath(1), pocketPath(-1));
  const body = [plate(lower, y0, floor, 1.5), plate(upper, floor - 3, y1, 1.2)];
  // The pockets' floors, anodised black (a skin just over the lower slab's top).
  const floors = ([1, -1] as const).map((e) => {
    const s = new THREE.Shape();
    pocketPath(e, 1).getPoints(8).forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)));
    return plate(s, floor - 0.2, floor + 0.15, 0);
  });
  // The split outwards from each bore through its ear (a dark line across the top and down the outside),
  // the pinch bolt across it from behind, and the stem nut on its washer.
  const slits: THREE.BufferGeometry[] = [];
  const bolts: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z0 = LEG_Z + bore - 1;
    const z1 = ear[2] + 0.25;
    slits.push(new THREE.BoxGeometry(1.4, y1 - y0 - 0.2, z1 - z0).translate(LEG_X, (y0 + y1) / 2, e * (z0 + z1) / 2));
    for (const g of buttonScrew(6, true)) bolts.push(place(g, new THREE.Vector3(ear[0], (y0 + y1) / 2, e * 145), new THREE.Vector3(-1, 0, 0)));
  }
  const nut = [yCyl(21, 21, y1 - 0.3, y1 + 1.5, -OFFSET, 0, 48), hexNut(17, 9).translate(-OFFSET, y1 + 6, 0), yCyl(7, 7, y1 + 10.5, y1 + 11.6, -OFFSET, 0, 24)];
  return { body, floors, slits, bolts, nut };
}

/** Clamp pinch bolts, axle pinch bolts and the adjusters on the caps and feet. */
function hardware(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z = e * LEG_Z;
    // Two pinch bolts across the split of each lower clamp ring.
    for (const y of [CLAMP[0] + 14, CLAMP[1] - 14]) out.push(xCyl(5.5, LEG_X + R_OUTER + 6, LEG_X + R_OUTER + 14, y, z + e * 14));
    // Axle pinch bolts across the foot's slit, their heads standing out of its front.
    for (const y of [-11, 11]) out.push(xCyl(5, 22, 37, y, z + e * 13));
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

/** The fork: both legs, both clamps and their hardware. */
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
    // (In rings along the tubes: points for the colours of the stress view.)
    outer.push(yCyl(R_OUTER, R_OUTER, OUTER_BOTTOM + 40, TOP, x, z, 40, 14));
    // Inner tube, from the foot up into the outer tube.
    inner.push(yCyl(R_INNER, R_INNER, FOOT_TOP - 4, OUTER_BOTTOM + 30, x, z, 40, 4));
    // Dust wiper at the mouth of the outer tube.
    black.push(yCyl(R_INNER + 2.5, R_OUTER + 1.5, OUTER_BOTTOM - 7, OUTER_BOTTOM + 1, x, z));
    // Foot: the axle clamp, bored through for the axle, rising into the collar round the inner tube.
    feet.push(footBody().translate(0, 0, z));
    feet.push(yCyl(R_INNER + 5, R_INNER + 5, 34, FOOT_TOP + 4, x, z, 48));
    feet.push(yCyl(R_INNER + 5, R_INNER + 1.5, FOOT_TOP + 4, FOOT_TOP + 7, x, z, 48));
    // The radial caliper mounts, cast with the foot (their shape follows the caliper: brakes.ts).
    for (const ear of caliperEars(e as 1 | -1)) feet.push(ear.applyMatrix4(TO_LEG));
  }
  const g = new THREE.Group();
  g.scale.setScalar(S);
  const c = caps();
  // Gold anodised outer tubes, black diamond-like-carbon (DLC) inner tubes, black feet and clamp, dark bolts.
  const dark = anodised(k, '#1c1d20');
  const lower = new THREE.Group();
  lower.name = 'fork-lower';
  const dlc = k.steel() === k.steel() ? k.steel() : new THREE.MeshPhysicalMaterial({ name: 'fork_dlc', color: '#2b2c30', metalness: 0.9, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04 });
  lower.add(new THREE.Mesh(merge(inner), dlc), new THREE.Mesh(merge(feet), dark));
  g.add(
    new THREE.Mesh(merge(outer), anodised(k, '#c08d1c')),
    lower,
    new THREE.Mesh(merge(black), dark),
    new THREE.Mesh(merge(hardware()), k.darkSteel()),
    new THREE.Mesh(merge(c.nut), anodised(k, '#2c2e33')),
    new THREE.Mesh(merge(c.adjuster), anodised(k, '#c9961e')),
    new THREE.Mesh(merge(c.screw), aluminium(k)),
  );
  // The top clamp: bright machined aluminium, the pockets' floors and the splits dark, a titanium stem nut.
  const t = topClamp();
  const top = [
    new THREE.Mesh(merge(t.body), aluminium(k)),
    new THREE.Mesh(merge(t.floors), anodised(k, '#16171a')),
    new THREE.Mesh(merge(t.slits), anodised(k, '#0c0c0e')),
    new THREE.Mesh(merge(t.bolts), k.darkSteel()),
    new THREE.Mesh(merge(t.nut), anodised(k, '#5d6066')),
  ];
  ['top-clamp', 'top-clamp-pockets', 'top-clamp-splits', 'top-clamp-bolts', 'stem-nut'].forEach((n, i) => (top[i].name = n));
  g.add(...top);
  return g;
}

/**
 * The mudguard's mounts (mudguard part, leg frame): on each inner tube, just above the foot's collar, a saddle
 * clamped round the tube's inner side (more of it forwards: the caliper lugs are behind) and an arm from it across to the mudguard's side wall, with two button
 * screws in its front face. They ride with the feet, below the outer tube's dust wiper even with the fork fully
 * pushed in (about 53 mm), and the caliper lugs behind the leg are clear of them.
 */
const GUARD_MOUNT = { y0: 72, y1: 88, r0: R_INNER + 0.6, r1: R_INNER + 4.5, from: THREE.MathUtils.degToRad(-20), to: THREE.MathUtils.degToRad(60), arm: [22, 38], wall: 79 };

export function fenderMounts(k: MaterialKit): THREE.Group {
  const { y0, y1, r0, r1, from, to, arm, wall } = GUARD_MOUNT;
  const h = y1 - y0;
  const body: THREE.BufferGeometry[] = [];
  const screws: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    // Saddle: a ring sector round the tube, facing the middle of the bike (shape a → X, b → −Z, then along Y).
    const s = new THREE.Shape();
    const n = 24;
    const pt = (r: number, i: number): [number, number] => {
      const f = from + ((to - from) * i) / n;
      return [r * Math.sin(f), e * r * Math.cos(f)];
    };
    s.moveTo(...pt(r0, 0));
    for (let i = 0; i <= n; i++) s.lineTo(...pt(r1, i));
    for (let i = n; i >= 0; i--) s.lineTo(...pt(r0, i));
    const saddle = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(LEG_X, y0, e * LEG_Z);
    body.push(saddle);
    // Arm: from inside the saddle to inside the mudguard's wall.
    const zIn = e * (LEG_Z - Math.sqrt(r1 * r1 - (arm[0] - LEG_X) ** 2) + 0.8);
    const zOut = e * (wall - 1);
    body.push(new THREE.BoxGeometry(arm[1] - arm[0], h - 2, Math.abs(zIn - zOut)).translate((arm[0] + arm[1]) / 2, (y0 + y1) / 2, (zIn + zOut) / 2));
    for (const y of [y0 + 4.5, y1 - 4.5]) for (const g of buttonScrew(4)) screws.push(place(g, new THREE.Vector3(arm[1], y, (zIn + zOut) / 2), new THREE.Vector3(1, 0, 0)));
  }
  const g = new THREE.Group();
  g.name = 'fender-mounts';
  g.scale.setScalar(S);
  g.add(new THREE.Mesh(merge(body), anodised(k, '#1c1d20')), new THREE.Mesh(merge(screws), k.darkSteel()));
  return g;
}

/** Pushes the fork in by `travel` mm (along the legs): the inner tubes and the feet slide up into the outer tubes. */
export function setForkTravel(obj: THREE.Object3D, travel: number): void {
  const lower = obj.getObjectByName('fork-lower');
  if (lower) lower.position.copy(AXIS).multiplyScalar(travel);
}

/** Fork travel (mm, along the legs) for a rise of the front axle (mm, upright). */
export const forkTravel = (w: number): number => w / Math.cos(rake);

/**
 * Moves the points of a piece of the model (in the scene's units, bike frame) out of the space the legs sweep as
 * the fork turns from lock to lock: the outer tubes, and the lower clamp's rings at their height, 2.5 mm clear.
 * The model was drawn with the fork straight, and the front of the frame casting (the air duct between the
 * legs), the inner edges of the side panels and two small covers behind the clamp were cut by the legs as soon
 * as the bars turned. Seen along the steering axis the sweep of a leg is a fan of circles; its pieces are moved
 * to a straight line past it, so that the faces between moved points (which can be long here) clear it too:
 * 'in' – towards the middle, under the whole fan; 'out' – outwards, past it; 'back' – rearwards, behind it.
 */
export function clearSteeringSweep(geo: THREE.BufferGeometry, to: 'in' | 'out' | 'back'): number {
  const lock = THREE.MathUtils.degToRad(STEER_LOCK_DEG);
  // What turns with the right leg, as circles seen along the axis (u forward of the axis, z out, radius with
  // 2.5 mm clearance) over a range of heights: the outer tube, the clamp's ring (its band taken 12 mm wider:
  // faces from points just above or below it reach into its sweep), and the brake hose behind them (brakes.ts).
  // Each one's fan from lock to lock, as a box [u0, u1, z0, z1]; the left leg's is its mirror image.
  const fan = (u: number, z: number, r: number): number[] => {
    const us: number[] = [];
    const zs: number[] = [];
    for (let i = 0; i <= 88; i++) {
      const d = -lock + (2 * lock * i) / 88;
      us.push(u * Math.cos(d) - z * Math.sin(d));
      zs.push(u * Math.sin(d) + z * Math.cos(d));
    }
    return [Math.min(...us) - r, Math.max(...us) + r, Math.min(...zs) - r, Math.max(...zs) + r];
  };
  const legU = LEG_X + OFFSET;
  const sweeps: { from: number; to: number; box: number[] }[] = [
    { from: OUTER_BOTTOM, to: TOP, box: fan(legU, LEG_Z, R_OUTER + 2.5) },
    { from: CLAMP[0] - 12, to: CLAMP[1] + 12, box: fan(legU, LEG_Z, R_OUTER + 9 + 2.5) },
    { from: HOSE.from, to: HOSE.to, box: fan(HOSE.x + OFFSET, LEG_Z + HOSE.z, HOSE.r + 2.5) },
  ];
  const ux = Math.cos(rake);
  const uy = Math.sin(rake);
  const pos = geo.attributes.position;
  let moved = 0;
  for (let i = 0; i < pos.count; i++) {
    const dx = pos.getX(i) / S - FW.x;
    const dy = pos.getY(i) / S - FW.y;
    const along = -dx * uy + dy * ux;
    const here = sweeps.filter((w) => along > w.from && along < w.to).map((w) => w.box);
    if (!here.length) continue;
    const [u0, u1, z0, z1] = [0, 1, 2, 3].map((j) => (j % 2 ? Math.max : Math.min)(...here.map((b) => b[j])));
    // (the middle of the fan, between its inner and outer edges, for 'out')
    const zMid = (z0 + z1) / 2;
    const u = dx * ux + dy * uy + OFFSET;
    const z = Math.abs(pos.getZ(i) / S);
    const sign = Math.sign(pos.getZ(i));
    if (to === 'in' && u > u0 && u < u1 && z > z0 && z < z1) pos.setZ(i, sign * z0 * S);
    else if (to === 'out' && u > u0 - 12 && u < u1 && z > zMid && z < z1) pos.setZ(i, sign * z1 * S);
    // ('back' takes points 40 mm past the fan's outer edge too: faces from them to the moved ones cut across it)
    else if (to === 'back' && u > u0 && u < 0 && z > z0 && z < z1 + 40) {
      const back = u - u0;
      pos.setXY(i, pos.getX(i) - ux * back * S, pos.getY(i) - uy * back * S);
    } else continue;
    moved++;
  }
  if (moved) {
    pos.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  return moved;
}

/**
 * The front brake hose's straight run behind each leg (brakes.ts draws it; clearSteeringSweep keeps the model
 * out of its way): along the leg from `from` to `to` (mm from the axle), at `x` in the leg frame (from the axle,
 * forward +: 50 mm behind the leg's centre line), `z` out from the leg's centre line, radius `r`.
 */
export const HOSE = { from: 330, to: 600, x: -45, z: 8, r: 4 };
