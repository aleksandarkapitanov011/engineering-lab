import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { STEER_AT, STEER_DIR } from '../src/mechanisms/superbike/fork';
import { bend, harness, setHarness } from '../src/mechanisms/superbike/harness';
import { ABS_R_AT, BRANCHES, LEADS, LOOMS, SINGLES } from '../src/mechanisms/superbike/harnessRoutes';
import { STEER_LOCK_DEG } from '../src/mechanisms/superbike/params';
import { PIVOT } from '../src/mechanisms/superbike/swingarm';
import { createMaterialKit } from '../src/three/materials';

const LOCK = THREE.MathUtils.degToRad(STEER_LOCK_DEG);
const at = (p: readonly number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
const lengthOf = (pts: THREE.Vector3[]): number => pts.slice(1).reduce((s, p, i) => s + p.distanceTo(pts[i]), 0);

describe('superbike wiring', () => {
  it('has every cable join its loom where it says', () => {
    const joins = [...Object.values(BRANCHES).map((b) => ({ loom: b.loom, at: b.at, end: b.points[b.points.length - 1] })), { loom: 'rear' as const, at: ABS_R_AT, end: LEADS.absR[LEADS.absR.length - 1] }];
    for (const j of joins) {
      const loom = new THREE.CatmullRomCurve3(LOOMS[j.loom].map(at), false, 'centripetal');
      expect(loom.getPointAt(j.at).distanceTo(at(j.end))).toBeLessThan(6);
    }
  });

  it('starts and ends the looms and the single cables at their boxes', () => {
    // Fuse box (side at z 28), engine computer (ends at x 838 and 938), nose box (back at x 1304).
    expect(LOOMS.rear[0][2]).toBeCloseTo(28, 0);
    expect(LOOMS.rear[LOOMS.rear.length - 1][0]).toBeCloseTo(838, 0);
    expect(LOOMS.front[0][0]).toBeCloseTo(938, 0);
    expect(LOOMS.front[LOOMS.front.length - 1][0]).toBeCloseTo(1304, 0);
    // The regulator's front edge to the front of the battery.
    expect(SINGLES.charge[0][0]).toBeCloseTo(942, 0);
    expect(SINGLES.charge[SINGLES.charge.length - 1][0]).toBeCloseTo(444, 0);
  });

  it('moves the end of each lead with its part and leaves the fixed end alone', () => {
    const pose = { steer: LOCK, travel: 40, arm: -0.07 };
    for (const [id, pts] of Object.entries(LEADS)) {
      const share = (p: readonly number[]): number[] => (id === 'absR' ? [0, 0, p[3]] : [p[3], p[4], 0]);
      const last = pts[pts.length - 1];
      expect(bend(at(last), share(last), pose).distanceTo(at(last))).toBeLessThan(0.01);
      const moved = bend(at(pts[0]), share(pts[0]), pose);
      // A rigid turn keeps the distance to its axis; the ride of the fork is along that axis.
      if (id === 'absR') expect(Math.hypot(moved.x - PIVOT.x, moved.y - PIVOT.y)).toBeCloseTo(Math.hypot(pts[0][0] - PIVOT.x, pts[0][1] - PIVOT.y), 6);
      else {
        const off = (p: THREE.Vector3): number => p.clone().sub(STEER_AT).cross(STEER_DIR).length();
        expect(off(moved)).toBeCloseTo(off(at(pts[0])), 6);
        const ride = moved.clone().sub(at(pts[0])).dot(STEER_DIR);
        expect(ride).toBeCloseTo(id === 'absF' ? 40 : 0, 6);
      }
    }
  });

  it('keeps the leads near their own length at full lock, at full travel and with the swingarm up', () => {
    for (const [id, pts] of Object.entries(LEADS)) {
      const rest = lengthOf(pts.map(at));
      for (const pose of id === 'absR' ? [{ steer: 0, travel: 0, arm: -0.074 }, { steer: 0, travel: 0, arm: 0.038 }] : [{ steer: LOCK, travel: 0, arm: 0 }, { steer: -LOCK, travel: 0, arm: 0 }, { steer: 0, travel: id === 'absF' ? 48 : 0, arm: 0 }]) {
        const now = lengthOf(pts.map((p) => bend(at(p), id === 'absR' ? [0, 0, p[3]] : [p[3], p[4], 0], pose)));
        expect(Math.abs(now / rest - 1)).toBeLessThan(0.14);
      }
    }
  });

  it('bends only its leads, and comes back exactly', () => {
    const part = harness(createMaterialKit());
    const meshes: THREE.Mesh[] = [];
    part.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
    const copy = (): Float32Array[] => meshes.map((m) => Float32Array.from(m.geometry.attributes.position.array));
    const rest = copy();
    setHarness(part, { steer: LOCK, travel: 20, arm: -0.05 });
    copy().forEach((a, i) => expect(a.some((v, k) => Math.abs(v - rest[i][k]) > 1)).toBe(!!meshes[i].userData.bends));
    setHarness(part, {});
    expect(copy()).toEqual(rest);
  });

  it('stays light enough for a phone', () => {
    let triangles = 0;
    let meshes = 0;
    harness(createMaterialKit()).traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      meshes++;
      triangles += m.geometry.attributes.position.count / 3;
    });
    expect(meshes).toBeLessThanOrEqual(16);
    expect(triangles).toBeLessThan(55000);
  });
});
