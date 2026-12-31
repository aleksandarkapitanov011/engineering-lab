/**
 * Double wishbone suspension of one front wheel as rigid links: two arms that swing about their axes on the body, a
 * knuckle between their outer ball joints and a track rod that decides how far the knuckle is steered. Every joint is
 * found in closed form, so a pose costs nothing and never drifts.
 *
 * Frame of the points, mm: x outwards, y up, z forwards.
 */
export type V3 = [number, number, number];
/** Rotation as three rows and a shift: p′ = R p + t, from the position at rest. */
export interface Rigid {
  r: [V3, V3, V3];
  t: V3;
}

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const l = norm(a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const apply = (m: Rigid, p: V3): V3 => [dot(m.r[0], p) + m.t[0], dot(m.r[1], p) + m.t[1], dot(m.r[2], p) + m.t[2]];
export const turn = (m: Rigid, d: V3): V3 => [dot(m.r[0], d), dot(m.r[1], d), dot(m.r[2], d)];

/** Turning by `a` rad about the line through `at` along the unit vector `u`. */
export function about(at: V3, u: V3, a: number): Rigid {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const k = 1 - c;
  const [x, y, z] = u;
  const r: Rigid['r'] = [
    [c + k * x * x, k * x * y - s * z, k * x * z + s * y],
    [k * x * y + s * z, c + k * y * y, k * y * z - s * x],
    [k * x * z - s * y, k * y * z + s * x, c + k * z * z],
  ];
  return { r, t: sub(at, turn({ r, t: [0, 0, 0] }, at)) };
}
/** First `a`, then `b`. */
export function chain(a: Rigid, b: Rigid): Rigid {
  const col = (i: number): V3 => [a.r[0][i], a.r[1][i], a.r[2][i]];
  const row = (k: 0 | 1 | 2): V3 => [dot(b.r[k], col(0)), dot(b.r[k], col(1)), dot(b.r[k], col(2))];
  return { r: [row(0), row(1), row(2)], t: apply(b, a.t) };
}
/** The shortest turn that takes the segment a0→b0 onto the line a1→b1, with a0 landing on a1. */
export function align(a0: V3, b0: V3, a1: V3, b1: V3): Rigid {
  const [u, v] = [unit(sub(b0, a0)), unit(sub(b1, a1))];
  const w = cross(u, v);
  const s = norm(w);
  const m = s < 1e-12 ? about(a0, [1, 0, 0], 0) : about(a0, unit(w), Math.atan2(s, dot(u, v)));
  return { r: m.r, t: plus(m.t, sub(a1, a0)) };
}

/**
 * The angle by which `p` must turn about the line (at, u) to be at distance `l` from `q`; the solution nearer to zero.
 * NaN when the link is too short or too long.
 */
export function reach(at: V3, u: V3, p: V3, q: V3, l: number): number {
  const d = sub(p, at);
  const h = dot(d, u);
  const a = plus(d, u, -h);
  const b = cross(u, a);
  const e = sub(q, plus(at, u, h));
  // |a cos + b sin − e|² = l²
  const [A, B] = [2 * dot(a, e), 2 * dot(b, e)];
  const C = dot(a, a) + dot(e, e) - l * l;
  const f = Math.atan2(B, A);
  const g = Math.acos(C / Math.hypot(A, B));
  const wrap = (v: number): number => Math.atan2(Math.sin(v), Math.cos(v));
  const [x, y] = [wrap(f + g), wrap(f - g)];
  return Math.abs(x) < Math.abs(y) ? x : y;
}

export interface WishbonePoints {
  /** Bushes of the arms on the body, front and rear, and the outer ball joints. */
  lowerFront: V3;
  lowerRear: V3;
  lowerBall: V3;
  upperFront: V3;
  upperRear: V3;
  upperBall: V3;
  /** Track rod: ball at the knuckle and ball at the end of the steering rack. */
  tieOuter: V3;
  tieInner: V3;
  /** Middle of the wheel, and the radius of the loaded tyre. */
  wheel: V3;
  tyreR: number;
  /** Coil-over: eye on the lower arm, mount on the body. */
  damperLow: V3;
  damperTop: V3;
  /** Anti-roll bar: ball of the link on the lower arm, ball at the end of the bar, a point on the bar's axis. */
  linkLow: V3;
  linkTop: V3;
  barAxis: V3;
}

export interface WishbonePose {
  lower: Rigid;
  upper: Rigid;
  knuckle: Rigid;
  tie: Rigid;
  /** The coil-over's lower half goes with its eye, the upper half stays on its mount; both point along the same line. */
  damperLow: Rigid;
  damperTop: Rigid;
  link: Rigid;
  bar: Rigid;
  /** Length between the eyes of the coil-over, mm, and the bar's turn, rad. */
  damper: number;
  barTurn: number;
  /** Rise of the wheel's middle, mm; camber (top outwards +) and toe-in (+), degrees; the wheel's own middle. */
  rise: number;
  camber: number;
  toe: number;
  wheel: V3;
}

const DEG = Math.PI / 180;

/** The pose with the lower arm turned by `angle` rad (up +) and the rack moved by `rack` mm (outwards +). */
export function poseAt(p: WishbonePoints, angle: number, rack = 0): WishbonePose {
  const lu = unit(sub(p.lowerFront, p.lowerRear));
  const uu = unit(sub(p.upperFront, p.upperRear));
  // (the ball stands outwards of an axis that points forwards: turning up is positive about it)
  const lower = about(p.lowerFront, lu, angle);
  const low = apply(lower, p.lowerBall);
  const upper = about(p.upperFront, uu, reach(p.upperFront, uu, p.upperBall, low, norm(sub(p.upperBall, p.lowerBall))));
  const up = apply(upper, p.upperBall);
  const free = align(p.lowerBall, p.upperBall, low, up);
  const inner = plus(p.tieInner, [rack, 0, 0]);
  const king = unit(sub(up, low));
  const steer = reach(low, king, apply(free, p.tieOuter), inner, norm(sub(p.tieOuter, p.tieInner)));
  const knuckle = chain(free, about(low, king, steer));
  const eye = apply(lower, p.damperLow);
  const lineTo = align(p.damperTop, p.damperLow, p.damperTop, eye);
  const k = apply(lower, p.linkLow);
  const barTurn = reach(p.barAxis, [1, 0, 0], p.linkTop, k, norm(sub(p.linkTop, p.linkLow)));
  const bar = about(p.barAxis, [1, 0, 0], barTurn);
  const axle = turn(knuckle, [1, 0, 0]);
  const wheel = apply(knuckle, p.wheel);
  return {
    lower, upper, knuckle, bar,
    tie: align(p.tieInner, p.tieOuter, inner, apply(knuckle, p.tieOuter)),
    damperLow: { r: lineTo.r, t: sub(eye, turn(lineTo, p.damperLow)) },
    damperTop: lineTo,
    link: align(p.linkLow, p.linkTop, k, apply(bar, p.linkTop)),
    damper: norm(sub(eye, p.damperTop)),
    barTurn,
    rise: wheel[1] - p.wheel[1],
    camber: -Math.asin(axle[1]) / DEG,
    // (toe-in turns the front of the left wheel inwards: its axle then points forwards)
    toe: Math.atan2(axle[2], axle[0]) / DEG,
    wheel,
  };
}

/** The pose with the wheel raised by `rise` mm. */
export function poseAtRise(p: WishbonePoints, rise: number, rack = 0): WishbonePose {
  // (two different first guesses, also for rise = 0: steering alone lifts the wheel a little)
  const l = norm(sub(p.lowerBall, p.lowerFront));
  let [a, b] = [(rise + 1) / l, rise / l];
  let [fa, fb] = [poseAt(p, a, rack).rise - rise, poseAt(p, b, rack).rise - rise];
  for (let i = 0; i < 20 && Math.abs(fb) > 1e-9 && fa !== fb; i++) {
    const c = b - (fb * (b - a)) / (fb - fa);
    [a, fa] = [b, fb];
    [b, fb] = [c, poseAt(p, c, rack).rise - rise];
  }
  return poseAt(p, b, rack);
}

/** Movement of the coil-over per movement of the wheel. */
export const motionRatio = (p: WishbonePoints, rise = 0, h = 0.5): number => (poseAtRise(p, rise - h).damper - poseAtRise(p, rise + h).damper) / (2 * h);

/** Angles of the steering axis at rest: inclination and caster, deg; scrub radius and trail on the ground, mm. */
export function steeringAxis(p: WishbonePoints): { inclination: number; caster: number; scrub: number; trail: number } {
  const d = sub(p.upperBall, p.lowerBall);
  const k = (p.wheel[1] - p.tyreR - p.lowerBall[1]) / d[1];
  const g = plus(p.lowerBall, d, k);
  return { inclination: Math.atan2(-d[0], d[1]) / DEG, caster: Math.atan2(-d[2], d[1]) / DEG, scrub: p.wheel[0] - g[0], trail: g[2] - p.wheel[2] };
}
