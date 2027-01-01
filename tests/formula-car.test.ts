/** The formula car: wheels, bodywork round them, numbers, and what the user reads. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { createMaterialKit } from '../src/three/materials';
import { readBay } from '../src/mechanisms/formula-car/engineBay';
import { CREDIT } from '../src/mechanisms/formula-car/glb';
import { AXLES, CLEARANCE, HEIGHT, RIM, R_TYRE, S, WHEELBASE, WHEELS, WIDTH, X_NOSE, X_TAIL, type Axle } from '../src/mechanisms/formula-car/params';
import { SKIN, WHEEL_PARTS, WINGS } from '../src/mechanisms/formula-car/parts';
import { G, MASS, MU, V_WEIGHT, WEIGHT, corner, downforce, kmh, wheelRpm } from '../src/mechanisms/formula-car/physics';
import { R_DRUM, brakeDrum, tyreLine, wheel } from '../src/mechanisms/formula-car/wheels';

/** Nodes of the bodywork's file that the parts ask for. */
const used = vi.hoisted(() => new Set<string>());
vi.mock('../src/mechanisms/formula-car/glb', async (original) => {
  const { Group } = await import('three');
  return {
    ...(await original<typeof import('../src/mechanisms/formula-car/glb')>()),
    bodywork: (nodes: string[]) => {
      nodes.forEach((n) => used.add(n));
      return new Group();
    },
  };
});

const car = getMechanism('formula-car')!;
const ctx = { materials: createMaterialKit() };
const ends = (o: THREE.Object3D): THREE.Box3 => {
  const box = new THREE.Box3().setFromObject(o, true);
  return new THREE.Box3(box.min.divideScalar(S), box.max.divideScalar(S));
};

/** Triangles of the bodywork by node, corners in mm. */
const body = new Map<string, THREE.Vector3[]>();
beforeAll(async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.readBinary(new Uint8Array(readFileSync(resolve(__dirname, '../public/models/formula-car.glb'))));
  for (const top of doc.getRoot().listScenes()[0].listChildren()) {
    const out: THREE.Vector3[] = [];
    top.traverse((n) => {
      const m = new THREE.Matrix4().fromArray(n.getWorldMatrix());
      for (const p of n.getMesh()?.listPrimitives() ?? []) {
        const at = p.getAttribute('POSITION')!;
        for (const i of p.getIndices()!.getArray()!) out.push(new THREE.Vector3(...(at.getElement(i, [0, 0, 0]) as [number, number, number])).applyMatrix4(m));
      }
    });
    body.set(top.getName(), out);
  }
  const outside = readFileSync(resolve(__dirname, '../public/models/formula-engine-outside.glb'));
  await readBay(outside.buffer.slice(outside.byteOffset, outside.byteOffset + outside.length) as ArrayBuffer);
});

/** All triangles of an object in the car's millimetres. */
function surface(o: THREE.Object3D): MeshBVH {
  o.updateMatrixWorld(true);
  const pos: number[] = [];
  const v = new THREE.Vector3();
  o.traverse((q) => {
    const m = q as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) pos.push(...v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld).divideScalar(S).toArray());
  });
  return new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
}
/** Smallest distance (mm) from the corners of `a` to the surface of `b`. */
function gap(a: MeshBVH, b: MeshBVH): number {
  const at = a.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  let min = Infinity;
  for (let i = 0; i < at.count; i++) min = Math.min(min, b.closestPointToPoint(v.fromBufferAttribute(at, i), undefined, 0, min)?.distance ?? Infinity);
  return min;
}

describe('formula car', () => {
  it('stands on four equal wheels of the published size, as wide as the rules allow', () => {
    for (const axle of ['front', 'rear'] as Axle[]) {
      const box = ends(wheel(axle, 'R', ctx));
      expect(box.max.y).toBeCloseTo(R_TYRE, 0);
      expect(box.max.z - box.min.z).toBeCloseTo(WHEELS[axle].width, 0);
      // The tyre stays between the edges of the rim's lips where it sits, and bulges no further than they do.
      expect(Math.max(...tyreLine(axle).map(([, z]) => z))).toBeLessThan(WHEELS[axle].width / 2);
    }
    expect(2 * RIM.seat).toBeCloseTo(462.6);
    expect(WIDTH).toBeLessThanOrEqual(1900);
    expect(WHEELBASE).toBeLessThanOrEqual(3400);
  });

  it('seats the cover ring in the rim: its inner wall is where the ring ends', () => {
    const g = wheel('front', 'L', ctx);
    g.updateMatrixWorld(true);
    const [rim, ring] = ['rim:magnesium', 'cover:carbon'].map((n) => g.getObjectByName(n) as THREE.Mesh);
    const r = ends(ring).max.x;
    const z = ends(ring).max.z;
    // From inside the ring outwards: the first thing met is the wall of the rim, not a gap.
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 200 * S, (z - 1) * S), new THREE.Vector3(0, 1, 0));
    expect(ray.intersectObject(rim)[0].point.y / S).toBeLessThanOrEqual(r);
  });

  it('turns the right wheel round to face outwards, and rolls all four forwards together', () => {
    const face = (side: 'R' | 'L'): number => {
      const g = wheel('front', side, ctx);
      g.updateMatrixWorld(true);
      const nut = new THREE.Box3().setFromObject(g.getObjectByName('nut:nut')!, true);
      return (nut.min.z + nut.max.z) / 2;
    };
    // In the body's frame z points to the left of the car.
    expect(face('L')).toBeGreaterThan(0);
    expect(face('R')).toBeCloseTo(-face('L'));
    for (const b of car.kinematics.bodies) {
      if (/Wheel/.test(b.id)) expect(b.axis).toEqual([0, 0, -1]);
      // The drive shafts lie nearly across the car and turn the same way.
      else expect(new THREE.Vector3(...b.axis).normalize().z).toBeLessThan(-0.95);
    }
    expect(car.kinematics.links.every((l) => l.kind === 'coupling')).toBe(true);
    expect(kmh(wheelRpm(200))).toBeCloseTo(200);
  });

  it('keeps the bodywork out of the wheels, whichever way they are turned', () => {
    const p = new THREE.Vector3();
    for (const axle of ['front', 'rear'] as Axle[]) {
      const { x, z } = AXLES[axle];
      const inner = z - WHEELS[axle].width / 2;
      const outer = z + WHEELS[axle].width / 2;
      let checked = 0;
      let beside = 0;
      for (const [id, corners] of body)
        for (let i = 0; i < corners.length; i += 3)
          for (let k = 0; k < 10; k++) {
            // Ten points of every triangle: corners, middles of the edges, points inside.
            const [a, b] = [[1, 0], [0, 1], [0, 0], [0.5, 0.5], [0.5, 0], [0, 0.5], [0.33, 0.33], [0.6, 0.2], [0.2, 0.6], [0.2, 0.2]][k];
            p.set(0, 0, 0).addScaledVector(corners[i], a).addScaledVector(corners[i + 1], b).addScaledVector(corners[i + 2], 1 - a - b);
            const r = Math.hypot(p.x - x, p.y - R_TYRE);
            if (r < R_TYRE && Math.abs(p.z) > inner - 40 && Math.abs(p.z) <= inner) beside++;
            if (Math.abs(p.z) < inner || Math.abs(p.z) > outer || r > R_TYRE) continue;
            checked++;
            // Inside the rim the ducts may reach towards the drum; never the barrel, the tyre or the spokes.
            expect(r, `${id} in the ${axle} wheel at ${p.toArray().map(Math.round)}`).toBeLessThan(RIM.seat - 3.5);
            expect(Math.abs(p.z), id).toBeLessThan(outer - 185);
          }
      // The bodywork does come close; only the front ducts reach into the wheel.
      expect(beside).toBeGreaterThan(100);
      if (axle === 'front') expect(checked).toBeGreaterThan(0);
    }
  });

  it('keeps the brake drums clear of the turning wheels on all sides', () => {
    for (const axle of ['front', 'rear'] as Axle[]) {
      expect(R_DRUM).toBeLessThan(RIM.seat - 3.5 - 10);
      const turning = wheel(axle, 'R', ctx);
      turning.position.set(AXLES[axle].x * S, R_TYRE * S, AXLES[axle].z * S);
      turning.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1));
      const drum = surface(brakeDrum(axle, 'R', ctx));
      const rim = surface(turning);
      // Both are bodies of revolution: the nearest place is at a corner of one of the two.
      expect(Math.min(gap(drum, rim), gap(rim, drum)), axle).toBeGreaterThan(5);
    }
  });

  it('gives the size of the car as the model has it', () => {
    const all = new THREE.Box3().setFromPoints([...body.values()].flat());
    expect(Math.abs(all.min.x - X_TAIL)).toBeLessThan(1.5);
    expect(Math.abs(all.max.x - X_NOSE)).toBeLessThan(1.5);
    expect(Math.abs(all.max.y - HEIGHT)).toBeLessThan(1.5);
    expect(Math.abs(new THREE.Box3().setFromPoints(body.get('plank')!).min.y - CLEARANCE)).toBeLessThan(1.5);
  });

  it('balances grip against the force a corner needs', () => {
    expect(downforce(200) / downforce(100)).toBeCloseTo(4);
    expect(downforce(V_WEIGHT)).toBeCloseTo(WEIGHT);
    for (const [r, wings] of [[50, true], [100, true], [100, false]] as const) {
      const v = corner(r, wings);
      expect((MASS * (v / 3.6) ** 2) / r).toBeCloseTo(MU * (MASS * G + (wings ? downforce(v) : 0)), 3);
    }
    expect(corner(100)).toBeGreaterThan(corner(100, false) * 1.2);
    expect(corner(1000)).toBe(Infinity);
  });

  it('has the parts its buttons take off, the same on both sides, each explained in both languages', () => {
    const ids = car.parts.map((p) => p.id);
    const taken = [...SKIN, ...WINGS, ...WHEEL_PARTS];
    expect(new Set(taken).size).toBe(taken.length);
    for (const id of taken) expect(ids).toContain(id);
    for (const id of ids) if (/[a-z]R$/.test(id)) expect(ids).toContain(id.replace(/R$/, 'L'));
    for (const lang of ['bg', 'en'] as const) {
      expect(new Set(car.parts.map((p) => p.meta.name[lang])).size).toBe(ids.length);
      for (const p of car.parts) expect(p.meta.func?.[lang]?.length ?? 0, p.id).toBeGreaterThan(40);
    }
    // Every part of the model's file is used.
    for (const p of car.parts) p.build(ctx);
    expect([...body.keys()].filter((node) => !used.has(node))).toEqual([]);
    expect([...used].filter((node) => !body.has(node))).toEqual([]);
  });

  it('is put together from the survival cell out: every other part has its step', () => {
    const steps = car.assembly.steps.map((s) => s.partId);
    expect(steps.sort()).toEqual(car.parts.filter((p) => !p.fixed).map((p) => p.id).sort());
  });

  it('names its author under the licences, and no championship, team or maker in what the user reads', () => {
    const { credit, ...shown } = car;
    expect(credit!.text.en).toContain(CREDIT.author);
    expect(credit!.href).toBe(CREDIT.source);
    expect(readFileSync(resolve(__dirname, '../public/models/CREDITS.txt'), 'utf8')).toContain(CREDIT.source);
    const words = JSON.stringify([shown.title, shown.subtitle, shown.loadingTips, shown.parts.map((p) => p.meta), shown.assembly, shown.quiz, shown.theory, shown.drawings.map((d) => [d.title, d.render(), d.notes])]);
    expect(words).not.toMatch(/formula (1|one)|формула|\bf1\b|\bfia\b|ferrari|mercedes|mclaren|red bull|pirelli/i);
  });
});
