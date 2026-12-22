/**
 * The Blender → GLB pipeline: the validator rejects broken files, and (where Blender
 * is installed) the test scene exports with its names, hierarchy and PBR materials.
 */
import { Document, NodeIO, type Primitive } from '@gltf-transform/core';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findBlender, runBlender } from '../scripts/blender/blender.mjs';
import { validateGlb, type ExpectedScene } from '../scripts/blender/validate-glb.mjs';

const dir = mkdtempSync(join(tmpdir(), 'lab-glb-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const STEEL = { color: [0.56, 0.57, 0.58] as [number, number, number], metallic: 1, roughness: 0.32 };

/** One box of the given half-size in metres, extended along Y when `long` is set. */
function box(doc: Document, half: number, long = 1) {
  const p: number[] = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) p.push(x * half, y * half * long, z * half);
  // Corner normals pointing outwards (unit length is all the validator needs).
  const n = p.map((v, i) => v / Math.hypot(p[i - (i % 3)], p[i - (i % 3) + 1], p[i - (i % 3) + 2]));
  // 12 triangles of a cube over vertices numbered by the loop above (x, y, z bits).
  const idx = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  return doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(p)))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(n)))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)));
}

interface Options {
  roughness?: number;
  parentOfShaft?: 'root' | 'none';
  scale?: number;
  shaftAlongZ?: boolean;
  extraNode?: boolean;
  /** Break the shaft primitive directly. */
  breakShaft?: (prim: Primitive, doc: Document) => void;
}

/** A two-part scene (root → shaft, root → housing) written as GLB; options break one thing. */
async function writeScene(name: string, o: Options = {}) {
  const doc = new Document();
  doc.createBuffer();
  const steel = doc.createMaterial('steel').setBaseColorFactor([...STEEL.color, 1])
    .setMetallicFactor(STEEL.metallic).setRoughnessFactor(o.roughness ?? STEEL.roughness);
  const s = o.scale ?? 1;
  const shaftPrim = box(doc, 0.01 * s, 6).setMaterial(steel);
  if (o.shaftAlongZ) {
    const pos = shaftPrim.getAttribute('POSITION')!;
    const a = pos.getArray()!;
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
    pos.setArray(a);
  }
  o.breakShaft?.(shaftPrim, doc);
  const shaft = doc.createNode('shaft').setMesh(doc.createMesh('shaft').addPrimitive(shaftPrim)).setExtras({ partId: 'shaft' });
  const housing = doc.createNode('housing').setMesh(doc.createMesh('housing').addPrimitive(box(doc, 0.04 * s).setMaterial(steel)))
    .setExtras({ partId: 'housing' });
  const root = doc.createNode('root').addChild(housing);
  const scene = doc.createScene().addChild(root);
  if (o.parentOfShaft === 'none') scene.addChild(shaft); else root.addChild(shaft);
  if (o.extraNode) root.addChild(doc.createNode('stray'));
  const file = join(dir, name + '.glb');
  writeFileSync(file, await new NodeIO().writeBinary(doc));
  return file;
}

const EXPECTED: ExpectedScene = {
  nodes: [
    { name: 'root', parent: null, mesh: false },
    { name: 'housing', parent: 'root', mesh: true, material: 'steel', partId: 'housing', triangles: 12 },
    { name: 'shaft', parent: 'root', mesh: true, material: 'steel', partId: 'shaft', triangles: 12 },
  ],
  materials: { steel: STEEL },
};

describe('validateGlb', () => {
  it('passes a correct file', async () => {
    const { problems, stats } = await validateGlb(await writeScene('good'), EXPECTED);
    expect(problems).toEqual([]);
    expect(stats).toMatchObject({ nodes: 3, meshes: 2, triangles: 24, materials: 1 });
  });

  it.each([
    ['a wrong parent', { parentOfShaft: 'none' } as Options, 'shaft: parent null, expected root'],
    ['a changed roughness', { roughness: 0.9 }, 'steel: roughness 0.9'],
    ['millimetres instead of metres', { scale: 1000 }, 'units are probably not metres'],
    ['a Z-up export', { shaftAlongZ: true }, 'wrong up axis'],
    ['an unexpected node', { extraNode: true }, 'unexpected node stray'],
  ])('rejects %s', async (_label, options, message) => {
    const { problems } = await validateGlb(await writeScene('bad', options), EXPECTED);
    expect(problems.join('\n')).toContain(message);
  });

  it.each([
    ['a non-finite normal', (p: Primitive) => {
      const n = p.getAttribute('NORMAL')!;
      const a = n.getArray()!.slice();
      a[4] = NaN;
      n.setArray(a);
    }, 'shaft primitive 0: non-finite normal'],
    ['fewer normals than positions', (p: Primitive) => {
      const n = p.getAttribute('NORMAL')!;
      n.setArray(n.getArray()!.slice(0, 18));
    }, 'shaft primitive 0: 6 normals for 8 positions'],
    ['an index count that is not a multiple of 3', (p: Primitive) => {
      const i = p.getIndices()!;
      i.setArray(i.getArray()!.slice(0, 35));
    }, 'shaft primitive 0: 35 indices, not a multiple of 3'],
    ['a primitive without POSITION', (p: Primitive) => {
      p.setAttribute('POSITION', null);
    }, 'shaft primitive 0: no POSITION'],
  ])('rejects %s without throwing', async (_label, breakShaft, message) => {
    const { problems } = await validateGlb(await writeScene('broken', { breakShaft }), EXPECTED);
    expect(problems).toContain(message);
  });

  it('rejects a missing node and a lost part id', async () => {
    const expected = structuredClone(EXPECTED);
    expected.nodes.push({ name: 'gear', parent: 'shaft', mesh: true, material: 'steel', partId: 'gear', triangles: 12 });
    expected.nodes[1].partId = 'casing';
    const { problems } = await validateGlb(await writeScene('ids'), expected);
    expect(problems).toContain('missing node gear');
    expect(problems).toContain('housing: partId housing, expected casing');
  });

  it('rejects a truncated file', async () => {
    const file = join(dir, 'cut.glb');
    writeFileSync(file, readFileSync(await writeScene('whole')).subarray(0, 200));
    expect((await validateGlb(file)).problems).toContain('GLB length field does not match the file size');
  });
});

describe.skipIf(!findBlender())('Blender test scene', () => {
  it('exports names, hierarchy, part ids and PBR materials that pass the validator', async () => {
    const glb = join(dir, 'test_assembly.glb');
    const run = runBlender('scripts/blender/test_scene.py', [glb]);
    expect(run.status, run.stderr).toBe(0);
    const expected = JSON.parse(readFileSync(glb.replace(/\.glb$/, '.expected.json'), 'utf8')) as ExpectedScene;
    expect(expected.nodes.map((n) => n.name)).toEqual(expect.arrayContaining(['test_assembly', 'shaft', 'gear', 'bolt_4']));
    const { problems, stats } = await validateGlb(glb, expected);
    expect(problems).toEqual([]);
    expect(stats!.sizeM.every((m) => m > 0.05 && m < 0.2)).toBe(true);
  }, 120_000);
});
