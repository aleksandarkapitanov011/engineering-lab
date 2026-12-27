/**
 * Procedural geometry helpers shared by mechanism modules. Everything is built in mm,
 * with the rotation axis along +Z.
 */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Pt } from '../core/involute';

/** Merges geometries after converting them to non-indexed (attributes must match: position, normal, uv). */
export function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  // Keep only the attributes every part has (e.g. procedural gears carry no uv).
  const common = Object.keys(list[0]?.attributes ?? {}).filter((name) => list.every((g) => g.getAttribute(name)));
  for (const g of list) for (const name of Object.keys(g.attributes)) if (!common.includes(name)) g.deleteAttribute(name);
  for (const g of list) if (!g.getAttribute('normal')) g.computeVertexNormals();
  const merged = mergeGeometries(list, false);
  for (const g of geos) g.dispose();
  for (const g of list) g.dispose();
  if (!merged) throw new Error('mergeGeometries failed (attribute mismatch)');
  return merged;
}

/** Smooth normals across shallow angles, hard edges across sharp ones. */
export function creased(geo: THREE.BufferGeometry, angleDeg = 35): THREE.BufferGeometry {
  const out = toCreasedNormals(geo, (angleDeg * Math.PI) / 180);
  if (out !== geo) geo.dispose();
  return out;
}

/**
 * The same surface with every vertex stored once: corners that are equal in all their attributes (position,
 * normal, uv, colour – bit for bit) are shared through an index. Nothing moves and no edge is softened; the
 * graphics card has about a third of the vertices to store and to work through. Returns the geometry itself
 * when it is indexed already or not made of plain float attributes.
 */
export function weld(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const attrs = Object.entries(geo.attributes) as [string, THREE.BufferAttribute][];
  const count = geo.attributes.position?.count ?? 0;
  const plain = attrs.every(([, a]) => a.isBufferAttribute && a.array instanceof Float32Array && a.count === count);
  if (geo.index || !count || !plain || Object.keys(geo.morphAttributes).length) return geo;
  // The attributes' bits, to compare numbers exactly.
  const bits = attrs.map(([, a]) => ({ size: a.itemSize, u: new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length) }));
  let slots = 1;
  while (slots < count * 2) slots *= 2;
  const table = new Int32Array(slots).fill(-1); // slot → number of the kept vertex
  const kept = new Uint32Array(count); // number of the kept vertex → its corner in `geo`
  const index = new Uint32Array(count);
  let n = 0;
  for (let i = 0; i < count; i++) {
    let hash = 2166136261;
    for (const { size, u } of bits)
      for (let c = i * size; c < (i + 1) * size; c++) {
        hash = Math.imul(hash ^ u[c], 16777619);
        hash ^= hash >>> 15;
      }
    let slot = hash & (slots - 1);
    for (;;) {
      const v = table[slot];
      if (v < 0) {
        table[slot] = n;
        kept[n] = i;
        index[i] = n++;
        break;
      }
      const j = kept[v];
      let same = true;
      for (let b = 0; same && b < bits.length; b++) {
        const { size, u } = bits[b];
        for (let c = 0; same && c < size; c++) same = u[j * size + c] === u[i * size + c];
      }
      if (same) {
        index[i] = v;
        break;
      }
      slot = (slot + 1) & (slots - 1);
    }
  }
  const out = new THREE.BufferGeometry();
  out.name = geo.name;
  for (const [name, a] of attrs) {
    const size = a.itemSize;
    const arr = new Float32Array(n * size);
    for (let v = 0; v < n; v++) for (let c = 0; c < size; c++) arr[v * size + c] = a.array[kept[v] * size + c];
    out.setAttribute(name, new THREE.BufferAttribute(arr, size, a.normalized));
  }
  // (65535 is not a vertex but the "restart" mark in a 16 bit index.)
  out.setIndex(new THREE.BufferAttribute(n < 65535 ? new Uint16Array(index) : index, 1));
  for (const g of geo.groups) out.addGroup(g.start, g.count, g.materialIndex);
  out.setDrawRange(geo.drawRange.start, geo.drawRange.count);
  out.userData = { ...geo.userData };
  geo.dispose();
  return out;
}

/**
 * Solid of revolution from a profile of [radius, z] points, traversed counter-clockwise in the (r, z)
 * plane (solid on the left). Each edge becomes its own lathe so steps and shoulders keep hard edges.
 * `skip(i)` lets the caller leave out edge i (e.g. where a keyway extrusion replaces it).
 */
export function revolve(profile: Pt[], segments = 48, skip?: (i: number) => boolean, maxEdge = Infinity): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, z0] = profile[i];
    const [r1, z1] = profile[i + 1];
    if (r0 < 1e-6 && r1 < 1e-6) continue;
    if (Math.abs(r0 - r1) < 1e-9 && Math.abs(z0 - z1) < 1e-9) continue;
    if (skip?.(i)) continue;
    // Long edges get rings every `maxEdge` mm (e.g. so that a stress field painted per vertex shows its peaks).
    const n = Number.isFinite(maxEdge) ? Math.max(1, Math.ceil(Math.hypot(r1 - r0, z1 - z0) / maxEdge)) : 1;
    const pts = Array.from({ length: n + 1 }, (_, k) => new THREE.Vector2(r0 + ((r1 - r0) * k) / n, z0 + ((z1 - z0) * k) / n));
    const g = new THREE.LatheGeometry(pts, segments);
    g.rotateX(Math.PI / 2);
    parts.push(g);
  }
  return merge(parts);
}

/** Closed rectangular ring profile with optional chamfers, for revolve(). */
export function ringProfile(ri: number, ro: number, z0: number, z1: number, c = 0.5): Pt[] {
  return [
    [ri + c, z0],
    [ro - c, z0],
    [ro, z0 + c],
    [ro, z1 - c],
    [ro - c, z1],
    [ri + c, z1],
    [ri, z1 - c],
    [ri, z0 + c],
    [ri + c, z0],
  ];
}

export interface ExtrudeOpts {
  bevel?: number;
  curveSegments?: number;
  /** Divisions along the extrusion (1 by default). */
  steps?: number;
}

/** Extrudes a shape along +Z, centred on z = 0, total thickness `width` (bevel included). */
export function extrudeCentered(shape: THREE.Shape, width: number, o: ExtrudeOpts = {}): THREE.BufferGeometry {
  const bevel = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: o.curveSegments ?? 48,
    steps: o.steps ?? 1,
  });
  g.translate(0, 0, -(width - 2 * bevel) / 2);
  return g;
}

export function shapeFromPoints(pts: Pt[]): THREE.Shape {
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

export function circlePath(r: number, cx = 0, cy = 0): THREE.Path {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, Math.PI * 2, true);
  return p;
}

/** Bore of radius r with a hub keyway (width b, depth t2 beyond the bore) on the +X side, as a hole path. */
export function keyedBorePath(r: number, b: number, t2: number): THREE.Path {
  const a0 = Math.asin(b / 2 / r);
  const xc = r * Math.cos(a0);
  const p = new THREE.Path();
  p.moveTo(xc, -b / 2);
  p.lineTo(r + t2, -b / 2);
  p.lineTo(r + t2, b / 2);
  p.lineTo(xc, b / 2);
  p.absarc(0, 0, r, a0, Math.PI * 2 - a0, false);
  return p;
}

export interface ShaftSegment {
  z0: number;
  z1: number;
  r: number;
}

export interface ShaftKeyway {
  z0: number;
  z1: number;
  b: number;
  t1: number;
}

/**
 * The side walls of an extrusion without its two end caps. Inside a solid such caps are faces in the middle of
 * the material: the section view (stencil caps) would then show the part as hollow.
 */
function sidesOnly(g: THREE.ExtrudeGeometry): THREE.BufferGeometry {
  const side = g.groups.find((gr) => gr.materialIndex === 1);
  if (!side) return g;
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name);
    out.setAttribute(name, new THREE.BufferAttribute(a.array.slice(side.start * a.itemSize, (side.start + side.count) * a.itemSize), a.itemSize));
  }
  g.dispose();
  return out;
}

/**
 * Stepped shaft along Z from segments of constant radius, with end chamfers and an optional
 * flat-ended (form B) keyway on the +X side. Segments must be contiguous and sorted.
 */
export function steppedShaft(segs: ShaftSegment[], chamfer: number, key?: ShaftKeyway | ShaftKeyway[], maxEdge = Infinity): THREE.BufferGeometry {
  const keys = (Array.isArray(key) ? key : key ? [key] : []).slice().sort((p, q) => p.z0 - q.z0);
  const first = segs[0];
  const last = segs[segs.length - 1];
  const prof: Pt[] = [
    [0, first.z0],
    [first.r - chamfer, first.z0],
    [first.r, first.z0 + chamfer],
  ];
  const keyEdges = new Set<number>();
  segs.forEach((s, i) => {
    for (const k of keys) {
      if (k.z0 >= s.z0 && k.z1 <= s.z1) {
        prof.push([s.r, k.z0]);
        keyEdges.add(prof.length - 1); // edge from this point to the next is replaced by the extrusion
        prof.push([s.r, k.z1]);
      }
    }
    if (i < segs.length - 1) {
      prof.push([s.r, s.z1]);
      prof.push([segs[i + 1].r, s.z1]);
    }
  });
  prof.push([last.r, last.z1 - chamfer], [last.r - chamfer, last.z1], [0, last.z1]);
  const parts = [revolve(prof, 48, (i) => keyEdges.has(i), maxEdge)];

  for (const k of keys) {
    const seg = segs.find((s) => k.z0 >= s.z0 && k.z1 <= s.z1);
    if (!seg) continue;
    const r = seg.r;
    const a0 = Math.asin(k.b / 2 / r);
    const xc = r * Math.cos(a0);
    // Cross-section: circle with a rectangular notch on +X.
    const cs = new THREE.Shape();
    cs.moveTo(xc, k.b / 2);
    cs.absarc(0, 0, r, a0, Math.PI * 2 - a0, false);
    cs.lineTo(r - k.t1, -k.b / 2);
    cs.lineTo(r - k.t1, k.b / 2);
    cs.lineTo(xc, k.b / 2);
    const steps = Number.isFinite(maxEdge) ? Math.max(1, Math.ceil((k.z1 - k.z0) / maxEdge)) : 1;
    const ex = sidesOnly(new THREE.ExtrudeGeometry(cs, { depth: k.z1 - k.z0, bevelEnabled: false, curveSegments: 48, steps }));
    ex.translate(0, 0, k.z0);
    parts.push(creased(ex, 30));
    // End walls of the keyway.
    const notch = new THREE.Shape();
    notch.moveTo(r - k.t1, -k.b / 2);
    notch.lineTo(xc, -k.b / 2);
    notch.absarc(0, 0, r, -a0, a0, false);
    notch.lineTo(r - k.t1, k.b / 2);
    notch.lineTo(r - k.t1, -k.b / 2);
    const capA = new THREE.ShapeGeometry(notch, 8);
    capA.translate(0, 0, k.z0);
    const capB = new THREE.ShapeGeometry(notch, 8);
    capB.rotateX(Math.PI);
    capB.translate(0, 0, k.z1);
    parts.push(capA, capB);
  }
  return merge(parts);
}

/** Rounded rectangle shape centred on the origin. */
export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Simple deep-groove ball bearing as a group with children 'inner', 'outer', 'balls' (axis = Z). */
export function ballBearing(
  d: number,
  D: number,
  B: number,
  nBalls: number,
  ballD: number,
  mats: { ring: () => THREE.Material; ball: () => THREE.Material },
): THREE.Group {
  const g = new THREE.Group();
  const pitchR = (d + D) / 4;
  const br = ballD / 2;
  const innerRo = pitchR - br * 0.55;
  const outerRi = pitchR + br * 0.55;
  const inner = new THREE.Mesh(revolve(ringProfile(d / 2, innerRo, -B / 2, B / 2, 0.6), 48), mats.ring());
  inner.name = 'inner';
  const outer = new THREE.Mesh(revolve(ringProfile(outerRi, D / 2, -B / 2, B / 2, 0.6), 56), mats.ring());
  outer.name = 'outer';
  const balls: THREE.BufferGeometry[] = [];
  for (let i = 0; i < nBalls; i++) {
    const s = new THREE.SphereGeometry(br, 14, 10);
    const a = (i / nBalls) * Math.PI * 2;
    s.translate(pitchR * Math.cos(a), pitchR * Math.sin(a), 0);
    balls.push(s);
  }
  const ballMesh = new THREE.Mesh(merge(balls), mats.ball());
  ballMesh.name = 'balls';
  g.add(inner, outer, ballMesh);
  return g;
}

/**
 * Hex bolt head (or nut) the size of `new CylinderGeometry(r, r, h, 6)`, centred on y = 0 with its axis
 * along +y, so it drops in where a plain hexagonal prism was used. Bottom up: an optional washer, the round
 * bearing face, the hexagon (corner radius r) and the 30° chamfer on top that cuts the corners into the
 * typical arcs on every flat. `nut` chamfers both ends and leaves the washer out.
 */
export function hexBolt(r: number, h: number, o: { washer?: boolean; nut?: boolean } = {}): THREE.BufferGeometry {
  const washer = o.washer ?? !o.nut;
  const af = r * Math.sqrt(3); // across flats
  const rc = (af / 2) * 0.97; // chamfer circle, just inside the flats
  const tan30 = Math.tan(Math.PI / 6);
  const tw = washer ? 0.16 * h : 0;
  const face = o.nut ? 0 : 0.07 * h;
  const y0 = -h / 2 + tw + face;
  const y1 = h / 2;
  const drop = (rho: number): number => Math.max(0, rho - rc) * tan30;
  // Perimeter of the hexagon, 10 samples per flat.
  const per: THREE.Vector2[] = [];
  for (let k = 0; k < 6; k++) {
    const a0 = (k * Math.PI) / 3;
    const a1 = ((k + 1) * Math.PI) / 3;
    const c0 = new THREE.Vector2(r * Math.cos(a0), r * Math.sin(a0));
    const c1 = new THREE.Vector2(r * Math.cos(a1), r * Math.sin(a1));
    for (let i = 0; i < 10; i++) per.push(c0.clone().lerp(c1, i / 10));
  }
  const n = per.length;
  const tri: number[] = [];
  const push = (...vs: THREE.Vector3[]): void => {
    for (const v of vs) tri.push(v.x, v.y, v.z);
  };
  const at = (p: THREE.Vector2, y: number, scale = 1): THREE.Vector3 => new THREE.Vector3(p.x * scale, y, p.y * scale);
  for (let i = 0; i < n; i++) {
    const p = per[i];
    const q = per[(i + 1) % n];
    const rp = p.length();
    const rq = q.length();
    const bp = at(p, y0 + (o.nut ? drop(rp) : 0));
    const bq = at(q, y0 + (o.nut ? drop(rq) : 0));
    const tp = at(p, y1 - drop(rp));
    const tq = at(q, y1 - drop(rq));
    push(bp, tq, bq, bp, tp, tq); // flat
    const cp = at(p, y1, Math.min(1, rc / rp));
    const cq = at(q, y1, Math.min(1, rc / rq));
    push(tp, cq, tq, tp, cp, cq); // top chamfer
    push(new THREE.Vector3(0, y1, 0), cq, cp); // top
    if (o.nut) {
      const dp = at(p, y0, Math.min(1, rc / rp));
      const dq = at(q, y0, Math.min(1, rc / rq));
      push(bp, bq, dq, bp, dq, dp);
      push(new THREE.Vector3(0, y0, 0), dp, dq);
    } else {
      push(new THREE.Vector3(0, y0, 0), bp, bq);
    }
  }
  const head = new THREE.BufferGeometry();
  head.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  head.computeVertexNormals();
  const parts = [creased(head, 28)];
  if (face > 0) {
    const f = new THREE.CylinderGeometry(rc, rc, face, 40);
    f.translate(0, -h / 2 + tw + face / 2, 0);
    parts.push(f);
  }
  if (washer) {
    // Washer with rounded outer edge.
    const ro = af * 0.62;
    const w = new THREE.LatheGeometry(
      [
        new THREE.Vector2(r * 0.6, -h / 2),
        new THREE.Vector2(ro - tw * 0.3, -h / 2),
        new THREE.Vector2(ro, -h / 2 + tw * 0.5),
        new THREE.Vector2(ro - tw * 0.3, -h / 2 + tw),
        new THREE.Vector2(r * 0.6, -h / 2 + tw),
      ],
      48,
    );
    parts.push(w);
  }
  return merge(parts);
}

/**
 * Threaded rod (ISO metric, 60° V thread drawn as a helix), radius r, length len, pitch p, centred on y = 0
 * along +y like a CylinderGeometry. The ends are chamfered.
 */
export function threadedRod(r: number, len: number, p = Math.max(0.5, r * 0.3)): THREE.BufferGeometry {
  const seg = 40;
  const rows = Math.max(8, Math.round((len / p) * 10));
  const depth = 0.54 * p;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const y = -len / 2 + (len * j) / rows;
    const end = Math.min(1, (Math.min(y + len / 2, len / 2 - y) / (0.6 * p)) ** 0.6); // chamfer
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      const f = ((y / p - th / (Math.PI * 2)) % 1 + 1) % 1;
      const rad = (r - depth * Math.abs(2 * f - 1)) * (0.85 + 0.15 * end);
      pos.push(rad * Math.cos(th), y, -rad * Math.sin(th));
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // End caps.
  const caps = [-1, 1].map((s) => {
    const c = new THREE.CircleGeometry(r * 0.86 - depth, seg);
    c.rotateX(s > 0 ? -Math.PI / 2 : Math.PI / 2);
    c.translate(0, (s * len) / 2, 0);
    c.deleteAttribute('uv');
    return c;
  });
  const out = g.toNonIndexed();
  g.dispose();
  return merge([out, ...caps]);
}

/**
 * Grease nipple (DIN 71412, straight), standing on y = 0 along +y, scaled by `k` (1 ≈ M8: hex 9 mm).
 * Hex body with a thread stub under it, a neck and the ball head the grease gun clips onto.
 */
export function greaseNipple(k = 1): THREE.BufferGeometry {
  const thread = threadedRod(3.4 * k, 2.4 * k, 1 * k);
  thread.translate(0, 1.2 * k, 0);
  const hex = hexBolt(5.2 * k, 3.6 * k, { nut: true });
  hex.translate(0, 2.4 * k + 1.8 * k, 0);
  const neck = new THREE.CylinderGeometry(1.6 * k, 2.1 * k, 2.6 * k, 20);
  neck.translate(0, 6 * k + 1.3 * k, 0);
  const ball = new THREE.SphereGeometry(2.4 * k, 20, 14);
  ball.translate(0, 6 * k + 2.6 * k + 1.6 * k, 0);
  return merge([thread, hex, neck, ball]);
}
