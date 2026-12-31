/**
 * Performance budgets: a model that suddenly needs many more triangles or meshes (draw calls), or a 3D file that
 * grows, fails here instead of on a phone. Budgets are the measured values (2026-12-14) plus about 15 %;
 * raise one on purpose, in the commit that needs it, never to silence a regression.
 */
import { describe, expect, it } from 'vitest';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as THREE from 'three';
import '../src/mechanisms';
import { catalogue } from '../src/core/registry';
import { createMaterialKit } from '../src/three/materials';
import type { Mechanism } from '../src/core/types';

/** Triangles and meshes of every procedural model (built in code, no file to load). */
const BUDGET: Record<string, { triangles: number; meshes: number }> = {
  'spur-gear': { triangles: 94000, meshes: 36 },
  'bevel-gear': { triangles: 104000, meshes: 26 },
  'helical-bevel-gearbox': { triangles: 186000, meshes: 44 },
  'worm-gearbox': { triangles: 195000, meshes: 58 },
  'bolted-joint': { triangles: 25000, meshes: 10 },
  'keyed-hub': { triangles: 40000, meshes: 12 },
  'gear-shaft': { triangles: 60000, meshes: 24 },
  'bearing-unit': { triangles: 84000, meshes: 40 },
  'jaw-coupling': { triangles: 90000, meshes: 30 },
  'v-belt-drive': { triangles: 152000, meshes: 54 },
  'chain-drive': { triangles: 155000, meshes: 55 },
  'relief-valve': { triangles: 60000, meshes: 12 },
  'roots-blower': { triangles: 132000, meshes: 64 },
  'screw-jack': { triangles: 61000, meshes: 18 },
  'press-fit': { triangles: 52000, meshes: 10 },
};
/** Ceiling for any procedural model on a mid-range phone. */
const MAX = { triangles: 300000, meshes: 150 };

/** Size of the 3D files in public/models, bytes. */
const FILE_BUDGET: Record<string, number> = { 'superbike.glb': 3_400_000, 'superbike.pack': 5_400_000, 'superbike.flow': 900_000, 'fighter-jet.glb': 2_600_000, 'fighter-jet.pack': 4_000_000, 'jet-engine.pack': 1_500_000, 'formula-car.glb': 720_000, 'formula-car.pack': 1_400_000, 'formula-engine.glb': 5_400_000, 'formula-engine-outside.glb': 780_000, 'formula-engine.pack': 2_750_000, 'turbocharger.glb': 520_000 };

function measure(m: Mechanism): { triangles: number; meshes: number } {
  let triangles = 0;
  let meshes = 0;
  const materials = createMaterialKit();
  for (const p of m.parts)
    p.build({ materials }).traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const g = mesh.geometry as THREE.BufferGeometry;
      meshes++;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
  return { triangles, meshes };
}

const procedural = catalogue().filter((e): e is Mechanism => e.kind === 'mechanism' && !e.preload);

describe('performance budgets', () => {
  for (const m of procedural) {
    it(`${m.id} stays within its triangle and mesh budget`, () => {
      const budget = BUDGET[m.id];
      expect(budget, `add a budget for ${m.id} (measured: ${JSON.stringify(measure(m))})`).toBeDefined();
      expect(budget.triangles).toBeLessThanOrEqual(MAX.triangles);
      expect(budget.meshes).toBeLessThanOrEqual(MAX.meshes);
      const got = measure(m);
      expect(got.triangles, 'triangles').toBeLessThanOrEqual(budget.triangles);
      expect(got.meshes, 'meshes').toBeLessThanOrEqual(budget.meshes);
    });
  }

  it('3D files stay within their size budget', () => {
    const dir = resolve(__dirname, '../public/models');
    for (const [name, max] of Object.entries(FILE_BUDGET)) expect(statSync(join(dir, name)).size, name).toBeLessThanOrEqual(max);
  });
});
