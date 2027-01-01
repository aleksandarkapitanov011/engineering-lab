/**
 * What the suspension needs besides its arms (mm, the car's frame, right side; the left one is mirrored): ball joints,
 * uprights, hubs, drive shafts, toe links, rockers with their torsion bars, the element between the rockers, anti-roll
 * bars, steering rack and column, the casing of the gearbox. The joints are those of suspension.ts, which moves them.
 */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { creased, merge, revolve, weld } from '../../three/geom';
import { bodywork, look, type Look } from './glb';
import { AXLES, R_TYRE, S, WHEELS, type Axle, type Side } from './params';
import { PINS } from './wheels';
import { BAR, POINTS, carry, corner, type Corner } from './suspension';
import { BRAKES, lugs, poseHose } from './brakes';

export type P3 = [number, number, number];
export type Geo = THREE.BufferGeometry;
export const v = (p: P3 | number[]): THREE.Vector3 => new THREE.Vector3(...(p as P3));

/* ------------------------------------------------------------------ shapes */

/** A round rod from a to b; `flat`: thinner upwards, like the arms. */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 12, flat = 1): Geo {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg).rotateX(Math.PI / 2).scale(1, flat, 1);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize())).translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
}
const ball = (p: P3 | number[], r: number): Geo => new THREE.SphereGeometry(r, 12, 8).translate(...(p as P3));
/** The place a share `t` of the way from a to b. */
const between = (a: P3, b: P3, t: number): THREE.Vector3 => v(a).lerp(v(b), t);
/** An eye for a pin along the car: a ring, 11 mm wide. */
const eye = ([x, y, z]: P3 | number[], r = 8.5): Geo => revolve([[4.2, -5.5], [r, -5.5], [r, 5.5], [4.2, 5.5], [4.2, -5.5]], 20).rotateY(Math.PI / 2).translate(x, y, z);
/** A rod that begins at the rim of the eye at `a`. */
const fromEye = (a: P3, b: THREE.Vector3, r: number, seg = 12): Geo => rod(v(a).add(b.clone().sub(v(a)).setLength(6.5)), b, r, seg);
export const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Geo => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** Outline round some circles [x, y, r], like a string pulled tight. */
function hull(circles: [number, number, number][]): THREE.Vector2[] {
  const pts = circles.flatMap(([x, y, r]) => Array.from({ length: 16 }, (_, i) => new THREE.Vector2(x + r * Math.cos((i * Math.PI) / 8), y + r * Math.sin((i * Math.PI) / 8))));
  pts.sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (list: THREE.Vector2[]): THREE.Vector2[] => {
    const h: THREE.Vector2[] = [];
    for (const p of list) {
      while (h.length > 1 && h[h.length - 1].clone().sub(h[h.length - 2]).cross(p.clone().sub(h[h.length - 1])) <= 1e-6) h.pop();
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(pts), ...half(pts.reverse())];
}
/** A plate with that outline and round holes, from z0 to z1. */
export function plate(circles: [number, number, number][], holes: [number, number, number][], z0: number, z1: number): Geo {
  const shape = new THREE.Shape(hull(circles));
  for (const [x, y, r] of holes) shape.holes.push(new THREE.Path().absarc(x, y, r, 0, 2 * Math.PI, true) as THREE.Path);
  return new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, z0);
}
/** The same across the car: circles [z, y, r], from x0 to x1. */
const plateX = (circles: [number, number, number][], holes: [number, number, number][], x0: number, x1: number): Geo =>
  plate(circles.map(([z, y, r]) => [-z, y, r]), holes.map(([z, y, r]) => [-z, y, r]), 0, x1 - x0)
    .rotateY(Math.PI / 2)
    .translate(x0, 0, 0);

/** The mirror image across the middle of the car, its outside still out. */
export const mirrored = (g: Geo): Geo => {
  const out = (g.index ? g.toNonIndexed() : g.clone()).scale(1, 1, -1);
  for (const a of Object.values(out.attributes) as THREE.BufferAttribute[])
    for (let i = 0; i < a.count; i += 3)
      for (let c = 0; c < a.itemSize; c++) {
        const t = a.getComponent(i, c);
        a.setComponent(i, c, a.getComponent(i + 1, c));
        a.setComponent(i + 1, c, t);
      }
  return out;
};

const made = new Map<string, Geo>();
/** Joined, smooth across shallow angles, in scene units; made once. `side`: L for the mirror image of the right one. */
export function mesh(ctx: PartBuildContext, name: string, material: Look, make: () => Geo[], side: Side = 'R'): THREE.Mesh {
  const key = `${name} ${side}`;
  let g = made.get(key);
  if (!g) {
    g = creased(merge(make()), 32);
    if (side === 'L') g = mirrored(g);
    g.deleteAttribute('uv');
    g = weld(g.scale(S, S, S));
    Object.assign(g.userData, { smooth: true, keep: true });
    made.set(key, g);
  }
  const m = new THREE.Mesh(g, look(ctx, material));
  m.name = `${name.split(' ')[0]}:${material}`;
  return m;
}
export const group = (...parts: THREE.Object3D[]): THREE.Group => new THREE.Group().add(...parts) as THREE.Group;

/* ------------------------------------------------------------------- links */

/** An arm of the bodywork with the ball joint at its outer end. */
export function arm(axle: Axle, which: 'upper' | 'lower', side: Side, ctx: PartBuildContext): THREE.Group {
  const at = POINTS[axle][which === 'upper' ? 'upperBall' : 'lowerBall'];
  const g = bodywork([`${axle}${which === 'upper' ? 'Upper' : 'Lower'}Arm${side}`], ctx);
  return g.add(mesh(ctx, `ball ${axle} ${which}`, 'metal', () => [ball(at, 11), rod(v(at), v([at[0], at[1], at[2] - 34]), 7)], side)) as THREE.Group;
}
/** The pushrod: its fairing, and the rod that comes out of it to the rocker and the upright. */
export function pushrod(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const [i, o] = POINTS[axle].push;
  const ends = (): Geo[] => [eye(i), ball(o, 9), fromEye(i, between(i, o, 0.16), 5.5), rod(v(o), between(o, i, 0.2), 6)];
  return bodywork([`${axle}Pushrod${side}`], ctx).add(mesh(ctx, `ends ${axle}`, 'metal', ends, side)) as THREE.Group;
}
export function trackRod(side: Side, ctx: PartBuildContext): THREE.Group {
  const [i, o] = POINTS.front.rod;
  const ends = (): Geo[] => [ball(i, 9), ball(o, 9), rod(v(i), between(i, o, 0.2), 6.5), rod(v(o), between(o, i, 0.12), 6.5)];
  return bodywork([`trackRod${side}`], ctx).add(mesh(ctx, 'ends track', 'metal', ends, side)) as THREE.Group;
}
export function toeLink(side: Side, ctx: PartBuildContext): THREE.Group {
  const [i, o] = POINTS.rear.rod;
  return group(
    mesh(ctx, 'link toe', 'carbon', () => [rod(between(i, o, 0.03), between(i, o, 0.95), 13, 16, 0.5)], side),
    mesh(ctx, 'ends toe', 'metal', () => [ball(o, 9), ball(i, 9), rod(v(o), between(o, i, 0.07), 5), rod(v(i), between(i, o, 0.05), 5)], side),
  );
}

/* ------------------------------------------------------- uprights and hubs */

/** Plates of the uprights: from z to z, the radius round the hub's bearing. */
const UPRIGHT: Record<Axle, { z: [number, number]; r: number; holes: [number, number, number][] }> = {
  front: { z: [625, 651], r: 58, holes: [[1462, 422, 11]] },
  rear: { z: [525, 557], r: 60, holes: [[-1846, 422, 10], [-1935, 285, 17]] },
};
const BORE = 47;
export function upright(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const p = POINTS[axle];
  const { z, r, holes } = UPRIGHT[axle];
  const { x } = AXLES[axle];
  const joints = [p.upperBall, p.lowerBall, p.rod[1], p.push[1]];
  const ears = lugs(axle); // the caliper is bolted on here
  const { face } = BRAKES[axle];
  const discs = (list: [number, number][], d: number): [number, number, number][] => list.map(([a, b]) => [a, b, d]);
  const build = (): Geo[] => [
    plate([[x, R_TYRE, r], ...joints.map(([a, b]): [number, number, number] => [a, b, 12]), ...(face === z[1] ? discs(ears, 12) : [])], [[x, R_TYRE, BORE], ...holes, ...(face === z[1] ? discs(ears, 5.5) : [])], ...z),
    // In front the ears are thinner than the upright: the caliper lies closer to the car.
    ...(face === z[1] ? [] : [plate([[x, R_TYRE, r - 2], ...discs(ears, 12)], [[x, R_TYRE, BORE], ...discs(ears, 5.5)], z[0], face)]),
    // A cup for each ball joint, open towards the arm.
    ...joints.map(([a, b, c]) => revolve([[5, c + 11.5], [5, z[0]], [13, z[0]], [15, c - 1], [12.5, c - 1], [11.5, c + 11.5], [5, c + 11.5]].reverse() as [number, number][], 18).translate(a, b, 0)),
  ];
  const bearing = (): Geo[] => [revolve([[34.2, z[0] + 0.5], [BORE, z[0] + 0.5], [BORE, z[1] + 4], [34.2, z[1] + 4], [34.2, z[0] + 0.5]], 40).translate(x, R_TYRE, 0)];
  return group(mesh(ctx, `upright ${axle}`, 'alloy', () => [...build(), ...bearing()], side));
}

/** The hub in the frame of its wheel (z outwards from the wheel's middle): a hollow shaft through the bearing, a flange, the thread of the nut. */
export function hub(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const flange = WHEELS[axle].width / 2 - 185;
  const inner = UPRIGHT[axle].z[0] - (axle === 'rear' ? 8 : -1) - AXLES[axle].z;
  const build = (): Geo[] => {
    const cup: [number, number][] = axle === 'rear' ? [[26, inner - 1], [40, inner - 1], [40, inner + 2]] : [[26, inner], [34, inner]];
    return [
      revolve([...cup, [34, inner + 2], [34, flange - 18], [58, flange - 14], [58, flange - 4.5], [24.8, flange - 4.5], [24.8, flange + 69], [18, flange + 69], [18, flange - 20], [26, flange - 30], cup[0]] as [number, number][], 40),
      ...Array.from({ length: PINS.n }, (_, i) => new THREE.CylinderGeometry(PINS.r, PINS.r, 12, 10).rotateX(Math.PI / 2).translate(PINS.at, 0, flange).rotateZ((i * 2 * Math.PI) / PINS.n)),
    ];
  };
  const facing = group(mesh(ctx, `hub ${axle}`, 'metal', build));
  if (side === 'R') facing.rotation.y = Math.PI;
  return group(facing);
}

/* ------------------------------------------------------------- drive shaft */

/** Middles of the shaft's joints: on the gearbox, in the hub. */
export const SHAFT: [P3, P3] = [[-1788, 353, 92], [AXLES.rear.x, R_TYRE, 512]];
export const SHAFT_LENGTH = v(SHAFT[0]).distanceTo(v(SHAFT[1]));
/** In the frame of its body: z along the shaft, towards the left side of the car, 0 in the middle. */
export function driveShaft(ctx: PartBuildContext): THREE.Group {
  const h = SHAFT_LENGTH / 2;
  const build = (): Geo[] => {
    const joint = (z: number, dir: number): Geo[] => [
      new THREE.SphereGeometry(15, 16, 10).translate(0, 0, z),
      ...Array.from({ length: 3 }, (_, i) => new THREE.CylinderGeometry(6, 6, 14, 10).translate(0, 16, 0).rotateZ((i * 2 * Math.PI) / 3).translate(0, 0, z)),
      new THREE.CylinderGeometry(18, 18, 6, 16).rotateX(Math.PI / 2).translate(0, 0, z - 14 * dir),
    ];
    return [new THREE.CylinderGeometry(13.5, 13.5, 2 * h, 18).rotateX(Math.PI / 2), ...joint(h, 1), ...joint(-h, -1)];
  };
  return group(mesh(ctx, 'shaft', 'metal', build));
}

/* ---------------------------------------------------- rockers and springs */

/** Thickness of the rocker's plates and how far they stand from the joint's middle. */
const FORK = { t: 5, a: 9 };
const FIXED: Record<Axle, { near: number; far: number }> = {
  // Brackets of the torsion bar: behind the rocker and ahead of it (x).
  front: { near: 1364, far: 1488 },
  rear: { near: -1733, far: -1609 },
};
/** Rocker with its sleeve on the torsion bar: `turn` holds what turns. */
export function rocker(axle: Axle, side: Side, ctx: PartBuildContext): THREE.Group {
  const p = POINTS[axle];
  const [ax, ay, az] = p.rocker;
  const fork = ([x, y, z]: P3): Geo[] =>
    [-1, 1].map((s) => {
      const x0 = x + s * FORK.a - FORK.t / 2;
      return plateX([[az, ay, 19], [z, y, 10]], [[az, ay, 13.8], [z, y, 4]], x0, x0 + FORK.t);
    });
  const pin = ([x, y, z]: P3): Geo => new THREE.CylinderGeometry(4, 4, 2 * FORK.a + 11, 12).rotateZ(Math.PI / 2).translate(x, y, z);
  const from = Math.min(p.push[0][0], p.roll[0]) - 14;
  const to = Math.max(p.push[0][0], p.roll[0]) + 14;
  const turn = group(
    mesh(ctx, `rocker ${axle}`, 'alloy', () => [
      ...[p.push[0], p.heave, p.roll].flatMap(fork),
      revolve([[13.2, from], [18, from], [18, to], [13.2, to], [13.2, from]], 24).rotateY(Math.PI / 2).translate(0, ay, az),
      ...[p.push[0], p.heave, p.roll].map(pin),
    ], side),
  );
  turn.name = 'turn';
  const bar = mesh(ctx, `torsion ${axle}`, 'spring', () => [new THREE.CylinderGeometry(BAR.d / 2, BAR.d / 2, Math.abs(p.anchor - ax) + 14, 20).rotateZ(Math.PI / 2).translate((p.anchor + ax - 14) / 2, ay, az)], side);
  return group(turn, bar);
}

/** Coil spring along z from 0 to 1 long `len`, as a tube. */
function coil(r: number, wire: number, turns: number, len: number): Geo {
  const path = Array.from({ length: turns * 12 + 1 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), (len * i) / (turns * 12));
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), turns * 12, wire, 6, false);
}
const heaveRest = (axle: Axle): number => 2 * POINTS[axle].heave[2];
/** The element between the two rockers: damper, its rod, and the spring round them. Stands on the left rocker, z towards the right. */
export function heaveElement(axle: Axle, ctx: PartBuildContext): THREE.Group {
  const len = heaveRest(axle);
  const [seat, body] = [18, len * 0.52];
  const plunger = mesh(ctx, `plunger ${axle}`, 'metal', () => [eye([0, 0, 0], 8), new THREE.CylinderGeometry(6, 6, len * 0.6, 14).rotateX(Math.PI / 2).translate(0, 0, len * 0.3 + 7), new THREE.CylinderGeometry(20, 20, 4, 24).rotateX(Math.PI / 2).translate(0, 0, seat - 2)]);
  const cylinder = group(mesh(ctx, `cylinder ${axle}`, 'nut', () => [eye([0, 0, len], 8), new THREE.CylinderGeometry(5, 5, 8, 14).rotateX(Math.PI / 2).translate(0, 0, len - 10), new THREE.CylinderGeometry(11, 11, body, 20).rotateX(Math.PI / 2).translate(0, 0, len - 13 - body / 2), new THREE.CylinderGeometry(20, 20, 4, 24).rotateX(Math.PI / 2).translate(0, 0, len - seat + 2)]));
  cylinder.name = 'cylinder';
  const spring = group(mesh(ctx, `spring ${axle}`, 'spring', () => [coil(16, 2.6, axle === 'front' ? 9 : 6, len - 2 * seat - 5)]));
  spring.name = 'spring';
  spring.position.z = (seat + 2.5) * S;
  const g = group(plunger, cylinder, spring);
  const turn = group(g);
  g.name = 'element';
  const [x, y, z] = POINTS[axle].heave;
  g.position.set(x * S, y * S, -z * S);
  return turn;
}
/** Puts the element between the rockers' pins (mm). */
export function poseHeave(o: THREE.Object3D | undefined, axle: Axle, left: THREE.Vector3, right: THREE.Vector3): void {
  const g = o?.getObjectByName('element');
  if (!g) return;
  const d = right.clone().sub(left);
  const long = d.length();
  const rest = heaveRest(axle);
  g.position.copy(left).multiplyScalar(S);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
  g.getObjectByName('cylinder')!.position.z = (long - rest) * S;
  g.getObjectByName('spring')!.scale.z = (long - 41) / (rest - 41);
}

/** Anti-roll bar: a tube across the car with a lever on each end, and a link down to each rocker. */
export function rollBar(axle: Axle, ctx: PartBuildContext): THREE.Group {
  const p = POINTS[axle];
  const [end, hinge] = p.bar;
  const out = group(mesh(ctx, `tube ${axle}`, 'metal', () => [new THREE.CylinderGeometry(8, 8, 2 * hinge[2] - 10, 18).rotateX(Math.PI / 2).translate(hinge[0], hinge[1], 0)]));
  for (const side of ['R', 'L'] as const) {
    const lever = mesh(ctx, `lever ${axle}`, 'alloy', () => [plate([[hinge[0], hinge[1], 13], [end[0], end[1], 7]], [], hinge[2] - 3, hinge[2] + 3)], side);
    lever.name = `lever${side}`;
    // The link stands beside the lever, in the fork of the rocker.
    const link = mesh(ctx, `droplink ${axle}`, 'metal', () => [eye(p.roll, 7.5), ball(end, 6), fromEye(p.roll, v(end), 3.6, 10)], side);
    link.name = `link${side}`;
    out.add(lever, link);
  }
  return out;
}

/* --------------------------------------------------------------- steering */

/** Radius of the pinion's pitch circle: how far the rack goes per radian of the steering wheel, mm. */
export const PINION = 8;
export function steeringRack(ctx: PartBuildContext): THREE.Group {
  const [x, y, z] = POINTS.front.rod[0];
  const slide = group(mesh(ctx, 'rackbar', 'metal', () => [new THREE.CylinderGeometry(9, 9, 2 * z - 18.4, 18).rotateX(Math.PI / 2).translate(x, y, 0)]));
  slide.name = 'slide';
  return group(
    mesh(ctx, 'rackcase', 'alloy', () => [
      revolve([[9.4, -78], [17, -78], [19, -70], [19, 70], [17, 78], [9.4, 78], [9.4, -78]], 28).translate(x, y, 0),
      revolve([[9.4, 0], [17, 0], [17, 26], [9.4, 26], [9.4, 0]], 24).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), COLUMN.dir)).translate(...COLUMN.from),
      ...[-1, 1].map((s) => box(x - 12, x + 12, 366, y - 12, s * 58 - 9, s * 58 + 9)),
    ]),
    slide,
  );
}
/** The column runs from the pinion above the rack back to the steering wheel. */
export const COLUMN = {
  from: [1572, 418, 0] as P3,
  to: [440, 610.46, 0] as P3,
  get dir(): THREE.Vector3 {
    return v(this.to).sub(v(this.from)).normalize();
  },
  at(s: number): THREE.Vector3 {
    return v(this.from).addScaledVector(this.dir, s);
  },
};
export function steeringColumn(ctx: PartBuildContext): THREE.Group {
  const long = v(COLUMN.from).distanceTo(v(COLUMN.to));
  // Along z of its own frame, from the pinion; `turn` spins in it.
  const turn = group(
    mesh(ctx, 'column', 'carbon', () => [new THREE.CylinderGeometry(11, 11, long - 90, 18).rotateX(Math.PI / 2).translate(0, 0, 45 + (long - 90) / 2)]),
    mesh(ctx, 'columnends', 'metal', () => [
      new THREE.CylinderGeometry(9, 9, 50, 16).rotateX(Math.PI / 2).translate(0, 0, 25),
      new THREE.CylinderGeometry(13, 13, 14, 6).rotateX(Math.PI / 2).translate(0, 0, 44),
      // The quick release: splines on which the steering wheel is pushed.
      revolve([[0, long - 50], [14, long - 50], [14, long - 24], [24, long - 24], [24, long - 16], [13, long - 16], [13, long], [0, long]], 24),
      ...Array.from({ length: 8 }, (_, i) => box(12, 16, -2, 2, long - 15, long).rotateZ((i * Math.PI) / 4)),
    ]),
  );
  turn.name = 'turn';
  const g = group(turn);
  const stand = group(g);
  g.position.copy(v(COLUMN.from)).multiplyScalar(S);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), COLUMN.dir);
  return stand;
}
/** Rack `rack` mm to the right; the column and the steering wheel turn with it. */
export function poseSteering(rackPart: THREE.Object3D | undefined, turning: (THREE.Object3D | undefined)[], rack: number): void {
  const slide = rackPart?.getObjectByName('slide');
  if (slide) slide.position.z = rack * S;
  for (const o of turning) {
    const turn = o?.getObjectByName('turn');
    if (turn) turn.rotation.z = -rack / PINION;
  }
}

/* ------------------------------------------------ what it all stands on */

/** Half width of the survival cell inside at the three brackets (measured on the model). */
const WALL = [172, 160, 150];
/** Brackets of the front rockers, the torsion bars' far ends and the anti-roll bar, on the walls of the survival cell. */
export function frontMounts(ctx: PartBuildContext): THREE.Group {
  const { rocker: [, y, z], anchor, bar } = POINTS.front;
  const { near, far } = FIXED.front;
  const right = (): Geo[] => [
    ...[near, far, anchor + 2].map((x, i) => plateX([[z, y, 20], [WALL[i] - 12, y, 12]], [[z, y, 13.8]], x - 5, x + 5)),
    // Half of the beam under the anti-roll bar, and the bearing on it.
    box(bar[1][0] - 12, bar[1][0] + 12, 513, 520, -0.5, 152),
    plate([[bar[1][0], bar[1][1], 13], [bar[1][0], 520, 9]], [[bar[1][0], bar[1][1], 8.2]], 30, 40),
  ];
  return group(mesh(ctx, 'mounts front', 'alloy', () => [...right(), ...right().map(mirrored)]));
}

/** Sections of the gearbox casing: x, half width, bottom, top. */
const CASE: [number, number, number, number][] = [
  [-1240, 150, 176, 470], [-1255, 150, 177, 470], [-1256, 140, 184, 462], [-1395, 122, 200, 450], [-1420, 118, 204, 440], [-1450, 114, 209, 398],
  [-1600, 106, 232, 396], [-1720, 84, 254, 394], [-1826, 64, 282, 392],
];
/** The outside of the gearbox: carries the rear suspension; what turns inside is still to be built. */
export function gearCase(ctx: PartBuildContext): THREE.Group {
  const p = POINTS.rear;
  const [, y, z] = p.rocker;
  const ring = ([x, w, lo, hi]: (typeof CASE)[number]): THREE.Vector3[] => {
    const c = 26;
    return [[w, lo + c], [w, hi - c], [w - c * 0.3, hi - c * 0.3], [w - c, hi], [-w + c, hi], [-w + c * 0.3, hi - c * 0.3], [-w, hi - c], [-w, lo + c], [-w + c * 0.3, lo + c * 0.3], [-w + c, lo], [w - c, lo], [w - c * 0.3, lo + c * 0.3]].map(([b, h]) => new THREE.Vector3(x, h, b));
  };
  const shell = (): Geo => {
    const rings = CASE.map(ring);
    const out: number[] = [];
    const tri = (...t: THREE.Vector3[]): void => t.forEach((q) => out.push(...q.toArray()));
    const n = rings[0].length;
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [rings[k][i], rings[k][(i + 1) % n], rings[k + 1][(i + 1) % n], rings[k + 1][i]];
      tri(a, b, c);
      tri(a, c, d);
    }
    for (let i = 1; i + 1 < n; i++) {
      tri(rings[0][0], rings[0][i + 1], rings[0][i]);
      const e = rings[rings.length - 1];
      tri(e[0], e[i], e[i + 1]);
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  };
  const metal = (): Geo[] => [
    // Rocker bearings, torsion bar sockets, anti-roll bar bearings, the output of the differential, the upper arm's bracket.
    ...[FIXED.rear.near, FIXED.rear.far].map((x) => plateX([[z, y, 19], [z - 8, 392, 16]], [[z, y, 13.8]], x - 5, x + 5)),
    plateX([[z, y, 19], [z, 400, 16]], [[z, y, 13.8]], p.anchor - 4, p.anchor + 8),
    plate([[p.bar[1][0], p.bar[1][1], 13], [p.bar[1][0], 394, 20]], [[p.bar[1][0], p.bar[1][1], 8.2]], 12, 22),
    revolve([[0, 62], [44, 62], [44, 84], [32, 110], [27, 110], [27, 75], [0, 75]], 32).translate(SHAFT[0][0], SHAFT[0][1], 0),
    // (Both reach back and down, behind the exhaust of the engine.)
    rod(v([p.upper[1][0] - 95, 370, 104]), v([p.upper[1][0], p.upper[1][1], p.upper[1][2] - 6]), 11),
    rod(v([p.upper[1][0] - 50, 300, 108]), v([p.upper[1][0], p.upper[1][1], p.upper[1][2] - 6]), 9),
  ];
  return group(mesh(ctx, 'case', 'carbon', () => [shell()]), mesh(ctx, 'mounts rear', 'alloy', () => [...metal(), ...metal().map(mirrored)]));
}

/* ------------------------------------------------------------------- pose */

export const FLIP = new THREE.Matrix4().makeScale(1, 1, -1);
/** Puts an object of the car's frame where the move `m` (mm, right side) takes it; the left one moves as in a mirror. */
export function place(o: THREE.Object3D | undefined, m: THREE.Matrix4, side: Side): void {
  if (!o) return;
  const q = side === 'L' ? FLIP.clone().multiply(m).multiply(FLIP) : m;
  q.decompose(o.position, o.quaternion, o.scale);
  o.position.multiplyScalar(S);
}
type Find = (id: string) => THREE.Object3D | undefined;
/** Everything of one corner that moves; `rig`: finds the group that holds the upright, the wheel and what is on them. */
export function poseCorner(axle: Axle, side: Side, c: Corner, part: Find, rig: Find): void {
  const id = (name: string): string => `${axle}${name}${side}`;
  place(part(id('UpperArm')), c.upper, side);
  place(part(id('LowerArm')), c.lower, side);
  place(part(id('Pushrod')), c.push, side);
  place(part(axle === 'front' ? `trackRod${side}` : `toeLink${side}`), c.rod, side);
  place(part(id('Rocker'))?.getObjectByName('turn'), c.rocker, side);
  place(rig(axle + side), c.upright, side);
  poseHose(part(id('BrakeHose')), axle, side, c);
  if (axle === 'rear') {
    const [i, o] = SHAFT.map(v);
    const shaft = carry(i, o, i, o.clone().applyMatrix4(c.upright));
    place(part(`shaftCover${side}`), shaft, side);
    place(rig(`shaft${side}`), shaft, side);
  }
  const bar = part(`${axle}RollBar`);
  const [hx, hy] = POINTS[axle].bar[1];
  place(bar?.getObjectByName(`lever${side}`), new THREE.Matrix4().makeTranslation(hx, hy, 0).multiply(new THREE.Matrix4().makeRotationZ(c.barTurn)).multiply(new THREE.Matrix4().makeTranslation(-hx, -hy, 0)), side);
  place(bar?.getObjectByName(`link${side}`), c.link, side);
}

/** Travel (mm) of the wheels against the body, and of the rack to the right. */
export interface CarPose {
  front: Record<Side, number>;
  rear: Record<Side, number>;
  rack: number;
}
export function poseSuspension(p: CarPose, part: Find, rig: Find): Record<Axle, Record<Side, Corner>> {
  const out = {} as Record<Axle, Record<Side, Corner>>;
  for (const axle of ['front', 'rear'] as const) {
    const rack = axle === 'front' ? p.rack : 0;
    const R = corner(axle, p[axle].R, rack);
    const L = p[axle].L === p[axle].R && rack === 0 ? R : corner(axle, p[axle].L, -rack);
    out[axle] = { R, L };
    poseCorner(axle, 'R', R, part, rig);
    poseCorner(axle, 'L', L, part, rig);
    poseHeave(part(`${axle}Heave`), axle, L.heave.clone().setZ(-L.heave.z), R.heave);
  }
  poseSteering(part('steeringRack'), [part('steeringColumn'), part('steeringWheel')], p.rack);
  return out;
}
