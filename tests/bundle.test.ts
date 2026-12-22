/** Joining a part's still pieces (bundle) must keep every triangle, and never touch what moves or differs. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bundle, lookOf } from '../src/three/bundle';
import { FINISHES, withFinish } from '../src/three/finish';
import { weld } from '../src/three/geom';
import { createMaterialKit } from '../src/three/materials';
import { radiatorPack } from '../src/mechanisms/superbike/radiator';
import { undertailExhaust } from '../src/mechanisms/superbike/silencer';
import { rearShock, setShockTravel, SHOCK_STROKE } from '../src/mechanisms/superbike/shock';
import { poseLinkage, shockLinkage } from '../src/mechanisms/superbike/linkage';

const metal = (color = '#888888', o: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, metalness: 1, ...o });
function piece(name: string, mat: THREE.Material, x = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3).translate(x, 0, 0), mat);
  m.name = name;
  return m;
}
/** Corners of all triangles in the root's frame, sorted: the same set whatever mesh they are in. */
function triangles(root: THREE.Object3D): string[] {
  root.updateMatrixWorld(true);
  const out: string[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const { index } = m.geometry;
    for (let i = 0; i < index!.count; i += 3)
      out.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position, index!.getX(i + k)).applyMatrix4(m.matrixWorld).toArray().join()).join(';'));
  });
  return out.sort();
}

describe('bundle', () => {
  it('joins labelled pieces that look the same and keeps every triangle where it was', () => {
    const g = new THREE.Group();
    g.scale.setScalar(0.15);
    g.add(piece('pack:bolt', metal(), 0), piece('pack:nut', metal(), 5), piece('pack:clip', metal(), 9), piece('pack:red', metal('#ff0000'), 12));
    const before = triangles(g);
    expect(bundle(g)).toBe(2);
    expect(g.children).toHaveLength(2);
    expect(triangles(g)).toEqual(before);
  });

  it('leaves alone what code finds later: plain names, no name, solo, things with children or tags', () => {
    const g = new THREE.Group();
    const solo = piece('a:solo', metal());
    solo.userData.solo = true;
    const parent = piece('a:parent', metal());
    parent.add(new THREE.Object3D());
    g.add(piece('valve1', metal()), piece('valve2', metal()), piece('', metal()), piece('', metal()), solo, parent, piece('a:one', metal()));
    expect(bundle(g)).toBe(0);
    expect(g.children).toHaveLength(7);
  });

  it('never joins across groups (each may move) or across different frames', () => {
    const g = new THREE.Group();
    const lever = new THREE.Group();
    lever.add(piece('lever:pin', metal()));
    const shifted = piece('a:shifted', metal());
    shifted.position.x = 4;
    g.add(lever, piece('a:pin', metal()), shifted);
    expect(bundle(g)).toBe(0);
  });

  it('tells materials apart by anything that shows: colour, roughness, texture, glow, finish, see-through', () => {
    const texture = new THREE.Texture();
    const looks = [
      metal(),
      metal('#888889'),
      metal('#888888', { roughness: 0.3 }),
      metal('#888888', { map: texture }),
      metal('#888888', { map: new THREE.Texture() }),
      metal('#888888', { emissive: '#ff0000' }),
      withFinish(metal(), FINISHES.ground),
      withFinish(metal(), FINISHES.cast),
      withFinish(metal(), FINISHES.cast, 2),
    ];
    const seen = new Map<object, number>();
    expect(new Set(looks.map((m) => lookOf(m, seen))).size).toBe(looks.length);
    expect(lookOf(metal('#888888', { map: texture }), seen)).toBe(lookOf(looks[3], seen));
    expect(lookOf(withFinish(metal(), FINISHES.cast), seen)).toBe(lookOf(looks[7], seen));
    // A shader nobody described cannot be compared: never joined.
    const own = metal();
    own.onBeforeCompile = () => undefined;
    expect(lookOf(own)).toBeNull();
    const g = new THREE.Group();
    g.add(piece('g:a', metal('#ffffff', { transparent: true })), piece('g:b', metal('#ffffff', { transparent: true })));
    expect(bundle(g)).toBe(0);
  });

  /** A part of the bike as the scene prepares it, with or without joining. */
  const prepared = (build: () => THREE.Object3D, joined: boolean): { obj: THREE.Object3D; saved: number } => {
    const obj = build();
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry = weld((o as THREE.Mesh).geometry);
    });
    return { obj, saved: joined ? bundle(obj) : 0 };
  };

  it('the shock and its linkage move exactly as before', () => {
    const cases: [() => THREE.Object3D, (o: THREE.Object3D) => void][] = [
      [() => rearShock(createMaterialKit()), (o) => setShockTravel(o, SHOCK_STROKE)],
      [() => shockLinkage(createMaterialKit()), (o) => poseLinkage(o, 0.1, 20)],
    ];
    for (const [build, move] of cases) {
      const a = prepared(build, false);
      const b = prepared(build, true);
      expect(b.saved).toBeGreaterThan(0);
      const rest = triangles(b.obj);
      expect(rest).toEqual(triangles(a.obj));
      move(a.obj);
      move(b.obj);
      expect(triangles(b.obj)).toEqual(triangles(a.obj));
      expect(triangles(b.obj)).not.toEqual(rest);
    }
  });

  it('the radiators and the exhaust stay a handful of draw calls, with every triangle', () => {
    // Measured 10 and 11 (from 64 and 35): a new material per piece would bring the draw calls back.
    for (const [build, most] of [
      [() => radiatorPack(createMaterialKit()), 12],
      [() => undertailExhaust(createMaterialKit()), 13],
    ] as [() => THREE.Object3D, number][]) {
      const a = prepared(build, false);
      const b = prepared(build, true);
      let meshes = 0;
      b.obj.traverse((o) => (meshes += (o as THREE.Mesh).isMesh ? 1 : 0));
      expect(meshes).toBeLessThanOrEqual(most);
      const [was, is] = [triangles(a.obj), triangles(b.obj)];
      expect(is.length).toBe(was.length);
      expect(is.every((t, k) => t === was[k])).toBe(true);
    }
  });
});
