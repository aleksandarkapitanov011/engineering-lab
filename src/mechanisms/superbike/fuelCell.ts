/**
 * The tank's insides: the painted tank is only a skin, so under it sits the fuel cell, a welded aluminium tank
 * that holds the fuel. Its top follows the skin from inside, its floor clears what is under it: over the
 * airbox it lies flat a little above the lid, behind the airbox it drops to clear only the rear fuel rail, and
 * at the back a narrow sump between the frame's rails goes down nearly to the rear cylinders. The fuel lies in
 * it with a level surface, filling the pockets under the skin up to that level: it shows in the section view.
 * The pump is screwed into the floor at the front, and its hose goes down to the inlet of the front fuel rail.
 *
 * Built in mm in the bike's frame and shown at the scale S. Measured on the model (what lies under the skin):
 * the engine at 577–690 for x 570–620 and 681–716 for x 630–690 within |z| 50, the frame's rails at
 * |z| 70–90, 746–764 high, the rear fuel rail and its regulator up to 810 at x 698–716, the airbox lid on
 * y = 889 − 0.0722 (x − 858) from x 734 to 983, its snorkel up to 865 in front, the steering head's carbon
 * cover from x 1035; the seat's nose up to x 578 at 800–840.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { aluminium, fuel, rubber } from './look';
import { RAIL_INLET } from './fuelRail';
import { between, hexAt, hoseAlong, mergeAll } from './rearBrake';
import { S } from './params';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The cell's ends (x), the wall, the clearance under the skin, the narrowest column, the widest. */
const CELL = { x0: 588, x1: 1028, wall: 2, under: 2.5, min: 12, maxHalf: 118 };
/** The sump at the back: its half width, its floor (a line in x), where it ends, the shelf beside it. */
const SUMP = { half: 55, blend: 8, y620: 700, rise: 0.43, end: 688, shelf: 818, maxHalf: 98 };
/** Over the airbox: from where (x), how high over its lid. */
const OVER = { from: 712, to: 724, gap: 8 };
/** The fuel's level (mm), and how far its surface keeps off the cell's walls (closer, the two flicker). */
const LEVEL = 935;
const FUEL_GAP = 1.5;
/** The filler's opening (no skin over it): its centre and how far round it the top lies flat, at what height. */
const FILLER = { x: 866, z: 0, r: 72, y: 986 };
/** The pump in the floor at the front. */
const PUMP = { x: 1004, z: 62, r: 25 };

const lidTop = (x: number): number => 888.97 - 0.0722 * (x - 858.04);
const smooth = (a: number, b: number, t: number): number => {
  const s = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
};

/** The floor's height at (x, z). */
function floorAt(x: number, z: number): number {
  const over = lidTop(x) + OVER.gap;
  const shelf = SUMP.shelf + (over - SUMP.shelf) * smooth(OVER.from, OVER.to, x);
  const sump = SUMP.y620 + (x - 620) * SUMP.rise;
  const inSump = (1 - smooth(SUMP.half - SUMP.blend, SUMP.half + SUMP.blend, Math.abs(z))) * (1 - smooth(SUMP.end - 4, SUMP.end + 4, x));
  return shelf + (sump - shelf) * inSump;
}

/** The skin's underside over a grid (mm): rasterised from the tank's paint (its two layers: the lower one). */
class Skin {
  static readonly STEP = 4;
  static readonly Z = 124;
  private readonly nz = (2 * Skin.Z) / Skin.STEP + 1;
  private readonly nx = Math.ceil((CELL.x1 + 8 - (CELL.x0 - 8)) / Skin.STEP) + 1;
  private readonly top = new Float32Array(this.nx * this.nz).fill(-Infinity);
  private readonly low = new Float32Array(this.nx * this.nz).fill(Infinity);

  constructor(tank: THREE.Object3D) {
    tank.updateMatrixWorld(true);
    const toLocal = new THREE.Matrix4().copy(tank.matrixWorld).invert();
    const tris: THREE.Vector3[][] = [];
    tank.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !/body_red/.test(o.name)) return;
      const M = new THREE.Matrix4().multiplyMatrices(toLocal, m.matrixWorld);
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      const p = g.attributes.position;
      for (let i = 0; i + 2 < p.count; i += 3)
        tris.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(M).divideScalar(S)));
    });
    // The top skin first, then the lowest layer within 10 mm under it.
    for (const pass of [0, 1]) for (const t of tris) this.raster(t, pass);
  }

  private raster([a, b, c]: THREE.Vector3[], pass: number): void {
    const det = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(det) < 1e-6) return;
    const x0 = CELL.x0 - 8;
    const i0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - x0) / Skin.STEP));
    const i1 = Math.min(this.nx - 1, Math.floor((Math.max(a.x, b.x, c.x) - x0) / Skin.STEP));
    const j0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) + Skin.Z) / Skin.STEP));
    const j1 = Math.min(this.nz - 1, Math.floor((Math.max(a.z, b.z, c.z) + Skin.Z) / Skin.STEP));
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const x = x0 + i * Skin.STEP;
        const z = -Skin.Z + j * Skin.STEP;
        const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / det;
        const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
        const k = i * this.nz + j;
        if (pass === 0) this.top[k] = Math.max(this.top[k], y);
        else if (y >= this.top[k] - 10) this.low[k] = Math.min(this.low[k], y);
      }
  }

  /** The skin's underside at (x, z), NaN where there is none (bilinear between the grid's points). */
  at(x: number, z: number): number {
    const fi = (x - (CELL.x0 - 8)) / Skin.STEP;
    const fj = (z + Skin.Z) / Skin.STEP;
    const i = Math.min(this.nx - 2, Math.max(0, Math.floor(fi)));
    const j = Math.min(this.nz - 2, Math.max(0, Math.floor(fj)));
    const s = fi - i;
    const t = fj - j;
    const v = (ii: number, jj: number): number => this.low[ii * this.nz + jj];
    const q = [v(i, j), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1)];
    if (q.some((y) => !Number.isFinite(y))) return NaN;
    return (q[0] * (1 - s) + q[1] * s) * (1 - t) + (q[2] * (1 - s) + q[3] * s) * t;
  }
}

/** The cell's top at (x, z): under the skin, and flat under the filler (whose opening has no skin). */
function topAt(skin: Skin, x: number, z: number): number {
  const d = Math.hypot(x - FILLER.x, z - FILLER.z);
  const y = skin.at(x, z) - CELL.under;
  if (d < FILLER.r) return Number.isFinite(y) ? Math.min(y, FILLER.y) : FILLER.y;
  return y;
}

/** A row across the cell at x: its half width (the widest it can be with a column at least CELL.min tall). */
function halfWidth(skin: Skin, x: number): number {
  const cap = x < OVER.to ? SUMP.maxHalf : CELL.maxHalf;
  let w = 0;
  for (let z = 0; z <= cap; z += 1) {
    const ok = [z, -z].every((zz) => topAt(skin, x, zz) - floorAt(x, zz) >= CELL.min);
    if (!ok) break;
    w = z;
  }
  return w;
}

const NZ = 40;
/** A ring round the cell's section at x (mm): the floor from −z to +z, the top back (anticlockwise in z, y). */
function ring(skin: Skin, x: number, half: number, inset: number, cut = Infinity): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const h = half - inset;
  const zs = Array.from({ length: NZ + 1 }, (_, i) => -h + (2 * h * i) / NZ);
  // Inset square to the surface, not just upwards (steep walls would come out nearly on each other): the
  // highest floor and the lowest top round each point, within `inset` (where there is skin over it).
  const near = inset === 0 ? [[0, 0]] : [-1, 0, 1].flatMap((a) => [-1, -0.5, 0, 0.5, 1].map((b) => [a * inset, b * inset]));
  const bottom = zs.map((z) => Math.max(...near.map(([dx, dz]) => floorAt(x + dx, z + dz))) + inset);
  const ceiling = (z: number): number => Math.min(...near.map(([dx, dz]) => topAt(skin, x + dx, z + dz)).filter(Number.isFinite), topAt(skin, x, z));
  // (No skin found at all – a gap in the grid at the very edge – closes the column.)
  const top = zs.map((z, i) => {
    const y = Math.min(cut, ceiling(z) - inset);
    return Number.isFinite(y) ? Math.max(bottom[i], y) : bottom[i];
  });
  zs.forEach((z, i) => pts.push(new THREE.Vector3(x, bottom[i], z)));
  for (let i = NZ; i >= 0; i--) pts.push(new THREE.Vector3(x, top[i], zs[i]));
  return pts;
}

/** A closed solid lofted through the rings (in x order), its faces outwards (or inwards if `inward`). */
function closed(rings: THREE.Vector3[][], inward: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const push = (...ps: THREE.Vector3[]): void => {
    for (const p of inward ? [ps[0], ps[2], ps[1]] : ps) pos.push(p.x, p.y, p.z);
  };
  for (let r = 0; r + 1 < rings.length; r++) {
    const A = rings[r];
    const B = rings[r + 1];
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      push(A[i], B[i], B[j]);
      push(A[i], B[j], A[j]);
    }
  }
  // The ends: the ring triangulated, faced back (first) and forwards (last).
  for (const [ring, dir] of [
    [rings[0], -1],
    [rings[rings.length - 1], 1],
  ] as const) {
    const flat = ring.map((p) => new THREE.Vector2(p.z, p.y));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const n = new THREE.Vector3().crossVectors(ring[b].clone().sub(ring[a]), ring[c].clone().sub(ring[a]));
      if (n.x * dir >= 0) push(ring[a], ring[b], ring[c]);
      else push(ring[a], ring[c], ring[b]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function fuelCell(k: MaterialKit, tank: THREE.Object3D): THREE.Group {
  const skin = new Skin(tank);
  const xs: number[] = [];
  for (let x = CELL.x0; x < CELL.x1; x += 4) xs.push(x);
  xs.push(CELL.x1);
  // Half widths along the cell, smoothed (never wider than the room there).
  const raw = xs.map((x) => halfWidth(skin, x));
  const half = raw.map((w, i) => Math.min(w, ...[-2, -1, 1, 2].map((d) => raw[Math.min(raw.length - 1, Math.max(0, i + d))] + 3 * Math.abs(d))));
  const { wall } = CELL;
  const last = xs.length - 1;
  const at = (i: number, inset: number): number => (i === 0 ? xs[0] + inset : i === last ? xs[last] - inset : xs[i]);
  const outer = closed(xs.map((_, i) => ring(skin, at(i, 0), half[i], 0)), false);
  const inner = closed(xs.map((_, i) => ring(skin, at(i, wall), half[i], wall)), true);
  const fuelBody = closed(xs.map((_, i) => ring(skin, at(i, wall + FUEL_GAP), half[i], wall + FUEL_GAP, LEVEL)), false);

  // The pump: a flange screwed under the floor, its outlet, and the hose to the front rail's inlet.
  const floorY = floorAt(PUMP.x, PUMP.z);
  const down = new THREE.Vector3(0, -1, 0);
  const c = new THREE.Vector3(PUMP.x, floorY, PUMP.z);
  const pump = [between(PUMP.r, c.clone().setY(floorY + 0.5), c.clone().setY(floorY - 3.5), 40)];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    pump.push(hexAt(3.5, 2.5, new THREE.Vector3(PUMP.x + (PUMP.r - 5) * Math.cos(a), floorY - 3.5, PUMP.z + (PUMP.r - 5) * Math.sin(a)), down));
  }
  const outlet = new THREE.Vector3(PUMP.x, floorY - 3.5, PUMP.z + 8);
  pump.push(between(5, outlet, outlet.clone().setY(outlet.y - 6), 20), between(3.4, outlet.clone().setY(outlet.y - 6), outlet.clone().setY(outlet.y - 14), 16));
  const start = outlet.clone().setY(outlet.y - 14);
  const end = RAIL_INLET.clone().setZ(RAIL_INLET.z + 1); // on the inlet's nipple, just clear of its end
  const hose = hoseAlong(
    [start, start.clone().add(new THREE.Vector3(0, -22, 4)), new THREE.Vector3(1001, 830, 96), new THREE.Vector3(997, 800, 104), end.clone().add(new THREE.Vector3(0, 2, 14)), end],
    4.2,
  );
  const g = new THREE.Group();
  g.name = 'fuel-cell';
  // The big lofts have one attribute set (position, normal) and too many vertices for mergeAll's spreads.
  const mesh = (name: string, list: THREE.BufferGeometry[], m: THREE.Material, big = false): void => {
    const o = new THREE.Mesh(big ? mergeGeometries(list)! : mergeAll(list), m);
    o.name = `fuel-cell:${name}`;
    g.add(o);
  };
  mesh('shell', [outer, inner], aluminium(k), true);
  mesh('fuel', [fuelBody], fuel(k), true);
  mesh('pump', [...pump, ...hose.ends], aluminium(k));
  mesh('hose', [hose.tube], rubber(k));
  g.scale.setScalar(S);
  return g;
}
