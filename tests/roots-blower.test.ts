/** The supercharger: the rotor profile, the volume per turn, that nothing runs through anything else, its working point on the engine, and the data of its tabs. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { blowerFlowM3Min, blowerPowerKw, boostBalance, isentropicOutletK, lobeBlowerDisplacement, lobeOutletK, lobeProfile, lobeRootRadius, lobeTipRadius, polygonArea } from '../src/core/engineering';
import type { Mechanism } from '../src/core/types';
import { merge } from '../src/three/geom';
import { MechanismScene } from '../src/three/mechanismScene';
import { checkLesson } from '../src/core/education';
import { checkMechanism } from '../src/core/quality';
import { createMaterialKit } from '../src/three/materials';
import { GDT_NOTES } from '../src/ui/gdt';
import { rootsBlower } from '../src/mechanisms/roots-blower';
import * as P from '../src/mechanisms/roots-blower/params';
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
    inputShaft-bearingSnout1 inputShaft-bearingSnout2 inputShaft-spacer spacer-bearingSnout1 spacer-bearingSnout2 snout-bearingSnout1 snout-bearingSnout2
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

describe('supercharger on its engine', () => {
  it('settles where the engine takes what it delivers', () => {
    // 60/36 pulleys at 5000 min⁻¹; swept 1.86 l · 8333 min⁻¹ = 15.5 m³/min.
    expect(P.B0.n).toBeCloseTo(8333.3, 1);
    expect(P.B0.beltV).toBeCloseTo(40, 6); // 36 teeth · 8 mm · 8333.3 / 60 000
    expect(P.B0.sweptM3Min).toBeCloseTo(15.5, 1);
    const at = boostBalance(P.airInput(P.DEFAULT_CONFIG), P.B0.pressureRatio);
    expect(at.supply).toBeCloseTo(at.demand, 3);
    expect(P.B0.boostBar).toBeCloseTo(0.569, 3);
    // An engine that takes everything leaves no pressure.
    expect(P.analyse({ ...P.DEFAULT_CONFIG, litres: 12 }).boostBar).toBe(0);
  });

  it('gives the hand-worked power, heat and forces', () => {
    expect(blowerPowerKw(1.2, 9000, 0.5)).toBeCloseTo(9, 9); // 180 l/s against 50 kPa
    expect(blowerFlowM3Min(1.2, 9000, 1000)).toBeCloseTo(9.6, 9);
    expect(lobeOutletK(293, 1.8, 0.85)).toBeCloseTo(371.8, 1);
    expect(isentropicOutletK(293, 1.8)).toBeCloseTo(346.6, 1);
    // The energy balance: the work on the air is the heat it carries away.
    expect(P.B0.airKgS * 1.0045 * (P.B0.outletK - P.INLET.K)).toBeCloseTo(P.B0.gasKw, 1);
    expect(P.B0.shaftKw * P.ETA_MECH).toBeCloseTo(P.B0.gasKw, 9);
    // The loads of a shaft on two bearings add up to what pushes it.
    expect(P.B0.load.snoutB - P.B0.load.snoutA).toBeCloseTo(P.B0.Fbelt, 9);
    expect(P.B0.load.front + P.B0.load.rear).toBeCloseTo(P.B0.Fp + P.B0.Ft, -1);
  });

  it('shuts every pocket on its way from one window to the other', () => {
    expect((2 * P.CLOSED_HALF * 180) / Math.PI).toBeCloseTo(21.6, 0);
    expect(6 * P.POCKET_L).toBeCloseTo(P.DISPLACEMENT, 12);
    for (const drive of [true, false]) {
      const seen = Array.from({ length: 360 }, (_, i) => P.pocketState(P.pocketPhase(drive, 0, (i * Math.PI) / 180)));
      const first = seen.findIndex((s, i) => s === 'closed' && seen[(i + 359) % 360] !== 'closed');
      expect(seen[(first + 359) % 360]).toBe('inlet');
      expect(seen[(first + 25) % 360]).toBe('outlet');
    }
  });
});

describe('supercharger in the app', () => {
  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(rootsBlower, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(rootsBlower.lesson!)).toEqual([]);
    expect(rootsBlower.quiz).toBe(rootsBlower.lesson!.quiz);
  });

  it('lets every part but the casing and its finished rear end be fitted', () => {
    expect(rootsBlower.parts.filter((p) => p.fixed).map((p) => p.id).sort()).toEqual(['bearingRearDrive', 'bearingRearDriven', 'boltsRear', 'casing', 'rearPlate', 'sealRearDrive', 'sealRearDriven']);
  });

  it('draws every sheet and explains every note on it', () => {
    for (const d of rootsBlower.drawings) {
      const out = d.render();
      expect(out).not.toMatch(/NaN|undefined|Infinity/);
      const missing = [...new Set([...out.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]))].filter((k) => !d.notes[k] && !GDT_NOTES[k] && k !== 'part3d');
      expect(missing).toEqual([]);
      // Every explanation can be reached from the sheet.
      expect(Object.keys(d.notes).filter((k) => !out.includes(`data-note="${k}"`))).toEqual([]);
    }
  });

  it('warns in the lab where the supercharger reaches its limits', () => {
    const lab = rootsBlower.lab!;
    const levels = (v: Partial<P.Config>) => lab.evaluate({ ...P.DEFAULT_CONFIG, ...v }).warnings.map((w) => w.level);
    expect(levels({})).toEqual(['ok']);
    expect(levels({ pulleyZ: 32, engineRpm: 6000 })).toContain('error');
    expect(levels({ litres: 6.5, pulleyZ: 44 })).toContain('warn');
    for (const p of lab.presets) expect(lab.evaluate(p.values).values.every((x) => !/NaN|Infinity/.test(x.value))).toBe(true);
    // A smaller pulley is really drawn smaller.
    const size = (z: number): number => {
      let r = 0;
      makeParts(z).find((q) => q.id === 'pulley')!.build({ materials: createMaterialKit() }).traverse((o) => {
        const at = (o as THREE.Mesh).geometry?.getAttribute('position');
        for (let i = 0; i < (at?.count ?? 0); i++) r = Math.max(r, Math.hypot(at.getX(i), at.getY(i)));
      });
      return r;
    };
    expect(size(32)).toBeCloseTo((32 * P.PULLEY.pitch) / Math.PI / 2 - P.PULLEY.pld, 1);
  });

  it('checks the bearings, and a belt pulled too tight fails the one behind the pulley', () => {
    const f = rootsBlower.forces!;
    expect(f.evaluate({ engineRpm: 5000, beltPull: 1.5 }, 0).warnings.map((w) => w.level)).toEqual(['ok']);
    expect(f.evaluate({ engineRpm: 5000, beltPull: 3 }, 0).warnings[0].text.en).toMatch(/behind the pulley/);
  });
});
