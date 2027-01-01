/**
 * Makes the app's file of the formula car's bodywork: the source (63 MB, 2.17 million triangles, not in the
 * repository) → public/models/formula-car.glb.
 *   node scripts/compress-formula.mjs [source.glb] [out.glb]
 *
 * 1. Every body goes to one of our parts by its number in the source (`PARTS`). Tyres, rims, wheel drums: left out.
 * 2. Bodies that come in pairs are kept on the right only; the left one is the same mesh, mirrored by its node.
 * 3. Moved into the app's frame (mm; x forward, y up, z to the right, ground at y = 0) and simplified to a tolerance
 *    in mm, with the shading watched too.
 * 4. The one skin of nose, chassis, side pods, engine cover and halo is cut into panels (cut-formula.mjs).
 * 5. The source's names, its texture coordinates (it has no textures) and its materials are dropped for our own few.
 * 6. The distance between the source's surface and the light one is measured both ways and printed.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { statSync } from 'node:fs';
import { CELL, cutShell, open } from './cut-formula.mjs';

const [src = 'assets-src/formula_car.glb', out = 'public/models/formula-car.glb'] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** The file is in metres with z forward. It is about a tenth smaller than a car of the class: tyres 0.62 m, 1.73 m wide. */
const SCALE = 1100;
const FORWARD = 2.8;
const GROUND = -0.3812;

/** Our part: the bodies' numbers in the source; "shell" is the one body with nose, chassis, side pods, engine cover and halo. */
const PARTS = {
  shell: ['FRONT NOSE'],
  engineFin: [524],
  cockpit: [81, 286],
  windscreen: [442],
  hoop: [398],
  camera: [591, 592],
  bodyWinglets: [593, 529],
  mirrors: [185, 186, 187],
  frontWing: [377, 464, 465, 466, 594, 589, 472, 473, 474, 588, 595, 596, 418, 586, 384],
  noseCameras: [486],
  probe: [455],
  stay: [516],
  floor: [572, 573, 574, 575, 576, 577, 578, 278, 279, 280, 281, 282, 133],
  plank: [517],
  diffuser: [491, 581, 582],
  rearWing: [467, 476, 477, 478, 522, 585, 205, 447, 448, 479, 480, 481, 482, 483],
  crashBox: [17, 260, 131],
  exhaust: [18, 19, 449, 450],
  frontUpperArm: [553],
  frontLowerArm: [554],
  frontPushrod: [543],
  trackRod: [544],
  frontDucts: [546, 547, 548, 549, 565, 566, 567, 571],
  rearUpperArm: [555],
  rearLowerArm: [556],
  shaftCover: [557],
  rearPushrod: [558],
  rearDucts: [550, 551, 552, 559, 560, 561, 563, 568, 569, 570],
};
/** Parts with a right and a left one that are not mirror images: both are kept, under names of their own. */
const TWO_SIDED = new Set(['mirrors', 'bodyWinglets']);
/** Tyres, rims, wheel drums: built from code (src/mechanisms/formula-car/wheels.ts). */
const WHEELS = [391, 433, 579, 580, 537, 538];
/** A box that stands on one side of the engine cover only. */
const DROPPED = [590];
const OWNER = new Map(Object.entries(PARTS).flatMap(([part, list]) => list.map((n) => [String(n), part])));

/**
 * How far out the brake ducts go: to the face of our brake drum (`face`), and beyond the radius `r` short of our wheels (`z`).
 * `open`: what would lie flat on the drum's face is left out.
 * (In the source they end inside the drum, and a corner of the rear scoop and two vanes run through the tyre and the rim.)
 */
const CLEAR = {
  frontDucts: { x: 1470.5, r: 205, z: 586, face: 596.5, open: true },
  rearDucts: { x: -1848.8, r: 204, z: 499.5, face: 499.5, open: true },
  shaftCover: { x: -1848.8, r: 204, z: 483, face: 483 },
};
/** Where the fairings of the rods and of the drive shaft begin, from the middle plane: outside the skin. A bare rod goes on inside. */
const INNER = { frontPushrod: 188, trackRod: 182, rearPushrod: 172, shaftCover: 160 };
/** The floor is pressed down (`by` mm) under the rear lower arm and the toe link, which touch it in the source. */
const DENT = { parts: ['floor', 'diffuser'], at: [-2045, 285], wide: [150, 85], by: 20 };
/**
 * The front arms turn against the wheel when it is steered: towards its ball joint each one is drawn together from the
 * width of the wheel's hub to `half` (along the car, up), so that its end stays out of the drum. `at`: middle of the end;
 * `slope`: rise per mm outwards.
 */
const ENDS = {
  frontUpperArm: { from: 515, to: 586, at: [1435, 455], slope: 0, half: [20, 11], wide: [115, 22] },
  frontLowerArm: { from: 515, to: 586, at: [1447, 308], slope: 0, half: [20, 11], wide: [112, 24] },
  frontPushrod: { from: 555, to: 594, at: [1427, 340], slope: -0.45, half: [11, 9], wide: [72, 24] },
  rearPushrod: { from: 420, to: 494, at: [-1757, 284], slope: -0.51, half: [11, 9], wide: [75, 28] },
  trackRod: { from: 530, to: 574, at: [1565, 320], slope: -0.17, half: [15, 9], wide: [48, 18] },
};
const AXLE_Y = 342.1;

/** Largest shift of the surface (mm), and what a turned normal counts for (mm). */
const TOLERANCE = { shell: 0.9, floor: 0.9, frontWing: 0.5, rearWing: 0.5, engineFin: 0.5, mirrors: 0.4, cockpit: 0.4, windscreen: 0.1, frontDucts: 0.9, rearDucts: 0.9, frontUpperArm: 0.5, frontLowerArm: 0.5, trackRod: 0.5, rearUpperArm: 0.5, rearLowerArm: 0.5 };
const SHADING = { shell: 1.6, windscreen: 0.3, floor: 1, frontWing: 1.2, rearWing: 1.5, mirrors: 1.5, cockpit: 1.5, rearDucts: 0.6, frontDucts: 0.6 };

/** Our materials: the shell and wing ends take paint, the rest is bare. */
const LOOK = {
  paint: [[0.1, 0.13, 0.17, 1], 0.32, 0.2],
  carbon: [[0.02, 0.022, 0.025, 1], 0.42, 0.1],
  metal: [[0.45, 0.45, 0.46, 1], 0.35, 0.9],
  lamp: [[0.75, 0.02, 0.02, 1], 0.4, 0],
  padding: [[0.03, 0.03, 0.035, 1], 0.9, 0],
  wood: [[0.22, 0.12, 0.05, 1], 0.7, 0],
};
const PAINTED = new Set(['FRONT NOSE', 524, 466, 467, 186, 593].map(String));
const material = (id, name) => {
  if (PAINTED.has(id)) return 'paint';
  if (id === '260' || id === '585') return 'lamp';
  if (id === '81' || id === '286') return 'padding';
  if (id === '517') return 'wood';
  return /^Steel/.test(name) ? 'metal' : 'carbon';
};

const file = await io.read(src);
/** Part|material|side → body → positions and normals, three corners a triangle. */
const groups = new Map();
const unknown = new Set();
let whole = 0;
/** The source's nodes, with the pieces the file format split them into (at 65,532 corners) joined again. */
const nodesOf = new Map();
for (const node of file.getRoot().listNodes()) {
  if (!node.getMesh()) continue;
  const id = node.getParentNode().getName().replace(/^Body/, '');
  const M = node.getWorldMatrix();
  const b = nodesOf.get(id) ?? nodesOf.set(id, { pos: [], nor: [], ix: [], look: [] }).get(id);
  for (const p of node.getMesh().listPrimitives()) {
    const base = b.pos.length / 3;
    const P = p.getAttribute('POSITION').getArray();
    const N = p.getAttribute('NORMAL').getArray();
    for (let i = 0; i < P.length; i += 3) {
      const at = (a, r, w) => M[r] * a[i] + M[4 + r] * a[i + 1] + M[8 + r] * a[i + 2] + M[12 + r] * w;
      const d = [at(N, 0, 0), at(N, 1, 0), at(N, 2, 0)];
      const l = Math.hypot(...d) || 1;
      b.pos.push((at(P, 2, 1) + FORWARD) * SCALE, (at(P, 1, 1) - GROUND) * SCALE, -at(P, 0, 1) * SCALE);
      b.nor.push(d[2] / l, d[1] / l, -d[0] / l);
    }
    const look = material(id, p.getMaterial().getName());
    const ix = p.getIndices().getArray();
    for (let i = 0; i < ix.length; i++) {
      b.ix.push(ix[i] + base);
      if (i % 3 === 0) b.look.push(look);
    }
    whole += ix.length / 3;
  }
}
for (const [id, b] of nodesOf) {
  if (WHEELS.includes(Number(id)) || DROPPED.includes(Number(id))) continue;
  const part = OWNER.get(id);
  if (!part) {
    unknown.add(id);
    continue;
  }
  const { ix, nor } = b;
  const pos = new Float32Array(b.pos);
  // In the source the rear pushrod runs through the drive shaft and its cover: ours passes ahead of them.
  if (part === 'rearPushrod') for (let i = 0; i < pos.length; i += 3) pos[i] += 90;
  if (INNER[part]) for (let i = 2; i < pos.length; i += 3) if (Math.abs(pos[i]) < INNER[part]) pos[i] = Math.sign(pos[i]) * INNER[part];
  if (DENT.parts.includes(part))
    for (let i = 0; i < pos.length; i += 3) {
      const f = Math.min(1, Math.max(0, 1.6 * (1 - Math.hypot((pos[i] - DENT.at[0]) / DENT.wide[0], (Math.abs(pos[i + 2]) - DENT.at[1]) / DENT.wide[1]))));
      pos[i + 1] -= DENT.by * f * f * (3 - 2 * f);
    }
  const clear = CLEAR[part];
  if (clear)
    for (let i = 0; i < pos.length; i += 3) {
      const f = Math.min(1, Math.max(0, (Math.hypot(pos[i] - clear.x, pos[i + 1] - AXLE_Y) - clear.r) / 20));
      const end = clear.face + (clear.z - clear.face) * f * f * (3 - 2 * f);
      if (Math.abs(pos[i + 2]) > end) pos[i + 2] = Math.sign(pos[i + 2]) * end;
    }
  const tip = ENDS[part];
  if (tip)
    for (let i = 0; i < pos.length; i += 3) {
      const z = Math.abs(pos[i + 2]);
      const f = Math.min(1, Math.max(0, (z - tip.from) / (tip.to - tip.from)));
      const s = f * f * (3 - 2 * f);
      for (const a of [0, 1]) {
        const middle = tip.at[a] + (a ? tip.slope * (z - tip.to) : 0);
        const narrow = middle + Math.max(-1, Math.min(1, (pos[i + a] - middle) / tip.wide[a])) * tip.half[a];
        pos[i + a] += (narrow - pos[i + a]) * s;
      }
      if (z > tip.to) pos[i + 2] = Math.sign(pos[i + 2]) * tip.to;
    }
  // Connected bodies, to tell the pairs from what lies across the middle.
  const at = MeshoptSimplifier.generatePositionRemap(pos, 3);
  const parent = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  for (let i = 0; i < ix.length; i += 3) {
    const a = find(at[ix[i]]);
    parent[find(at[ix[i + 1]])] = a;
    parent[find(at[ix[i + 2]])] = a;
  }
  const box = new Map();
  for (const i of ix) {
    const q = find(at[i]);
    const z = box.get(q) ?? box.set(q, [Infinity, -Infinity]).get(q);
    z[0] = Math.min(z[0], pos[3 * i + 2]);
    z[1] = Math.max(z[1], pos[3 * i + 2]);
  }
  const sides = [...box.values()];
  // One side is enough where the two are mirror images; the author moved some parts a few millimetres to one side.
  const paired = !TWO_SIDED.has(part) && sides.length === 2 && sides.some(([a]) => a > -1) && sides.some(([, z]) => z < 1) && Math.max(Math.abs(sides[0][0] + sides[1][1]), Math.abs(sides[0][1] + sides[1][0])) < 2;
  for (let i = 0; i < ix.length; i += 3) {
    const own = find(at[ix[i]]);
    const [z0, z1] = box.get(own);
    const of = TWO_SIDED.has(part) ? part + (z0 + z1 > 0 ? 'R' : 'L') : part;
    const k = `${of}|${b.look[i / 3]}|${paired ? 'R' : ''}`;
    const bodies = groups.get(k) ?? groups.set(k, new Map()).get(k);
    const key = `${id} ${paired ? '' : own}`;
    const g = bodies.get(key) ?? bodies.set(key, { pos: [], nor: [], left: 0 }).get(key);
    if (paired && z0 + z1 < 0) {
      g.left++;
      continue;
    }
    // Flat on the drum's face, or in the way of the drive shaft.
    if (clear?.open && [0, 1, 2].map((c) => 3 * ix[i + c]).every((v) => Math.abs(pos[v + 2]) > clear.face - (Math.hypot(pos[v] - clear.x, pos[v + 1] - AXLE_Y) < 45 ? 12 : 0.6))) continue;
    for (let c = 0; c < 3; c++) {
      const v = 3 * ix[i + c];
      g.pos.push(pos[v], pos[v + 1], pos[v + 2]);
      g.nor.push(nor[v], nor[v + 1], nor[v + 2]);
    }
  }
}
if (unknown.size) throw new Error(`no part for ${[...unknown].join(', ')}`);

/** Largest and mean distance (mm) from points on one surface to the other. */
function distance(from, fromIndex, to, toIndex) {
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(to, 3)).setIndex(new BufferAttribute(new Uint32Array(toIndex), 1));
  const tree = new MeshBVH(g);
  const p = new Vector3();
  const hit = {};
  let [max, sum, n] = [0, 0, 0];
  const step = 3 * Math.max(1, Math.floor(fromIndex.length / 3 / 15000));
  for (let i = 0; i < fromIndex.length; i += step) {
    const [a, b, c] = [0, 1, 2].map((k) => 3 * fromIndex[i + k]);
    p.set(...[0, 1, 2].map((k) => (from[a + k] + from[b + k] + from[c + k]) / 3));
    const d = tree.closestPointToPoint(p, hit).distance;
    max = Math.max(max, d);
    sum += d;
    n++;
  }
  return [max, sum / n];
}

/** One body: its corners joined, simplified. */
function lighten(g, part) {
  // Corners in the same place are one where the surface is smooth (normals within 25°): the source has a seam at every
  // small difference, and each seam would keep its triangles.
  const seen = new Map();
  const [pos, nor, index] = [[], [], []];
  for (let i = 0; i < g.pos.length; i += 3) {
    const id = `${Math.round(g.pos[i] * 50)},${Math.round(g.pos[i + 1] * 50)},${Math.round(g.pos[i + 2] * 50)}`;
    const here = seen.get(id) ?? seen.set(id, []).get(id);
    let j = here.find((q) => {
      const l = Math.hypot(nor[3 * q], nor[3 * q + 1], nor[3 * q + 2]) || 1;
      return (nor[3 * q] * g.nor[i] + nor[3 * q + 1] * g.nor[i + 1] + nor[3 * q + 2] * g.nor[i + 2]) / l > 0.906;
    });
    if (j === undefined) {
      here.push((j = pos.length / 3));
      pos.push(g.pos[i], g.pos[i + 1], g.pos[i + 2]);
      nor.push(0, 0, 0);
    }
    for (let a = 0; a < 3; a++) nor[3 * j + a] += g.nor[i + a];
    index.push(j);
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    for (let a = 0; a < 3; a++) nor[i + a] /= l;
  }
  // Every body on its own and round its own middle: in single precision 0.5 mm is lost in a mesh as long as the car.
  const middle = [0, 1, 2].map((a) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = a; i < pos.length; i += 3) [lo, hi] = [Math.min(lo, pos[i]), Math.max(hi, pos[i])];
    return (lo + hi) / 2;
  });
  const w = SHADING[part] ?? 0.8;
  const round = Float32Array.from(pos, (v, i) => v - middle[i % 3]);
  const [short] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index), round, 3, new Float32Array(nor), 3, [w, w, w], null, 0, TOLERANCE[part] ?? 0.6, ['ErrorAbsolute', 'Permissive']);
  const to = new Map();
  const I = Uint32Array.from(short, (i) => to.get(i) ?? (to.set(i, to.size), to.size - 1));
  const pick = (a) => {
    const r = new Float32Array(3 * to.size);
    for (const [from, t] of to) for (let c = 0; c < 3; c++) r[3 * t + c] = a[3 * from + c];
    return r;
  };
  const P = new Float32Array(pos);
  const p = pick(pos);
  return { p, n: pick(nor), I, far: distance(P, index, p, I), back: distance(p, I, P, index), before: g.pos.length / 9 + g.left };
}

const doc = new Document();
doc.getRoot().getAsset().generator = 'engineering-lab';
doc.getRoot().getAsset().copyright = 'Bodywork by Abu Saif, https://sketchfab.com/3d-models/900b2d93db1b4fd7bfce436067e25287, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), cut apart and simplified';
const buffer = doc.createBuffer();
const scene = doc.createScene();
const looks = new Map(Object.entries(LOOK).map(([name, [c, r, m]]) => [name, doc.createMaterial(name).setBaseColorFactor(c).setRoughnessFactor(r).setMetallicFactor(m).setDoubleSided(true)]));
const meshes = new Map();
const report = {};
const panels = {};
let [stored, drawn, calls] = [0, 0, 0];
/** Bodies of one material joined into a mesh of the part; a part kept on the right only gets a mirrored node, too. */
function store(name, look, side, bodies) {
  const corners = bodies.reduce((s, b) => s + b.p.length, 0);
  const [P, N, I] = [new Float32Array(corners), new Float32Array(corners), new Uint32Array(bodies.reduce((s, b) => s + b.I.length, 0))];
  let [v, t] = [0, 0];
  for (const b of bodies) {
    P.set(b.p, v);
    N.set(b.n, v);
    I.set(b.I.map((x) => x + v / 3), t);
    v += b.p.length;
    t += b.I.length;
  }
  if (!meshes.has(name)) {
    const mesh = doc.createMesh(name);
    meshes.set(name, mesh);
    scene.addChild(doc.createNode(name).setMesh(mesh));
    if (side) scene.addChild(doc.createNode(name.replace(/R$/, 'L')).setMesh(mesh).setScale([1, 1, -1]));
  }
  const accessor = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buffer);
  meshes.get(name).addPrimitive(doc.createPrimitive().setMaterial(looks.get(look)).setAttribute('POSITION', accessor('VEC3', P)).setAttribute('NORMAL', accessor('VEC3', N)).setIndices(accessor('SCALAR', I)));
  const times = side ? 2 : 1;
  stored += I.length / 3;
  drawn += (times * I.length) / 3;
  calls += times;
  panels[name] = (panels[name] ?? 0) + I.length / 3;
}

/** The skin of the survival cell in two: the painted outside with the rim, and below `RIM_Y` the cockpit's walls of bare carbon. */
const RIM_Y = 632.013;
function lining({ p, n, I }) {
  const at = [...p];
  const normal = [...n];
  const list = [];
  const between = (a, b) => {
    const f = (RIM_Y - at[3 * a + 1]) / (at[3 * b + 1] - at[3 * a + 1]);
    for (const q of [at, normal]) for (let k = 0; k < 3; k++) q.push(q[3 * a + k] + (q[3 * b + k] - q[3 * a + k]) * f);
    return at.length / 3 - 1;
  };
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t], I[t + 1], I[t + 2]];
    const up = tri.map((c) => at[3 * c + 1] > RIM_Y);
    const one = up.findIndex((u, k) => u !== up[(k + 1) % 3] && u !== up[(k + 2) % 3]); // alone on its side of the cut
    const near = tri.every((c) => at[3 * c] > -268 && at[3 * c] < 945 && Math.abs(at[3 * c + 2]) < 285);
    if (one < 0 || !near) {
      list.push(tri);
      continue;
    }
    const [a, b, c] = [0, 1, 2].map((k) => tri[(one + k) % 3]);
    const [ab, ac] = [between(a, b), between(a, c)];
    list.push([a, ab, ac], [ab, b, c], [ab, c, ac]);
  }
  // What hangs together with the wall beside the seat without going over the cut.
  const place = (c) => [0, 1, 2].map((a) => Math.round(at[3 * c + a] * 20)).join();
  const high = (t) => t.reduce((m, c) => m + at[3 * c + 1], 0) / 3 > RIM_Y;
  const on = new Map();
  for (const t of list) if (!high(t)) for (const c of t) (on.get(place(c)) ?? on.set(place(c), []).get(place(c))).push(t);
  const far = (t) => Math.hypot(...[300, 400, 207].map((v, a) => t.reduce((m, c) => m + at[3 * c + a], 0) / 3 - v));
  const inside = new Set([list.reduce((m, t) => (far(t) < far(m) ? t : m))]);
  for (const t of inside) for (const c of t) for (const next of on.get(place(c)) ?? []) inside.add(next);
  return [list.filter((t) => !inside.has(t)), [...inside]].map((half) => {
    const to = new Map();
    const index = Uint32Array.from(half.flat(), (i) => to.get(i) ?? (to.set(i, to.size), to.size - 1));
    const pick = (from) => Float32Array.from([...to.keys()].flatMap((i) => from.slice(3 * i, 3 * i + 3)));
    return { p: pick(at), n: pick(normal), I: index };
  });
}

for (const [k, bodies] of [...groups].sort()) {
  const [part, look, side] = k.split('|');
  const name = part + side;
  const done = [...bodies.values()].map((g) => lighten(g, part.replace(/[RL]$/, '')));
  if (part === 'floor')
    for (const b of done) {
      const o = { at: [...b.p], normal: [...b.n], I: [...b.I] };
      open(o, CELL);
      Object.assign(b, { p: new Float32Array(o.at), n: new Float32Array(o.normal), I: new Uint32Array(o.I) });
    }
  if (part === 'shell')
    for (const [panel, b] of Object.entries(cutShell(done[0]))) {
      const [out, inside] = panel === 'chassis' ? lining(b) : [b];
      store(panel, look, '', [out]);
      if (inside) store(panel, 'carbon', '', [inside]);
    }
  else store(name, look, side, done);
  const times = side ? 2 : 1;
  const size = done.reduce((s, b) => s + b.I.length, 0);
  report[k] = { before: done.reduce((s, b) => s + b.before, 0), after: (times * size) / 3, 'max mm': +Math.max(...done.map((b) => Math.max(b.far[0], b.back[0]))).toFixed(2), 'mean mm': +(done.reduce((s, b) => s + b.far[1] * b.I.length, 0) / size).toFixed(3) };
}
for (const m of looks.values()) if (!m.listParents().some((p) => p.propertyType === 'Primitive')) m.dispose();

await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 16, quantizeNormal: 10 }));
await io.write(out, doc);
console.table(report);
console.log(panels);
console.log(`source ${whole} triangles, bodywork ${Object.values(report).reduce((s, r) => s + r.before, 0)}`);
console.log(`light ${drawn} triangles on screen (${stored} stored), ${calls} draw calls, ${(statSync(out).size / 1e6).toFixed(2)} MB`);
