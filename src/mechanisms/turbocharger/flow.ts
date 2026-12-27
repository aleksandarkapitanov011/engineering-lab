/** The ways of the air and of the gas through the turbocharger (world frame, mm): for the close-up and the figures. */
import * as THREE from 'three';
import { COMP, CWHEEL, GATE, TURB, TWHEEL } from './params';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
/** Distance of the middle of a scroll from the shaft, and its half-height, at angle a (degrees). */
function scroll(s: typeof COMP.scroll, a: number): { r: number; z: number } {
  const f = (a - s.from) / (s.to - s.from);
  const h = s.r0 + (s.r1 - s.r0) * f;
  return { r: s.outer0 + (s.outer1 - s.outer0) * f - h, z: s.flush + s.side * h };
}

/** Air: in along the shaft, through the wheel, round the scroll the way the wheel turns (clockwise) from angle `from`, out. */
export function airPath(from: number): THREE.Vector3[] {
  const s = COMP.scroll;
  const a0 = from + 70;
  const at = (a: number, r: number, z: number): THREE.Vector3 => V(r * Math.cos(a * DEG), r * Math.sin(a * DEG), z);
  const inlet = [130, 100, 70, 48].map((z) => at(a0, 17, z));
  const wheel = [at(a0 - 6, 17, 38), at(a0 - 25, 19, 30), at(a0 - 45, 24, 23), at(a0 - 62, CWHEEL.r2 + 3, 19), at(a0 - 72, 40, 20)];
  const round: THREE.Vector3[] = [];
  for (let a = from; a > s.to; a -= 10) {
    const q = scroll(s, a);
    round.push(at(a, q.r, q.z));
  }
  const [ox, oy, oz] = COMP.housing.outlet.end;
  const [dx, dy] = COMP.housing.outlet.dir;
  return [...inlet, ...wheel, ...round, V(ox - 30 * dx, oy - 30 * dy, oz), V(ox, oy, oz), V(ox + 45 * dx, oy + 45 * dy, oz)];
}

/** Gas: up through the flange, round the narrowing scroll to angle `until`, inwards through the wheel, out at the back. */
export function gasPath(until: number): THREE.Vector3[] {
  const s = TURB.scroll;
  const f = TURB.housing.flange;
  const at = (a: number, r: number, z: number): THREE.Vector3 => V(r * Math.cos(a * DEG), r * Math.sin(a * DEG), z);
  const round: THREE.Vector3[] = [];
  for (let a = s.from; a > until; a -= 10) {
    const q = scroll(s, a);
    round.push(at(a, q.r, q.z));
  }
  const u = until;
  return [V(f.x, f.y - 50, f.z), V(f.x, f.y, f.z), V(f.x, -30, f.z), ...round, at(u - 14, TWHEEL.r2 + 4, -41.5), at(u - 34, 23, -43), at(u - 48, 19, -48), at(u - 52, 17, -56), at(u - 54, 17, -66), at(u - 54, 19, -90), at(u - 54, 22, -140)];
}
/** Gas through the open wastegate: from the flange straight to the outlet. */
export function bypassPath(): THREE.Vector3[] {
  const f = TURB.housing.flange;
  const [x, y] = GATE.valve;
  return [V(f.x, f.y - 50, f.z), V(f.x, f.y, f.z), V(f.x, -30, f.z), V(x, y, -58), V(x, y, -70), V(x + 6, y + 2, -80), V(x + 18, y + 4, -95), V(x + 22, y + 4, -140)];
}
