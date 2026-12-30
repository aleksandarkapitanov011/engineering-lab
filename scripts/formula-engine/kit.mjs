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
export function smooth(pts, step = 6) {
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
function thinned(line, turn = 5) {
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
export function pipe(pts, r, wall, { n = 24, step = 6 } = {}) {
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

/** Head of a screw standing on `at` along `dir`: twelve points over a flange, or a socket head; `af`: across flats. */
export function hex(at, dir, af, h, socket = false) {
  const d = unit(dir);
  const top = along(at, d, h);
  if (socket) return cut(add(rod(at, along(at, d, h * 0.88), af / 2, af / 2, 20), rod(along(at, d, h * 0.88), top, af / 2, af / 2 - h * 0.12, 20)), rod(along(at, d, h * 0.4), along(at, d, h + 1), af * 0.29, af * 0.29, 6));
  const r = af / Math.sqrt(3);
  const star = CrossSection.union([0, 30].map((a) => disc(r, 0, 0, 6).rotate(a)));
  const z = d;
  const x = unit(cross(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], z));
  const flange = add(rod(at, along(at, d, h * 0.14), af * 0.7, af * 0.7, 20), rod(along(at, d, h * 0.14), along(at, d, h * 0.34), af * 0.7, af * 0.56, 20));
  return cut(add(flange, axes(star.extrude(h), x, cross(z, x), z, at)), rod(along(at, d, h * 0.72), along(at, d, h + 1), af * 0.27, af * 0.27, 12));
}

// ------------------------------------------------------------------------------------------------- what makes it a real one
const ARC = [0, 0.29, 0.62, 1];
/** Convex outlines (each drawn by `at(grow)`) between two heights, the edge at `h1` rounded off with radius `r`. */
export const soft = (outlines, place, h0, h1, r) => {
  const s = Math.sign(h1 - h0);
  const between = (o, a, b) => place(o, Math.min(a, b), Math.max(a, b));
  return add(outlines.map((at) => Manifold.hull([between(at(0), h0, h1 - s * r), ...ARC.slice(1).map((q) => between(at(-r * (1 - Math.sqrt(1 - q * q))), h1 - s * r, h1 - s * r * (1 - q)))])));
};
/** A rib with sloping sides between two places of the engine's y–z plane, standing on x0. */
export const ridge = (a, b, x0, x1, w = 5) => Manifold.hull([
  slab(hullYZ([[...a, w / 2 + 1.6], [...b, w / 2 + 1.6]], 12), Math.min(x0, x0 + (x1 > x0 ? 0.2 : -0.2)), Math.max(x0, x0 + (x1 > x0 ? 0.2 : -0.2))),
  slab(hullYZ([[...a, w / 2 - 0.4], [...b, w / 2 - 0.4]], 12), Math.min(x1, x1 - (x1 > x0 ? 0.2 : -0.2)), Math.max(x1, x1 - (x1 > x0 ? 0.2 : -0.2))),
]);
/** The same on the roof of a bank: [w, x] standing on the height d0. */
export const ridgeOn = (a, b, d0, d1, w = 4) => Manifold.hull([layer(hull([[...a, w / 2 + 1.2], [...b, w / 2 + 1.2]], 12), d0, d0 + 0.2), layer(hull([[...a, w / 2 - 0.3], [...b, w / 2 - 0.3]], 12), d1 - 0.2, d1)]);

const gap = (a, b) => Math.hypot(...minus(b.slice(0, 3), a.slice(0, 3)));
/** Length along a line of points, and the place there with the direction and the radius. */
export const lengthOf = (line) => line.slice(1).reduce((s, p, i) => s + gap(line[i], p), 0);
export function onLine(line, s) {
  let left = s < 0 ? lengthOf(line) + s : s;
  for (let i = 0; i + 1 < line.length; i++) {
    const l = gap(line[i], line[i + 1]);
    if (left <= l || i + 2 === line.length) return { i, at: mix(line[i], line[i + 1], Math.min(1, left / l)), dir: unit(minus(line[i + 1].slice(0, 3), line[i].slice(0, 3))) };
    left -= l;
  }
}
/** The line with more points, `marks` mm along it (from the end where negative): places for the colours beside a weld. */
export function marked(line, marks) {
  const total = lengthOf(line);
  const all = marks.map((m) => (m < 0 ? total + m : m)).filter((m) => m > 0.4 && m < total - 0.4).map((m) => [m, onLine(line, m).at]);
  let s = 0;
  const own = line.map((p, i) => [(s += i ? gap(line[i - 1], p) : 0), p]);
  return [...own.filter(([m], i) => i === 0 || i === own.length - 1 || all.every(([q]) => Math.abs(q - m) > 0.6)), ...all].sort((a, b) => a[0] - b[0]).map(([, p]) => p);
}
/** Part of a line between two lengths. */
export const stretch = (line, s0, s1) => {
  const [a, b] = [s0, s1].map((s) => (s < 0 ? lengthOf(line) + s : s));
  let s = 0;
  return [onLine(line, a).at, ...line.filter((p, i) => ((s += i ? gap(line[i - 1], p) : 0), s > a + 0.5 && s < b - 0.5)), onLine(line, b).at];
};
/** A weld round a pipe: a bead with the ripple a welder leaves, drop after drop. */
export function bead(at, dir, r, h = 1.1, w = 2.1, n = 60) {
  const z = unit(dir);
  const x = unit(cross(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], z));
  const y = cross(z, x);
  const across = [[-w, -1.2], [-w * 0.8, h * 0.35], [0, h], [w * 0.8, h * 0.35], [w, -1.2]];
  const m = across.length;
  const verts = [];
  const tris = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    const drop = i % 2;
    across.forEach(([l, up]) => {
      const q = r + (up > 0 ? up * (drop ? 1 : 0.55) : up);
      const s = l + (up > 0 && drop ? w * 0.22 : 0);
      verts.push(...[0, 1, 2].map((c) => at[c] + z[c] * s + q * (Math.cos(a) * x[c] + Math.sin(a) * y[c])));
    });
    const j = (i + 1) % n;
    for (let k = 0; k < m; k++) {
      const [p, q, s, t] = [i * m + k, i * m + ((k + 1) % m), j * m + ((k + 1) % m), j * m + k];
      tris.push(p, s, q, p, t, s);
    }
  }
  const make = (T) => new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(T) }));
  const solid = make(tris);
  return solid.volume() > 0 ? solid : make(tris.map((_, i) => tris[i - (i % 3) + [0, 2, 1][i % 3]]));
}
/** A V-band clamp round `at`: the band, its two trunnions and the T-bolt, which stands towards `up`. `r`: over the flanges. */
export function vband(at, dir, r, up, w = 5.5) {
  const z = unit(dir);
  const k = up[0] * z[0] + up[1] * z[1] + up[2] * z[2];
  const u = unit(up.map((v, i) => v - k * z[i]));
  const t = cross(z, u);
  const p = (a, b, c) => at.map((v, i) => v + z[i] * a + u[i] * b + t[i] * c);
  const band = cut(turned([[r - 2.5, -w], [r + 0.4, -w], [r + 2.2, -w * 0.45], [r + 2.2, w * 0.45], [r + 0.4, w], [r - 2.5, w]], at, z, 48), Manifold.hull([-1, 1].flatMap((a) => [-3, 3].flatMap((c) => [r - 8, r + 8].map((b) => Manifold.cube(0.02, true).translate(p(a * (w + 2), b, c)))))));
  const loops = [-1, 1].map((s) => rod(p(-w * 0.62, r + 4.6, s * 6.4), p(w * 0.62, r + 4.6, s * 6.4), 3.5, 3.5, 20));
  const legs = [-1, 1].map((s) => Manifold.hull([rod(p(-w * 0.62, r + 1.2, s * 4.4), p(w * 0.62, r + 1.2, s * 4.4), 1, 1, 8), rod(p(-w * 0.62, r + 1, s * 12), p(w * 0.62, r + 1, s * 12), 1, 1, 8), rod(p(-w * 0.62, r + 4.6, s * 6.4), p(w * 0.62, r + 4.6, s * 6.4), 2.6, 2.6, 12)]));
  return { band: add(band, loops, legs), bolt: add(rod(p(0, r + 4.6, -12.4), p(0, r + 4.6, 17.5), 1.7, 1.7, 12), rod(p(0, r + 4.6, 9.7), p(0, r + 4.6, 14.4), 3.5, 3.5, 6), rod(p(0, r + 4.6, -12.6), p(0, r + 4.6, -9.6), 3.2, 3.2, 12)) };
}
/** The screwed end of a hose of radius r, from the end of its line: a hexagon, a waist and the sleeve over the braid. */
export function hoseEnd(line, r, l = 20) {
  const a = onLine(line, 0.2);
  const from = a.at.slice(0, 3);
  const p = (s) => along(from, a.dir, s);
  return cut(add(rod(p(0), p(l * 0.36), r * 1.42, r * 1.42, 6), bent(stretch(line, l * 0.3, l * 0.55).map((q) => [...q.slice(0, 3), r * 1.08]), 5, 18), bent(stretch(line, l * 0.5, l).map((q) => [...q.slice(0, 3), r * 1.24]), 5, 18), bent(stretch(line, l * 0.84, l * 0.94).map((q) => [...q.slice(0, 3), r * 1.32]), 5, 18)), bent([along(from, a.dir, -1), ...stretch(line, 0.6, l + 3)].map((q) => [...q.slice(0, 3), r]), 5, 18));
}
/** A worm-drive clip round a hose. */
export function clip(at, dir, r, up, w = 4) {
  const z = unit(dir);
  const k = up[0] * z[0] + up[1] * z[1] + up[2] * z[2];
  const u = unit(up.map((v, i) => v - k * z[i]));
  const t = cross(z, u);
  const p = (a, b, c) => at.map((v, i) => v + z[i] * a + u[i] * b + t[i] * c);
  return add(tubeOf(p(-w, 0, 0), p(w, 0, 0), r + 0.9, r, 40), rod(p(0, r + 2.4, -6), p(0, r + 2.4, 6), 3, 3, 14), rod(p(0, r + 2.4, 6), p(0, r + 2.4, 9), 2.9, 2.9, 6));
}

// ------------------------------------------------------------------------------------------ lighter, with good shading
const CREASE = Math.cos((36 * Math.PI) / 180);
/** The solid as a mesh: smooth across shallow angles, then as few triangles as `tolerance` (mm) and the shading allow. `paint`: colour of a place, rgb 0…1. */
export function light(solid, tolerance = 0.05, shading = 0.5, paint = null) {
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
  const tint = paint && new Float32Array(pos.length);
  if (paint) for (let i = 0; i < pos.length; i += 3) tint.set(paint([pos[i], pos[i + 1], pos[i + 2]]), i);
  const wide = paint ? 6 : 3;
  const A = paint ? new Float32Array(2 * pos.length) : Q;
  if (paint) for (let i = 0; i < pos.length / 3; i++) for (let c = 0; c < 3; c++) [A[6 * i + c], A[6 * i + 3 + c]] = [Q[3 * i + c], tint[3 * i + c]];
  const [slim] = MeshoptSimplifier.simplifyWithAttributes(index, P, 3, A, wide, [shading, shading, shading, ...(paint ? [0.6, 0.6, 0.6] : [])], null, 0, tolerance, ['ErrorAbsolute']);
  const [remap, count] = MeshoptSimplifier.compactMesh(slim);
  const position = new Float32Array(3 * count);
  const normals = new Float32Array(3 * count);
  const color = paint && new Uint8Array(4 * count).fill(255);
  remap.forEach((to, from) => {
    if (to === 0xffffffff) return;
    position.set(P.subarray(3 * from, 3 * from + 3), 3 * to);
    normals.set(Q.subarray(3 * from, 3 * from + 3), 3 * to);
    if (paint) for (let c = 0; c < 3; c++) color[4 * to + c] = Math.round(255 * Math.min(1, tint[3 * from + c]));
  });
  return { position, normal: normals, index: slim, color };
}
