/** The supercharger: the rotor profile, the volume per turn, and that nothing runs through anything else. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { lobeBlowerDisplacement, lobeProfile, lobeRootRadius, lobeTipRadius, polygonArea } from '../src/core/engineering';
import type { Mechanism } from '../src/core/types';
import { merge } from '../src/three/geom';
import { MechanismScene } from '../src/three/mechanismScene';
import { makeParts } from '../src/mechanisms/roots-blower/parts';
import { kinematics } from '../src/mechanisms/roots-blower/model';
import { A, ROTOR, X_DRIVE } from '../src/mechanisms/roots-blower/params';

describe('lobe rotors', () => {
  it('has the area of three epicycloid lobes less three hypocycloid valleys on the pitch circle', () => {
    // Closed form: πR² + n·πg²[(3 + 2g/R) − (3 − 2g/R)], g = R/(2n)
    const R = A / 2;
    const g = R / 6;
    const exact = Math.PI * R ** 2 + 3 * Math.PI * g ** 2 * ((4 * g) / R);
    expect(polygonArea(lobeProfile({ lobes: 3, centres: A }, 200))).toBeCloseTo(exact, 0);
    expect(lobeTipRadius(ROTOR)).toBeCloseTo(60, 9);
    expect(lobeRootRadius(ROTOR)).toBeCloseTo(30, 9);
    expect(lobeBlowerDisplacement({ lobes: 3, centres: A }, 60, 200)).toBeCloseTo((400 * (Math.PI * 3600 - exact)) / 1e6, 2);
  });

  it('keeps the gap between the two rotors at every angle', () => {
    const p = lobeProfile(ROTOR, 60);
    const at = (angle: number, x: number, s: number) => p.map(([u, v]) => [x + u * Math.cos(angle) - s * v * Math.sin(angle), u * Math.sin(angle) + s * v * Math.cos(angle)]);
    for (let deg = 0; deg < 120; deg += 7) {
      const a = at((-deg * Math.PI) / 180, X_DRIVE, 1);
      const b = at((deg * Math.PI) / 180, -X_DRIVE, 1);
      let gap = Infinity;
      for (const [x, y] of a) for (const [u, v] of b) gap = Math.min(gap, Math.hypot(x - u, y - v));
      expect(gap, `${deg}°`).toBeGreaterThan(0.17);
      expect(gap, `${deg}°`).toBeLessThan(0.5);
    }
  });
});

describe('supercharger parts', () => {
  const mech = { kinematics, parts: makeParts(), section: { normal: [0, 0, -1], constant: 0 } } as unknown as Mechanism;
  const scene = new MechanismScene(mech);
  /** Each part as one surface in its own frame, with its search tree (made once: the poses only move the parts). */
  const solids = new Map(
    [...scene.parts].map(([id, p]) => {
      scene.root.updateMatrixWorld(true);
      const back = p.content.matrixWorld.clone().invert();
      const geo = merge(p.meshes.map((m) => {
        const g = m.geometry.clone().applyMatrix4(back.clone().multiply(m.matrixWorld));
        for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
        g.clearGroups();
        return g;
      }));
      geo.boundsTree = new MeshBVH(geo);
      return [id, geo] as const;
    }),
  );
  const MIN = 0.02;
  /** Whether the surfaces of two parts come closer than `limit` mm (the balls turn within the box of their rings). */
  const closer = (a: string, b: string, limit = MIN): boolean => {
    const at = (id: string): THREE.Matrix4 => scene.parts.get(id)!.content.matrixWorld;
    const toA = at(a).clone().invert().multiply(at(b));
    // (`limit` only prunes the search: what it finds may still lie further away.)
    const hit = (solids.get(a)!.boundsTree as MeshBVH).closestPointToGeometry(solids.get(b)!, toA, undefined, undefined, 0, limit);
    return !!hit && hit.distance < limit;
  };
  const pose = (deg: number): void => {
    scene.inputAngle = (deg * Math.PI) / 180;
    scene.update(0);
    scene.root.updateMatrixWorld(true);
  };
  /** Pairs that touch on purpose: seats, bores, flanges, gear flanks, pins, threads. */
  const touches = new Set(
    `casing-rearPlate casing-frontPlate frontPlate-gearCover casing-adapter adapter-scoop scoop-throttles gearCover-boltsFront rearPlate-boltsRear casing-boltsFoot
    gearDrive-gearDriven inputShaft-gearDrive inputShaft-pulley inputShaft-sealSnout snout-sealSnout gearCover-snout
    inputShaft-bearingSnout1 inputShaft-bearingSnout2 snout-bearingSnout1 snout-bearingSnout2
    ${['Drive', 'Driven'].map((s) => `rotor${s}-gear${s} rotor${s}-bearingFront${s} rotor${s}-bearingRear${s} rotor${s}-sealFront${s} rotor${s}-sealRear${s} gear${s}-bearingFront${s} frontPlate-bearingFront${s} rearPlate-bearingRear${s} frontPlate-sealFront${s} rearPlate-sealRear${s}`).join(' ')}`.split(/\s+/),
  );

  /** Pairs whose boxes come close enough to touch (the distance of the boxes is never more than that of the surfaces). */
  const near = (): [string, string][] => {
    const boxes = [...scene.parts].map(([id, p]) => [id, new THREE.Box3().setFromObject(p.wrapper, true).expandByScalar(MIN)] as const);
    return boxes.flatMap(([a, x], i) => boxes.slice(i + 1).filter(([, y]) => x.intersectsBox(y)).map(([b]) => [a, b] as [string, string]));
  };
  const moves = (id: string): boolean => !!scene.parts.get(id)!.def.body;

  it.each([0, 17, 41, 60, 88])('nothing touches that should not, at %i°', (deg) => {
    pose(deg);
    const bad: string[] = [];
    for (const [a, b] of near()) {
      if (touches.has(`${a}-${b}`) || touches.has(`${b}-${a}`)) continue;
      if (deg && !moves(a) && !moves(b)) continue; // (two standing parts: measured at 0°)
      if (closer(a, b)) bad.push(`${a} – ${b}`);
    }
    expect(bad).toEqual([]);
  });

  it('sees a touch where there is one', () => {
    pose(0);
    expect(closer('gearCover', 'frontPlate')).toBe(true); // (flange on flange)
    expect(closer('rotorDrive', 'rotorDriven', 0.5)).toBe(true); // (0.2 mm apart)
    expect(closer('rotorDrive', 'rotorDriven', 0.05)).toBe(false);
    expect(closer('rotorDrive', 'rearPlate')).toBe(false);
    // Pushed 1 mm along its axis the rotor runs into the end plate, 0.3 mm away.
    const p = scene.parts.get('rotorDrive')!.content;
    p.matrixWorld.multiply(new THREE.Matrix4().makeTranslation(0, 0, 1));
    expect(closer('rotorDrive', 'rearPlate')).toBe(true);
    pose(0);
  });

  it('sends the air down the outside: seen from the pulley the drive rotor turns clockwise', () => {
    pose(0);
    const lobe = scene.parts.get('pulley')!.content;
    const before = new THREE.Vector3(10, 0, 0).applyMatrix4(lobe.matrixWorld);
    pose(10);
    const after = new THREE.Vector3(10, 0, 0).applyMatrix4(lobe.matrixWorld);
    const o = new THREE.Vector3(X_DRIVE, 0, 0);
    expect(before.sub(o).cross(after.sub(o)).z).toBeLessThan(0);
  });

  it('stays light', () => {
    let tris = 0;
    let n = 0;
    scene.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      n++;
      tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
    });
    if (process.env.SIZES) for (const [id, p] of scene.parts) console.log(id, p.meshes.map((m) => (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3).join('+'), JSON.stringify(new THREE.Box3().setFromObject(p.wrapper, true)));
    expect(n).toBeLessThanOrEqual(56);
    expect(tris).toBeLessThan(120000);
  });
});
