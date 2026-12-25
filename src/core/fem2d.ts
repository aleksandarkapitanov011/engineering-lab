/**
 * Linear 2D finite element solver: plane stress, constant-strain triangles (CST).
 *
 *   K·u = f,  K = Σ t·A·Bᵀ·D·B      (sparse, assembled in CSR form)
 *   solved with Jacobi-preconditioned conjugate gradients (`solvePlaneStress`), or directly by K = L·D·Lᵀ
 *   (`holdPlate`: worked out once, then every load on the same part takes a few milliseconds);
 *   fixed degrees of freedom are handled by projection (u = 0 there).
 *
 * Units: mm, N, MPa.
 */

export interface Mesh2D {
  x: Float64Array;
  y: Float64Array;
  /** Node indices, 3 per triangle. */
  tri: Int32Array;
  /** Thickness of each triangle (mm), where the part is not equally thick all over; none: the material's `t`. */
  depth?: Float64Array;
}

export interface Material2D {
  E: number;
  nu: number;
  /** Thickness (face width), mm. */
  t: number;
}

export interface FemResult {
  /** Displacements [ux0, uy0, ux1, uy1, …], mm. */
  u: Float64Array;
  sx: Float64Array;
  sy: Float64Array;
  txy: Float64Array;
  /** Von Mises stress per element, MPa. */
  vm: Float64Array;
  /** Area-weighted nodal average of the von Mises stress, MPa. */
  nodalVm: Float64Array;
  iterations: number;
  converged: boolean;
}

interface Csr {
  rowPtr: Int32Array;
  col: Int32Array;
  val: Float64Array;
}

function elementGeometry(mesh: Mesh2D, e: number): { a: number; b: number[]; c: number[]; n: number[] } {
  let n = [mesh.tri[3 * e], mesh.tri[3 * e + 1], mesh.tri[3 * e + 2]];
  let [x1, x2, x3] = n.map((i) => mesh.x[i]);
  let [y1, y2, y3] = n.map((i) => mesh.y[i]);
  let twoA = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
  if (twoA < 0) {
    // Make the node order counter-clockwise.
    n = [n[0], n[2], n[1]];
    [x2, x3] = [x3, x2];
    [y2, y3] = [y3, y2];
    twoA = -twoA;
  }
  const b = [y2 - y3, y3 - y1, y1 - y2];
  const c = [x3 - x2, x1 - x3, x2 - x1];
  return { a: twoA / 2, b, c, n };
}

function dMatrix(m: Material2D): number[] {
  const k = m.E / (1 - m.nu * m.nu);
  return [k, k * m.nu, 0, k * m.nu, k, 0, 0, 0, (k * (1 - m.nu)) / 2];
}

/** B (3×6) for one element, scaled by 1/(2A). */
function bMatrix(b: number[], c: number[], a: number): number[] {
  const s = 1 / (2 * a);
  return [
    b[0] * s, 0, b[1] * s, 0, b[2] * s, 0,
    0, c[0] * s, 0, c[1] * s, 0, c[2] * s,
    c[0] * s, b[0] * s, c[1] * s, b[1] * s, c[2] * s, b[2] * s,
  ];
}

function assemble(mesh: Mesh2D, mat: Material2D): Csr {
  const nDof = mesh.x.length * 2;
  const rows: Map<number, number>[] = Array.from({ length: nDof }, () => new Map());
  const D = dMatrix(mat);
  const nEl = mesh.tri.length / 3;
  for (let e = 0; e < nEl; e++) {
    const { a, b, c, n } = elementGeometry(mesh, e);
    if (a <= 1e-12) continue;
    const B = bMatrix(b, c, a);
    // DB (3×6)
    const DB = new Array(18).fill(0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) for (let k = 0; k < 3; k++) DB[i * 6 + j] += D[i * 3 + k] * B[k * 6 + j];
    const dofs = [2 * n[0], 2 * n[0] + 1, 2 * n[1], 2 * n[1] + 1, 2 * n[2], 2 * n[2] + 1];
    for (let i = 0; i < 6; i++) {
      const row = rows[dofs[i]];
      for (let j = 0; j < 6; j++) {
        let kij = 0;
        for (let k = 0; k < 3; k++) kij += B[k * 6 + i] * DB[k * 6 + j];
        kij *= (mesh.depth?.[e] ?? mat.t) * a;
        row.set(dofs[j], (row.get(dofs[j]) ?? 0) + kij);
      }
    }
  }
  const rowPtr = new Int32Array(nDof + 1);
  let nnz = 0;
  for (let i = 0; i < nDof; i++) {
    rowPtr[i] = nnz;
    nnz += rows[i].size;
  }
  rowPtr[nDof] = nnz;
  const col = new Int32Array(nnz);
  const val = new Float64Array(nnz);
  for (let i = 0; i < nDof; i++) {
    let p = rowPtr[i];
    for (const [j, v] of rows[i]) {
      col[p] = j;
      val[p] = v;
      p++;
    }
  }
  return { rowPtr, col, val };
}

export function solvePlaneStress(mesh: Mesh2D, mat: Material2D, fixedDofs: Iterable<number>, load: Float64Array): FemResult {
  const nNode = mesh.x.length;
  const nDof = nNode * 2;
  const K = assemble(mesh, mat);
  const fixed = new Uint8Array(nDof);
  for (const d of fixedDofs) fixed[d] = 1;

  const mul = (p: Float64Array, out: Float64Array): void => {
    for (let i = 0; i < nDof; i++) {
      if (fixed[i]) {
        out[i] = 0;
        continue;
      }
      let s = 0;
      for (let k = K.rowPtr[i]; k < K.rowPtr[i + 1]; k++) {
        const j = K.col[k];
        if (!fixed[j]) s += K.val[k] * p[j];
      }
      out[i] = s;
    }
  };
  const diag = new Float64Array(nDof);
  for (let i = 0; i < nDof; i++) {
    for (let k = K.rowPtr[i]; k < K.rowPtr[i + 1]; k++) if (K.col[k] === i) diag[i] = K.val[k];
    if (!(diag[i] > 0)) diag[i] = 1;
  }

  // Preconditioned conjugate gradients.
  const u = new Float64Array(nDof);
  const r = new Float64Array(nDof);
  const z = new Float64Array(nDof);
  const p = new Float64Array(nDof);
  const q = new Float64Array(nDof);
  for (let i = 0; i < nDof; i++) r[i] = fixed[i] ? 0 : load[i];
  let rz = 0;
  let bNorm = 0;
  for (let i = 0; i < nDof; i++) {
    z[i] = r[i] / diag[i];
    p[i] = z[i];
    rz += r[i] * z[i];
    bNorm += r[i] * r[i];
  }
  bNorm = Math.sqrt(bNorm) || 1;
  let it = 0;
  let converged = false;
  const maxIt = Math.max(2000, nDof * 4);
  for (; it < maxIt; it++) {
    mul(p, q);
    let pq = 0;
    for (let i = 0; i < nDof; i++) pq += p[i] * q[i];
    if (pq === 0) break;
    const alpha = rz / pq;
    let rr = 0;
    for (let i = 0; i < nDof; i++) {
      u[i] += alpha * p[i];
      r[i] -= alpha * q[i];
      rr += r[i] * r[i];
    }
    if (Math.sqrt(rr) / bNorm < 1e-10) {
      converged = true;
      it++;
      break;
    }
    let rzNew = 0;
    for (let i = 0; i < nDof; i++) {
      z[i] = r[i] / diag[i];
      rzNew += r[i] * z[i];
    }
    const beta = rzNew / rz;
    rz = rzNew;
    for (let i = 0; i < nDof; i++) p[i] = z[i] + beta * p[i];
  }

  return { u, ...stresses(mesh, mat, u), iterations: it, converged };
}

/** The stresses that go with the displacements u. */
export function stresses(mesh: Mesh2D, mat: Material2D, u: Float64Array): Omit<FemResult, 'u' | 'iterations' | 'converged'> {
  const nNode = mesh.x.length;
  // Element stresses.
  const nEl = mesh.tri.length / 3;
  const D = dMatrix(mat);
  const sx = new Float64Array(nEl);
  const sy = new Float64Array(nEl);
  const txy = new Float64Array(nEl);
  const vm = new Float64Array(nEl);
  const nodalVm = new Float64Array(nNode);
  const weight = new Float64Array(nNode);
  for (let e = 0; e < nEl; e++) {
    const { a, b, c, n } = elementGeometry(mesh, e);
    if (a <= 1e-12) continue;
    const B = bMatrix(b, c, a);
    const ue = [u[2 * n[0]], u[2 * n[0] + 1], u[2 * n[1]], u[2 * n[1] + 1], u[2 * n[2]], u[2 * n[2] + 1]];
    const eps = [0, 0, 0];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) eps[i] += B[i * 6 + j] * ue[j];
    const s = [0, 0, 0];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) s[i] += D[i * 3 + k] * eps[k];
    sx[e] = s[0];
    sy[e] = s[1];
    txy[e] = s[2];
    vm[e] = Math.sqrt(s[0] * s[0] - s[0] * s[1] + s[1] * s[1] + 3 * s[2] * s[2]);
    for (const i of n) {
      nodalVm[i] += vm[e] * a;
      weight[i] += a;
    }
  }
  for (let i = 0; i < nNode; i++) if (weight[i] > 0) nodalVm[i] /= weight[i];
  return { sx, sy, txy, vm, nodalVm };
}

/**
 * Stresses of a plate whose places want to grow by different amounts (e.g. it is warmer here than there): `free` is
 * the strain each node would have on its own (α·ΔT). Held as in `held`; the held displacements should only keep it from
 * drifting if it is free. `loads`: forces on its nodes besides.
 */
export function solveSwollen(held: HeldPlate, mesh: Mesh2D, mat: Material2D, free: ArrayLike<number>, loads: { node: number; fx: number; fy: number }[] = []): FemResult {
  const f = new Float64Array(mesh.x.length * 2);
  for (const l of loads) {
    f[2 * l.node] += l.fx;
    f[2 * l.node + 1] += l.fy;
  }
  const nEl = mesh.tri.length / 3;
  const push = new Float64Array(nEl);
  for (let e = 0; e < nEl; e++) {
    const { b, c, n } = elementGeometry(mesh, e);
    // The stress that would keep the element from growing.
    push[e] = (mat.E / (1 - mat.nu)) * ((free[n[0]] + free[n[1]] + free[n[2]]) / 3);
    const t = mesh.depth ? mesh.depth[e] : mat.t;
    for (let i = 0; i < 3; i++) {
      f[2 * n[i]] += (push[e] * t * b[i]) / 2;
      f[2 * n[i] + 1] += (push[e] * t * c[i]) / 2;
    }
  }
  const r = held.solve(f);
  const weight = new Float64Array(mesh.x.length);
  r.nodalVm.fill(0);
  for (let e = 0; e < nEl; e++) {
    const { a, n } = elementGeometry(mesh, e);
    const [x, y, xy] = [(r.sx[e] -= push[e]), (r.sy[e] -= push[e]), r.txy[e]];
    r.vm[e] = Math.sqrt(x * x - x * y + y * y + 3 * xy * xy);
    for (const i of n) {
      r.nodalVm[i] += r.vm[e] * a;
      weight[i] += a;
    }
  }
  for (let i = 0; i < weight.length; i++) if (weight[i] > 0) r.nodalVm[i] /= weight[i];
  return r;
}

/** Order of the nodes that keeps neighbours close to each other (reverse Cuthill–McKee): a slim matrix. */
function slimOrder(mesh: Mesh2D): Int32Array {
  const n = mesh.x.length;
  const { tri } = mesh;
  const start = new Int32Array(n + 1);
  for (let k = 0; k < tri.length; k++) start[tri[k] + 1] += 2;
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const next = start.slice(0, n);
  const near = new Int32Array(start[n]);
  for (let e = 0; e < tri.length; e += 3)
    for (let k = 0; k < 3; k++) {
      const c = tri[e + k];
      near[next[c]++] = tri[e + ((k + 1) % 3)];
      near[next[c]++] = tri[e + ((k + 2) % 3)];
    }
  const order = new Int32Array(n);
  const seen = new Uint8Array(n);
  /** Lists what hangs together with `from`, nearest first, from place `at` of the order on; returns its end. */
  const spread = (from: number, at: number): number => {
    let end = at;
    order[end++] = from;
    seen[from] = 1;
    for (let q = at; q < end; q++) {
      const c = order[q];
      const first = end;
      for (let k = start[c]; k < start[c + 1]; k++)
        if (!seen[near[k]]) {
          seen[near[k]] = 1;
          order[end++] = near[k];
        }
      order.subarray(first, end).sort((a, b) => start[a + 1] - start[a] - (start[b + 1] - start[b]));
    }
    return end;
  };
  for (let i = 0, at = 0; i < n; i++) {
    if (seen[i]) continue;
    // Twice from the far end: starting at a tip of the part keeps the fronts short.
    let from = i;
    for (let pass = 0; pass < 2; pass++) {
      const end = spread(from, at);
      from = order[end - 1];
      for (let q = at; q < end; q++) seen[order[q]] = 0;
    }
    at = spread(from, at);
  }
  return order.reverse();
}

/** A meshed, held part, ready to be loaded: `solve` takes a few milliseconds a load. */
export interface HeldPlate {
  solve(load: Float64Array): FemResult;
}

/**
 * The direct way to the same solution: K = L·D·Lᵀ is worked out once and every load after that is quick. A generator,
 * so that a page can do it bit by bit; `holdPlate` does it at once. The rows are kept from their first number to the
 * diagonal (the rest stays zero in L too).
 */
export function* holdPlateInSteps(mesh: Mesh2D, mat: Material2D, fixedDofs: Iterable<number>): Generator<void, HeldPlate> {
  const nNode = mesh.x.length;
  const nDof = nNode * 2;
  const nEl = mesh.tri.length / 3;
  const place = new Int32Array(nNode);
  slimOrder(mesh).forEach((node, i) => (place[node] = i));
  yield;
  const row = (dof: number): number => 2 * place[dof >> 1] + (dof & 1);
  const fixed = new Uint8Array(nDof);
  for (const d of fixedDofs) fixed[row(d)] = 1;
  // Where each row begins, and where its numbers lie: value (i, j) at at[i] + j.
  const first = Int32Array.from({ length: nDof }, (_, i) => i & ~1);
  for (let e = 0; e < nEl; e++) {
    const low = 2 * Math.min(place[mesh.tri[3 * e]], place[mesh.tri[3 * e + 1]], place[mesh.tri[3 * e + 2]]);
    for (let k = 0; k < 3; k++) {
      const r = 2 * place[mesh.tri[3 * e + k]];
      if (low < first[r]) first[r] = first[r + 1] = low;
    }
  }
  const at = new Int32Array(nDof);
  let size = 0;
  for (let i = 0; i < nDof; i++) {
    at[i] = size - first[i];
    size += i - first[i] + 1;
  }
  const A = new Float64Array(size);
  const D = dMatrix(mat);
  const g = new Float64Array(6);
  const dofs = new Int32Array(6);
  for (let e = 0; e < nEl; e++) {
    const { a, b, c, n } = elementGeometry(mesh, e);
    if (a <= 1e-12) continue;
    const s = (mesh.depth?.[e] ?? mat.t) / (4 * a);
    for (let k = 0; k < 3; k++) {
      g[2 * k] = b[k];
      g[2 * k + 1] = c[k];
      dofs[2 * k] = 2 * place[n[k]];
      dofs[2 * k + 1] = 2 * place[n[k]] + 1;
    }
    for (let p = 0; p < 3; p++)
      for (let q = 0; q < 3; q++) {
        const [bp, cp, bq, cq] = [g[2 * p], g[2 * p + 1], g[2 * q], g[2 * q + 1]];
        const add = (i: number, j: number, v: number): void => {
          if (j <= i && !fixed[i] && !fixed[j]) A[at[i] + j] += v * s;
        };
        add(dofs[2 * p], dofs[2 * q], D[0] * bp * bq + D[8] * cp * cq);
        add(dofs[2 * p], dofs[2 * q + 1], D[1] * bp * cq + D[8] * cp * bq);
        add(dofs[2 * p + 1], dofs[2 * q], D[1] * cp * bq + D[8] * bp * cq);
        add(dofs[2 * p + 1], dofs[2 * q + 1], D[4] * cp * cq + D[8] * bp * bq);
      }
  }
  for (let i = 0; i < nDof; i++) if (fixed[i] || !(A[at[i] + i] > 0)) A[at[i] + i] = 1;
  yield;
  // L (with ones on the diagonal, not kept) under the diagonal, D on it.
  for (let i = 0; i < nDof; i++) {
    const ai = at[i];
    const fi = first[i];
    for (let j = fi + 1; j < i; j++) {
      const aj = at[j];
      let sum = A[ai + j];
      for (let k = Math.max(fi, first[j]); k < j; k++) sum -= A[ai + k] * A[aj + k];
      A[ai + j] = sum;
    }
    let d = A[ai + i];
    for (let k = fi; k < i; k++) {
      const v = A[ai + k];
      const l = v / A[at[k] + k];
      A[ai + k] = l;
      d -= v * l;
    }
    A[ai + i] = d;
    if (i % 64 === 63) yield;
  }
  return {
    solve(load) {
      const x = new Float64Array(nDof);
      for (let i = 0; i < nDof; i++) x[row(i)] = load[i];
      for (let i = 0; i < nDof; i++) {
        if (fixed[i]) {
          x[i] = 0;
          continue;
        }
        let sum = x[i];
        for (let k = first[i]; k < i; k++) sum -= A[at[i] + k] * x[k];
        x[i] = sum;
      }
      for (let i = 0; i < nDof; i++) x[i] /= A[at[i] + i];
      for (let i = nDof - 1; i > 0; i--) {
        const v = x[i];
        if (v) for (let k = first[i]; k < i; k++) x[k] -= A[at[i] + k] * v;
      }
      const u = new Float64Array(nDof);
      for (let i = 0; i < nDof; i++) u[i] = x[row(i)];
      return { u, ...stresses(mesh, mat, u), iterations: 1, converged: u.every(Number.isFinite) };
    },
  };
}

export function holdPlate(mesh: Mesh2D, mat: Material2D, fixedDofs: Iterable<number>): HeldPlate {
  const steps = holdPlateInSteps(mesh, mat, fixedDofs);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Structured mesh of a rectangle [0, w] × [0, h] with nx × ny cells, two triangles per cell. */
export function rectangleMesh(w: number, h: number, nx: number, ny: number): Mesh2D {
  const x = new Float64Array((nx + 1) * (ny + 1));
  const y = new Float64Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      x[j * (nx + 1) + i] = (w * i) / nx;
      y[j * (nx + 1) + i] = (h * j) / ny;
    }
  }
  const tri = new Int32Array(nx * ny * 6);
  let k = 0;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const n0 = j * (nx + 1) + i;
      const n1 = n0 + 1;
      const n2 = n0 + nx + 1;
      const n3 = n2 + 1;
      if ((i + j) % 2 === 0) {
        tri.set([n0, n1, n3, n0, n3, n2], k);
      } else {
        tri.set([n0, n1, n2, n1, n3, n2], k);
      }
      k += 6;
    }
  }
  return { x, y, tri };
}
