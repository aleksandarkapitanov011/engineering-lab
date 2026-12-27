import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { superbike } from '../src/mechanisms/superbike';
import { FW, RW, S } from '../src/mechanisms/superbike/params';
import { SHOCK_LEN, SHOCK_STROKE } from '../src/mechanisms/superbike/shock';
import { CLICKS, ENDS, ENDS_DATA, HUMP, REAR_LATER, RIDER, STANDARD, ride, type End } from '../src/mechanisms/superbike/suspension';
import { LIMITS, faults, poseAt } from '../src/mechanisms/superbike/suspensionTool';

const setup = superbike.setup!;
const all = [...setup.groups.flatMap((g) => g.params), ...setup.params];
const defaults = Object.fromEntries(all.map((p) => [p.id, p.default]));
const preset = (en: string): Record<string, number> => ({ ...defaults, ...setup.presets.find((p) => p.label.en === en)!.values });
const said = (v: Record<string, number>, group: End): string => setup.run(v, group).warnings.map((w) => `${w.level}: ${w.text.en}`).join('\n');

describe('superbike: the suspension section', () => {
  it('starts from the standard setting and calls it good at both ends', () => {
    for (const end of ENDS) {
      for (const k of ['spring', 'preload', 'compression', 'rebound'] as const) expect(defaults[`${end}.${k}`]).toBe(STANDARD[end][k]);
      expect(said(defaults, end)).toMatch(/^ok: A good setting/);
    }
  });

  it('says in plain words what each ready setting does wrong', () => {
    for (const end of ENDS) {
      expect(said(preset('Too soft'), end)).toMatch(/^warn: Too soft/);
      expect(said(preset('Too stiff'), end)).toMatch(/^warn: Too stiff/);
      expect(said(preset('Little rebound'), end)).toMatch(/^warn: Too little rebound/);
      expect(said(preset('Much rebound'), end)).toMatch(/^warn: Too much rebound/);
      expect(said({ ...defaults, [`${end}.compression`]: 0 }, end)).toMatch(/^warn: Too little compression/);
      expect(said({ ...defaults, [`${end}.compression`]: 20 }, end)).toMatch(/^warn: Too much compression/);
    }
  });

  it('a verdict of one end does not depend on the other, and at most two are given', () => {
    expect(said({ ...defaults, 'front.spring': 15 }, 'rear')).toBe(said(defaults, 'rear'));
    for (const end of ENDS)
      for (const spring of LIMITS[end].spring.slice(0, 2))
        for (const screw of [0, CLICKS.max]) expect(setup.run({ ...defaults, [`${end}.spring`]: spring, [`${end}.compression`]: screw, [`${end}.rebound`]: screw }, end).warnings.length).toBeLessThanOrEqual(2);
    const set = { ...STANDARD.rear, spring: 70 };
    expect(faults('rear', set, ride('rear', set, RIDER.kg), RIDER.kg)).toContain('bottoms');
  });
});

describe('superbike: the suspension section moves the model by the calculated travel', () => {
  const m = setup.motion;
  const rides = (rear = STANDARD.rear, front = STANDARD.front, rider = RIDER.kg) => ({ front: ride('front', front, rider), rear: ride('rear', rear, rider) });

  it('keeps every setting inside the room its parts have', () => {
    for (const rider of [50, 120])
      for (const soft of [true, false])
        for (const screw of [0, CLICKS.max]) {
          const of = (end: End) => ({ spring: LIMITS[end].spring[soft ? 0 : 1], preload: LIMITS[end].preload[soft ? 0 : 1], compression: screw, rebound: screw });
          const r = rides(of('rear'), of('front'), rider);
          for (let t = 0.02; t < m.duration; t += 0.05) {
            const p = poseAt(t, r);
            for (const end of ENDS) {
              const travel = p.wheel[end] - p.body[end];
              expect(travel).toBeGreaterThan(-ENDS_DATA[end].drawn);
              expect(travel).toBeLessThan(ENDS_DATA[end].stroke - ENDS_DATA[end].drawn);
            }
          }
        }
    // What the parts have room for (measured with the collision audit), and the shock's own stroke.
    expect(ENDS_DATA.rear.drawn).toBeLessThanOrEqual(23);
    expect(ENDS_DATA.rear.stroke - ENDS_DATA.rear.drawn).toBeLessThanOrEqual(48);
    expect(ENDS_DATA.front.stroke - ENDS_DATA.front.drawn).toBeLessThanOrEqual(47);
    expect(SHOCK_LEN).toBeGreaterThan(SHOCK_STROKE);
  });

  it('shows the same travel as the plot, the front first, and joins up when it starts again', () => {
    const r = rides();
    const top = { front: 0, rear: 0 };
    const when = { front: 0, rear: 0 };
    for (let t = 0.01; t < m.duration; t += 0.01) {
      const p = poseAt(t, r);
      for (const end of ENDS) {
        const travel = p.wheel[end] - p.body[end] + ENDS_DATA[end].drawn;
        if (travel > top[end]) [top[end], when[end]] = [travel, t];
      }
    }
    for (const end of ENDS) expect(top[end]).toBeCloseTo(r[end].top, 0);
    // Ten times slower than in life.
    expect(when.rear - when.front).toBeGreaterThan(10 * REAR_LATER * 0.8);
    expect(when.rear - when.front).toBeLessThan(10 * REAR_LATER * 1.2);
    const [a, b] = [poseAt(0.001, r), poseAt(m.duration - 0.001, r)];
    for (const end of ENDS) {
      expect(b.body[end]).toBeCloseTo(a.body[end], 1);
      expect(b.wheel[end]).toBeCloseTo(0, 1);
    }
  });

  it('puts the wheels, the bike and the hump in place and everything back at t = 0', () => {
    setup.run(defaults, 'rear');
    const root = new THREE.Group();
    const rigs = new Map(m.rigs.map((r) => [r.id, new THREE.Group()]));
    for (const g of rigs.values()) root.add(g);
    const axle = (rig: string, a: { x: number; y: number }): number => {
      root.updateMatrixWorld(true);
      return new THREE.Vector3(a.x * S, a.y * S, 0).applyMatrix4(rigs.get(rig)!.matrixWorld).y / S - a.y;
    };
    const r = rides();
    for (const t of [1.6, 2.7, 3.5]) {
      m.pose(t, (id) => rigs.get(id), () => undefined);
      const p = poseAt(t, r);
      expect(axle('arm', RW)).toBeCloseTo(p.wheel.rear, 1);
      expect(axle('front', FW)).toBeCloseTo(p.wheel.front, 0);
      expect(axle('chassis', RW)).toBeCloseTo(p.body.rear, 6);
      expect(axle('chassis', FW)).toBeCloseTo(p.body.front, 1);
    }
    const hump = rigs.get('road')!.getObjectByName('road-hump')!;
    const box = new THREE.Box3().setFromObject(hump);
    expect((box.max.y - box.min.y) / S).toBeCloseTo(HUMP.h, 1);
    expect((box.max.x - box.min.x) / S).toBeCloseTo(HUMP.len, 1);
    m.pose(0, (id) => rigs.get(id), () => undefined);
    for (const id of ['chassis', 'arm', 'front']) {
      expect(rigs.get(id)!.position.length()).toBeLessThan(1e-9);
      expect(Math.abs(rigs.get(id)!.rotation.z)).toBeLessThan(1e-12);
    }
    expect(hump.visible).toBe(false);
  });
});
