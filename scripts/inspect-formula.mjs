/**
 * Lists what is inside the formula car's source file: nodes, materials, connected bodies with their boxes, open and
 * shared edges, doubled triangles. Nothing is changed.
 *   node scripts/inspect-formula.mjs <source.glb> [bodies.json]
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { writeFileSync } from 'node:fs';

const [src, out] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(src);
const root = doc.getRoot();
const asset = root.getAsset();
console.log('asset', JSON.stringify(asset));
for (const m of root.listMaterials()) console.log('material', m.getName(), m.getBaseColorFactor().map((v) => +v.toFixed(3)).join(' '), 'rough', m.getRoughnessFactor(), 'metal', m.getMetallicFactor(), m.getAlphaMode(), m.getDoubleSided() ? 'double' : 'single');

const all = [];
let mesh = 0;
for (const node of root.listNodes()) {
  if (!node.getMesh()) continue;
  const path = [];
  for (let g = node; g; g = g.getParentNode()) path.unshift(g.getName());
  const M = node.getWorldMatrix();
  for (const p of node.getMesh().listPrimitives()) {
    const P = p.getAttribute('POSITION').getArray();
    const n = P.length / 3;
    const ix = p.getIndices()?.getArray() ?? Uint32Array.from({ length: n }, (_, i) => i);
    const W = new Float32Array(P.length);
    for (let i = 0; i < n; i++)
      for (let r = 0; r < 3; r++) W[3 * i + r] = M[r] * P[3 * i] + M[4 + r] * P[3 * i + 1] + M[8 + r] * P[3 * i + 2] + M[12 + r];
    const at = MeshoptSimplifier.generatePositionRemap(W, 3);
    const parent = Uint32Array.from({ length: n }, (_, i) => i);
    const find = (a) => {
      while (parent[a] !== a) a = parent[a] = parent[parent[a]];
      return a;
    };
    const edges = new Map();
    const faces = new Set();
    const doubled = [];
    for (let i = 0; i < ix.length; i += 3) {
      const t = [at[ix[i]], at[ix[i + 1]], at[ix[i + 2]]];
      parent[find(t[1])] = find(t[0]);
      parent[find(t[2])] = find(t[0]);
      for (let e = 0; e < 3; e++) {
        const [a, b] = [t[e], t[(e + 1) % 3]];
        const k = Math.min(a, b) * n + Math.max(a, b);
        edges.set(k, (edges.get(k) ?? 0) + 1);
      }
      const s = [...t].sort((a, b) => a - b).join();
      if (faces.has(s)) doubled.push(t[0]);
      faces.add(s);
    }
    const by = new Map();
    for (let i = 0; i < ix.length; i += 3) {
      const q = find(at[ix[i]]);
      let b = by.get(q);
      if (!b) by.set(q, (b = { mesh, node: path.at(-1), material: p.getMaterial()?.getName(), tris: 0, open: 0, many: 0, doubled: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }));
      b.tris++;
      for (let c = 0; c < 3; c++)
        for (let a = 0; a < 3; a++) {
          const v = W[3 * ix[i + c] + a];
          if (v < b.lo[a]) b.lo[a] = v;
          if (v > b.hi[a]) b.hi[a] = v;
        }
    }
    for (const [k, c] of edges) if (c !== 2) by.get(find(Math.floor(k / n)))[c === 1 ? 'open' : 'many']++;
    for (const v of doubled) by.get(find(v)).doubled++;
    const list = [...by.values()].sort((a, b) => b.tris - a.tris);
    const sum = (f) => list.reduce((s, b) => s + f(b), 0);
    console.log(`mesh ${mesh} ${path.join('/')} | ${p.getMaterial()?.getName()} | ${ix.length / 3} tris ${n} verts | ${list.length} bodies | open ${sum((b) => b.open)} many ${sum((b) => b.many)} doubled ${sum((b) => b.doubled)} | uv ${!!p.getAttribute('TEXCOORD_0')}`);
    all.push(...list);
    mesh++;
  }
}
console.log('bodies', all.length, 'tris', all.reduce((s, b) => s + b.tris, 0));
if (out) writeFileSync(out, JSON.stringify(all));
