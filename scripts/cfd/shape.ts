/**
 * What the wind meets: the bike as the app shows it (every part, wheels straight, at rest) with the rider on it, cut
 * into the cubes of the calculation grid.
 *
 * The solver's frame: i downstream (against the bike's x), j up from the road, k to the rider's right.
 */
import * as THREE from 'three';
import { getMechanism } from '../../src/core/registry';
import '../../src/mechanisms/index';
import { FW, RW, S } from '../../src/mechanisms/superbike/params';
import { MechanismScene } from '../../src/three/mechanismScene';
import { riderDistance, riderMesh } from './rider';

/** The road: the lowest point of the tyres (mm, in the bike's frame). */
export const ROAD = 37;

export interface Grid {
  /** Cell size (mm) and cells along the stream, up and across. */
  h: number;
  nx: number;
  ny: number;
  nz: number;
  /** Bike x of the upstream face (mm). */
  front: number;
}
/** Middle of cell (i, j, k) in the bike's frame (mm). Layer j = 0 is the road itself. */
export const cellAt = (g: Grid, i: number, j: number, k: number): [number, number, number] => [g.front - (i + 0.5) * g.h, ROAD + (j - 0.5) * g.h, (k + 0.5 - g.nz / 2) * g.h];
/** The grid position (cells, fractions included) of a point of the bike. */
export const gridAt = (g: Grid, x: number, y: number, z: number): [number, number, number] => [(g.front - x) / g.h - 0.5, (y - ROAD) / g.h + 0.5, z / g.h + g.nz / 2 - 0.5];

export const FLUID = 0;
export const SOLID = 1;
export const ROAD_CELL = 2;
export const WHEEL_F = 3;
export const WHEEL_R = 4;
export const FREE = 5;
export const OUT = 6;

/** Marks the cells every triangle passes through (sampled finer than the cells). */
function mark(flags: Uint32Array, g: Grid, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, flag: number): void {
  const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (0.45 * g.h)));
  for (let p = 0; p <= n; p++)
    for (let q = 0; q <= n - p; q++) {
      const u = p / n;
      const v = q / n;
      const w = 1 - u - v;
      const [i, j, k] = gridAt(g, a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v).map(Math.round);
      if (i < 1 || j < 1 || k < 1 || i >= g.nx - 1 || j >= g.ny - 1 || k >= g.nz - 1) continue;
      flags[i + g.nx * (j + g.ny * k)] = flag;
    }
}

/** Air cells that the wind can reach stay air; closed hollows (inside the engine, the tyres, the tank) become solid. */
function closeHollows(flags: Uint32Array, g: Grid): void {
  const { nx, ny, nz } = g;
  const seen = new Uint8Array(flags.length);
  const start = 1 + nx * (ny - 2 + ny);
  const stack = [start];
  seen[start] = 1;
  const steps = [1, -1, nx, -nx, nx * ny, -nx * ny];
  while (stack.length) {
    const c = stack.pop()!;
    const i = c % nx;
    const j = Math.floor(c / nx) % ny;
    const k = Math.floor(c / (nx * ny));
    if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue;
    for (const s of steps)
      if (!seen[c + s] && flags[c + s] === FLUID) {
        seen[c + s] = 1;
        stack.push(c + s);
      }
  }
  for (let c = 0; c < flags.length; c++) if (flags[c] === FLUID && !seen[c]) flags[c] = SOLID;
}

const borders = (flags: Uint32Array, g: Grid): void => {
  const { nx, ny, nz } = g;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const c = i + nx * (j + ny * k);
        if (j === 0) flags[c] = ROAD_CELL;
        else if (i === 0 || j === ny - 1 || k === 0 || k === nz - 1) flags[c] = FREE;
        else if (i === nx - 1) flags[c] = OUT;
      }
};

export async function bikeFlags(g: Grid, withRider = true): Promise<Uint32Array> {
  const mech = getMechanism('superbike')!;
  await mech.preload!();
  const scene = MechanismScene.light(mech);
  scene.update(0);
  scene.root.updateMatrixWorld(true);
  const flags = new Uint32Array(g.nx * g.ny * g.nz);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const [id, part] of scene.parts) {
    const flag = id === 'wheelF' ? WHEEL_F : id === 'wheelR' || id === 'sprocketR' ? WHEEL_R : SOLID;
    part.wrapper.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.isCap) return;
      const pos = m.geometry.getAttribute('position');
      const index = m.geometry.index;
      const n = index ? index.count : pos.count;
      const at = (v: THREE.Vector3, q: number): THREE.Vector3 => v.fromBufferAttribute(pos, index ? index.getX(q) : q).applyMatrix4(m.matrixWorld).divideScalar(S);
      for (let q = 0; q < n; q += 3) mark(flags, g, at(a, q), at(b, q + 1), at(c, q + 2), flag);
    });
  }
  if (withRider)
    for (let k = 1; k < g.nz - 1; k++)
      for (let j = 1; j < g.ny - 1; j++)
        for (let i = 1; i < g.nx - 1; i++) {
          const p = cellAt(g, i, j, k);
          if (p[0] < 100 || p[0] > 1300 || p[1] < 400 || p[1] > 1400 || Math.abs(p[2]) > 420) continue;
          if (riderDistance(...p) < 0) flags[i + g.nx * (j + g.ny * k)] = SOLID;
        }
  borders(flags, g);
  closeHollows(flags, g);
  return flags;
}

/** A cube of `side` mm in the free stream, to check the calculation against the known drag of a cube (c ≈ 1.05). */
export function cubeFlags(g: Grid, side: number): Uint32Array {
  const flags = new Uint32Array(g.nx * g.ny * g.nz);
  const n = Math.round(side / g.h);
  const i0 = Math.round(g.nx * 0.3);
  const j0 = Math.round((g.ny - n) / 2);
  const k0 = Math.round((g.nz - n) / 2);
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) flags[i0 + i + g.nx * (j0 + j + g.ny * (k0 + k))] = SOLID;
  borders(flags, g);
  return flags;
}

/** The area the wind sees (m²), and the axles of the wheels in grid cells with their rolling radius (cells). */
export function frontalArea(flags: Uint32Array, g: Grid): number {
  let n = 0;
  for (let k = 1; k < g.nz - 1; k++)
    for (let j = 1; j < g.ny - 1; j++)
      for (let i = 1; i < g.nx - 1; i++) {
        const f = flags[i + g.nx * (j + g.ny * k)];
        if (f === SOLID || f === WHEEL_F || f === WHEEL_R) {
          n++;
          break;
        }
      }
  return n * (g.h / 1000) ** 2;
}
export const wheels = (g: Grid): number[] => [FW, RW].flatMap((w) => [...gridAt(g, w.x, w.y, 0).slice(0, 2), (w.y - ROAD) / g.h, 0]);
export { riderMesh };

/** The bike's silhouette from ahead (m²), drawn finely (the cells of the calculation are too coarse for its area). */
export async function silhouette(): Promise<number> {
  const scene = MechanismScene.light(getMechanism('superbike')!);
  const s = new THREE.Scene().add(scene.root);
  const rider = riderMesh();
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rider.position, 3)).setIndex(new THREE.BufferAttribute(rider.index, 1));
  const body = new THREE.Mesh(geo);
  body.scale.setScalar(S);
  s.add(body);
  s.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const [w, h] = [1000, 1400]; // mm, one pixel each
  const gl = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.setSize(w, h);
  const cam = new THREE.OrthographicCamera((-w / 2) * S, (w / 2) * S, (h / 2) * S, (-h / 2) * S, 1, 4000);
  cam.position.set(2000 * S + 100, (ROAD + h / 2) * S, 0);
  cam.lookAt(0, (ROAD + h / 2) * S, 0);
  gl.render(s, cam);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.drawImage(gl.domElement, 0, 0);
  const d = x.getImageData(0, 0, w, h).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i] > 100) n++;
  return n / 1e6;
}
