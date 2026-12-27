/**
 * Makes the housings of the turbocharger: assets-src/car_turbocharger.glb (33 MB, not in the repository) →
 * public/models/turbocharger.glb. The source is a shell with a good outside and nothing real inside, so:
 *   node scripts/bake-turbo.mjs
 *
 * 1. The outsides are taken from the source, moved into the app's frame (mm; shaft along z, compressor at +z, the
 *    exhaust flange down) and scaled to a turbocharger for a two-litre engine. The turbine housing stands `STRETCH`
 *    further away, to leave room for real bearings.
 * 2. The source's mock openings are filled, and our own passages are cut out of the solid: the two scrolls, the wall
 *    that follows the wheels, the inlets and outlets, the wastegate port and the bolt holes. The result is one closed
 *    solid, so a section shows real wall thickness.
 * 3. Simplified to a tolerance in mm, with the shading watched too.
 *
 * The numbers of the wheels' space come from src/mechanisms/turbocharger/sizes.json, which the app reads as well.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import initManifold from 'manifold-3d';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { readFileSync, statSync, writeFileSync } from 'node:fs';

const [src = 'assets-src/car_turbocharger.glb', out = 'public/models/turbocharger.glb'] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const wasm = await initManifold();
wasm.setup();
const { Manifold, Mesh, CrossSection } = wasm;
Manifold.setCircularSegments?.(96);
wasm.setCircularSegments?.(96);

const D = JSON.parse(readFileSync(new URL('../src/mechanisms/turbocharger/sizes.json', import.meta.url), 'utf8'));
const SCALE = D.source.scale;
const STRETCH = D.source.stretch;

// ------------------------------------------------------------------------------------------------ The source's shells
const file = await io.read(src);

/** Every surface of one group of the source as one closed solid in our frame: x = x, y = −z, z = y of the source. */
function shell(group, dz = 0, keep = () => true) {
  const verts = [];
  const tris = [];
  const known = new Map();
  for (const node of file.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || node.getParentNode().getName() !== group) continue;
    const M = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION').getArray();
      const I = p.getIndices().getArray();
      const id = [];
      for (let i = 0; i < P.length; i += 3) {
        const [x, y, z] = [0, 1, 2].map((a) => 1000 * SCALE * (M[a] * P[i] + M[4 + a] * P[i + 1] + M[8 + a] * P[i + 2] + M[12 + a]));
        const v = [x, -z, y + dz];
        const key = v.map((c) => Math.round(c * 400)).join();
        if (!known.has(key)) {
          known.set(key, verts.length / 3);
          verts.push(...v);
        }
        id.push(known.get(key));
      }
      for (let i = 0; i < I.length; i += 3) {
        const t = [id[I[i]], id[I[i + 1]], id[I[i + 2]]];
        if (new Set(t).size === 3) tris.push(...t);
      }
    }
  }
  // Its bodies one by one: some of the small screws are not closed and stay out.
  const parent = Array.from({ length: verts.length / 3 }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < tris.length; i += 3) for (const k of [1, 2]) parent[find(tris[i + k])] = find(tris[i]);
  const bodies = new Map();
  for (let i = 0; i < tris.length; i += 3) {
    const b = find(tris[i]);
    if (!bodies.has(b)) bodies.set(b, []);
    bodies.get(b).push(tris[i], tris[i + 1], tris[i + 2]);
  }
  const solids = [];
  for (const t of bodies.values()) {
    const xs = t.map((i) => verts[3 * i]);
    const size = xs.reduce((m, x) => Math.max(m, x), -Infinity) - xs.reduce((m, x) => Math.min(m, x), Infinity);
    if (!keep(size)) continue;
    closeHoles(verts, t);
    solids.push(new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(t) })));
  }
  return Manifold.union(solids);
}

/** The source leaves a few round holes open at the bottom: a fan of triangles closes each. */
function closeHoles(verts, tris) {
  const edges = new Set();
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) edges.add(`${tris[i + k]}_${tris[i + ((k + 1) % 3)]}`);
  const next = new Map();
  for (const e of edges) {
    const [a, b] = e.split('_').map(Number);
    if (!edges.has(`${b}_${a}`)) next.set(b, a);
  }
  while (next.size) {
    const loop = [];
    let at = next.keys().next().value;
    while (next.has(at)) {
      loop.push(at);
      const to = next.get(at);
      next.delete(at);
      at = to;
    }
    const centre = [0, 1, 2].map((a) => loop.reduce((s, i) => s + verts[3 * i + a], 0) / loop.length);
    const c = verts.length / 3;
    verts.push(...centre);
    loop.forEach((a, i) => tris.push(a, loop[(i + 1) % loop.length], c));
  }
}

// ------------------------------------------------------------------------------------------------- Shapes to cut with
const N = 96;
/** A solid turned round the shaft from (radius, z) points. */
const turned = (pts) => new CrossSection([pts], 'NonZero').revolve(N);
const rod = (a, b, r1, r2 = r1, n = 48) => {
  const d = [0, 1, 2].map((k) => b[k] - a[k]);
  const L = Math.hypot(...d);
  const polar = (Math.acos(d[2] / L) * 180) / Math.PI;
  const turn = (Math.atan2(d[1], d[0]) * 180) / Math.PI;
  return Manifold.cylinder(L, r1, r2, n).rotate([0, polar, 0]).rotate([0, 0, turn]).translate(a);
};
const box = (lo, hi) => Manifold.cube(lo.map((v, k) => hi[k] - v)).translate(lo);

/** The housing's wall along a wheel's blades: a quarter of an ellipse from the rim to the axial end, `gap` away from them. */
const alongBlades = (w, gap) => {
  const [r1, z2] = [w.r1 + gap, w.z2 + Math.sign(w.z1 - w.z2) * gap];
  return Array.from({ length: 25 }, (_, i) => (Math.PI / 48) * i).map((t) => [r1 + (w.r2 - r1) * (1 - Math.sin(t)), z2 + (w.z1 - z2) * (1 - Math.cos(t))]);
};

/** Round duct along a line of points {p, r}: smooth where its pieces meet, `blend` mm of rounding where branches join. */
function duct(chains, blend, edge) {
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const c of chains)
    for (const { p, r } of c)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p[k] - r - 2);
        hi[k] = Math.max(hi[k], p[k] + r + 2);
      }
  const segs = chains.map((c) =>
    c.slice(1).map((b, i) => {
      const a = c[i];
      const d = [0, 1, 2].map((k) => b.p[k] - a.p[k]);
      return { a: a.p, d, r: a.r, dr: b.r - a.r, l2: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 };
    }),
  );
  const sdf = (q) => {
    let all = -1e9;
    for (const chain of segs) {
      let best = -1e9;
      for (const s of chain) {
        const [x, y, z] = [q[0] - s.a[0], q[1] - s.a[1], q[2] - s.a[2]];
        const t = Math.min(1, Math.max(0, (x * s.d[0] + y * s.d[1] + z * s.d[2]) / s.l2));
        const e = s.r + s.dr * t - Math.hypot(x - s.d[0] * t, y - s.d[1] * t, z - s.d[2] * t);
        if (e > best) best = e;
      }
      if (all < -1e8) all = best;
      else {
        const h = Math.max(blend - Math.abs(all - best), 0) / blend;
        all = Math.max(all, best) + (h * h * blend) / 4;
      }
    }
    return all;
  };
  return Manifold.levelSet(sdf, { min: lo, max: hi }, edge, 0);
}

const polar = (r, deg, z) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180), z];
/** A scroll round the shaft: the radius of its tube changes evenly with the angle; one side stays flush with `flush`. */
function scroll(s) {
  const pts = [];
  for (let i = 0; i <= s.steps; i++) {
    const t = i / s.steps;
    const r = s.r0 + (s.r1 - s.r0) * t;
    pts.push({ p: polar(s.outer0 + (s.outer1 - s.outer0) * t - r, s.from + (s.to - s.from) * t, s.flush + s.side * r), r });
  }
  return pts;
}

// ------------------------------------------------------------------------------------------------ Compressor housing
function compressorHousing() {
  const c = D.compressor;
  const h = c.housing;
  const end = h.outlet.end;
  const back = h.outlet.dir;
  const at = (l) => [end[0] - back[0] * l, end[1] - back[1] * l, end[2]];
  let solid = shell('turbo_1');
  // Fill what the source has inside; the lip under the flange goes.
  solid = solid.add(Manifold.cylinder(h.top - 1 - h.face, h.inletR + 0.9, h.inletR + 0.9, N).translate([0, 0, h.face]));
  solid = solid.add(Manifold.cylinder(20, h.spigotR + 0.5, h.spigotR + 0.5, N).translate([0, 0, h.face]));
  solid = solid.add(rod(at(50), at(1), h.outlet.r + 0.8));
  // The source's groove between the scroll and the inlet is deeper than the wall: rounded out.
  solid = solid.add(turned([[33, 20], [44, 30], [44, 37], [38, 46], [33, 46]]));
  solid = solid.subtract(box([-120, -120, 0], [120, 120, h.face]));
  // The way of the air: past the wheel, out through the gap, round the scroll, out through the pipe.
  const wall = alongBlades(c.wheel, c.gap);
  const tip = wall[0];
  const top = wall[wall.length - 1];
  solid = solid.subtract(turned([[0, h.face - 1], [h.spigotR, h.face - 1], [h.spigotR, tip[1]], ...wall, [top[0], top[1] + 3], [h.inletR, h.top - 14], [h.inletR, h.top + 1], [0, h.top + 1]]));
  const s = scroll(c.scroll);
  const last = s[s.length - 1];
  const tube = [...s, ...[0.25, 0.5, 0.75, 1].map((t) => {
    const a = last.p;
    const b = at(16);
    // Leaves the circle along its tangent and turns into the axis of the pipe.
    const k = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.45;
    const turn = ((c.scroll.to - 90) * Math.PI) / 180;
    const p1 = [a[0] + Math.cos(turn) * k, a[1] + Math.sin(turn) * k, a[2]];
    const p2 = at(16 + k);
    const w = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
    return { p: [0, 1, 2].map((i) => w[0] * a[i] + w[1] * p1[i] + w[2] * p2[i] + w[3] * b[i]), r: last.r + (h.outlet.r - last.r) * t };
  }), { p: at(-4), r: h.outlet.r }];
  solid = solid.subtract(duct([tube], 1, 1.1));
  // The gap between the wheel and the scroll.
  const slot = c.scroll.outer0 - c.scroll.r0;
  solid = solid.subtract(turned([[h.spigotR - 1, c.scroll.flush], [slot, c.scroll.flush], [slot, tip[1]], [h.spigotR - 1, tip[1]]]));
  for (const [x, y] of c.ears) solid = solid.subtract(Manifold.cylinder(c.bolt.deep + 1, c.bolt.d / 2, c.bolt.d / 2, 24).translate([x, y, h.face - 1]));
  // A flat where the bracket of the actuator passes.
  solid = solid.subtract(box([-80, -14, 22], [h.flatX, 18, 36]));
  return solid;
}

// --------------------------------------------------------------------------------------------------- Turbine housing
function turbineHousing() {
  const t = D.turbine;
  const h = t.housing;
  const f = h.flange;
  let solid = shell('turbo_5', STRETCH);
  solid = solid.add(Manifold.cylinder(h.backZ + 1 - h.portFace, h.boreFill, h.boreFill, N).translate([0, 0, h.portFace]));
  solid = solid.add(box([f.x - f.w / 2 - 2, f.y + 2, f.z - f.h / 2 - 2], [f.x + f.w / 2 + 2, f.y + 45, f.z + f.h / 2 + 2]));
  solid = solid.add(rod([...t.port.source, h.portFace], [...t.port.source, h.portFace + 26], 4));
  // A blind lug of the source stands where our rod passes: cut back to the round of the scroll.
  const g = h.lug;
  const round = Array.from({ length: 41 }, (_, i) => (Math.PI * (i - 20)) / 40).map((q) => [g.r + g.tube * Math.cos(q), g.z + g.tube * Math.sin(q)]);
  solid = solid.subtract(box([-120, g.y[0], h.bottom + 10], [-g.r, g.y[1], 100]).subtract(turned([[0, h.bottom], [g.r + g.tube - 4, h.bottom], [g.r + g.tube - 4, g.z - g.tube + 3], [g.r + 5, g.z - g.tube + 3], ...round, [0, g.z + g.tube]])));
  // The source's scroll sinks below the edge of the wheel on its narrow side: our own keeps a full wall round the duct.
  const s = scroll(t.scroll);
  const first = s[0];
  const w = Math.min(f.w, f.h) / 2;
  const leg = [{ p: [f.x, f.y - 4, f.z], r: w }, { p: [f.x, f.y + 8, f.z], r: w }, { p: [f.x + (first.p[0] - f.x) * 0.5, f.y + 34, (f.z + first.p[2]) / 2], r: (w + first.r) / 2 }];
  const slot = t.scroll.outer1 - t.scroll.r1;
  solid = solid.add(duct([[...leg.slice(2), ...s].map(({ p, r }) => ({ p, r: r + h.wall }))], 1, 1.2));
  solid = solid.add(turned([[0, t.scroll.flush + h.wall], [slot, t.scroll.flush + h.wall], [slot, t.scroll.flush - 12], [0, t.scroll.flush - 12]]));
  // The seat of the clamp, raised to the bearing housing.
  solid = solid.add(turned([[0, h.backZ - 4], [h.neckR, h.backZ - 4], [h.neckR, h.lip[1]], [h.lipR, h.lip[1] + 1.4], [h.lipR, h.lip[0]], [0, h.lip[0]]]));
  const wall = alongBlades(t.wheel, t.gap);
  const tip = wall[0];
  const low = wall[wall.length - 1];
  solid = solid.subtract(turned([[0, h.lip[0] + 1], [h.boreR, h.lip[0] + 1], [h.boreR, tip[1]], ...wall, [low[0], low[1] - 3], [low[0] + 1.2, h.portFace - 1], [0, h.portFace - 1]]));
  const port = [{ p: [first.p[0] + 3, t.port.at[1], first.p[2]], r: t.port.r - 1 }, { p: [...t.port.at, h.portFace + 6], r: t.port.r }, { p: [...t.port.at, h.portFace - 3], r: t.port.r }];
  solid = solid.subtract(duct([[...leg, ...s], port], 3, 1.1));
  // The rectangular mouth runs into the round duct.
  const mouth = CrossSection.square([f.w - 6, f.h - 6], true).offset(3, 'Round', 2, 24);
  solid = solid.subtract(mouth.extrude(16, 8, 0, [0.94, 0.94]).rotate([-90, 0, 0]).translate([f.x, f.y - 1, f.z]));
  solid = solid.subtract(turned([[h.boreR - 1, tip[1]], [slot, tip[1]], [slot, t.scroll.flush], [h.boreR - 1, t.scroll.flush]]));
  // Room for the valve of the wastegate: a flat seat, and above it the way the valve swings.
  const [vx, vy] = t.port.at;
  solid = solid.subtract(CrossSection.hull([0, t.port.swing].map((dy) => CrossSection.circle(t.port.room, 48).translate([vx, vy + dy]))).extrude(24).translate([0, 0, h.portFace - 24]));
  const p = t.lever;
  solid = solid.subtract(rod([p.x - 8, p.y, p.z], [p.x + 26, p.y, p.z], p.d / 2 + 0.1, undefined, 32));
  return solid;
}

// ------------------------------------------------------------------- Bearing housing and back plate: wholly our own
/** The four countersunk screws that hold the back plate. */
const screws = () => [45, 135, 225, 315].map((a) => polar(D.plate.screwR, a, 0));

function bearingHousing() {
  const c = D.core;
  const { bush: b, thrust: t } = D;
  const z = c.oilZ;
  const both = [1, -1];
  // Round body between the front face and the lip of the clamp, and the nose inside the turbine housing.
  let solid = turned([
    [0, c.z1], [c.front, c.z1], [c.front, c.z1 - 3.5], [c.front - 2, c.z1 - 5], [c.body + 1, c.z1 - 6.5], [c.body, c.z1 - 8], [c.body, c.z0 + 8.5], [c.body + 2, c.z0 + 6.5], [c.lipR - 3.4, c.z0 + 5], [c.lipR, c.z0 + c.lip], [c.lipR, c.z0],
    [c.noseR, c.z0], [c.noseR, c.noseZ + 1], [c.noseR - 1, c.noseZ], [0, c.noseZ],
  ]);
  solid = solid.add(rod([0, 0, z], [0, c.top, z], c.portR + 3, c.portR)).add(rod([0, 0, z], [0, c.drain, z], c.portR + 2));
  // The flange of the drain: an oval on two screws.
  const oval = CrossSection.hull([CrossSection.circle(9).translate([13, 0]), CrossSection.circle(9).translate([-13, 0]), CrossSection.circle(10)]);
  const foot = oval.extrude(6).rotate([90, 0, 0]).translate([0, c.drain + 6, z]);
  solid = solid.add(foot);
  for (const s of both) solid = solid.add(rod([0, 0, z], [s * c.water, 0, z], c.portR + 2, c.portR - 0.5));
  // Bores for the bushes, the seal and the thrust bearing.
  const cut = [
    turned([[0, t.z0 + 1], [b.D / 2 + 0.035, t.z0 + 1], [b.D / 2 + 0.035, c.noseZ + 3.5], [0, c.noseZ + 3.5]]),
    turned([[0, c.noseZ + 4], [c.sealR, c.noseZ + 4], [c.sealR, c.noseZ - 1], [0, c.noseZ - 1]]),
    turned([[0, c.z1 + 1], [t.ro + 0.05, c.z1 + 1], [t.ro + 0.05, t.z0], [t.collar + 0.6, t.z0], [t.collar + 0.6, t.z0 - 1.7], [0, t.z0 - 1.7]]),
    // Grooves of the snap rings beside the bushes.
    ...[b.front, b.rear].flatMap((q) => [q - b.ring, q + b.B]).map((q) => turned([[0, q], [b.ringR + 0.05, q], [b.ringR + 0.05, q + b.ring], [0, q + b.ring]])),
    ...screws().map(([x, y]) => Manifold.cylinder(9, 2.5, 2.5, 24).translate([x, y, c.z1 - 8])),
    // Between the bushes the oil is flung off the shaft into a chamber and falls down the drain.
    turned([[6, b.front - 2.2], [14.5, b.front - 2.2], [14.5, b.rear + b.B + 2.2], [6, b.rear + b.B + 2.2]]),
    duct([[{ p: [0, -10, -11], r: 4 }, { p: [0, -22, -5], r: 7 }, { p: [0, c.drain - 8, z], r: 7 }], [{ p: [0, -11, 8], r: 3.2 }, { p: [0, -22, -3], r: 4 }]], 3, 0.9),
    // Oil comes in from above and is shared out by thin drillings.
    rod([0, c.top + 1, z], [0, c.top - 11, z], 5),
    rod([0, c.top - 10, z], [0, 17, z], 2.2, undefined, 24),
    rod([0, 18, z], [0, 5.5, b.front + b.B / 2], 1.1, undefined, 16),
    rod([0, 18, z], [0, 5.5, b.rear + b.B / 2], 1.1, undefined, 16),
    rod([0, 18, z], [0, 10, t.z0 + 0.6], 0.9, undefined, 16),
    // Cooling water runs round behind the turbine wheel.
    turned([[11.5, c.noseZ + 2.5], [22, c.noseZ + 2.5], [22, c.z0 - 1], [18, c.z0 + 2.5], [11.5, c.z0 - 1]]),
    ...both.flatMap((s) => [
      rod([s * (c.water + 1), 0, z], [s * (c.water - 9), 0, z], 4.6),
      duct([[{ p: [s * (c.water - 8), 0, z], r: 3 }, { p: [s * 19.6, 0, z - 5], r: 2.8 }, { p: [s * 18.8, 0, c.z0 + 1], r: 2.8 }]], 1, 0.8),
      rod([s * 13, c.drain - 1, z], [s * 13, c.drain + 7, z], 2.6, undefined, 24),
    ]),
  ];
  for (const x of cut) solid = solid.subtract(x);
  return solid;
}

function backPlate() {
  const p = D.plate;
  let solid = turned([[p.bore + 0.05, p.z0], [p.R - 0.6, p.z0], [p.R, p.z0 + 0.6], [p.R, p.face], [p.spigot, p.face], [p.spigot, p.z1 - 0.4], [p.spigot - 0.4, p.z1], [p.recess, p.z1], [p.recess, p.recessZ], [p.bore + 0.05, p.recessZ]]);
  for (const [x, y] of D.compressor.ears) solid = solid.add(CrossSection.hull([CrossSection.circle(p.ear).translate([x, y]), CrossSection.circle(p.ear + 3).translate([x * 0.8, y * 0.8])]).extrude(p.face - p.z0).translate([0, 0, p.z0]));
  // Groove of the O-ring.
  solid = solid.subtract(turned([[p.spigot - 1.5, 14.7], [p.spigot + 1, 14.7], [p.spigot + 1, 16.5], [p.spigot - 1.5, 16.5]]));
  for (const [x, y] of D.compressor.ears) solid = solid.subtract(Manifold.cylinder(8, 2.7, 2.7, 24).translate([x, y, p.z0 - 1]));
  for (const [x, y] of screws()) solid = solid.subtract(Manifold.cylinder(8, 2.6, 2.6, 24).translate([x, y, p.z0 - 1])).subtract(Manifold.cylinder(2.6, 2.6, 5.2, 32).translate([x, y, p.recessZ - 2.5]));
  return solid;
}

/** One of the two floating bushes, its left face at z = 0: oil gets from the outer film to the inner one through six holes. */
function bush() {
  const b = D.bush;
  const [ri, ro, w] = [b.d / 2 + b.gapIn / 2, b.D / 2 - b.gapOut / 2, b.B];
  let solid = turned([[ri, 0.4], [ri + 0.4, 0], [ro - 0.6, 0], [ro, 0.6], [ro, w / 2 - 1], [ro - 0.5, w / 2 - 0.7], [ro - 0.5, w / 2 + 0.7], [ro, w / 2 + 1], [ro, w - 0.6], [ro - 0.6, w], [ri + 0.4, w], [ri, w - 0.4]]);
  for (let i = 0; i < 6; i++) solid = solid.subtract(rod([0, 0, w / 2], polar(9, 60 * i, w / 2), 0.8, undefined, 16));
  return solid;
}

/** The thrust bearing: oil runs from the hole at the top into grooves between the pads; the bottom is open for it to leave. */
function thrustBearing() {
  const t = D.thrust;
  let solid = turned([[t.bore, t.z0 + 0.05], [t.ro, t.z0 + 0.05], [t.ro, t.z1], [t.bore, t.z1]]);
  solid = solid.subtract(box([-5.6, -20, t.z0 - 1], [5.6, -t.bore + 0.6, t.z1 + 1]));
  for (let i = 0; i < 6; i++) for (const z of [t.z0 + 0.05, t.z1]) solid = solid.subtract(Manifold.cube([1.2, t.collar - t.bore + 0.4, 0.8], false).translate([-0.6, t.bore - 0.6, -0.4]).rotate([0, 0, 60 * i]).translate([0, 0, z]));
  return solid.subtract(rod([0, 11.4, t.z0 - 1], [0, 11.4, t.z0 + 1.3], 0.9, undefined, 16)).subtract(rod([0, 11.4, t.z0 + 1.2], [0, t.bore - 1, t.z0 + 1.2], 0.6, undefined, 12));
}

/** The actuator's bracket: moved onto the back of the plate, drilled for two of its screws and for the rod. */
function bracket() {
  let solid = shell('turbo_7', D.source.actuator);
  for (const [x, y] of D.compressor.ears.slice(0, 2)) solid = solid.subtract(Manifold.cylinder(12, 2.7, 2.7, 24).translate([x, y, 2]));
  // Clear of the ears of the plate and the housing it is bolted to.
  for (const [x, y] of D.compressor.ears.slice(0, 2)) solid = solid.subtract(Manifold.cylinder(24, D.plate.ear + 0.3, D.plate.ear + 0.3, 48).translate([x, y, D.plate.z0]));
  return solid.subtract(Manifold.cylinder(60, D.actuator.hole, D.actuator.hole, 32).translate([D.actuator.x, D.actuator.y, -10]));
}

// ------------------------------------------------------------------------------------------ Lighter, with good shading
const CREASE = Math.cos((38 * Math.PI) / 180);
function light(solid, tolerance, shading) {
  const { vertProperties: V, triVerts: T, numProp } = solid.simplify(0.01).getMesh();
  const nt = T.length / 3;
  const face = new Float64Array(3 * nt);
  const around = new Map();
  for (let i = 0; i < nt; i++) {
    const [a, b, c] = [0, 1, 2].map((k) => T[3 * i + k] * numProp);
    const u = [0, 1, 2].map((k) => V[b + k] - V[a + k]);
    const w = [0, 1, 2].map((k) => V[c + k] - V[a + k]);
    face.set([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], 3 * i);
    for (let k = 0; k < 3; k++) {
      const v = T[3 * i + k];
      if (!around.has(v)) around.set(v, []);
      around.get(v).push(i);
    }
  }
  const unit = (i) => {
    const l = Math.hypot(face[3 * i], face[3 * i + 1], face[3 * i + 2]) || 1;
    return [face[3 * i] / l, face[3 * i + 1] / l, face[3 * i + 2] / l];
  };
  const pos = [];
  const nor = [];
  const index = new Uint32Array(3 * nt);
  const known = new Map();
  for (let i = 0; i < nt; i++) {
    const n = unit(i);
    for (let k = 0; k < 3; k++) {
      const v = T[3 * i + k];
      const sum = [0, 0, 0];
      for (const j of around.get(v)) {
        const m = unit(j);
        if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > CREASE) for (let q = 0; q < 3; q++) sum[q] += face[3 * j + q];
      }
      const l = Math.hypot(...sum) || 1;
      const s = sum.map((q) => q / l);
      const key = `${v}|${s.map((q) => Math.round(q * 60)).join()}`;
      if (!known.has(key)) {
        known.set(key, pos.length / 3);
        pos.push(V[v * numProp], V[v * numProp + 1], V[v * numProp + 2]);
        nor.push(...s);
      }
      index[3 * i + k] = known.get(key);
    }
  }
  const P = new Float32Array(pos);
  const Q = new Float32Array(nor);
  const [slim] = MeshoptSimplifier.simplifyWithAttributes(index, P, 3, Q, 3, [shading, shading, shading], null, 0, tolerance, ['ErrorAbsolute']);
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

// ------------------------------------------------------------------------------------------------------------- Output
const parts = {
  compressorHousing: [compressorHousing(), 0.06, 0.5],
  turbineHousing: [turbineHousing(), 0.07, 0.5],
  bearingHousing: [bearingHousing(), 0.04, 0.4],
  backPlate: [backPlate(), 0.03, 0.4],
  bush: [bush(), 0.01, 0.2],
  thrustBearing: [thrustBearing(), 0.01, 0.2],
  canister: [shell('turbo_6', D.source.actuator, (width) => width > 30), 0.06, 0.3],
  bracket: [bracket(), 0.06, 0.3],
  nipple: [shell('turbo_1.2'), 0.06, 0.3],
};
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();
for (const [name, [solid, tolerance, shading]] of Object.entries(parts)) {
  const m = light(solid, tolerance, shading);
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', accessor('VEC3', m.position)).setAttribute('NORMAL', accessor('VEC3', m.normal)).setIndices(accessor('SCALAR', m.index));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  const b = solid.boundingBox();
  console.log(`${name}: ${solid.numTri()} → ${m.index.length / 3} triangles, ${(solid.volume() / 1000).toFixed(1)} cm³, bodies ${solid.decompose().length}, x ${b.min[0].toFixed(1)}…${b.max[0].toFixed(1)}, y ${b.min[1].toFixed(1)}…${b.max[1].toFixed(1)}, z ${b.min[2].toFixed(1)}…${b.max[2].toFixed(1)}`);
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }));
await io.write(out, doc);

// ------------------------------------------------------------------------ Outlines for the drawings: z and y in mm
/** Loops of a cut, straightened to 0.08 mm; tiny crumbs left out. */
const loops = (section, map, tolerance = 0.08) => section.simplify(tolerance).toPolygons().filter((l) => Math.abs(l.reduce((s, [x, y], i) => s + x * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * y, 0)) > 0.6).map((l) => l.flatMap((q) => map(q).map((v) => Math.round(v * 20) / 20)));
const outlines = {};
for (const id of ['compressorHousing', 'turbineHousing', 'bearingHousing', 'backPlate', 'thrustBearing', 'bush']) {
  // The plane through the shaft, seen from the right: turned so that z lies along the first axis.
  const cut = parts[id][0].rotate([0, 90, 0]).slice(0.001);
  outlines[id] = loops(cut, (q) => q);
}
writeFileSync(new URL('../src/mechanisms/turbocharger/outlines.json', import.meta.url), `${JSON.stringify(outlines)}\n`);
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KB`);
