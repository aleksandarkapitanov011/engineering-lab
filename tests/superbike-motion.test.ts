import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { superbike } from '../src/mechanisms/superbike';
import { shockTravel, wheelTravel } from '../src/mechanisms/superbike/motion';
import { SHOCK_STROKE, setShockTravel } from '../src/mechanisms/superbike/shock';

const bump = superbike.motions!.find((m) => m.id === 'bump')!;

describe('superbike: the rear wheel over a bump', () => {
  it('is offered with a bilingual label and caption', () => {
    expect(bump.label.bg).toBeTruthy();
    expect(bump.label.en).toMatch(/^[\x20-\x7e]+$/);
    expect(bump.caption!.en).toMatch(/^[\x20-\x7e]+$/);
  });

  it('starts and ends at rest, and the wheel rises over the hump', () => {
    expect(wheelTravel(0)).toBeCloseTo(0, 6);
    expect(Math.abs(wheelTravel(bump.duration - 0.01))).toBeLessThan(0.5);
    let top = 0;
    for (let t = 0; t < bump.duration; t += 0.01) top = Math.max(top, wheelTravel(t));
    expect(top).toBeGreaterThan(40);
    expect(top).toBeLessThan(60);
  });

  it('pushes the shock in less than the wheel moves, within its stroke', () => {
    for (const w of [10, 30, 48]) {
      expect(shockTravel(w)).toBeGreaterThan(w / 2.5);
      expect(shockTravel(w)).toBeLessThan(w / 1.8);
      expect(shockTravel(w)).toBeLessThan(SHOCK_STROKE);
    }
  });

  it('swings the swingarm up about its spindle and puts it back at t = 0', () => {
    const rigs = new Map(bump.rigs.map((r) => [r.id, new THREE.Group()]));
    const shock = new THREE.Group();
    const lower = new THREE.Group();
    lower.name = 'shock-lower';
    shock.add(lower);
    bump.pose(1.6, (id) => rigs.get(id), (id) => (id === 'shock' ? shock : undefined));
    expect(rigs.get('arm')!.rotation.z).toBeLessThan(-0.05);
    expect(lower.position.y).toBeGreaterThan(10);
    bump.pose(0, (id) => rigs.get(id), (id) => (id === 'shock' ? shock : undefined));
    expect(rigs.get('arm')!.rotation.z).toBeCloseTo(0, 6);
    expect(lower.position.y).toBeCloseTo(0, 6);
    setShockTravel(shock, 0);
  });
});
