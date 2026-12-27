/** What the source model of the cockpit lacks: cushions and harness on the seat, pedals on the floor. Jet's frame, mm. */
import * as THREE from 'three';
import type { Piece } from './engineLooks';
import { lerp, loft, rod, type P, type V3 } from './engineShapes';
import { box, each, shaped } from './lines';
import { join, track } from './wires';

/** The seat's surface from the top of the back to the front of the pan: [x, y] in the middle plane, straight across. */
const SEAT: P[] = [
  [7932, 2800],
  [8067, 2275],
  [8100, 2201],
  [8150, 2160],
  [8200, 2148],
  [8372, 2148],
];
const LENGTHS = SEAT.slice(1).map(([x, y], i) => Math.hypot(x - SEAT[i][0], y - SEAT[i][1]));

/** The point `s` mm down the seat from the top of its back, `up` mm above the surface, at z; and the way up there. */
function onSeat(s: number, z: number, up: number): { p: V3; n: V3 } {
  let i = 0;
  while (i < LENGTHS.length - 1 && s > LENGTHS[i]) s -= LENGTHS[i++];
  const [[x0, y0], [x1, y1]] = [SEAT[i], SEAT[i + 1]];
  const n: V3 = [(y0 - y1) / LENGTHS[i], (x1 - x0) / LENGTHS[i], 0];
  const t = s / LENGTHS[i];
  return { p: [lerp(x0, x1, t) + n[0] * up, lerp(y0, y1, t) + n[1] * up, z], n };
}

const PAD = 34;
/** A stuffed cushion on the seat from s0 to s1 and from z0 to z1. */
function cushion(s0: number, s1: number, z0: number, z1: number, high = PAD): THREE.BufferGeometry {
  const zs = [0, 0.03, 0.12, 0.5, 0.88, 0.97, 1];
  const puff = (t: number): number => Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 5));
  const at = (a: number, b: number, up: number): V3 => onSeat(lerp(s0, s1, a), lerp(z0, z1, b), up - 1.5).p;
  return loft([0, 0.04, 0.14, 0.5, 0.86, 0.96, 1].map((a) => [...zs.map((b) => at(a, b, 3 + (high - 3) * puff(a) * puff(b))), ...zs.map((b) => at(a, b, 0)).reverse()]));
}

/** A strap through points, each with the way up there; `wide` across, 3 mm thick. */
function belt(list: { p: V3; n: V3 }[], wide: number): THREE.BufferGeometry {
  const { curve } = track(list.map((q) => q.p));
  const steps = 6 * (list.length - 1);
  return loft(
    Array.from({ length: steps + 1 }, (_, k) => {
      const p = curve.getPoint(k / steps);
      const f = (k / steps) * (list.length - 1);
      const i = Math.min(Math.floor(f), list.length - 2);
      const n = new THREE.Vector3(...list[i].n).lerp(new THREE.Vector3(...list[i + 1].n), f - i);
      const across = new THREE.Vector3().crossVectors(curve.getTangent(k / steps), n).normalize();
      n.normalize();
      return [
        [-1, 0],
        [1, 0],
        [1, 3],
        [-1, 3],
      ].map(([u, v]) => p.clone().addScaledVector(across, (u * wide) / 2).addScaledVector(n, v).toArray());
    }),
  );
}

/** Where the four straps meet: over the middle of the pan's cushion. */
const BUCKLE = 776;
export function cushions(): Piece {
  return join(pads(), harness());
}
export const pads = (): Piece => ({
  cloth: [
    cushion(95, 235, -178, 178),
    cushion(241, 381, -178, 178),
    cushion(387, 520, -178, 178),
    cushion(640, 813, -178, 178),
    cushion(819, 900, -178, -62),
    cushion(819, 900, 62, 178),
  ],
});
export function harness(): Piece {
  const over = PAD + 5;
  const lock = onSeat(BUCKLE, 0, over);
  return join(
    {
      bolt: [shaped(lock.p, lock.n, [[0, 0], [38, 0], [38, 11], [34, 15], [0, 15]])],
      red: [shaped(onSeat(BUCKLE, 0, over + 15.5).p, lock.n, [[0, 0], [20, 0], [20, 5], [17, 7], [0, 7]], 14)],
    },
    each((s) => {
      // Shoulder strap: from the top edge of the back over the cushions to the buckle. Lap strap: from the side of the pan.
      const shoulder = [onSeat(4, s * 82, 5), onSeat(66, s * 82, 30), onSeat(125, s * 81, over + 1), onSeat(190, s * 80, over + 1), onSeat(310, s * 78, over), onSeat(450, s * 70, over), onSeat(590, s * 56, over + 24), onSeat(690, s * 42, over + 3), onSeat(BUCKLE - 24, s * 24, over + 3)];
      const lap = [onSeat(604, s * 172, 8), onSeat(628, s * 171, 36), onSeat(664, s * 162, over + 3), onSeat(716, s * 108, over + 1), onSeat(BUCKLE - 4, s * 34, over + 3)];
      const slide = onSeat(400, s * 72.6, over + 0.6);
      const side = new THREE.Vector3(...slide.n).cross(new THREE.Vector3(0, 0, 1)).normalize();
      const frame = new THREE.Matrix4().makeBasis(side, new THREE.Vector3(...slide.n), new THREE.Vector3(0, 0, 1)).setPosition(...slide.p);
      return {
        webbing: [belt(shoulder, 44), belt(lap, 44)],
        bolt: [new THREE.BoxGeometry(34, 6, 58).translate(0, 3, 0).applyMatrix4(frame), rod(onSeat(604, s * 172, 1).p, onSeat(604, s * 172, 14).p, 14, 14)],
      };
    }),
  );
}

/** The two pedals of the rudders: on an axle across the floor, each with a ribbed plate for the sole and a toe strap. */
export const PEDAL_FLOOR = 1895;
/** Middle of their axle: x, y. */
export const PEDAL_AXLE: P = [8905, PEDAL_FLOOR + 32];
export const pedals = (): Piece => join(pedalAxle(), each(pedal));
export const pedalAxle = (): Piece => ({
  steel: [rod([...PEDAL_AXLE, -232], [...PEDAL_AXLE, 232], 9, 12)],
  unit: [-222, -78, 78, 222].map((z) => box(PEDAL_AXLE[0] - 22, PEDAL_AXLE[0] + 22, PEDAL_FLOOR + 1, PEDAL_FLOOR + 48, z - 6, z + 6)),
});
/** One of them, `s`: 1 the right one, −1 the left one. */
export function pedal(s: number): Piece {
  const axle = PEDAL_AXLE;
  const z = s * 150;
  // The plate leans forward: along (dx, dy) from its heel.
  const [dx, dy] = [0.42, 0.9075];
  const at = (u: number, v: number, w: number): V3 => [axle[0] + u * dx - v * dy, axle[1] + u * dy + v * dx, z + w];
  const slab = (u0: number, u1: number, v0: number, v1: number, half: number): THREE.BufferGeometry =>
    loft([-half, half].map((w) => [at(u0, v0, w), at(u1, v0, w), at(u1, v1, w), at(u0, v1, w)]));
  const strap = [at(92, 14, -s * 49), at(98, 44, -s * 50), at(102, 62, 0), at(98, 44, s * 50), at(92, 14, s * 49)];
  return {
    steel: [slab(-4, 40, 0, 9, 14), slab(18, 138, 9, 15, 50)],
    cable: [26, 45, 64, 83, 102, 121].map((u) => slab(u, u + 9, 15, 19, 46)),
    webbing: [belt(strap.map((p, i) => ({ p, n: ([[0, 0, -s], [-0.6, 0.3, -s * 0.7], [-0.91, 0.42, 0], [-0.6, 0.3, s * 0.7], [0, 0, s]] as V3[])[i] })), 26)],
  };
}
