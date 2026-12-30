/** Shapes for the castings of the formula car's engine: solids cut and joined with Manifold, all in mm. */
import initManifold from 'manifold-3d';
import { MeshoptSimplifier } from 'meshoptimizer';

const wasm = await initManifold();
wasm.setup();
export const { Manifold, Mesh, CrossSection } = wasm;
await MeshoptSimplifier.ready;

export const add = (...list) => Manifold.union(list.flat(9).filter(Boolean));
export const cut = (solid, ...list) => solid.subtract(add(...list));
const minus = (a, b) => a.map((v, i) => v - b[i]);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const along = (a, dir, l) => a.map((v, i) => v + dir[i] * l);
const unit = (a) => {
  const l = Math.hypot(...a);
  return a.map((v) => v / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Takes the axes X, Y, Z of a solid to three directions. */
export const axes = (solid, X, Y, Z, at = [0, 0, 0]) => solid.transform([...X, 0, ...Y, 0, ...Z, 0, ...at, 1]);

// ------------------------------------------------------------------------------------------------------------ outlines
export const poly = (pts) => new CrossSection([pts], 'NonZero');
export const disc = (r, x = 0, y = 0, n = 48) => CrossSection.circle(r, n).translate([x, y]);
/** Outline round some circles [x, y, r], like a string pulled tight. */
export const hull = (circles, n = 40) => CrossSection.hull(circles.map(([x, y, r]) => disc(r, x, y, n)));
export const rect = (x0, x1, y0, y1, r = 0) => {
  const c = CrossSection.square([x1 - x0 - 2 * r, y1 - y0 - 2 * r]).translate([x0 + r, y0 + r]);
  return r ? c.offset(r, 'Round', 2, 24) : c;
};

// ------------------------------------------------------------------------------------------------------ in either frame
/** A cylinder or cone from a to b. */
export function rod(a, b, r1, r2 = r1, n = 24) {
  const d = minus(b, a);
  const z = unit(d);
  const x = unit(cross(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], z));
  return axes(Manifold.cylinder(Math.hypot(...d), r1, r2, n), x, cross(z, x), z, a);
}
export const box = (lo, hi) => Manifold.cube(minus(hi, lo)).translate(lo);
export const ball = (at, r, n = 24) => Manifold.sphere(r, n).translate(at);
/** A solid of revolution round the line through `at` along `dir`, from points (radius, along). */
export function turned(pts, at = [0, 0, 0], dir = [1, 0, 0], n = 64) {
  const z = unit(dir);
  const x = unit(cross(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], z));
  return axes(poly(pts).revolve(n), x, cross(z, x), z, at);
}
export const tubeOf = (a, b, ro, ri, n = 32) => cut(rod(a, b, ro, ro, n), rod(along(a, unit(minus(b, a)), -1), along(b, unit(minus(b, a)), 1), ri, ri, n));

/** Points along a smooth line through the given ones (Catmull-Rom), about `step` mm apart. */
export function smooth(pts, step = 8) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const p = pts[i - 1] ?? a.map((v, k) => 2 * v - b[k]);
    const q = pts[i + 2] ?? b.map((v, k) => 2 * v - a[k]);
    // Centripetal: no loops where the points stand close.
    const T = [p, a, b, q].reduce((t, v, k, all) => (k ? [...t, t[k - 1] + Math.sqrt(Math.hypot(...minus(v.slice(0, 3), all[k - 1].slice(0, 3))) + 1e-6)] : [0]), []);
    const n = Math.max(1, Math.round(Math.hypot(...minus(b.slice(0, 3), a.slice(0, 3))) / step));
    for (let j = 0; j < n; j++) {
      const t = T[1] + ((T[2] - T[1]) * j) / n;
      const L = (u, v, t0, t1) => mix(u, v, (t - t0) / (t1 - t0));
      const [A1, A2, A3] = [L(p, a, T[0], T[1]), L(a, b, T[1], T[2]), L(b, q, T[2], T[3])];
      out.push(L(L(A1, A2, T[0], T[2]), L(A2, A3, T[1], T[3]), T[1], T[2]));
    }
  }
  out.push(pts[pts.length - 1]);
  return thinned(out);
}
/** Leaves out points where the line runs on nearly straight and as thick: a pipe needs rings only in its bends. */
function thinned(line, turn = 7) {
  const kept = [line[0]];
  for (let i = 1; i + 1 < line.length; i++) {
    const a = kept[kept.length - 1];
    const bend = (p, q, r) => {
      const [u, v] = [unit(minus(q.slice(0, 3), p.slice(0, 3))), unit(minus(r.slice(0, 3), q.slice(0, 3)))];
      return (Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])) * 180) / Math.PI;
    };
    // Judged by the next point too: leaving this one out must not turn the line by more than `turn`.
    const straight = i > 1 && bend(a, line[i], line[i + 1]) < turn;
    const even = Math.abs((line[i][3] ?? 0) - (a[3] ?? 0)) < 0.35;
    if (!(straight && even)) kept.push(line[i]);
  }
  kept.push(line[line.length - 1]);
  return kept;
}
/** A round solid bent along points [x, y, z] or [x, y, z, r]; `r` where the points name none. */
export function bent(pts, r = 5, n = 20) {
  const P = pts.map((p) => p.slice(0, 3));
  const R = pts.map((p) => p[3] ?? r);
  const T = P.map((_, i) => unit(minus(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])));
  let u = unit(cross(Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], T[0]));
  const verts = [];
  const tris = [];
  P.forEach((p, i) => {
    const k = u[0] * T[i][0] + u[1] * T[i][1] + u[2] * T[i][2];
    u = unit(u.map((v, c) => v - k * T[i][c]));
    const w = cross(T[i], u);
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * j) / n;
      verts.push(...p.map((v, c) => v + R[i] * (Math.cos(a) * u[c] + Math.sin(a) * w[c])));
    }
  });
  const m = P.length;
  verts.push(...P[0], ...P[m - 1]);
  for (let i = 0; i + 1 < m; i++)
    for (let j = 0; j < n; j++) {
      const [a, b, c, d] = [i * n + j, i * n + ((j + 1) % n), (i + 1) * n + ((j + 1) % n), (i + 1) * n + j];
      tris.push(a, b, c, a, c, d);
    }
  for (let j = 0; j < n; j++) {
    tris.push(m * n, (j + 1) % n, j);
    tris.push(m * n + 1, (m - 1) * n + j, (m - 1) * n + ((j + 1) % n));
  }
  return new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) }));
}
/** A pipe along a smooth line: outside radius, wall. */
export function pipe(pts, r, wall, { n = 20, step = 8 } = {}) {
  const line = smooth(pts, step);
  const inner = line.map((p) => [...p.slice(0, 3), (p[3] ?? r) - wall]);
  const past = (a, b) => [...along(a, unit(minus(a.slice(0, 3), b.slice(0, 3))), 0.6).slice(0, 3), a[3]];
  const e = inner.length - 1;
  inner[0] = past(inner[0], inner[1]);
  inner[e] = past(inner[e], inner[e - 1]);
  return cut(bent(line, r, n), bent(inner, r - wall, n));
}

// ------------------------------------------------------------------------------------------------------ engine's frame
/** An outline given in [y, z], for `slab`. */
export const yz = (pts) => poly(pts.map(([y, z]) => [-z, y]));
export const discYZ = (r, y = 0, z = 0, n = 48) => disc(r, -z, y, n);
export const hullYZ = (circles, n = 40) => hull(circles.map(([y, z, r]) => [-z, y, r]), n);
/** An outline seen from the front, solid from x0 to x1. */
export const slab = (section, x0, x1) => axes(section.extrude(x1 - x0), [0, 0, -1], [0, 1, 0], [1, 0, 0], [x0, 0, 0]);
/** Round the crank's line or one beside it: points (radius, x). */
export const round = (pts, y = 0, z = 0, n = 64) => turned(pts, [0, y, z], [1, 0, 0], n);

// -------------------------------------------------------------------------------- a bank's frame: X = w, Y = x, Z = d
/** An outline [w, x] seen down the bores, solid from d0 to d1. */
export const layer = (section, d0, d1) => section.extrude(d1 - d0).translate([0, 0, d0]);
/** An outline [d, w] seen along the crank, solid from x0 to x1. */
export const profile = (pts, x0, x1) => axes(poly(pts).extrude(x1 - x0), [0, 0, 1], [1, 0, 0], [0, 1, 0], [0, x0, 0]);
export const profileOf = (section, x0, x1) => axes(section.extrude(x1 - x0), [0, 0, 1], [1, 0, 0], [0, 1, 0], [0, x0, 0]);
const k = Math.SQRT1_2;
/** From a bank's frame to the engine's; the left bank is the mirror image. */
export const toEngine = (solid, side) => {
  const r = axes(solid, [0, -k, k], [1, 0, 0], [0, k, k]);
  return side === 'R' ? r : r.mirror([0, 0, 1]);
};
export const mirrored = (solid) => solid.mirror([0, 0, 1]);

/** Hexagon head of a screw with its washer, standing on `at` along `dir`; `af`: across flats. */
export function hex(at, dir, af, h, socket = false) {
  const top = along(at, unit(dir), h);
  if (socket) return cut(rod(at, top, af / 2, af / 2, 16), rod(along(at, unit(dir), h * 0.4), along(at, unit(dir), h + 1), af * 0.29, af * 0.29, 6));
  return add(rod(at, along(at, unit(dir), h * 0.18), af * 0.68, af * 0.68, 16), rod(at, top, af / Math.sqrt(3), af / Math.sqrt(3), 6));
}

// ------------------------------------------------------------------------------------------ lighter, with good shading
const CREASE = Math.cos((36 * Math.PI) / 180);
/** The solid as a mesh: smooth across shallow angles, then as few triangles as `tolerance` (mm) and the shading allow. */
export function light(solid, tolerance = 0.05, shading = 0.5) {
  const { vertProperties: V, triVerts: T, numProp } = solid.simplify(0.01).getMesh();
  const nt = T.length / 3;
  const face = new Float64Array(3 * nt);
  const around = new Map();
  for (let i = 0; i < nt; i++) {
    const [a, b, c] = [0, 1, 2].map((q) => T[3 * i + q] * numProp);
    const u = [0, 1, 2].map((q) => V[b + q] - V[a + q]);
    const w = [0, 1, 2].map((q) => V[c + q] - V[a + q]);
    face.set(cross(u, w), 3 * i);
    for (let q = 0; q < 3; q++) {
      const v = T[3 * i + q];
      if (!around.has(v)) around.set(v, []);
      around.get(v).push(i);
    }
  }
  const normal = (i) => unit([face[3 * i], face[3 * i + 1], face[3 * i + 2] || 1e-30]);
  const pos = [];
  const nor = [];
  const index = new Uint32Array(3 * nt);
  const known = new Map();
  for (let i = 0; i < nt; i++) {
    const n = normal(i);
    for (let q = 0; q < 3; q++) {
      const v = T[3 * i + q];
      const sum = [0, 0, 0];
      for (const j of around.get(v)) {
        const m = normal(j);
        if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > CREASE) for (let c = 0; c < 3; c++) sum[c] += face[3 * j + c];
      }
      const s = unit([sum[0], sum[1], sum[2] || 1e-30]);
      const key = `${v}|${s.map((c) => Math.round(c * 60)).join()}`;
      if (!known.has(key)) {
        known.set(key, pos.length / 3);
        pos.push(V[v * numProp], V[v * numProp + 1], V[v * numProp + 2]);
        nor.push(...s);
      }
      index[3 * i + q] = known.get(key);
    }
  }
  const P = new Float32Array(pos);
  const Q = new Float32Array(nor);
  const [slim] = MeshoptSimplifier.simplifyWithAttributes(index, P, 3, Q, 3, [shading, shading, shading], null, 0, tolerance, ['ErrorAbsolute']);
  const [remap, count] = MeshoptSimplifier.compactMesh(slim);
  const position = new Float32Array(3 * count);
  const normals = new Float32Array(3 * count);
  remap.forEach((to, from) => {
    if (to === 0xffffffff) return;
    position.set(P.subarray(3 * from, 3 * from + 3), 3 * to);
    normals.set(Q.subarray(3 * from, 3 * from + 3), 3 * to);
  });
  return { position, normal: normals, index: slim };
}
