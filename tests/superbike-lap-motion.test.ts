/** The bike on its lap: the tyres stay on the road at every lean, the road under it is the track, the dive stays in its range. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { STANDARD, TRACK, lap } from '../src/mechanisms/superbike/lap';
import { leanMatrix, loadAt, onRoad, roadAhead } from '../src/mechanisms/superbike/lapMotion';
import { clock, lapRun, shares } from '../src/mechanisms/superbike/lapSection';
import { FW, RW, S } from '../src/mechanisms/superbike/params';
import { FRONT_TYRE, REAR_TYRE, profile } from '../src/mechanisms/superbike/tyres';

const l = lap(STANDARD);

describe('the leaning bike', () => {
  it('keeps the lowest point of both tyres on the road, the rear one in the middle', () => {
    const road = RW.y - REAR_TYRE.ro;
    for (const deg of [-62, -30, 0, 15, 45, 62]) {
      const m = leanMatrix((deg * Math.PI) / 180);
      for (const [tyre, axle] of [[REAR_TYRE, RW], [FRONT_TYRE, FW]] as const) {
        let low = new THREE.Vector3(0, Infinity, 0);
        for (const p of profile(tyre).pts) {
          const v = new THREE.Vector3(axle.x, axle.y - p.x, p.y).multiplyScalar(S).applyMatrix4(m).divideScalar(S);
          if (v.y < low.y) low = v;
        }
        expect(low.y).toBeCloseTo(road, 0);
        if (tyre === REAR_TYRE) expect(Math.abs(low.z)).toBeLessThan(6);
      }
      // To the right (+z) when positive.
      const top = new THREE.Vector3(RW.x, 1000, 0).multiplyScalar(S).applyMatrix4(m);
      expect(Math.sign(Math.round(top.z))).toBe(Math.sign(deg));
    }
  });
  it('sits lower the more it leans', () => {
    expect(onRoad(REAR_TYRE, 0).height).toBeCloseTo(REAR_TYRE.ro, 6);
    expect(onRoad(REAR_TYRE, 1).height).toBeLessThan(REAR_TYRE.ro - 60);
  });
});

describe('the road under it', () => {
  it('lies straight ahead on the straight and bends the way the corner goes', () => {
    const [f, r, turn] = roadAhead(l, 40, 30);
    expect([f, r, turn].map((v) => Math.round(v * 100) / 100 + 0)).toEqual([30, 0, 0]);
    for (const c of TRACK.corners) {
      const side = roadAhead(l, c.at * TRACK.ds, 25)[1];
      expect(Math.sign(side)).toBe(c.right ? 1 : -1);
    }
  });
  it('goes on over the start line', () => {
    const before = roadAhead(l, TRACK.length - 5, 10);
    expect(before[0]).toBeCloseTo(10, 1);
    expect(Math.abs(before[1])).toBeLessThan(0.01);
  });
});

it('the dive stays within what the braking motion was checked for', () => {
  const all = Array.from({ length: 400 }, (_, i) => loadAt(l, (i / 400) * l.time));
  expect(Math.max(...all.map((q) => q.load))).toBeGreaterThan(0.9);
  for (const q of all) {
    expect(q.load).toBeLessThanOrEqual(1);
    expect(q.load).toBeGreaterThanOrEqual(-0.2);
    if (q.pads > 0) expect(q.load).toBeGreaterThanOrEqual(0);
  }
});

describe('the section', () => {
  it('is part of the bike', () => {
    expect(superbike.lap!.motion.id).toBe('lap');
    expect(superbike.lap!.params.length).toBe(6);
  });
  const run = lapRun(STANDARD);
  it('writes a lap time as minutes and seconds', () => {
    expect(clock(95.107, 2)).toMatch(/^1:35[.,]11$/);
    expect(clock(63.04, 1)).toMatch(/^1:03[.,]0$/);
    expect(clock(119.97, 1)).toMatch(/^2:00[.,]0$/);
  });
  it('shares the whole lap out between the limits', () => {
    expect(shares(l).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
  });
  it('says what each change is worth: more grip most of all', () => {
    const worth = [...run.worth()];
    expect(worth.length).toBe(6);
    expect(worth[0].value).toMatch(/^−1[.,]/);
    expect(worth[1].value).toMatch(/^−0[.,]/);
  });
  it('has six numbers for every moment of the lap', () => {
    for (let i = 0; i <= 50; i++) {
      const now = run.now((i / 50) * run.duration);
      expect(now.length).toBe(6);
      for (const v of now) expect(v.value).not.toMatch(/NaN|undefined/);
    }
  });
});
