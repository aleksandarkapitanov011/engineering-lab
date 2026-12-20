/**
 * The wheels turn about their tyre's axis, but the model's rims, hubs and discs sit a few mm off it (2–8 mm,
 * each piece by its own amount): turning, they swung round the tyre, so the wheel seemed to hop. Each piece is
 * moved onto the axis: the middle of its outline (the farthest points round it) onto the tyre's.
 * Works in scene units, in the plane of the wheel (x, y); the axle is along z.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { anodised } from './look';
import { hexNut, place } from './fasteners';
import { mergeAll } from './rearBrake';

/** Circle through points (least squares, algebraic): its centre. */
function circleCentre(pts: THREE.Vector2[]): THREE.Vector2 {
  // x² + y² = a x + b y + c  →  centre (a/2, b/2)
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const B = [0, 0, 0];
  for (const p of pts) {
    const r = [p.x, p.y, 1];
    const w = p.x * p.x + p.y * p.y;
    for (let i = 0; i < 3; i++) {
      B[i] += r[i] * w;
      for (let j = 0; j < 3; j++) A[i][j] += r[i] * r[j];
    }
  }
  const det = (m: number[][]): number =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(A);
  const solve = (k: number): number => det(A.map((row, i) => row.map((x, j) => (j === k ? B[i] : x)))) / d;
  return new THREE.Vector2(solve(0) / 2, solve(1) / 2);
}

/**
 * Middle of a piece's outline round the axle: the farthest point in each of 90 directions from a first guess
 * (the box's middle), a circle through them, twice over. Valves, bolt heads and spokes inside the outline do
 * not pull it off as they would an average.
 */
export function outlineCentre(geo: THREE.BufferGeometry): THREE.Vector2 {
  const p = geo.attributes.position;
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  let c = new THREE.Vector2((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2);
  const N = 90;
  for (let pass = 0; pass < 2; pass++) {
    const far: (THREE.Vector2 | null)[] = new Array(N).fill(null);
    const farR = new Array(N).fill(-1);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - c.x;
      const y = p.getY(i) - c.y;
      const b = Math.min(N - 1, Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * N));
      const r = x * x + y * y;
      if (r > farR[b]) {
        farR[b] = r;
        far[b] = new THREE.Vector2(p.getX(i), p.getY(i));
      }
    }
    const pts = far.filter((q): q is THREE.Vector2 => q !== null);
    if (pts.length < N * 0.8) break; // not round: leave it
    c = circleCentre(pts);
  }
  return c;
}

/** Moves every piece of a wheel onto the axis of its tyre (`tyre`: the tyre's geometry, as the pieces). */
export function onTyreAxis(pieces: THREE.BufferGeometry[], tyre: THREE.BufferGeometry): void {
  const axis = outlineCentre(tyre);
  for (const g of pieces) {
    if (g === tyre) continue;
    const c = outlineCentre(g);
    const d = axis.clone().sub(c);
    // Only a correction of the model's small misplacements; anything far off is not a piece of the wheel.
    if (d.length() > 0.02 * Math.max(1, (tyre.boundingBox?.max.x ?? 0) - (tyre.boundingBox?.min.x ?? 0))) continue;
    g.translate(d.x, d.y, 0);
  }
}

/**
 * A bush on the rear axle's right-hand side (wheel frame, mm, axle along z): the model's spacer there (z 122–140,
 * bore 21.4 mm) hung round the axle (16.9 mm, the swingarm's) with 4.5 mm all round, held by nothing. The bush
 * fills the gap from just past the model's hub sleeve (which ends at z 104.8) to the spacer's outer face,
 * 0.4 mm clear of the axle and 0.2 mm inside the spacer's bore, its outer end chamfered.
 */
export function rearAxleBush(k: MaterialKit): THREE.Mesh {
  const [r0, r1, z0, z1] = [17.3, 21.2, 105.2, 140];
  const pts = [
    [r0, z0],
    [r1, z0],
    [r1, z1 - 0.8],
    [r1 - 0.8, z1],
    [r0, z1],
    [r0, z0],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  // (rotateX(+90°) takes y to z)
  const g = new THREE.LatheGeometry(pts, 48).rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, k.steel());
  m.name = 'axle-bush';
  m.scale.setScalar(S);
  return m;
}

/**
 * Where each wheel's tyre valve sits (in the wheel's own frame: angle from the front at rest, in a gap
 * between the spoke groups): the rim well's radius there and its middle across the wheel (measured).
 */
export const VALVES = {
  front: { angle: 56, rim: 187.1, z: 0 },
  rear: { angle: 123, rim: 195, z: -5 },
};

/**
 * A tyre valve: a metal bolt-in valve through the rim well, its stem pointing in towards the hub between two
 * spoke groups and leaning 15° to the right so the pump's chuck goes on beside the spokes. Inside the rim a
 * washer and a hex nut hold it; on its end the red cap. Built in mm in the wheel's frame (axle at the origin).
 */
export function tyreValve(k: MaterialKit, at: { angle: number; rim: number; z: number }): THREE.Group {
  const a = (at.angle * Math.PI) / 180;
  const radial = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  // (about the tangent, a positive turn takes the inward radial towards +z)
  const dir = radial.clone().negate().applyAxisAngle(new THREE.Vector3(-Math.sin(a), Math.cos(a), 0), (15 * Math.PI) / 180);
  const base = radial.clone().multiplyScalar(at.rim + 0.6).setZ(at.z);
  const lathe = (pts: number[][], seg = 24): THREE.BufferGeometry => {
    const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
    return place(g, base, dir);
  };
  const metal = [
    lathe([[2.2, 0], [6.8, 0], [6.8, 1.2], [2.2, 1.2]], 32), // washer
    place(hexNut(5.8, 4).translate(0, 3.2, 0), base, dir),
    lathe([[0, 0], [4, 0], [4, 17], [3.7, 17.5], [3.7, 23], [0, 23]]), // stem and its thread
  ];
  const cap = lathe([[0, 21.5], [4.7, 21.5], [4.9, 22.3], [4.9, 31], [4.3, 32.6], [2.5, 33.3], [0, 33.4]], 24);
  const mesh = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = name;
    return m;
  };
  const g = new THREE.Group();
  g.name = 'tyre-valve';
  g.add(mesh('tyre-valve:body', metal, k.chrome()), mesh('tyre-valve:cap', [cap], anodised(k, '#c4141a')));
  g.scale.setScalar(S);
  return g;
}
