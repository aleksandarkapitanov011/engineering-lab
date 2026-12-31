/**
 * The outside of the engine for the whole car: from public/models/formula-engine.glb only the pieces one sees, thinned
 * out, without the faces that cannot be seen from anywhere outside; and what joins the engine to the car – the bay of the
 * fuel tank it is bolted to, and the pipe to the exhaust → public/models/formula-engine-outside.glb (mm, the car's frame).
 *   node scripts/shell-engine.mjs      (after scripts/cast-engine.mjs; then node scripts/bake-model.mjs formula-car)
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshBVH, SAH } from 'three-mesh-bvh';
import { Manifold, bent, box, cut, light, rod, smooth } from './formula-engine/kit.mjs';
import { heat } from './formula-engine/heat.mjs';

/** Where the engine stands in the car: middle of the block's length, height of the crankshaft (formula-car/engineBay.ts). */
const AT = [-1000, 265, 0];
/** What is seen, by metal; how far the thinned surface may leave the true one, mm. */
const SEEN = {
  block: ['block'],
  head: ['headR', 'headL'],
  magnesium: ['sump', 'rearCase', 'frontCase', 'frontPlate', 'rearPlate'],
  cover: ['camCoverR', 'camCoverL', 'coilsR', 'coilsL', 'filterCan', 'drivers'],
  cast: ['compressorHousing', 'bearingHousing', 'machineHousing', 'pumpHousing', 'waterHousing', 'throttlesR', 'throttlesL', 'wastegateR', 'wastegateL'],
  alu: ['backPlate', 'chargePipe', 'oilTank', 'machinePlate'],
  carbon: ['plenum', 'lid', 'intakeDuct'],
  exhaust: ['exhaustR', 'exhaustL', 'gatePipeR', 'gatePipeL', 'tailPipe', 'link'],
  hot: ['turbineHousing'],
  steel: ['mounts', 'rearPosts', 'turboStruts', 'fuelPumpR', 'fuelPumpL', 'popOff', 'railR', 'railL', 'fuelPipeR', 'fuelPipeL'],
  bright: ['clamps', 'hoseClips', 'waterClips', 'tankStraps'],
  bolt: ['coverBoltsR', 'coverBoltsL', 'lidBolts'],
  oil: ['unions', 'gateEnds', 'levelGlass'],
  braid: ['oilPipes', 'turboWater', 'gateLines', 'fuelFeed'],
  silicone: ['waterPipes', 'hoses'],
  fuel: ['fuelEnds', 'tankCap'],
  rubber: ['breathers', 'harnessR', 'harnessL'],
  voltage: ['highVoltage'],
};
const ERROR = 0.7;
/** Metals that carry the colours of the heat in their corners. */
const TINTED = ['exhaust', 'hot'];

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const src = await io.read('public/models/formula-engine.glb');
const raw = new Map();
for (const node of src.getRoot().listNodes()) {
  const prim = node.getMesh()?.listPrimitives()[0];
  if (!prim) continue;
  const m = new THREE.Matrix4().fromArray(node.getWorldMatrix());
  const at = prim.getAttribute('POSITION');
  const v = new THREE.Vector3();
  const points = [];
  for (let i = 0; i < at.getCount(); i++) points.push(v.fromArray(at.getElement(i, [0, 0, 0])).applyMatrix4(m).add(new THREE.Vector3(...AT)).toArray());
  const paint = prim.getAttribute('COLOR_0');
  raw.set(node.getName(), { points, corners: prim.getIndices().getArray(), colors: paint && points.map((_, i) => paint.getElement(i, [])) });
}
/** What only the car needs, as solids in its frame. */
const extra = {
  // From the engine's tail pipe to the exhaust pipe over the crash structure.
  link: cut(bent(smooth([[-1584, 592, 0], [-1640, 591, 0], [-1800, 584, 0], [-1884, 578, 0]], 5), 46, 32), bent(smooth([[-1583, 592, 0], [-1640, 591, 0], [-1800, 584, 0], [-1886, 578, 0]], 5), 44.4, 32)),
};
/** The bay behind the survival cell: its sections at the front and at the back [half width, height], and the recess for the oil tank. */
const BAY = {
  front: [[165, 222], [190, 310], [285, 430], [300, 520], [230, 690], [120, 760]],
  rear: [[196, 172], [236, 200], [318, 410], [318, 475], [176, 628], [120, 640]],
};
const ring = (half, x) => [...half.map(([z, y]) => [x, y, z]), ...half.map(([z, y]) => [x, y, -z])];
extra.fuelBay = cut(
  Manifold.hull([...ring(BAY.front, -290), ...ring(BAY.rear, -759.5)]),
  box([-761, 100, -112], [-600, 575, 112]),
  // Room for the pipes and the cables that end here.
  box([-761, 232, -262], [-712, 575, 262]),
  [[203, 222], [445, 300], [615, 150]].flatMap(([y, z]) => [1, -1].map((s) => rod([-761, y, s * z], [-700, y, s * z], 6.2, 6.2, 12))),
);
for (const [name, solid] of Object.entries(extra)) {
  const { position, index } = light(solid, 0.1, 0.1);
  const points = Array.from({ length: position.length / 3 }, (_, i) => [...position.slice(3 * i, 3 * i + 3)]);
  raw.set(name, { points, corners: index, colors: name === 'link' && points.map((p) => [...heat(p.map((c, k) => c - AT[k])), 1]) });
}

/** Points welded by place, thinned out; where the metal is tinted, the colours hold on to their corners as well. */
function thin({ points, corners, colors }, error) {
  const known = new Map();
  const at = [];
  const color = [];
  const to = points.map((p, i) => {
    const key = p.map((c) => Math.round(c * 50)).join();
    if (!known.has(key)) {
      known.set(key, at.length / 3);
      at.push(...p);
      if (colors) color.push(...colors[i].slice(0, 3));
    }
    return known.get(key);
  });
  const index = new Uint32Array(Array.from(corners, (c) => to[c]));
  const position = new Float32Array(at);
  if (!colors) return { position, index: MeshoptSimplifier.simplify(index, position, 3, 0, error, ['ErrorAbsolute'])[0] };
  return { position, color, index: MeshoptSimplifier.simplifyWithAttributes(index, position, 3, new Float32Array(color), 3, [0.8, 0.8, 0.8], null, 0, error, ['ErrorAbsolute'])[0] };
}
const thinned = new Map(Object.values(SEEN).flat().concat('fuelBay').map((n) => {
  if (!raw.has(n)) throw new Error(`no ${n}`);
  return [n, thin(raw.get(n), n === 'fuelBay' ? 0.1 : ERROR)];
}));

if (process.env.LOUD) console.log('thinned', [...thinned].reduce((n, [, t]) => n + t.index.length / 3, 0), performance.now() | 0, 'ms');
/** Everything that may hide a face. */
const all = [];
for (const { position, index } of thinned.values()) for (const i of index) all.push(position[3 * i], position[3 * i + 1], position[3 * i + 2]);
const whole = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(all, 3));
const tree = new MeshBVH(whole, { strategy: SAH, maxLeafSize: 4 });
const DIRECTIONS = Array.from({ length: 48 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 48;
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
});
const ray = new THREE.Ray();
function seen(a, b, c, n) {
  for (const [p, q, r] of [[1 / 3, 1 / 3, 1 / 3], [0.8, 0.1, 0.1], [0.1, 0.1, 0.8]]) {
    ray.origin.set(0, 0, 0).addScaledVector(a, p).addScaledVector(b, q).addScaledVector(c, r).addScaledVector(n, 0.05);
    for (const d of DIRECTIONS) if (d.dot(n) > 0.05 && (ray.direction.copy(d), !tree.raycastFirst(ray, THREE.DoubleSide))) return true;
  }
  return false;
}

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();
let total = 0;
function save(name, names) {
  const pos = [];
  const nor = [];
  const paint = [];
  const corners = [];
  for (const id of names) {
    const { position, index, color } = thinned.get(id);
    const p = (i) => new THREE.Vector3(position[3 * i], position[3 * i + 1], position[3 * i + 2]);
    const faces = [];
    for (let i = 0; i < index.length; i += 3) {
      const t = [index[i], index[i + 1], index[i + 2]];
      const [a, b, c] = t.map(p);
      const area = b.clone().sub(a).cross(c.clone().sub(a));
      if (area.length() < 1e-6) continue;
      const n = area.clone().normalize();
      if (seen(a, b, c, n)) faces.push({ t, area, n });
    }
    const around = new Map();
    for (const f of faces) for (const v of f.t) around.set(v, [...(around.get(v) ?? []), f]);
    const known = new Map();
    for (const f of faces)
      for (const v of f.t) {
        const s = new THREE.Vector3();
        for (const g of around.get(v)) if (g.n.dot(f.n) > 0.72) s.add(g.area);
        s.normalize();
        const key = `${v}|${s.toArray().map((c) => Math.round(c * 30)).join()}`;
        if (!known.has(key)) {
          known.set(key, pos.length / 3);
          pos.push(...p(v).toArray());
          nor.push(...s.toArray());
          if (TINTED.includes(name)) paint.push(...color.slice(3 * v, 3 * v + 3).map((c) => Math.round(c * 255)), 255);
        }
        corners.push(known.get(key));
      }
    if (process.env.LOUD) console.log(id.padEnd(18), faces.length);
  }
  total += corners.length / 3;
  const attribute = (array, type) => doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', attribute(new Float32Array(pos), 'VEC3')).setAttribute('NORMAL', attribute(new Float32Array(nor), 'VEC3')).setIndices(attribute(pos.length / 3 > 65535 ? new Uint32Array(corners) : new Uint16Array(corners), 'SCALAR'));
  if (paint.length) prim.setAttribute('COLOR_0', attribute(new Uint8Array(paint), 'VEC4').setNormalized(true));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}
for (const [metal, names] of Object.entries(SEEN)) save(metal, names);
save('fuelBay', ['fuelBay']);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8 }));
const bytes = await io.writeBinary(doc);
writeFileSync('public/models/formula-engine-outside.glb', bytes);
console.log(`public/models/formula-engine-outside.glb: ${Math.round(bytes.length / 1024)} KB, ${total} triangles`);
