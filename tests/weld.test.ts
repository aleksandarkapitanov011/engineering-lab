/** Storing each vertex once (weld) must not change a single triangle, and parts that bend must still bend. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { creased, weld } from '../src/three/geom';
import { frontBrakes, setHoseTravel } from '../src/mechanisms/superbike/brakes';
import { createMaterialKit } from '../src/three/materials';

/** Every corner of every triangle, in order, with all its attributes. */
function corners(g: THREE.BufferGeometry): number[] {
  const out: number[] = [];
  const n = g.index ? g.index.count : g.attributes.position.count;
  for (let i = 0; i < n; i++) {
    const v = g.index ? g.index.getX(i) : i;
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name];
      for (let c = 0; c < a.itemSize; c++) out.push(a.getComponent(v, c));
    }
  }
  return out;
}

describe('weld', () => {
  it('keeps every corner of every triangle bit for bit, with far fewer vertices', () => {
    for (const make of [() => new THREE.TorusKnotGeometry(20, 5, 90, 14), () => new THREE.CylinderGeometry(10, 10, 30, 40), () => new THREE.BoxGeometry(3, 4, 5)]) {
      const soup = creased(make(), 34);
      const before = corners(soup);
      const count = soup.attributes.position.count;
      const welded = weld(soup);
      expect(welded.index).not.toBeNull();
      expect(corners(welded)).toEqual(before);
      expect(welded.attributes.position.count).toBeLessThan(count * 0.75);
    }
  });

  it('keeps hard edges hard: a box still has its 24 vertices, not 8', () => {
    expect(weld(creased(new THREE.BoxGeometry(3, 4, 5), 34)).attributes.position.count).toBe(24);
  });

  it('keeps vertices apart that differ only in colour, and the material groups', () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0], 3));
    g.addGroup(0, 3, 0);
    g.addGroup(3, 3, 1);
    g.userData.smooth = true;
    const w = weld(g);
    expect(w.attributes.position.count).toBe(4);
    expect(w.groups).toEqual([
      { start: 0, count: 3, materialIndex: 0 },
      { start: 3, count: 3, materialIndex: 1 },
    ]);
    expect(w.userData.smooth).toBe(true);
  });

  it('leaves an indexed geometry as it is', () => {
    const g = new THREE.SphereGeometry(5, 12, 8);
    expect(weld(g)).toBe(g);
  });

  it('the front brake hoses give with the fork just as before welding, and come back to rest', () => {
    const build = (welded: boolean): THREE.Mesh => {
      const g = frontBrakes(createMaterialKit());
      const m = g.getObjectByName('brake-hoses') as THREE.Mesh;
      m.geometry = creased(m.geometry, 34);
      if (welded) m.geometry = weld(m.geometry);
      return m;
    };
    const [soup, welded] = [build(false), build(true)];
    expect(welded.geometry.index).not.toBeNull();
    const rest = corners(welded.geometry);
    for (const m of [soup, welded]) setHoseTravel(m, 40);
    expect(corners(welded.geometry)).toEqual(corners(soup.geometry));
    expect(corners(welded.geometry)).not.toEqual(rest);
    setHoseTravel(welded, 0);
    expect(corners(welded.geometry)).toEqual(rest);
  });
});
