/**
 * Touch-down in numbers and the pose of the whole jet at every moment of it: a short lift-off (the struts grow longer when
 * the wing carries the jet), the way down, the main wheels first, then the nose, the brakes, a turn off the runway.
 * The masses, speeds and the strut's gas and oil are assumed, typical for the class; the strut's travel is calculated from them.
 */
import * as THREE from 'three';
import { DOWN, MAIN, NOSE, REST, lever, onLeg, smooth, type Stance } from './gear';
import type { V3 } from './engineShapes';
import { R_MAIN, R_NOSE } from './params';
import { G } from './physics';

/** Mass at landing (little fuel left), kg; speed on the runway, km/h; speed downwards, m/s. */
export const LANDING = { mass: 12500, speed: 235, sink: 1.8 };
/** What has to be turned into heat until the jet stands, MJ. */
export const ENERGY = (0.5 * LANDING.mass * (LANDING.speed / 3.6) ** 2) / 1e6;

/** Part of the weight that the main legs carry when the jet stands. */
const SHARE = 0.9;
/**
 * One main strut: `out` is how much longer it is in flight than under the standing jet (m); the gas column's length when it is all out (m);
 * the damping by the oil, N/(m/s)², on the way in and on the way out.
 */
export const STRUT = { out: 0.03, gas: 0.252, in: 7e3, back: 900e3 };
const LEG_MASS = (SHARE * LANDING.mass) / 2;
/** Gas pressed together quickly (exponent 1.1); standing, it carries the leg's share of the weight. */
const PRELOAD = LEG_MASS * G * ((STRUT.gas - STRUT.out) / STRUT.gas) ** 1.1;
export const gasForce = (s: number): number => PRELOAD * (STRUT.gas / (STRUT.gas - s)) ** 1.1;

/** The strut after a touch-down at `sink` m/s, every 5 ms: how far it is pressed in from its full length (m), and its force (N). The wing lets go of the jet in 0.9 s. */
export function touchDown(sink: number): { s: number; force: number }[] {
  const out: { s: number; force: number }[] = [];
  const dt = 0.0005;
  let [s, v] = [0, sink];
  for (let i = 0; i <= 8000; i++) {
    const force = Math.max(0, gasForce(s) + (v > 0 ? STRUT.in : -STRUT.back) * v * v);
    if (i % 10 === 0) out.push({ s, force });
    v += (G * smooth((i * dt) / 0.9) - (s > 0 || v > 0 ? force : 0) / LEG_MASS) * dt;
    s = Math.max(0, s + v * dt);
  }
  return out;
}
export const impact = touchDown(LANDING.sink);
/** (Shown at half the speed it happens at.) */
export const SLOW = 0.5;
/** The moments of the motion, s. */
export const AT = { up: 0.4, down: 2.6, touch: 3.8, nose: 5.4, brake: 7.6, slow: 11, turn: 11.4, stop: 15, end: 16 };
const GAP = 260;

/** How far the main struts are pressed in from where they stand, mm (< 0: longer). */
export function squeeze(t: number): number {
  const out = -1000 * STRUT.out;
  if (t < AT.touch) return out * smooth((t - AT.up) / 1.2);
  const i = Math.min(impact.length - 1, ((t - AT.touch) * SLOW) / 0.005);
  const [a, b] = [impact[Math.floor(i)].s, impact[Math.ceil(i)].s];
  // (The rest of the way to the standing jet: the nose has come down and the last lift is gone.)
  return (out + 1000 * (a + (b - a) * (i - Math.floor(i)))) * (1 - smooth((t - AT.brake) / 2));
}
/** Height of the main wheels above the runway, mm. */
export function gap(t: number): number {
  if (t < AT.down) return GAP * smooth((t - AT.up - 0.7) / (AT.down - AT.up - 0.7));
  const long = AT.touch - AT.down;
  const u = Math.min(1, (t - AT.down) / long);
  return GAP * (2 * u ** 3 - 3 * u ** 2 + 1) - long * 1000 * LANDING.sink * SLOW * (u ** 3 - u ** 2);
}
const NOSE_UP = 7;
/** Nose up, degrees. After the nose wheels have touched it dips, comes back, and dips a little again while the brakes work. */
export function pitch(t: number): number {
  const down = NOSE_UP * smooth((t - 0.2) / 1.6) * (1 - smooth((t - AT.nose) / 2));
  const q = t - AT.nose - 1.75;
  const dip = q > 0 ? -0.45 * Math.exp(-2 * q) * Math.sin(4.5 * q) : 0;
  const braking = -0.35 * (smooth((t - AT.brake) / 0.7) - smooth((t - AT.slow + 0.6) / 0.8));
  return down + dip * smooth((AT.brake + 2 - t) / 1) + braking;
}
/** The nose wheels to the right, degrees; the plates of the air brakes and the flaps, 0…1. */
export const steer = (t: number): number => 30 * Math.sin((2 * Math.PI * (t - AT.turn)) / (AT.stop - AT.turn)) * (t > AT.turn && t < AT.stop ? smooth((t - AT.turn) / 0.5) * smooth((AT.stop - t) / 0.5) : 0);
export const braked = (t: number): number => smooth((t - AT.touch - 0.6) / 1.2) - smooth((t - AT.slow) / 1.2);
export const flapped = (t: number): number => smooth(t / 1.8) - smooth((t - AT.slow - 0.6) / 2.4);

/** The place of the jet as it is built (mm, the frame of the parts): the main wheels stay at one spot of the runway. */
export function place(t: number): THREE.Matrix4 {
  const c = squeeze(t);
  const [x, y] = onLeg(R_MAIN).map((v, i) => v - DOWN[i] * c);
  const m = new THREE.Matrix4().makeTranslation(onLeg(R_MAIN)[0], R_MAIN + gap(t), 0);
  return m.multiply(new THREE.Matrix4().makeRotationZ((pitch(t) * Math.PI) / 180)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, 0));
}
/** The nose strut hangs lower in flight by this angle of its lever. */
const DROOP = -5;
/** The angle of the nose lever at which its wheels stand on the runway, or DROOP when they do not reach it. */
export function noseLift(at: THREE.Matrix4): number {
  const height = (deg: number): number => new THREE.Vector3(...(NOSE.axle as V3)).applyMatrix4(lever(deg)).applyMatrix4(at).y - R_NOSE;
  let [a, b] = [DROOP, NOSE.most as number];
  if (height(a) >= 0) return a;
  for (let i = 0; i < 24; i++) {
    const mid = (a + b) / 2;
    if (height(mid) < 0) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}
export const stanceAt = (t: number): Stance => ({ ...REST, press: squeeze(t) / MAIN.stroke, dip: noseLift(place(t)) / NOSE.most, steer: steer(t) });

/** Turning speed of the wheels (rad/s, as shown): rolling before lift-off, still in the air, spun up at touch-down, braked, rolling slowly. */
const rolling = (t: number, touch: number): number => 5 * (1 - smooth((t - 1.2) / 1.2)) + smooth((t - touch) / 0.25) * (5 + 21 * (1 - smooth((t - AT.brake) / (AT.slow - AT.brake))));
/** Where the nose wheels meet the runway. */
export const NOSE_TOUCH = ((): number => {
  for (let t = AT.nose; t < AT.brake; t += 0.01) if (noseLift(place(t)) > DROOP + 1e-6) return t;
  return AT.brake;
})();
const table = (touch: number, k: number): number[] => {
  const out = [0];
  for (let t = 0; t < AT.end - 1e-9; t += 0.02) out.push(out[out.length - 1] + rolling(t + 0.01, touch) * k * 0.02);
  // Whole turns in one run, so that the loop does not jump.
  const whole = (Math.round(out[out.length - 1] / (2 * Math.PI)) * 2 * Math.PI) / out[out.length - 1];
  return out.map((v) => v * whole);
};
const TURNED = { main: table(AT.touch, 1), nose: table(NOSE_TOUCH, R_MAIN / R_NOSE) };
/** Angle of a wheel, rad. */
export function rolled(kind: keyof typeof TURNED, t: number): number {
  const list = TURNED[kind];
  const i = Math.min(list.length - 1, t / 0.02);
  return list[Math.floor(i)] + (list[Math.ceil(i)] - list[Math.floor(i)]) * (i - Math.floor(i));
}
