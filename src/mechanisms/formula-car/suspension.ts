/**
 * The suspension as a mechanism (mm, the car's frame, right side; the left one is its mirror image). Every link keeps its
 * length: the arms turn about their hinges on the body, the upright hangs on their ball joints and on the track rod (the
 * toe link at the back), the pushrod turns the rocker. Places of the hinges: measured on the ends of the arms in the 3D
 * model; joints inside the drum and the rockers are ours.
 */
import * as THREE from 'three';
import { AXLES, R_TYRE, type Axle } from './params';

type P3 = [x: number, y: number, z: number];
const v = (p: P3): THREE.Vector3 => new THREE.Vector3(...p);

export interface Points {
  /** Hinge of each arm on the body: rear leg, front leg; then its ball joint in the upright. */
  upper: [P3, P3];
  upperBall: P3;
  lower: [P3, P3];
  lowerBall: P3;
  /** Track rod or toe link: on the rack (the gearbox), on the upright. */
  rod: [P3, P3];
  /** Pushrod: on the rocker, on the upright. */
  push: [P3, P3];
  /** The rocker turns about a line along the car through this place (x: of the pushrod's arm). */
  rocker: P3;
  /** Its other joints: with the element between the two rockers, and with the anti-roll bar's link. */
  heave: P3;
  roll: P3;
  /** The anti-roll bar: end of its lever over the link, and its axis (across the car). */
  bar: [P3, P3];
  /** Far end of the torsion bar, fixed in the body (x). */
  anchor: number;
}

export const POINTS: Record<Axle, Points> = {
  front: {
    upper: [[790, 418, 155], [1500, 541, 152]],
    upperBall: [1435, 455, 606],
    lower: [[1150, 389, 158], [1507, 388, 150]],
    lowerBall: [1447, 308, 612],
    rod: [[1585, 396, 118], [1565, 320, 605]],
    push: [[1384, 545, 140], [1427, 340, 602]],
    rocker: [1384, 496, 115],
    heave: [1421, 550, 100],
    roll: [1462, 500, 62],
    bar: [[1462, 538, 62], [1540, 538, 62]],
    anchor: 1640,
  },
  rear: {
    upper: [[-2035, 471, 80], [-1405, 502, 226]],
    upperBall: [-1840, 453, 512],
    lower: [[-2042, 321, 84], [-1600, 307, 108]],
    lowerBall: [-1870, 247, 512],
    rod: [[-2112, 331, 92], [-2015, 257, 508]],
    push: [[-1713, 472, 110], [-1758, 277, 508]],
    rocker: [-1713, 423, 85],
    heave: [-1676, 478, 72],
    roll: [-1635, 427, 34],
    bar: [[-1635, 474, 34], [-1555, 474, 34]],
    anchor: -1462,
  },
};

/** Largest travel of a wheel (mm) up and down, and of the rack to either side. */
export const TRAVEL = { up: 25, down: 15 };
export const RACK = 26;

/** Turns `p` by `a` (rad) about the line through `o` along the unit vector `u`. */
const turned = (p: THREE.Vector3, o: THREE.Vector3, u: THREE.Vector3, a: number): THREE.Vector3 => p.clone().sub(o).applyAxisAngle(u, a).add(o);

/** A root of `f` near `x`. */
function root(f: (x: number) => number, x: number, step: number): number {
  let [a, b] = [x, x + step];
  let [fa, fb] = [f(a), f(b)];
  for (let i = 0; i < 40 && Math.abs(fb) > 1e-9 && fa !== fb; i++) {
    const c = b - (fb * (b - a)) / (fb - fa);
    [a, fa] = [b, fb];
    b = c;
    fb = f(b);
  }
  return b;
}

/** Turn about the line `o`, `u` that takes `from` a step away. */
const about = (o: THREE.Vector3, u: THREE.Vector3, a: number): THREE.Matrix4 =>
  new THREE.Matrix4().makeTranslation(o).multiply(new THREE.Matrix4().makeRotationAxis(u, a)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z));

/** Frame on three points: origin in the first, x towards the second, the third in the xy plane. */
function frame(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): THREE.Matrix4 {
  const x = b.clone().sub(a).normalize();
  const z = x.clone().cross(c.clone().sub(a)).normalize();
  return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(a);
}
/** The move that takes a stiff rod from the line a–b to the line a2–b2 by the shortest turn (`a` goes to `a2`). */
export function carry(a: THREE.Vector3, b: THREE.Vector3, a2: THREE.Vector3, b2: THREE.Vector3): THREE.Matrix4 {
  const q = new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), b2.clone().sub(a2).normalize());
  return new THREE.Matrix4().makeTranslation(a2).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
}

/** Where every piece of one corner has gone: moves from the rest pose, mm, car's frame, right side. */
export interface Corner {
  upper: THREE.Matrix4;
  lower: THREE.Matrix4;
  /** The upright with all it carries: hub, drum, ducts, wheel. */
  upright: THREE.Matrix4;
  rod: THREE.Matrix4;
  push: THREE.Matrix4;
  rocker: THREE.Matrix4;
  /** Turn of the rocker with the free end of its torsion bar (rad); positive when the wheel goes up. */
  rockerTurn: number;
  heave: THREE.Vector3;
  roll: THREE.Vector3;
  /** Turn of the anti-roll bar's lever (rad) and the move of the link to it. */
  barTurn: number;
  link: THREE.Matrix4;
  /** Centre of the wheel. */
  centre: THREE.Vector3;
  /** Steer (rad, positive to the right) and camber (rad, positive: top outwards) against the rest pose. */
  steer: number;
  camber: number;
}

const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** The corner with its wheel `travel` mm up and the rack `rack` mm out to the right. */
export function corner(axle: Axle, travel: number, rack = 0): Corner {
  const p = POINTS[axle];
  const [u1, u2, l1, l2] = [...p.upper, ...p.lower].map(v);
  const [ub, lb, ri, ro, pi, po] = [p.upperBall, p.lowerBall, ...p.rod, ...p.push].map(v);
  const [ua, la] = [u2.clone().sub(u1).normalize(), l2.clone().sub(l1).normalize()];
  const centre = new THREE.Vector3(AXLES[axle].x, R_TYRE, AXLES[axle].z);
  const inner = ri.clone().setZ(ri.z + rack);
  const rest = frame(lb, ub, ro).invert();
  const d = { ul: ub.distanceTo(lb), lo: lb.distanceTo(ro), uo: ub.distanceTo(ro), r: ri.distanceTo(ro) };

  let upperTurn = 0;
  const pose = (a: number): { upright: THREE.Matrix4; rod: THREE.Vector3 } => {
    const l = turned(lb, l1, la, a);
    upperTurn = root((b) => turned(ub, u1, ua, b).distanceTo(l) - d.ul, a, 1e-3);
    const u = turned(ub, u1, ua, upperTurn);
    // The rod's outer joint: on a circle about the line of the two ball joints, as far from the rod's inner joint as the rod is long.
    const k = u.clone().sub(l).normalize();
    const e = (d.lo ** 2 - d.uo ** 2 + d.ul ** 2) / (2 * d.ul);
    const r = Math.sqrt(d.lo ** 2 - e ** 2);
    const m = l.clone().addScaledVector(k, e);
    const s = ro.clone().sub(m);
    s.addScaledVector(k, -s.dot(k)).normalize();
    const at = (t: number): THREE.Vector3 => m.clone().addScaledVector(s.clone().applyAxisAngle(k, t), r);
    const o = at(root((t) => at(t).distanceTo(inner) - d.r, 0, 1e-3));
    return { upright: frame(l, u, o).multiply(rest), rod: o };
  };
  const rise = (a: number): number => centre.clone().applyMatrix4(pose(a).upright).y - centre.y - travel;
  const lowerTurn = root(rise, 0, 1e-3);
  const { upright, rod } = pose(lowerTurn);

  // Rocker: as far round as the pushrod, which keeps its length, puts it. Up at the wheel is inwards at its top.
  const axis = v(p.rocker);
  const foot = po.clone().applyMatrix4(upright);
  const long = pi.distanceTo(po);
  const rockerTurn = root((t) => turned(pi, axis, X, -t).distanceTo(foot) - long, 0, 1e-3);
  const [heave, roll] = [p.heave, p.roll].map((q) => turned(v(q), axis, X, -rockerTurn));
  const [end, hinge] = p.bar.map(v);
  const link = v(p.roll).distanceTo(end);
  const barTurn = root((t) => turned(end, hinge, Z, t).distanceTo(roll) - link, 0, 1e-3);

  const ahead = new THREE.Vector3(1, 0, 0).transformDirection(upright);
  const up = new THREE.Vector3(0, 1, 0).transformDirection(upright);
  return {
    upper: about(u1, ua, upperTurn),
    lower: about(l1, la, lowerTurn),
    upright,
    rod: carry(ri, ro, inner, rod),
    push: carry(pi, po, turned(pi, axis, X, -rockerTurn), foot),
    rocker: about(axis, X, -rockerTurn),
    rockerTurn,
    heave,
    roll,
    barTurn,
    link: carry(v(p.roll), end, roll, turned(end, hinge, Z, barTurn)),
    centre: centre.clone().applyMatrix4(upright),
    steer: Math.atan2(ahead.z, ahead.x),
    camber: Math.atan2(up.z, up.y),
  };
}

/** Angles of the front wheel's steering axis: caster and inclination (rad), trail and scrub at the road (mm). */
export function steeringAxis(): { caster: number; inclination: number; trail: number; scrub: number } {
  const [u, l] = [POINTS.front.upperBall, POINTS.front.lowerBall];
  const h = u[1] - l[1];
  const foot = (a: 0 | 2): number => l[a] - ((u[a] - l[a]) * l[1]) / h;
  return { caster: Math.atan((l[0] - u[0]) / h), inclination: Math.atan((l[2] - u[2]) / h), trail: foot(0) - AXLES.front.x, scrub: AXLES.front.z - foot(2) };
}

/** Torsion bars: diameter and free length (mm); the rate at the wheel (N/mm) follows from the geometry. */
export const BAR = { d: 26, l: 230, G: 80000 };
export const barRate = (Math.PI * BAR.d ** 4 * BAR.G) / (32 * BAR.l); // N·mm per rad
export function wheelRate(axle: Axle): number {
  const turn = (corner(axle, 1).rockerTurn - corner(axle, -1).rockerTurn) / 2;
  return barRate * turn ** 2;
}
