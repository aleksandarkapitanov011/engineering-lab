/**
 * Geometry of the screw jack that the shared helpers do not have: the helical trapezoidal thread of the screw and
 * of the nut, and the round head with its two cross holes for the lever. Built in mm along local +Z (the screw axis).
 */
import * as THREE from 'three';
import { merge } from '../../three/geom';

/** A grid of points (rows × cols) turned into an indexed mesh; `flip` reverses the winding. */
function gridMesh(pos: number[], rows: number, cols: number, flip: boolean): THREE.BufferGeometry {
  const idx: number[] = [];
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + cols;
      if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1);
      else idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Turns the winding round when the first triangle with an area faces against `want(centre)`. */
function orient(g: THREE.BufferGeometry, want: (c: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const idx = g.getIndex()!;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < idx.count; t += 3) {
    a.fromBufferAttribute(p, idx.getX(t));
    b.fromBufferAttribute(p, idx.getX(t + 1));
    c.fromBufferAttribute(p, idx.getX(t + 2));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.lengthSq() < 1e-6) continue;
    const centre = a.clone().add(b).add(c).divideScalar(3);
    if (n.dot(want(centre)) < 0) {
      const arr = idx.array as Uint32Array | Uint16Array;
      for (let k = 0; k < arr.length; k += 3) [arr[k + 1], arr[k + 2]] = [arr[k + 2], arr[k + 1]];
      idx.needsUpdate = true;
    }
    break;
  }
  g.computeVertexNormals();
  return g;
}

export interface ThreadSpec {
  /** Pitch, mm, and the flank half-angle, degrees (15° for the trapezoidal thread). */
  P: number;
  halfAngleDeg: number;
  /** Radius of the pitch line, of the tips and of the roots. */
  rPitch: number;
  rTip: number;
  rRoot: number;
  /** Width of a tooth on the pitch line, mm (P/2 less any flank play). */
  width: number;
  /** Where the tooth is centred on the pitch line at θ = 0, mm along the axis. */
  phase: number;
  /** Axial extent of the thread and the length over which the tips run out (45° chamfer) at each end. */
  z0: number;
  z1: number;
  run: number;
  /** Samples per turn of the helix. */
  perTurn?: number;
  /** Starts of the thread (1 by default): the lead is starts·P, the helices are P apart. */
  starts?: number;
}

/**
 * A right-hand helical thread: the axial tooth profile (flank, tip, flank, root) swept round the axis. A point of
 * the profile at axial offset s lies at z = s + P_h·θ/2π, P_h = n·P; a thread of n starts is n such helices P apart. External (a screw) when the tips are outside the
 * roots, internal (a nut) when they are inside. The corners of the profile are doubled so the indexed mesh keeps
 * hard edges at a small cost; the tips run out at both ends.
 */
export function helicalThread(t: ThreadSpec & { lead?: number }): THREE.BufferGeometry {
  const n = t.starts ?? 1;
  if (n > 1) return merge(Array.from({ length: n }, (_, k) => helicalThread({ ...t, starts: 1, phase: t.phase + k * t.P, lead: n * t.P })));
  return helix(t, t.lead ?? t.P);
}

/** One helix of a thread with the lead `lead`. */
function helix(t: ThreadSpec & { lead?: number }, lead: number): THREE.BufferGeometry {
  const external = t.rTip > t.rRoot;
  const ta = Math.tan((t.halfAngleDeg * Math.PI) / 180);
  // Half-widths of the tooth at the tips and at the roots.
  const hT = t.width / 2 - Math.abs(t.rTip - t.rPitch) * ta;
  const hR = t.width / 2 + Math.abs(t.rRoot - t.rPitch) * ta;
  const prof: [number, number][] = [
    [-hR, t.rRoot],
    [-hT, t.rTip],
    [-hT, t.rTip],
    [hT, t.rTip],
    [hT, t.rTip],
    [hR, t.rRoot],
    [hR, t.rRoot],
    [t.P - hR, t.rRoot],
  ];
  /** The tips cut back to a 45° chamfer at the two ends. */
  const limit = (z: number, r: number): number => {
    const d = Math.min(z - t.z0, t.z1 - z);
    const lim = t.rRoot + (Math.sign(t.rTip - t.rRoot) * Math.max(0, d) * Math.abs(t.rTip - t.rRoot)) / t.run;
    return external ? Math.min(r, lim) : Math.max(r, lim);
  };
  const perTurn = t.perTurn ?? 40;
  const th0 = (2 * Math.PI * (t.z0 - t.phase - t.P)) / lead;
  const th1 = (2 * Math.PI * (t.z1 - t.phase + hR)) / lead;
  const rows = Math.ceil(((th1 - th0) / (2 * Math.PI)) * perTurn) + 1;
  const pos: number[] = [];
  for (let i = 0; i < rows; i++) {
    const th = th0 + ((th1 - th0) * i) / (rows - 1);
    const c = Math.cos(th);
    const s = Math.sin(th);
    for (const [ds, r0] of prof) {
      const z = Math.max(t.z0, Math.min(t.z1, t.phase + ds + (lead * th) / (2 * Math.PI)));
      const r = limit(z, r0);
      pos.push(r * c, r * s, z);
    }
  }
  const g = gridMesh(pos, rows, prof.length, false);
  return orient(g, (p) => new THREE.Vector3(p.x, p.y, 0).multiplyScalar(external ? 1 : -1));
}

/**
 * The band of a round head of radius R with two cross holes of radius rh (along local x and y) whose axes meet
 * at z = zc: the outer surface between zc − half and zc + half, and the two bores up to where they cross.
 */
export function crossHoleBand(R: number, rh: number, zc: number, half: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Angles round the head: dense across the holes (so their edges come out round), plain elsewhere.
  const a = Math.asin(rh / R);
  const ths: number[] = [];
  const nHole = 24;
  const nGap = 10;
  for (let k = 0; k < 4; k++) {
    const mid = (k * Math.PI) / 2;
    for (let i = 0; i < nHole; i++) ths.push(mid + Math.asin((rh / R) * Math.sin(-Math.PI / 2 + (Math.PI * i) / nHole)));
    for (let i = 0; i < nGap; i++) ths.push(mid + a + ((Math.PI / 2 - 2 * a) * i) / nGap);
  }
  ths.push(2 * Math.PI - a);
  const hAt = (th: number): number => {
    const q = Math.min((R * Math.sin(th)) ** 2, (R * Math.cos(th)) ** 2);
    return Math.sqrt(Math.max(0, rh * rh - q));
  };
  const rowsZ = 6;
  for (const side of [-1, 1]) {
    const pos: number[] = [];
    for (const th of ths) {
      const h = Math.min(half, hAt(th));
      const za = side < 0 ? zc - half : zc + h;
      const zb = side < 0 ? zc - h : zc + half;
      for (let j = 0; j <= rowsZ; j++) {
        const z = za + ((zb - za) * j) / rowsZ;
        pos.push(R * Math.cos(th), R * Math.sin(th), z);
      }
    }
    parts.push(orient(gridMesh(pos, ths.length, rowsZ + 1, false), (p) => new THREE.Vector3(p.x, p.y, 0)));
  }
  // The bores: along x (then turned for y), each in two halves, from the crossing to the outside.
  const nPhi = 48;
  const along = 8;
  for (const axis of ['x', 'y'] as const)
    for (const side of [-1, 1]) {
      const pos: number[] = [];
      for (let i = 0; i <= nPhi; i++) {
        const phi = (2 * Math.PI * i) / nPhi;
        const u = rh * Math.sin(phi);
        const z = zc + rh * Math.cos(phi);
        const inner = Math.abs(u);
        const outer = Math.sqrt(R * R - u * u);
        for (let j = 0; j <= along; j++) {
          const w = side * (inner + ((outer - inner) * j) / along);
          if (axis === 'x') pos.push(w, u, z);
          else pos.push(u, w, z);
        }
      }
      const g = gridMesh(pos, nPhi + 1, along + 1, false);
      parts.push(orient(g, (p) => (axis === 'x' ? new THREE.Vector3(0, -p.y, zc - p.z) : new THREE.Vector3(-p.x, 0, zc - p.z))));
    }
  return merge(parts);
}
