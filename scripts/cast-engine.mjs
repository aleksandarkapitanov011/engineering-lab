/**
 * Casts the formula car's engine: every piece as a closed solid, cut and joined from the dimensions in
 * src/mechanisms/formula-engine/params.ts → public/models/formula-engine.glb (mm, the engine's frame, or a piece's own
 * frame where it says so). Ports, water jackets, oil drillings and bores are really there, so a section shows them.
 *   node scripts/cast-engine.mjs            all of it
 *   node scripts/cast-engine.mjs block head only these, into the file given by OUT (to look at while working)
 * Then: node scripts/bake-model.mjs formula-engine, and formula-car, which shows the outside of the engine.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { light } from './formula-engine/kit.mjs';
import { pieces } from './formula-engine/pieces.mjs';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const only = process.argv.slice(2);
const out = process.env.OUT ?? 'public/models/formula-engine.glb';
if (only.length && !process.env.OUT) throw new Error('some of the pieces only: name another file in OUT');

// The dimensions are TypeScript: Vite reads them as it does for the app.
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', appType: 'custom' });
const load = (f) => server.ssrLoadModule(f);
const P = await load('/src/mechanisms/formula-engine/params.ts');
const involute = await load('/src/core/involute.ts');
const turbo = await load('/src/mechanisms/turbocharger/params.ts');
await server.close();

const { list, facts } = pieces({ ...P, involute, turbo });
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene();
const volumes = {};
let total = 0;
const t0 = Date.now();
for (const [name, [make, tolerance = /Bolts/.test(name) ? 0.2 : 0.12, shading = /Bolts/.test(name) ? 0.05 : 0.06, paint]] of Object.entries(list)) {
  if (only.length && !only.some((o) => name.startsWith(o))) continue;
  const t = Date.now();
  const solid = make();
  if (solid.isEmpty()) throw new Error(`${name} came out empty`);
  volumes[name] = Math.round(solid.volume() / 100) / 10;
  const mesh = light(solid, tolerance, shading, paint);
  const n = mesh.index.length / 3;
  total += n;
  if (process.env.LOUD) console.log(name.padEnd(20), String(n).padStart(7), 'triangles', String(volumes[name]).padStart(8), 'cm³', `${Date.now() - t} ms`);
  const attribute = (array, type) => doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
  const wide = mesh.position.length / 3 > 65535;
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', attribute(mesh.position, 'VEC3'))
    .setAttribute('NORMAL', attribute(mesh.normal, 'VEC3'))
    .setIndices(attribute(wide ? mesh.index : new Uint16Array(mesh.index), 'SCALAR'));
  if (mesh.color) prim.setAttribute('COLOR_0', attribute(mesh.color, 'VEC4').setNormalized(true));
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 8 }));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const bytes = await io.writeBinary(doc);
writeFileSync(out, bytes);
console.log(`${out}: ${Math.round(bytes.length / 1024)} KB, ${total} triangles, ${Math.round((Date.now() - t0) / 1000)} s`);
if (!only.length) writeFileSync('src/mechanisms/formula-engine/castings.json', `${JSON.stringify({ ...facts(), volumes }, null, 2)}\n`);
