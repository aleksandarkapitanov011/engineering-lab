/**
 * How the forgings of the suspension are shaped: distance fields that melt into each other (as forged metal does),
 * turned into a solid, then machined with exact cutters. The cut faces are kept apart, so that they can shine. All in mm.
 */
import { MeshoptSimplifier } from 'meshoptimizer';
import { Manifold, smooth } from '../formula-engine/kit.mjs';

const { max, min, abs, hypot, sqrt } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = hypot(...a);
  return a.map((v) => v / l);
};

// ------------------------------------------------------------------------------------------ distance fields, − inside
export const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);
/** Bodies melted together over about `k` mm. */
export const melt = (k, ...f) => (p) => f.reduce((d, g) => smin(d, g(p), k), 1e3);
/** `f` without `g`, the edge rounded over `k`. */
export const less = (k, f, ...g) => (p) => g.reduce((d, h) => smax(d, -h(p), k), f(p));
/** What both have in common. */
export const both = (k, f, g) => (p) => smax(f(p), g(p), k);
/** A field that several others ask about the same point: worked out once. */
export const once = (f) => {
  let [at, d] = [null, 0];
  return (p) => (p === at ? d : ((at = p), (d = f(p))));
};
/** A round bar from a to b. */
export const cone = (a, b, ra, rb = ra) => {
  const d = sub(b, a);
  const l2 = dot(d, d);
  return (p) => {
    const e = sub(p, a);
    const t = max(0, min(1, dot(e, d) / l2));
    return hypot(e[0] - t * d[0], e[1] - t * d[1], e[2] - t * d[2]) - (ra + (rb - ra) * t);
  };
};
/** A cylinder about the line through `at` along `dir`, from h0 to h1, its edges rounded by `r`. */
export const drum = (at, dir, R, h0, h1, r = 3) => {
  const z = unit(dir);
  return (p) => {
    const e = sub(p, at);
    const h = dot(e, z);
    const q = sqrt(max(0, dot(e, e) - h * h)) - R + r;
    const w = abs(h - (h0 + h1) / 2) - (h1 - h0) / 2 + r;
    return min(max(q, w), 0) + hypot(max(q, 0), max(w, 0)) - r;
  };
};
/** A box with rounded edges. */
export const block = (lo, hi, r = 3) => (p) => {
  const q = [0, 1, 2].map((i) => abs(p[i] - (lo[i] + hi[i]) / 2) - (hi[i] - lo[i]) / 2 + r);
  return min(max(q[0], q[1], q[2]), 0) + hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) - r;
};
/**
 * A forged beam along a smooth line of points [x, y, z, half width, half height]; `side`: the direction of its width.
 * `pocket`: [rim, depth] of the channel in both broad faces, which makes it an I-section.
 */
export function beam(pts, side, { r = 5, pocket, from = 0.12, to = 0.88, faces = 'both' } = {}) {
  const line = smooth(pts, 14).filter((p, i, all) => i === 0 || hypot(...sub(p, all[i - 1])) > 1e-6);
  const seg = [];
  let run = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const d = sub(b, a);
    const l = hypot(...d);
    const T = d.map((v) => v / l);
    const W = unit(sub(side, T.map((v) => v * dot(side, T))));
    seg.push({ a, d, l, T, W, N: cross(T, W), w: [a[3], b[3]], h: [a[4], b[4]], run });
    run += l;
  }
  // far away only the distance to the box round the beam is taken: more than anything here melts over, and quick
  const reach = max(...line.map((a) => hypot(a[3], a[4])));
  const [lo, hi] = [min, max].map((m) => [0, 1, 2].map((i) => m(...line.map((a) => a[i]))));
  return (p) => {
    const off = hypot(...[0, 1, 2].map((i) => max(lo[i] - p[i], p[i] - hi[i], 0))) - reach;
    if (off > 30) return off;
    let best = null;
    let near = 1e9;
    for (const s of seg) {
      const e = sub(p, s.a);
      const raw = dot(e, s.d) / (s.l * s.l);
      const t = max(0, min(1, raw));
      const c = [e[0] - t * s.d[0], e[1] - t * s.d[1], e[2] - t * s.d[2]];
      const d2 = dot(c, c);
      if (d2 < near) [near, best] = [d2, { s, t, c }];
    }
    const { s, t, c } = best;
    const [w, h] = [s.w[0] + (s.w[1] - s.w[0]) * t, s.h[0] + (s.h[1] - s.h[0]) * t];
    const [u, v] = [dot(c, s.W), dot(c, s.N)];
    const past = sqrt(max(0, near - u * u - v * v));
    const [q, k] = [abs(u) - w + r, abs(v) - h + r];
    let d = min(max(q, k), 0) + hypot(max(q, 0), max(k, 0), past) - r;
    if (pocket) {
      const at = (s.run + t * s.l) / run;
      const ends = max(from - at, at - to) * run;
      const [x, y] = [abs(u) - (w - pocket[0]), h - pocket[1] - (faces === 'both' ? abs(v) : faces * v)];
      d = smax(d, -smax(smax(x, y, 5), ends, 8), 5);
    }
    return d;
  };
}
/**
 * The solid inside a field; `edge`: size of the mesh it is taken from; `tolerance`, `shading`: how
 * far its skin may be simplified, and how much its shine counts in that.
 */
export const solid = (f, lo, hi, edge = 3, tolerance = 0.4, shading = 0.45) => {
  const s = Manifold.levelSet((p) => -f(p), { min: lo, max: hi }, edge, 0, 0.02).asOriginal();
  fields.set(s.originalID(), { f, tolerance, shading });
  return s;
};
const fields = new Map();

// ------------------------------------------------------------------------------------------------- machining and output
/** Cuts `tools` out of a forging; returns its two kinds of surface: { rough: mesh, cut: mesh }. */
export function machined(forging, ...tools) {
  const id = forging.originalID() >= 0 ? forging.originalID() : 0;
  const raw = id ? forging : forging.asOriginal();
  // (a cutter may leave a crumb: only the forging itself is kept)
  const out = raw.subtract(Manifold.union(tools.flat(9))).decompose().reduce((a, b) => (a.volume() > b.volume() ? a : b));
  // (the line where skin and cut face meet is locked below, so it is thinned out here, on both sides at once)
  const m = out.simplify(0.02).getMesh();
  const rough = [];
  const cut = [];
  for (let r = 0; r < m.runOriginalID.length; r++) {
    const list = m.runOriginalID[r] === raw.originalID() ? rough : cut;
    for (let i = m.runIndex[r]; i < m.runIndex[r + 1]; i++) list.push(m.triVerts[i]);
  }
  const { f, tolerance, shading } = fields.get(raw.originalID()) ?? { tolerance: 0.4 };
  return { solid: out, rough: { m, tris: rough, tolerance, lock: true, field: f, shading }, cut: { m, tris: cut, tolerance: 0.05, lock: true } };
}
export const whole = (s, tolerance = 0.03) => {
  const m = s.getMesh();
  return { m, tris: Array.from(m.triVerts), tolerance, solid: s };
};

await MeshoptSimplifier.ready;
/** The normal of a melted surface, taken from the field itself: no facets show, however coarse the mesh. */
const slope = (f, p, h = 0.9) => [0, 1, 2].map((i) => {
  const [a, b] = [p.slice(), p.slice()];
  a[i] += h;
  b[i] -= h;
  return f(a) - f(b);
});
/** A light mesh with normals: smooth where the faces meet at less than `crease` degrees. */
export function light({ m, tris, tolerance, lock, field, shading = 0.4 }, crease = 32) {
  const V = m.vertProperties;
  const np = m.numProp;
  const nt = tris.length / 3;
  const cos = Math.cos((crease * Math.PI) / 180);
  // Vertices in one place count as one, also across the seams of the runs.
  const place = new Map();
  const ids = tris.map((v) => {
    const key = `${Math.round(V[v * np] * 2000)},${Math.round(V[v * np + 1] * 2000)},${Math.round(V[v * np + 2] * 2000)}`;
    if (!place.has(key)) place.set(key, v);
    return place.get(key);
  });
  const face = [];
  const around = new Map();
  for (let i = 0; i < nt; i++) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((x) => V[ids[3 * i + k] * np + x]));
    const n = cross(sub(b, a), sub(c, a));
    const l = hypot(...n) || 1;
    face.push({ n, u: n.map((x) => x / l) });
    for (let k = 0; k < 3; k++) {
      const v = ids[3 * i + k];
      if (!around.has(v)) around.set(v, []);
      around.get(v).push(i);
    }
  }
  const pos = [];
  const nor = [];
  const index = new Uint32Array(3 * nt);
  const known = new Map();
  const slopes = new Map();
  for (let i = 0; i < nt; i++)
    for (let k = 0; k < 3; k++) {
      const v = ids[3 * i + k];
      if (field && !slopes.has(v)) slopes.set(v, slope(field, [V[v * np], V[v * np + 1], V[v * np + 2]]));
      const sum = field ? slopes.get(v) : [0, 0, 0];
      if (!field) for (const j of around.get(v)) if (dot(face[j].u, face[i].u) > cos) for (let q = 0; q < 3; q++) sum[q] += face[j].n[q];
      const l = hypot(...sum) || 1;
      const s = sum.map((q) => q / l);
      const key = `${v}|${s.map((q) => Math.round(q * 50)).join()}`;
      if (!known.has(key)) {
        known.set(key, pos.length / 3);
        pos.push(V[v * np], V[v * np + 1], V[v * np + 2]);
        nor.push(...s);
      }
      index[3 * i + k] = known.get(key);
    }
  const P = new Float32Array(pos);
  const Q = new Float32Array(nor);
  const [slim] = MeshoptSimplifier.simplifyWithAttributes(index, P, 3, Q, 3, [shading, shading, shading], null, 0, tolerance, lock ? ['ErrorAbsolute', 'LockBorder'] : ['ErrorAbsolute']);
  const [remap, count] = MeshoptSimplifier.compactMesh(slim);
  const p2 = new Float32Array(3 * count);
  const n2 = new Float32Array(3 * count);
  remap.forEach((to, from) => {
    if (to === 0xffffffff) return;
    p2.set(P.subarray(3 * from, 3 * from + 3), 3 * to);
    n2.set(Q.subarray(3 * from, 3 * from + 3), 3 * to);
  });
  return { position: p2, normal: n2, index: slim };
}
