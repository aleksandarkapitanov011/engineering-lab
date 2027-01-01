/** Suspension and steering of the formula car: links keep their length, wheels go where they should, nothing runs through anything. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { readPack } from '../src/three/partsPack';
import { DIVE, LOCK, motions, travelAt } from '../src/mechanisms/formula-car/motion';
import { BRAKES, GAP, poseBrakes } from '../src/mechanisms/formula-car/brakes';
import { AXLES, S, type Axle } from '../src/mechanisms/formula-car/params';
import { POINTS, RACK, TRAVEL, corner, wheelRate } from '../src/mechanisms/formula-car/suspension';
import { poseSuspension, type CarPose } from '../src/mechanisms/formula-car/suspensionParts';
import { MeshBVH } from 'three-mesh-bvh';
import { audit, setUnit } from '../scripts/collision-audit';

const v = (p: number[]): THREE.Vector3 => new THREE.Vector3(...(p as [number, number, number]));
const deg = (r: number): number => (r * 180) / Math.PI;
const POSES: [Axle, number, number][] = [
  ...(['front', 'rear'] as Axle[]).flatMap((a) => [-TRAVEL.down, -5, 0, 10, TRAVEL.up].map((t): [Axle, number, number] => [a, t, 0])),
  ['front', 0, RACK],
  ['front', 0, -RACK],
  ['front', TRAVEL.up, RACK],
];

describe('suspension of the formula car', () => {
  it('stands at rest where the parts are built', () => {
    for (const axle of ['front', 'rear'] as Axle[]) {
      const c = corner(axle, 0);
      for (const m of [c.upper, c.lower, c.upright, c.rod, c.push, c.rocker, c.link]) m.elements.forEach((e, i) => expect(e).toBeCloseTo(i % 5 ? 0 : 1, 5));
    }
  });

  it('keeps every joint together and every link as long as it is', () => {
    for (const [axle, travel, rack] of POSES) {
      const p = POINTS[axle];
      const c = corner(axle, travel, rack);
      const at = (q: number[], m: THREE.Matrix4): THREE.Vector3 => v(q).applyMatrix4(m);
      const meet = (q: number[], a: THREE.Matrix4, b: THREE.Matrix4): void => expect(at(q, a).distanceTo(at(q, b)), `${axle} ${travel} ${rack}`).toBeLessThan(1e-3);
      meet(p.upperBall, c.upper, c.upright);
      meet(p.lowerBall, c.lower, c.upright);
      meet(p.rod[1], c.rod, c.upright);
      meet(p.push[1], c.push, c.upright);
      meet(p.push[0], c.push, c.rocker);
      meet(p.roll, c.link, c.rocker);
      expect(at(p.rod[0], c.rod).distanceTo(v(p.rod[0]).setZ(p.rod[0][2] + rack))).toBeLessThan(1e-3);
      for (const hinge of [...p.upper]) expect(at(hinge, c.upper).distanceTo(v(hinge))).toBeLessThan(1e-3);
      for (const hinge of [...p.lower]) expect(at(hinge, c.lower).distanceTo(v(hinge))).toBeLessThan(1e-3);
      expect(c.centre.y - corner(axle, 0).centre.y).toBeCloseTo(travel, 3);
    }
  });

  it('does not steer by itself over a bump, and steers both ways by about as much', () => {
    for (const axle of ['front', 'rear'] as Axle[]) for (const t of [-TRAVEL.down, 10, TRAVEL.up]) expect(Math.abs(deg(corner(axle, t).steer))).toBeLessThan(0.15);
    expect(LOCK.inner).toBeGreaterThan(12);
    expect(Math.abs(LOCK.inner - LOCK.outer)).toBeLessThan(0.6);
    expect(corner('front', 0, RACK).steer).toBeGreaterThan(0);
  });

  it('squeezes the element between the rockers when both wheels rise, and twists the anti-roll bar when one does', () => {
    for (const axle of ['front', 'rear'] as Axle[]) {
      const [up, rest] = [corner(axle, TRAVEL.up), corner(axle, 0)];
      expect(up.heave.z).toBeLessThan(rest.heave.z - 5);
      expect(Math.abs(up.barTurn)).toBeGreaterThan(0.05);
      expect(wheelRate(axle)).toBeGreaterThan(100);
    }
    // The hump reaches the front wheels first and lifts both axles by its whole height, no further than the travel allows.
    const top = (axle: Axle): [number, number] => {
      const list = Array.from({ length: 661 }, (_, i) => travelAt(axle, i / 100));
      expect(Math.min(...list)).toBeGreaterThanOrEqual(-TRAVEL.down);
      return [Math.max(...list), list.indexOf(Math.max(...list))];
    };
    const [front, rear] = [top('front'), top('rear')];
    for (const [h] of [front, rear]) expect(h).toBeCloseTo(TRAVEL.up, 0);
    expect(front[1]).toBeLessThan(rear[1]);
  });
});

/* ------------------------------------------------ the parts as they are shown */

const car = getMechanism('formula-car')!;
let pack: Map<string, THREE.Object3D>;
beforeAll(async () => {
  setUnit(S);
  const b = readFileSync(resolve(__dirname, '../public/models/formula-car.pack'));
  pack = (await readPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)) as Map<string, THREE.Object3D>;
});

/** What is sunk into what carries it, as in the source: the arms and the pylons, and panels at their seams. */
const MOVING = /Arm|Pushrod|Rod|Link|Rocker|Heave|RollBar|Mounts|steering|Upright|Hub|Drum|Ducts|Disc|Caliper|Pads|Hose|brake|Brake|masterCylinders|gearCase|Shaft|shaft|Wheel|seat|harness|throttle|heelRest|legPadding|extinguisher|cockpitFloor/;
const HELD = [/^(chassis|engineCover|crashBox|tray|gearCase)\|(front|rear)(Upper|Lower)Arm[RL]$/];

/** The car's parts in a pose: ids of the pairs that run through each other. */
function clashes(pose: CarPose, brake = 0): string[] {
  const root = new THREE.Group();
  const bodies = new Map(
    car.kinematics.bodies.map((b) => {
      const g = new THREE.Group();
      g.position.set(...b.origin);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...b.axis).normalize());
      return [b.id, g];
    }),
  );
  bodies.forEach((g) => root.add(g));
  const parts = new Map<string, { wrapper: THREE.Object3D }>();
  const built = new Map<string, THREE.Object3D>();
  for (const def of car.parts) {
    const wrapper = new THREE.Group();
    const o = pack.get(def.id)!.clone(true);
    built.set(def.id, o);
    (def.body ? bodies.get(def.body)! : root).add(wrapper.add(o));
    parts.set(def.id, { wrapper });
  }
  const rigs = new Map<string, THREE.Object3D>();
  for (const r of motions[0].rigs) {
    const g = new THREE.Group();
    root.add(g);
    rigs.set(r.id, g);
    for (const id of r.parts) g.add(parts.get(id)!.wrapper);
    for (const id of r.bodies ?? []) g.add(bodies.get(id)!);
  }
  poseSuspension(pose, (id) => built.get(id), (id) => rigs.get(id));
  poseBrakes(brake, (id) => built.get(id));
  root.updateMatrixWorld(true);
  return audit({ root, parts } as never)
    .map((c) => [c.a, c.b].sort((a, b) => Number(MOVING.test(a) && !/gearCase/.test(a)) - Number(MOVING.test(b) && !/gearCase/.test(b))).join('|'))
    .filter((pair) => MOVING.test(pair) && !HELD.some((h) => h.test(pair)));
}

/** The corners of all triangles of an object, mm. */
function corners(o: THREE.Object3D): THREE.Vector3[] {
  o.updateWorldMatrix(true, true);
  const out: THREE.Vector3[] = [];
  o.traverse((q) => {
    const m = q as THREE.Mesh;
    if (!m.isMesh) return;
    const at = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry).getAttribute('position');
    for (let i = 0; i < at.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld).divideScalar(S));
  });
  return out;
}

const zero = { R: 0, L: 0 };
const REST: CarPose = { front: zero, rear: zero, rack: 0 };
const all = (t: number): CarPose['front'] => ({ R: t, L: t });

describe('the suspension as it is shown runs through nothing', () => {
  it.each<[string, CarPose]>([
    ['at rest', REST],
    ['with the wheels up', { front: all(TRAVEL.up), rear: all(TRAVEL.up), rack: 0 }],
    ['with the wheels down', { front: all(-TRAVEL.down), rear: all(-TRAVEL.down), rack: 0 }],
    ['with one side up', { front: { R: TRAVEL.up, L: 0 }, rear: { R: TRAVEL.up, L: 0 }, rack: 0 }],
    ['steered to the right', { ...REST, rack: RACK }],
    ['steered to the left', { ...REST, rack: -RACK }],
  ])('%s', (_, pose) => {
    expect(clashes(pose)).toEqual([]);
  });

  it('with the brake on and the nose down', () => {
    expect(clashes({ front: all(DIVE.front), rear: all(DIVE.rear), rack: 0 }, 1)).toEqual([]);
  });

  it('closes the pads on the disc, and lets them go', () => {
    const part = (id: string): THREE.Object3D => built.get(id)!;
    const built = new Map([...pack].map(([id, o]) => [id, o.clone(true)]));
    for (const [k, play] of [[0, GAP], [1, 0]] as const) {
      poseBrakes(k, part);
      for (const axle of ['front', 'rear'] as Axle[])
        for (const side of ['R', 'L'] as const)
          for (const [name, out] of [['in', -1], ['out', 1]] as const) {
            const pad = new THREE.Box3().setFromObject(part(`${axle}Pads${side}`).getObjectByName(name)!, true);
            const b = BRAKES[axle];
            // Distance from the middle of the disc to the near side of the pad, on either side of the car.
            const near = Math.min(...[pad.min.z, pad.max.z].map((z) => Math.abs(Math.abs(z / S) - b.z)));
            expect(near - b.t / 2, `${axle} ${side} ${name}`).toBeCloseTo(play, 0);
            expect(Math.sign(Math.abs(pad.min.z / S) - b.z)).toBe(out);
          }
    }
  });

  it.each<[string, CarPose]>([
    ['at rest', REST],
    ['with the wheels up', { front: all(TRAVEL.up), rear: all(TRAVEL.up), rack: 0 }],
    ['with the wheels down', { front: all(-TRAVEL.down), rear: all(-TRAVEL.down), rack: 0 }],
    ['steered', { ...REST, rack: RACK }],
  ])('keeps the brake hoses joined to wishbone and caliper %s', (_, pose) => {
    const rigs = new Map(motions[0].rigs.map((r) => [r.id, new THREE.Group()]));
    const built = new Map([...pack].map(([id, o]) => [id, o.clone(true)]));
    poseSuspension(pose, (id) => built.get(id), (id) => rigs.get(id));
    for (const axle of ['front', 'rear'] as Axle[])
      for (const side of ['R', 'L'] as const) {
        const rig = rigs.get(axle + side)!;
        rig.add(built.get(`${axle}Caliper${side}`)!);
        const hose = corners(built.get(`${axle}BrakeHose${side}`)!);
        for (const id of [`${axle}Caliper${side}`, `${axle}UpperArm${side}`]) {
          const tree = new MeshBVH(new THREE.BufferGeometry().setFromPoints(corners(built.get(id)!)));
          expect(Math.min(...hose.map((p) => tree.closestPointToPoint(p)!.distance)), `${id} ${side}`).toBeLessThan(1);
        }
      }
  });

  it('has a hub in the middle of every wheel', () => {
    for (const axle of ['front', 'rear'] as Axle[]) {
      const box = new THREE.Box3().setFromObject(pack.get(`${axle}UprightR`)!, true);
      expect(box.min.x / S).toBeLessThan(AXLES[axle].x);
      expect(box.max.x / S).toBeGreaterThan(AXLES[axle].x);
    }
  });
});
