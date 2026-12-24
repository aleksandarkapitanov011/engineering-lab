/** The fighter jet's engine: the gas cycle balances and agrees with the class, and the shapes agree with the cycle. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { solveSpeeds } from '../src/core/kinematics';
import { createMaterialKit } from '../src/three/materials';
import { COLD, DESIGN, DRY, HOT, IDLE, N1_MAX, N2_MAX, REHEAT, consumption, engineAt, machAt } from '../src/mechanisms/fighter-jet/cycle';
import { ANNULI, BODIES, TEETH, cageSpeed, engineFrame, enginePart, fanHub, fanTip, hpcHub, hpcTip } from '../src/mechanisms/fighter-jet/engine';
import { gear } from '../src/mechanisms/fighter-jet/engineShapes';
import { fighterJet } from '../src/mechanisms/fighter-jet';

const within = (value: number, published: number, part: number): void => expect(Math.abs(value / published - 1)).toBeLessThan(part);

describe('gas cycle', () => {
  it('gives the published thrust and fuel of the class', () => {
    within(DRY.thrust, 50_000, 0.03);
    within(REHEAT.thrust, 81_300, 0.04);
    within(consumption(DRY), 75, 0.1);
    within(consumption(REHEAT), 188.1, 0.05);
  });

  it('balances the power of each spool and the heat of the fuel', () => {
    for (const c of [DRY, engineAt(0.9 * N2_MAX)!]) {
      const { st } = c;
      // Low-pressure turbine = fan; high-pressure turbine = compressor (both less the shaft's losses).
      within(st['45'].m * HOT.cp * (st['45'].t - st['5'].t) * 0.99, c.power.low, 0.002);
      const t45 = st['4'].t - c.power.high / (0.99 * st['4'].m * HOT.cp);
      expect(t45).toBeGreaterThan(st['5'].t);
      expect(t45).toBeLessThan(st['4'].t);
      // What leaves the nozzle came in as air or as fuel.
      within(st['7'].m, st['2'].m + c.fuel, 0.002);
    }
  });

  it('mixes the two streams at equal pressure, and the pressure never rises on its way through the turbines', () => {
    for (const n of [IDLE, 0.8, 0.9, 1]) {
      const { st } = engineAt(n * N2_MAX)!;
      within(st['5'].p, st['16'].p, 0.01);
      expect(st['3'].p).toBeGreaterThan(st['4'].p);
      expect(st['4'].p).toBeGreaterThan(st['45'].p);
      expect(st['45'].p).toBeGreaterThan(st['5'].p);
    }
  });

  it('keeps the throat at part thrust and opens it for the afterburner', () => {
    for (const n of [0.75, 0.85, 0.95]) within(engineAt(n * N2_MAX)!.throat, DRY.throat, 0.005);
    expect(REHEAT.throat / DRY.throat).toBeGreaterThan(1.5);
  });

  it('runs up smoothly from idle to full thrust', () => {
    expect(engineAt(0.5 * N2_MAX)).toBeNull();
    let last = engineAt(IDLE * N2_MAX)!;
    expect(last.thrust).toBeLessThan(0.12 * DRY.thrust);
    for (let n = IDLE + 0.02; n <= 1.0001; n += 0.02) {
      const c = engineAt(n * N2_MAX)!;
      expect(c.thrust).toBeGreaterThan(last.thrust);
      expect(c.st['4'].t).toBeGreaterThan(last.st['4'].t);
      expect(c.n1).toBeGreaterThan(last.n1);
      expect(c.thrust - last.thrust).toBeLessThan(0.14 * DRY.thrust);
      last = c;
    }
    expect(last.st['4'].t).toBe(DESIGN.t4);
  });
});

describe('engine shapes', () => {
  it('leave each stream the area it needs: nowhere near the speed of sound, nowhere stagnant', () => {
    const area = ([r0, r1]: [number, number]): number => (Math.PI * (r1 * r1 - r0 * r0)) / 1e6;
    const core = { ...DRY.st['13'], m: DRY.st['3'].m };
    const mach = {
      fan: machAt(DRY.st['2'], area(ANNULI['2']), COLD),
      compressor: machAt(core, area(ANNULI['21']), COLD),
      end: machAt(DRY.st['3'], area(ANNULI['3']), COLD),
      bypass: machAt(DRY.st['16'], area(ANNULI['16']), COLD),
      lowTurbine: machAt(DRY.st['45'], area(ANNULI['45']), HOT),
      behind: machAt(DRY.st['5'], area(ANNULI['5']), HOT),
      afterburner: machAt(DRY.st['6'], area(ANNULI['6']), HOT),
    };
    expect(mach.fan).toBeGreaterThan(0.55);
    expect(mach.fan).toBeLessThan(0.72);
    for (const m of Object.values(mach)) {
      expect(m).toBeGreaterThan(0.12);
      expect(m).toBeLessThan(0.72);
    }
    // A flame holds only in a slow stream.
    expect(mach.afterburner).toBeLessThan(0.3);
  });

  it('keep the blade tips at speeds the materials stand', () => {
    const speed = (r: number, n: number): number => (r / 1000) * ((n * 2 * Math.PI) / 60);
    expect(speed(fanTip(2650), N1_MAX)).toBeLessThan(480);
    expect(speed(hpcTip(2015), N2_MAX)).toBeLessThan(480);
    for (const z of [2650, 2400, 2140]) expect(fanHub(z)).toBeLessThan(fanTip(z));
    for (const z of [2015, 1700, 1432]) expect(hpcHub(z)).toBeLessThan(hpcTip(z));
  });

  it('stand in the airframe: the axis slopes down and inwards, the same on both sides', () => {
    const [r, l] = (['R', 'L'] as const).map((s) => new THREE.Vector3(0, 0, 2700).applyMatrix4(engineFrame(s)));
    expect(r.x).toBeCloseTo(l.x);
    expect(r.y).toBeCloseTo(l.y);
    expect(r.z).toBeCloseTo(-l.z);
    expect(r.y).toBeLessThan(1642);
    expect(r.z).toBeLessThan(868);
  });

  it('are closed bodies that face outwards, in the right place on the turning bodies too', () => {
    const ctx = { materials: createMaterialKit() };
    const still = new THREE.Box3().setFromObject(enginePart(ctx, 'R', ['compressor']));
    const body = BODIES.find((b) => b.id === 'highR')!;
    const pivot = new THREE.Group();
    pivot.position.set(...body.origin);
    pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...body.axis));
    pivot.add(enginePart(ctx, 'R', ['compressor'], 'highR'));
    const turning = new THREE.Box3().setFromObject(pivot);
    expect(turning.min.distanceTo(still.min)).toBeLessThan(0.2);
    expect(turning.max.distanceTo(still.max)).toBeLessThan(0.2);
    const g = gear(20, 40, 10, 8);
    const p = g.attributes.position;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let volume = 0;
    for (let i = 0; i < p.count; i += 3) volume += a.fromBufferAttribute(p, i).dot(b.fromBufferAttribute(p, i + 1).cross(c.fromBufferAttribute(p, i + 2))) / 6;
    within(volume, Math.PI * (39 ** 2 - 8 ** 2) * 10, 0.1);
  });
});

/** Pieces of a part (triangles joined at their corners) that neither pass through nor touch any other piece of it. */
function loosePieces(part: THREE.Object3D): number {
  const tris: THREE.Vector3[][] = [];
  part.updateMatrixWorld(true);
  part.traverse((o) => {
    const mesh = o as THREE.Mesh;
    // The holes are dark spots laid on the walls.
    if (!mesh.isMesh || mesh.name.endsWith(':hole')) return;
    const p = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry).attributes.position;
    for (let i = 0; i < p.count; i += 3) tris.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(mesh.matrixWorld)));
  });
  const up = tris.map((_, i) => i);
  const root = (i: number): number => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const corner = new Map<string, number>();
  tris.forEach((t, i) =>
    t.forEach((v) => {
      const key = v.toArray().map((c) => Math.round(c * 20)).join();
      const j = corner.get(key);
      if (j === undefined) corner.set(key, i);
      else up[root(i)] = root(j);
    }),
  );
  const pieces = new Map<number, number[]>();
  tris.forEach((_, i) => pieces.set(root(i), [...(pieces.get(root(i)) ?? []), i]));
  const boxes = tris.map((t) => new THREE.Box3().setFromPoints(t));
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  /** Whether an edge of the triangles `a` meets one of the triangles `b`, within half a millimetre. */
  const meets = (a: number[], b: number[]): boolean =>
    a.some((i) =>
      [0, 1, 2].some((k) => {
        const [from, to] = [tris[i][k], tris[i][(k + 1) % 3]];
        const length = from.distanceTo(to);
        if (length < 1e-6) return false;
        ray.origin.copy(from);
        ray.direction.copy(to).sub(from).normalize();
        return b.some((j) => ray.intersectTriangle(tris[j][0], tris[j][1], tris[j][2], false, hit) !== null && hit.distanceTo(from) <= length + 0.5);
      }),
    );
  let loose = 0;
  for (const own of pieces.values()) {
    const mine = new Set(own);
    const box = own.reduce((b, i) => b.union(boxes[i]), new THREE.Box3()).expandByScalar(0.5);
    const near = boxes.flatMap((b, i) => (!mine.has(i) && box.intersectsBox(b) ? [i] : []));
    if (!meets(own, near) && !meets(near, own)) loose += 1;
  }
  return loose;
}

describe('engine parts', () => {
  it.each(['fan', 'fanCase', 'frame', 'compressor', 'compressorCase', 'combustor', 'turbineCase', 'highTurbine', 'lowTurbine', 'exhaust', 'bypass', 'afterburner'] as const)(
    'every blade, vane and strut of %s is held by its part',
    (piece) => expect(loosePieces(enginePart({ materials: createMaterialKit() }, 'R', [piece]))).toBe(0),
  );
});

describe('drive', () => {
  it('turns both spools the same way and the accessories at their gears’ speeds', () => {
    const n = solveSpeeds(fighterJet.kinematics, N2_MAX);
    expect(n.get('lowR')).toBeCloseTo(N1_MAX);
    expect(n.get('lowL')).toBeCloseTo(N1_MAX);
    const drive = (N2_MAX * TEETH.spool * TEETH.top) / (TEETH.tower * TEETH.drive);
    expect(Math.abs(n.get('driveR')!)).toBeCloseTo(drive);
    expect(Math.abs(n.get('generatorR')!)).toBeCloseTo((drive * TEETH.main) / TEETH.generator);
    // Usual speeds of aircraft generators and hydraulic pumps.
    for (const id of ['generatorR', 'pumpR']) {
      expect(Math.abs(n.get(id)!)).toBeGreaterThan(4000);
      expect(Math.abs(n.get(id)!)).toBeLessThan(12000);
    }
  });

  it('lets the balls of a bearing roll between the rings', () => {
    expect(cageSpeed([68, 104])).toBeGreaterThan(0.38);
    expect(cageSpeed([68, 104])).toBeLessThan(0.5);
  });
});
