/**
 * Compresses the superbike model for the app: assets-src/ducati_panigale_v4.glb → public/models/superbike.glb.
 * Node names are kept (the app finds its parts by them). The meshes are simplified where it does not show (an
 * error of 0.1 % of each mesh's size, down to a third of the triangles), so the bike stays light on phones; vertex
 * data is quantised and packed with meshopt.
 *   node scripts/compress-model.mjs
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, reorder, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';

const [src, out] = process.argv.slice(2).length ? process.argv.slice(2) : ['assets-src/ducati_panigale_v4.glb', 'public/models/superbike.glb'];

const RATIO = Number(process.env.RATIO ?? 0.35);
const ERROR = Number(process.env.ERROR ?? 0.001);

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const doc = await io.read(src);
// The file's one animation does nothing useful in the app.
for (const a of doc.getRoot().listAnimations()) a.dispose();
await doc.transform(
  dedup(),
  prune({ keepLeaves: true }),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: RATIO, error: ERROR }),
  reorder({ encoder: MeshoptEncoder }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(out, doc);
const mb = (f) => (statSync(f).size / 1e6).toFixed(1);
console.log(`${src} (${mb(src)} MB) → ${out} (${mb(out)} MB)`);
