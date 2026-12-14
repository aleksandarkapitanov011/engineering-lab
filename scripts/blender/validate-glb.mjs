/**
 * Check an exported GLB against the scene description Blender wrote next to it.
 *
 *   node scripts/blender/validate-glb.mjs <file.glb> [<file.expected.json>]
 *
 * File: GLB 2.0 header and length; no external files; every buffer view in range.
 * Structure: every expected node, with its exact name and parent, and no unexpected node.
 * Parts: each mesh node keeps its material and its partId (glTF extras).
 * Materials: base colour, metallic and roughness as authored.
 * Geometry: POSITION, NORMAL and indices on every primitive, finite positions,
 *   unit normals, indices in range, no zero-area triangle, the authored triangle count.
 * Units and axes: metres with Y up (the scene is millimetre-sized parts, built Z-up).
 *
 * Exit 0 when the file passes, 1 with one line per problem otherwise.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EPS = 1e-3;

/** Parse the GLB container by hand: the reader below would accept some broken files. */
function checkContainer(bytes, problems) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) return problems.push('not a GLB file');
  if (view.getUint32(4, true) !== 2) problems.push(`GLB version ${view.getUint32(4, true)}, expected 2`);
  if (view.getUint32(8, true) !== bytes.byteLength) return problems.push('GLB length field does not match the file size');
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) return problems.push('first GLB chunk is not JSON');
  if (20 + jsonLength > bytes.byteLength) return problems.push('JSON chunk runs past the end of the file');
  let json;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)));
  } catch (e) {
    return problems.push(`JSON chunk does not parse: ${e.message}`);
  }
  if (json.asset?.version !== '2.0') problems.push(`asset.version ${json.asset?.version}, expected 2.0`);
  for (const b of json.buffers ?? []) if (b.uri) problems.push(`external buffer ${b.uri}: a GLB must be self-contained`);
  for (const i of json.images ?? []) if (i.uri) problems.push(`external image ${i.uri}: a GLB must be self-contained`);
  const binLength = json.buffers?.[0]?.byteLength ?? 0;
  for (const [k, bv] of (json.bufferViews ?? []).entries()) {
    if ((bv.byteOffset ?? 0) + bv.byteLength > binLength) problems.push(`bufferView ${k} runs past the binary chunk`);
  }
  return json;
}

function checkPrimitive(where, prim, problems) {
  const pos = prim.getAttribute('POSITION');
  const nrm = prim.getAttribute('NORMAL');
  const idx = prim.getIndices();
  if (!pos) return problems.push(`${where}: no POSITION`), 0;
  if (!nrm) problems.push(`${where}: no NORMAL`);
  if (!idx) return problems.push(`${where}: not indexed`), 0;
  if (prim.getMode() !== 4) problems.push(`${where}: mode ${prim.getMode()}, expected triangles`);
  const p = pos.getArray();
  const count = pos.getCount();
  if (!p.every(Number.isFinite)) problems.push(`${where}: non-finite position`);
  if (nrm) {
    const n = nrm.getArray();
    if (nrm.getCount() !== count) problems.push(`${where}: ${nrm.getCount()} normals for ${count} positions`);
    if (!n.every(Number.isFinite)) problems.push(`${where}: non-finite normal`);
    for (let i = 0; i < n.length; i += 3) {
      // A NaN length fails this test too, since NaN <= EPS is false.
      if (!(Math.abs(Math.hypot(n[i], n[i + 1], n[i + 2]) - 1) <= EPS)) {
        problems.push(`${where}: normal ${i / 3} is not unit length`);
        break;
      }
    }
  }
  const ix = idx.getArray();
  if (ix.length % 3) return problems.push(`${where}: ${ix.length} indices, not a multiple of 3`), 0;
  let degenerate = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]];
    if (a >= count || b >= count || c >= count) return problems.push(`${where}: index out of range`), 0;
    const u = [p[3 * b] - p[3 * a], p[3 * b + 1] - p[3 * a + 1], p[3 * b + 2] - p[3 * a + 2]];
    const v = [p[3 * c] - p[3 * a], p[3 * c + 1] - p[3 * a + 1], p[3 * c + 2] - p[3 * a + 2]];
    const area2 = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    if (area2 < 1e-12) degenerate++;
  }
  if (degenerate) problems.push(`${where}: ${degenerate} zero-area triangle(s)`);
  return ix.length / 3;
}

const near = (a, b) => Math.abs(a - b) <= EPS;

/**
 * Validate a GLB file. `expected` is the JSON test_scene.py writes; without it only the
 * file, the materials and the geometry are checked.
 * Returns { problems: string[], stats: { nodes, meshes, triangles, materials, sizeM } }.
 */
export async function validateGlb(glbPath, expected) {
  const problems = [];
  const bytes = readFileSync(glbPath);
  if (!checkContainer(bytes, problems) || problems.length) return { problems, stats: null };

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.readBinary(new Uint8Array(bytes));
  const root = doc.getRoot();
  const nodes = root.listNodes();
  const byName = new Map();
  for (const n of nodes) {
    if (byName.has(n.getName())) problems.push(`duplicate node name ${n.getName()}`);
    byName.set(n.getName(), n);
  }
  const parentOf = new Map();
  for (const n of nodes) for (const c of n.listChildren()) parentOf.set(c, n);

  let triangles = 0;
  const trianglesOf = new Map();
  for (const n of nodes) {
    const mesh = n.getMesh();
    if (!mesh) continue;
    let nodeTriangles = 0;
    for (const [k, prim] of mesh.listPrimitives().entries()) {
      nodeTriangles += checkPrimitive(`${n.getName()} primitive ${k}`, prim, problems);
      if (!prim.getMaterial()) problems.push(`${n.getName()}: primitive ${k} has no material`);
    }
    triangles += nodeTriangles;
    trianglesOf.set(n, nodeTriangles);
  }

  for (const m of root.listMaterials()) {
    const [r, g, b, a] = m.getBaseColorFactor();
    const met = m.getMetallicFactor();
    const rough = m.getRoughnessFactor();
    if (![r, g, b, a, met, rough].every((x) => x >= 0 && x <= 1)) problems.push(`material ${m.getName()}: factor outside 0..1`);
    for (const tex of [m.getBaseColorTexture(), m.getMetallicRoughnessTexture(), m.getNormalTexture()]) {
      if (tex && !tex.getImage()?.byteLength) problems.push(`material ${m.getName()}: empty texture`);
    }
  }

  if (expected) {
    const names = new Set(expected.nodes.map((e) => e.name));
    for (const n of nodes) if (!names.has(n.getName())) problems.push(`unexpected node ${n.getName()}`);
    for (const e of expected.nodes) {
      const n = byName.get(e.name);
      if (!n) { problems.push(`missing node ${e.name}`); continue; }
      const parent = parentOf.get(n)?.getName() ?? null;
      if (parent !== e.parent) problems.push(`${e.name}: parent ${parent}, expected ${e.parent}`);
      if (e.mesh !== Boolean(n.getMesh())) problems.push(`${e.name}: mesh ${Boolean(n.getMesh())}, expected ${e.mesh}`);
      if (!e.mesh) continue;
      const mats = new Set(n.getMesh().listPrimitives().map((p) => p.getMaterial()?.getName()));
      if (mats.size !== 1 || !mats.has(e.material)) problems.push(`${e.name}: material ${[...mats]}, expected ${e.material}`);
      const extras = n.getExtras();
      if (e.partId && extras.partId !== e.partId) problems.push(`${e.name}: partId ${extras.partId}, expected ${e.partId}`);
      if (trianglesOf.get(n) !== e.triangles) problems.push(`${e.name}: ${trianglesOf.get(n)} triangles, expected ${e.triangles}`);
    }
    for (const [name, spec] of Object.entries(expected.materials)) {
      const m = root.listMaterials().find((x) => x.getName() === name);
      if (!m) { problems.push(`missing material ${name}`); continue; }
      const c = m.getBaseColorFactor();
      if (!spec.color.every((v, i) => near(v, c[i]))) problems.push(`${name}: base colour ${c.slice(0, 3)}, expected ${spec.color}`);
      if (!near(m.getMetallicFactor(), spec.metallic)) problems.push(`${name}: metallic ${m.getMetallicFactor()}, expected ${spec.metallic}`);
      if (!near(m.getRoughnessFactor(), spec.roughness)) problems.push(`${name}: roughness ${m.getRoughnessFactor()}, expected ${spec.roughness}`);
    }
  }
  // World-space size of the whole scene: catches a missing mm → m conversion (1000× too big).
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const n of nodes) {
    const mesh = n.getMesh();
    if (!mesh) continue;
    const w = n.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const p = prim.getAttribute('POSITION')?.getArray();
      if (!p) continue; // reported by checkPrimitive
      for (let i = 0; i < p.length; i += 3) {
        const v = [0, 1, 2].map((r) => w[r] * p[i] + w[4 + r] * p[i + 1] + w[8 + r] * p[i + 2] + w[12 + r]);
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
      }
    }
  }
  const sizeM = hi.map((h, k) => (h >= lo[k] ? +(h - lo[k]).toFixed(4) : 0));
  if (Math.max(...sizeM) > 10) problems.push(`scene is ${Math.max(...sizeM)} m across: units are probably not metres`);

  const shaft = byName.get('shaft');
  if (expected && shaft?.getMesh()) {
    // The shaft is built along Blender Z; glTF is Y-up, so it must come out along Y.
    const p = shaft.getMesh().listPrimitives()[0]?.getAttribute('POSITION');
    if (p) {
    const mn = p.getMin([]), mx = p.getMax([]);
    const ext = [0, 1, 2].map((k) => mx[k] - mn[k]);
    if (!(ext[1] > ext[0] && ext[1] > ext[2])) problems.push(`shaft is not along Y (extent ${ext.map((x) => x.toFixed(3))}): wrong up axis`);
    }
  }

  return {
    problems,
    stats: { nodes: nodes.length, meshes: root.listMeshes().length, triangles, materials: root.listMaterials().length, sizeM },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [glb, exp] = process.argv.slice(2);
  if (!glb) {
    console.error('usage: node scripts/blender/validate-glb.mjs <file.glb> [<file.expected.json>]');
    process.exit(1);
  }
  const expectedPath = exp ?? glb.replace(/\.glb$/i, '.expected.json');
  let expected;
  try { expected = JSON.parse(readFileSync(expectedPath, 'utf8')); } catch { expected = undefined; }
  const { problems, stats } = await validateGlb(glb, expected);
  if (stats) console.log(JSON.stringify(stats));
  for (const p of problems) console.log('PROBLEM', p);
  console.log(problems.length ? `FAIL: ${problems.length} problem(s)` : `PASS${expected ? '' : ' (no expected.json: structure not checked)'}`);
  process.exitCode = problems.length ? 1 : 0;
}
