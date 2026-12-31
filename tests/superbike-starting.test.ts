import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { superbike } from '../src/mechanisms/superbike';
import { chargePath, starterPath } from '../src/mechanisms/superbike/beads';
import { STARTER_STUD, STARTER_WHEEL_RATE, driveGenerator, driveStarter, generator, starter } from '../src/mechanisms/superbike/electrics';
import { harness } from '../src/mechanisms/superbike/harness';
import { IDLE } from '../src/mechanisms/superbike/heatExhaust';
import { S, shift } from '../src/mechanisms/superbike/params';
import { riding, ridingAt } from '../src/mechanisms/superbike/riding';
import { AWAY, CRANKING, IDLING, SHAPES, START, STARTS, startAt, starting } from '../src/mechanisms/superbike/starting';
import { createMaterialKit } from '../src/three/materials';
import { roundPoint } from '../src/three/viewer';

const none = (): undefined => undefined;
afterEach(() => starting.pose(0, none, none));

describe('superbike starting: the stages', () => {
  it('is offered in the Model tab in both languages', () => {
    expect(superbike.motions).toContain(starting);
    for (let t = 0; t < START.end; t += 0.5) {
      const c = starting.captionAt!(t);
      expect(c.bg).toMatch(/[а-я]/);
      expect(c.en).not.toMatch(/[а-яА-Я']/);
    }
  });

  it('stands, is turned by the starter, fires and runs by itself', () => {
    expect(startAt(1)).toMatchObject({ rpm: 0, share: 0, starter: 1, charge: 0, stage: 1 });
    expect(startAt(5)).toMatchObject({ rpm: CRANKING, starter: 1, charge: 0, stage: 2 });
    expect(startAt(9)).toMatchObject({ rpm: CRANKING, starter: 1, charge: 0, stage: 3 });
    expect(startAt(15)).toMatchObject({ rpm: IDLING, starter: 0, charge: 1, stage: 4 });
    expect(IDLING).toBe(IDLE.n);
  });

  it('never has the starter and the generator at work together', () => {
    for (let t = 0; t < START.end; t += 0.05) expect(Math.min(startAt(t).starter, startAt(t).charge)).toBe(0);
  });

  it('takes the camera from the gears on the right to the generator on the left, and holds each view', () => {
    const views = Array.from({ length: 180 }, (_, i) => starting.viewAt!(i / 10));
    expect(new Set(views).size).toBe(3);
    expect(views[50].dir[2]).toBeGreaterThan(0);
    expect(views[150].dir[2]).toBeLessThan(0);
  });
});

describe('superbike starting: the bike', () => {
  it('knows every part: what works, what is a faint shape and what is taken away', () => {
    expect([...STARTS, ...AWAY, ...SHAPES].sort()).toEqual(superbike.parts.map((p) => p.id).sort());
  });

  it('stands in neutral: the engine speed is the start’s, the road speed 0; afterwards the slider counts again', () => {
    const before = ridingAt(4000);
    starting.pose(9, none, none);
    expect(ridingAt(4000)).toMatchObject({ gear: 'N', rpm: CRANKING, kmh: 0 });
    expect(ridingAt(0).rpm).toBe(0); // paused
    expect(riding(0).rpm).toBe(CRANKING);
    for (const id of ['wheelR', 'wheelF', 'cs']) expect(starting.rates!(9)[id]).toBeLessThan(0.001);
    starting.pose(0, none, none);
    expect(shift).toMatchObject({ engine: null, pace: 1 });
    expect(ridingAt(4000)).toEqual(before);
    expect(Object.values(starting.rates!(0)).every((r) => r === 1)).toBe(true);
  });

  it('drives the starter’s gears with the clutch, then lets them stand while the engine runs on', () => {
    const k = createMaterialKit();
    const parts: Record<string, THREE.Object3D> = { starter: starter(k), generator: generator(k) };
    const turn = (name: string): number => parts.starter.getObjectByName(name)!.rotation.z;
    let clutch = 0;
    const run = (from: number, to: number): { pinion: number; inner: number; wheel: number } => {
      const was = [turn('starter-pinion'), turn('starter-inner'), turn('starter-wheel')];
      for (let t = from; t < to; t += 0.02) {
        starting.pose(t, none, (id) => parts[id]);
        clutch += 0.02 * startAt(t).share;
        driveStarter(parts.starter, clutch);
        driveGenerator(parts.generator, clutch);
      }
      return { pinion: turn('starter-pinion') - was[0], inner: turn('starter-inner') - was[1], wheel: turn('starter-wheel') - was[2] };
    };
    const early = run(0.02, 9);
    expect(early.inner).toBeCloseTo(early.wheel, 1);
    expect(early.pinion).toBeCloseTo(-2 * early.inner, 6);
    expect(Math.sign(early.wheel)).toBe(Math.sign(STARTER_WHEEL_RATE));
    run(9, 13);
    const late = run(13, 16);
    expect(late.pinion).toBeCloseTo(0, 9);
    expect(Math.abs(late.wheel)).toBeGreaterThan(1);
  });

  it('fades the bike and gives every piece its own look back', () => {
    const k = createMaterialKit();
    const wiring = harness(k);
    const meshes: THREE.Mesh[] = [];
    wiring.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
    const look = (): unknown[] => meshes.map((m) => [m.material, m.castShadow, m.renderOrder]);
    const own = look();
    starting.pose(5, none, (id) => (id === 'wiring' ? wiring : undefined));
    // The battery, the regulator and the thick cables stay as they are.
    const solid = meshes.filter((m, i) => m.material === (own[i] as unknown[])[0]).map((m) => m.name);
    expect(solid.sort()).toEqual(['harness:box', 'harness:power']);
    starting.pose(0, none, (id) => (id === 'wiring' ? wiring : undefined));
    expect(look()).toEqual(own);
  });

  it('runs the current along the cables, to the starter’s stud and to the battery', () => {
    expect(starterPath().getPointAt(1).distanceTo(new THREE.Vector3(...STARTER_STUD).multiplyScalar(S))).toBeLessThan(1e-6);
    expect(chargePath().getPointAt(1).distanceTo(starterPath().getPointAt(0))).toBeLessThan(60 * S);
  });
});

describe('the camera on its way round to another view', () => {
  it('keeps its distance and goes the shorter way, from exactly where it was to exactly where it should be', () => {
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    const tw = { p0: v(-30, 50, 60), p1: v(10, 40, -70), t0: v(5, 0, 0), t1: v(0, 8, 0) };
    const at = (k: number): { p: THREE.Vector3; r: number } => {
      const target = tw.t0.clone().lerp(tw.t1, k);
      const p = roundPoint(v(0, 0, 0), tw, target, k);
      return { p, r: p.distanceTo(target) };
    };
    expect(at(0).p.distanceTo(tw.p0)).toBeLessThan(1e-6);
    expect(at(1).p.distanceTo(tw.p1)).toBeLessThan(1e-6);
    const least = Math.min(at(0).r, at(1).r);
    for (let k = 0; k <= 1; k += 0.1) expect(at(k).r).toBeGreaterThan(least - 1e-6);
    expect(at(0.5).p.x).toBeLessThan(0); // round the back, not through the middle
  });
});
