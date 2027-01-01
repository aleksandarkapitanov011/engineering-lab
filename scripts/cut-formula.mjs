/**
 * Cuts the formula car's one skin (scripts/compress-formula.mjs) into the panels a real car comes apart into: nose,
 * chassis with the rim of the cockpit, the hatch over the front rockers, halo, engine cover, side pods and the fairing under
 * the engine.
 *
 * A plane parts the skin only where `where` says so; what still hangs together
 * afterwards is one panel, recognised by a point on it (`PANELS`). So the walls inside go with the panel they are joined to.
 * A cut edge gets a thickness (`DEEP`) and stands off its neighbour by a joint (`GAP`). App frame, mm.
 */
const DEEP = 6;
const GAP = 0.6;
/** The rim of the cockpit, half width: straight ahead of x = 500, wider towards the back. */
const RIM = [242, 0.168];
/** The bottom of the channel between the engine cover and a side pod, half width at x = 0 and its slope. */
const CHANNEL = [563.7, 0.177];

/** The hatch over the front rockers: from x to x, and the height of its edge at x = 0 with its slope; the nose falls forwards. */
const HATCH = { x: [1352.013, 1655.013], y: 820.5, slope: 0.1774 };
const inHatch = ([x, y]) => y > HATCH.y - HATCH.slope * x;

/** Plane: normal · p = d. */
const PLANES = [
  { n: [1, 0, 0], d: 1675.013, where: () => true },
  { n: [1, 0, 0], d: -275.013, where: ([, y, z]) => Math.abs(z) < 380 || (y > 420 && Math.abs(z) < 515) },
  { n: [1, 0, 0], d: -120.013, where: ([, y]) => y > 715 },
  ...HATCH.x.map((d) => ({ n: [1, 0, 0], d, where: inHatch })),
  { n: [HATCH.slope, 1, 0], d: HATCH.y + 0.013, where: ([x]) => x > HATCH.x[0] && x < HATCH.x[1] },
  { n: [0, 1, 0], d: 700.013, where: ([x, , z]) => x > 300 && Math.abs(z) < 60 },
  ...[1, -1].flatMap((s) => [
    { n: [0, 0, s], d: RIM[0] + 0.013, where: ([x, y, z]) => s * z > 0 && x > 500 && y > 520 },
    { n: [RIM[1], 0, s], d: RIM[0] + 500 * RIM[1], where: ([x, y, z]) => s * z > 0 && x < 500 && x > -276 && y > 520 },
    { n: [-CHANNEL[1], 0, s], d: CHANNEL[0], where: ([x, y, z]) => s * z > 0 && x < -274 && y > 340 + (x + 300) * 0.2 },
  ]),
];

/** Places on each panel: the panel is what hangs together with the triangles nearest to them (the heel of the halo's foot stands on its own). */
const PANELS = {
  nose: [[2100, 540, 0]],
  chassis: [[900, 660, 0], [520, 699, 4]],
  hatch: [[1500, 577, 0]],
  halo: [[300, 880, 0]],
  engineCover: [[-900, 980, 0]],
  podR: [[-300, 480, 715]],
  podL: [[-300, 480, -715]],
  tray: [[-900, 62, 0]],
};

/** How far round a place `where` is asked. */
const NEAR = [[0, 0, 0], ...[-60, 60].flatMap((v) => [[v, 0, 0], [0, v, 0], [0, 0, v]])];

/** Outline (z, y) of the opening for the driver's legs: a rectangle with round corners. */
const LEGS = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], q) => Array.from({ length: 6 }, (_, i) => [84 * a + 48 * Math.cos(((q + i / 5) * Math.PI) / 2), 475 + 45 * b + 48 * Math.sin(((q + i / 5) * Math.PI) / 2)]));
/** The floor in the source runs through the survival cell from side to side; ours ends between the cell's inner and outer walls. Seen from above (x, z). */
const SIDE = [[-268, 300], [100, 252], [300, 207], [460, 170], [560, 130]];
export const CELL = { axis: 1, pts: [...SIDE, ...SIDE.map(([x, z]) => [x, -z]).reverse()].reverse(), range: [70, 290] };

/** The side pods of the source reach through the wall beside the driver: what stands inside the cockpit goes. Seen from above (x, z). */
const BESIDE = [[-268, 276], [100, 242], [460, 198]];
const INSIDE = { axis: 1, pts: [...BESIDE, ...BESIDE.map(([x, z]) => [x, -z]).reverse()].reverse(), range: [140, 660] };

/**
 * Openings in the panels for what passes through them: seen along `axis` (0: x, 1: y, 2: z, on both sides), a circle round `at`
 * with radius `r`, or a convex outline `pts`; `range`: how far along the axis (|z|, or x, y).
 */
const OPENINGS = {
  podR: [INSIDE],
  podL: [INSIDE],
  chassis: [
    { axis: 2, at: [1387, 531], r: 20, range: [120, 210] }, // front pushrods
    { axis: 2, at: [1583.6, 391], r: 15, range: [120, 200] }, // track rods
    { axis: 0, pts: LEGS, range: [840, 945] }, // the wall ahead of the knees: legs and steering column pass it
  ],
  hatch: [{ axis: 2, pts: [[1470, 500], [1584, 500], [1584, 563], [1470, 561]], range: [120, 210] }], // front legs of the upper arms
  engineCover: [
    { axis: 2, at: [-1794.6, 352], r: 26, range: [90, 175] }, // drive shafts
    { axis: 2, at: [-1718, 449], r: 17, range: [120, 195] }, // rear pushrods
  ],
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const name = (p) => `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)},${Math.round(p[2] * 20)}`;

/** @returns {Record<string, { p: Float32Array, n: Float32Array, I: Uint32Array }>} */
export function cutShell({ p, n, I }) {
  // Corners: place, normal, and the name of the place (corners on a seam share it).
  const corners = [];
  const places = new Map();
  const corner = (at, normal) => {
    const key = name(at);
    const place = places.get(key) ?? places.set(key, { id: places.size, at }).get(key);
    return corners.push({ at: place.at, normal, place: place.id }) - 1;
  };
  for (let i = 0; i < p.length; i += 3) corner([p[i], p[i + 1], p[i + 2]], [n[i], n[i + 1], n[i + 2]]);
  let triangles = [];
  for (let i = 0; i < I.length; i += 3) triangles.push([I[i], I[i + 1], I[i + 2]]);

  for (const { n: normal, d, where } of PLANES) {
    /** At a cut or close to one: elsewhere the triangles stay whole. */
    const near = (at) => NEAR.some((v) => where(at.map((x, a) => x + v[a])));
    const side = corners.map((c) => dot(c.at, normal) - d);
    const made = new Map();
    /** The corner where the plane crosses an edge, the same place from both sides of the edge; -1 where it does not cut. */
    const cross = (a, b) => {
      if (corners[a].place > corners[b].place) [a, b] = [b, a];
      const key = `${a} ${b}`;
      if (made.has(key)) return made.get(key);
      const f = side[a] / (side[a] - side[b]);
      const mix = (u, v) => u.map((x, i) => x + (v[i] - x) * f);
      const at = mix(corners[a].at, corners[b].at);
      const m = mix(corners[a].normal, corners[b].normal);
      const l = Math.hypot(...m) || 1;
      const id = near(at) ? corner(at, m.map((x) => x / l)) : -1;
      made.set(key, id);
      return id;
    };
    const next = [];
    for (const t of triangles) {
      const up = t.filter((c) => side[c] >= 0).length;
      if (up === 0 || up === 3) {
        next.push(t);
        continue;
      }
      // Turned so that the corner alone on its side comes first.
      const lone = t.findIndex((c) => side[c] >= 0 === (up === 1));
      const [a, b, c] = [t[lone], t[(lone + 1) % 3], t[(lone + 2) % 3]];
      const [ab, ac] = [cross(a, b), cross(a, c)];
      if (ab < 0 && ac < 0) next.push(t);
      else if (ab < 0) next.push([a, b, ac], [ac, b, c]);
      else if (ac < 0) next.push([a, ab, c], [ab, b, c]);
      else next.push([a, ab, ac], [ab, b, c], [ab, c, ac]);
    }
    triangles = next.filter(([a, b, c]) => new Set([corners[a].place, corners[b].place, corners[c].place]).size === 3);
  }

  // What hangs together: triangles that share an edge which is not parted.
  const edges = new Map();
  triangles.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [corners[t[k]].place, corners[t[(k + 1) % 3]].place];
      const key = a < b ? `${a} ${b}` : `${b} ${a}`;
      (edges.get(key) ?? edges.set(key, []).get(key)).push([i, k]);
    }
  });
  const parted = (t, k) => {
    const [a, b] = [corners[t[k]].at, corners[t[(k + 1) % 3]].at];
    const mid = a.map((x, i) => (x + b[i]) / 2);
    return PLANES.find((q) => Math.abs(dot(a, q.n) - q.d) < 0.06 && Math.abs(dot(b, q.n) - q.d) < 0.06 && q.where(mid));
  };
  const parent = triangles.map((_, i) => i);
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  let cuts = [];
  for (const list of edges.values()) {
    const plane = parted(triangles[list[0][0]], list[0][1]);
    if (plane) cuts.push([plane, list]);
    else for (const [i] of list) parent[find(i)] = find(list[0][0]);
  }

  const middle = (t) => [0, 1, 2].map((a) => (corners[t[0]].at[a] + corners[t[1]].at[a] + corners[t[2]].at[a]) / 3);
  const owner = new Map();
  for (const [panel, at] of Object.entries(PANELS).flatMap(([panel, places]) => places.map((at) => [panel, at]))) {
    let [best, near] = [Infinity, 0];
    triangles.forEach((t, i) => {
      const m = middle(t);
      const d = Math.hypot(m[0] - at[0], m[1] - at[1], m[2] - at[2]);
      if (d < best) [best, near] = [d, i];
    });
    const root = find(near);
    if (owner.has(root) && owner.get(root) !== panel) throw new Error(`the cut does not part ${panel} from ${owner.get(root)}`);
    owner.set(root, panel);
  }
  // A small piece between two crossings of a plane goes to the panel it has the longest edge with.
  const lost = new Map();
  triangles.forEach((_, i) => {
    if (!owner.has(find(i))) lost.set(find(i), [...(lost.get(find(i)) ?? []), i]);
  });
  for (const [root, list] of lost) {
    const beside = new Map();
    for (const [, l] of cuts) {
      const [a, b] = l.map(([i]) => find(i));
      if (b === undefined || (a === root) === (b === root)) continue;
      const other = a === root ? b : a;
      const [p, q] = [0, 1].map((k) => corners[triangles[l[0][0]][(l[0][1] + k) % 3]].at);
      if (owner.has(other)) beside.set(other, (beside.get(other) ?? 0) + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
    const [to] = [...beside].sort((a, b) => b[1] - a[1])[0] ?? [];
    if (list.length > 200 || to === undefined) throw new Error(`a piece of no panel: ${list.length} triangles at ${middle(triangles[list[0]]).map(Math.round)}`);
    if (list.length > 6) console.log(`${list.length} triangles at ${middle(triangles[list[0]]).map(Math.round)} go to ${owner.get(to)}`);
    parent[root] = to;
  }
  cuts = cuts.filter(([, l]) => new Set(l.map(([i]) => find(i))).size > 1 || l.length === 1);

  const out = Object.fromEntries(Object.keys(PANELS).map((panel) => [panel, { at: [], normal: [], I: [], to: new Map() }]));
  /** Corners on a cut move back from it by the joint. */
  const back = new Map();
  for (const [plane, list] of cuts)
    for (const [i, k] of list) {
      const panel = owner.get(find(i));
      const s = Math.sign(dot(middle(triangles[i]), plane.n) - plane.d);
      for (const c of [triangles[i][k], triangles[i][(k + 1) % 3]]) back.set(`${panel} ${corners[c].place} ${PLANES.indexOf(plane)}`, [plane, s]);
    }
  const shift = new Map();
  for (const [key, [plane, s]] of back) {
    const [panel, place] = key.split(' ');
    const l = Math.hypot(...plane.n);
    const v = shift.get(`${panel} ${place}`) ?? [0, 0, 0];
    shift.set(`${panel} ${place}`, v.map((x, a) => x + (plane.n[a] / l) * s * GAP));
  }
  const add = (o, at, normal) => {
    o.at.push(...at);
    o.normal.push(...normal);
    return o.at.length / 3 - 1;
  };
  const moved = (panel, c) => {
    const v = shift.get(`${panel} ${corners[c].place}`);
    return v ? corners[c].at.map((x, a) => x + v[a]) : corners[c].at;
  };
  triangles.forEach((t, i) => {
    const panel = owner.get(find(i));
    const o = out[panel];
    for (const c of t) {
      if (!o.to.has(c)) o.to.set(c, add(o, moved(panel, c), corners[c].normal));
      o.I.push(o.to.get(c));
    }
  });
  // The thickness: from the cut edge inwards, against the skin's own normal, in the plane of the cut.
  for (const [plane, list] of cuts)
    for (const [i, k] of list) {
      const panel = owner.get(find(i));
      const o = out[panel];
      const l = Math.hypot(...plane.n);
      const s = -Math.sign(dot(middle(triangles[i]), plane.n) - plane.d);
      const face = plane.n.map((x) => (x / l) * s);
      const ends = [triangles[i][k], triangles[i][(k + 1) % 3]];
      const deep = ends.map((c) => {
        const { normal } = corners[c];
        const along = dot(normal, face);
        const v = normal.map((x, a) => x - along * face[a]);
        const m = Math.hypot(...v) || 1;
        return moved(panel, c).map((x, a) => x - (v[a] / m) * DEEP);
      });
      const [a, b] = ends.map((c) => add(o, moved(panel, c), face));
      const [a2, b2] = deep.map((at) => add(o, at, face));
      o.I.push(b, a, a2, b, a2, b2);
    }
  return Object.fromEntries(
    Object.entries(out).map(([panel, o]) => {
      for (const hole of OPENINGS[panel] ?? []) open(o, hole);
      return [panel, { p: new Float32Array(o.at), n: new Float32Array(o.normal), I: new Uint32Array(o.I) }];
    }),
  );
}

/** Takes an opening out of a panel: every triangle is cut along the outline, one side after the other, and what is left inside goes. */
export function open(o, { axis, at, r, pts, range }) {
  const ring = pts ?? Array.from({ length: 16 }, (_, i) => [at[0] + r * Math.cos((i * Math.PI) / 8), at[1] + r * Math.sin((i * Math.PI) / 8)]);
  const [u, v] = [[2, 1], [0, 2], [0, 1]][axis];
  const along = (c) => (axis === 2 ? Math.abs(o.at[3 * c + 2]) : o.at[3 * c + axis]);
  const out = (c, i) => {
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    return (o.at[3 * c + u] - a[0]) * (b[1] - a[1]) - (o.at[3 * c + v] - a[1]) * (b[0] - a[0]);
  };
  const between = (a, b, f) => {
    for (const list of [o.at, o.normal]) for (let k = 0; k < 3; k++) list.push(list[3 * a + k] + (list[3 * b + k] - list[3 * a + k]) * f);
    return o.at.length / 3 - 1;
  };
  const keep = [];
  for (let t = 0; t < o.I.length; t += 3) {
    const tri = [o.I[t], o.I[t + 1], o.I[t + 2]];
    const far = tri.map(along);
    const beside = ring.some((_, i) => tri.every((c) => out(c, i) >= 0));
    if (beside || Math.min(...far) > range[1] || Math.max(...far) < range[0]) {
      keep.push(...tri);
      continue;
    }
    let inside = tri;
    for (let i = 0; i < ring.length && inside.length; i++) {
      const [stay, go] = [[], []];
      inside.forEach((c, k) => {
        const next = inside[(k + 1) % inside.length];
        const [p, q] = [out(c, i), out(next, i)];
        (p >= 0 ? go : stay).push(c);
        if (p * q < 0) {
          const m = between(c, next, p / (p - q));
          stay.push(m);
          go.push(m);
        }
      });
      for (let k = 1; k + 1 < go.length; k++) keep.push(go[0], go[k], go[k + 1]);
      inside = stay.length > 2 ? stay : [];
    }
  }
  o.I = keep;
}
