/** Nothing in the formula car's engine runs through anything else, and the engine fits into the finished car. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { clashes, engine, type Engine } from '../scripts/check-engine.mjs';
import { formulaCar } from '../src/mechanisms/formula-car';
import { ENGINE_AT } from '../src/mechanisms/formula-car/engineBay';
import { S as CAR_S } from '../src/mechanisms/formula-car/params';
import { readEngine, shape, shapeNames } from '../src/mechanisms/formula-engine/glb';
import { S } from '../src/mechanisms/formula-engine/params';
import { readPack } from '../src/three/partsPack';

const bytes = (file: string): ArrayBuffer => {
  const b = readFileSync(file);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
};

describe('the engine as solids', () => {
  let e: Engine;
  beforeAll(async () => {
    e = await engine((f) => import(/* @vite-ignore */ `..${f}`));
  }, 60000);

  // One cylinder of each bank; the others are copies of them. node scripts/check-engine.mjs cycle 10 goes through all.
  it.each([0, 90, 180, 250, 340, 360, 380, 470, 560, 650])('leaves every moving part free at %i° of the crank', (deg) => {
    const pair = e.P.CYLINDERS.filter((c) => c.n === 1 || c.n === 4);
    expect(clashes(e, THREE, (deg * Math.PI) / 180, pair).map((c) => `${c.pair}: ${c.v.toFixed(0)} mm³ at ${c.at}`)).toEqual([]);
  }, 60000);
});

describe('the engine in the car', () => {
  type Piece = { name: string; tree: MeshBVH; box: THREE.Box3 };
  /** Triangles of a mesh, mm in the car's frame. */
  const piece = (name: string, geometry: THREE.BufferGeometry, m: THREE.Matrix4): Piece => {
    const g = new THREE.BufferGeometry().setAttribute('position', (geometry.index ? geometry.toNonIndexed() : geometry).attributes.position.clone()).applyMatrix4(m);
    g.computeBoundingBox();
    return { name, tree: new MeshBVH(g), box: g.boundingBox! };
  };

  it('touches none of the other parts', async () => {
    await readEngine(bytes('public/models/formula-engine.glb'));
    const pack = await readPack(bytes('public/models/formula-car.pack'));
    const car: Piece[] = [];
    for (const [id, o] of pack) {
      if (id === 'engine') continue;
      const def = formulaCar.parts.find((p) => p.id === id)!;
      const body = formulaCar.kinematics.bodies.find((b) => b.id === def.body);
      const place = new THREE.Group();
      if (body) {
        place.position.set(...body.origin);
        place.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis).normalize());
      }
      place.add(o);
      place.updateMatrixWorld(true);
      place.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (mesh.isMesh) car.push(piece(id, mesh.geometry, new THREE.Matrix4().makeScale(1 / CAR_S, 1 / CAR_S, 1 / CAR_S).multiply(mesh.matrixWorld)));
      });
    }
    const here = new THREE.Matrix4().makeTranslation(...ENGINE_AT).multiply(new THREE.Matrix4().makeScale(1 / S, 1 / S, 1 / S));
    // (Pieces that stand in several places are inside the block and the heads.)
    const inside = /^(conrod|rodShells|rodBolts|piston|rings|wristPin|clips|valves|springs|followers)/;
    const hits: string[] = [];
    for (const name of shapeNames().filter((n) => !inside.test(n))) {
      const own = piece(name, shape(name), here);
      for (const other of car) {
        if (!other.box.intersectsBox(own.box)) continue;
        let n = 0;
        other.tree.bvhcast(own.tree, new THREE.Matrix4(), { intersectsTriangles: (a, b) => (a.intersectsTriangle(b) && n++, false) });
        if (n) hits.push(`${name} × ${other.name}`);
      }
    }
    expect(hits).toEqual([]);
  }, 60000);
});
