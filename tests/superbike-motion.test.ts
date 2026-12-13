import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { superbike } from '../src/mechanisms/superbike';
import { frontTravel, shockTravel, steerAngle, wheelTravel } from '../src/mechanisms/superbike/motion';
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

  it('runs under the front wheel first, then under the rear one', () => {
    let tf = 0;
    let tr = 0;
    for (let t = 0; t < bump.duration; t += 0.01) {
      if (frontTravel(t) > frontTravel(tf)) tf = t;
      if (wheelTravel(t) > wheelTravel(tr)) tr = t;
    }
    expect(frontTravel(tf)).toBeGreaterThan(40);
    expect(tf).toBeLessThan(tr - 1);
    expect(Math.abs(frontTravel(bump.duration - 0.01))).toBeLessThan(0.5);
    expect(frontTravel(0)).toBeCloseTo(0, 6);
  });

  it('pushes the fork in along its legs: the front wheel rises and comes back at t = 0', () => {
    const rigs = new Map(bump.rigs.map((r) => [r.id, new THREE.Group()]));
    const fork = new THREE.Group();
    const lower = new THREE.Group();
    lower.name = 'fork-lower';
    fork.add(lower);
    let tf = 0;
    for (let t = 0; t < bump.duration; t += 0.01) if (frontTravel(t) > frontTravel(tf)) tf = t;
    bump.pose(tf, (id) => rigs.get(id), (id) => (id === 'fork' ? fork : undefined));
    expect(rigs.get('front')!.position.y).toBeGreaterThan(40 * 0.15 * 0.99);
    expect(rigs.get('front')!.position.x).toBeLessThan(0); // up and back, along the raked legs
    expect(lower.position.y).toBeGreaterThan(40);
    bump.pose(0, (id) => rigs.get(id), (id) => (id === 'fork' ? fork : undefined));
    expect(rigs.get('front')!.position.length()).toBeCloseTo(0, 6);
    expect(lower.position.length()).toBeCloseTo(0, 6);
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
    let tr = 0;
    for (let t = 0; t < bump.duration; t += 0.01) if (wheelTravel(t) > wheelTravel(tr)) tr = t;
    bump.pose(tr, (id) => rigs.get(id), (id) => (id === 'shock' ? shock : undefined));
    expect(rigs.get('arm')!.rotation.z).toBeLessThan(-0.05);
    expect(lower.position.y).toBeGreaterThan(10);
    bump.pose(0, (id) => rigs.get(id), (id) => (id === 'shock' ? shock : undefined));
    expect(rigs.get('arm')!.rotation.z).toBeCloseTo(0, 6);
    expect(lower.position.y).toBeCloseTo(0, 6);
    setShockTravel(shock, 0);
  });
});

describe('superbike: steering', () => {
  const steer = superbike.motions!.find((m) => m.id === 'steer')!;

  it('names the rake and the trail in both languages', () => {
    expect(steer.caption!.bg).toMatch(/24,5°|24\.5°/);
    expect(steer.caption!.en).toMatch(/trail \d+ mm/);
    expect(steer.caption!.en).toMatch(/^[\x20-\x7e°]+$/);
  });

  it('turns the fork about the raked axis, lock to lock within 22°, and back to straight at t = 0', () => {
    const rigs = new Map(steer.rigs.map((r) => [r.id, new THREE.Group()]));
    let most = 0;
    for (let t = 0; t < steer.duration; t += 0.05) most = Math.max(most, Math.abs(steerAngle(t)));
    expect(most).toBeGreaterThan(0.3);
    expect(most).toBeLessThanOrEqual((22 * Math.PI) / 180 + 1e-9);
    steer.pose(steer.duration / 4, (id) => rigs.get(id), () => undefined);
    const q = rigs.get('steer')!.quaternion;
    // The axis leans back: it has an x (backwards) and a y part, nothing across the bike.
    const axis = new THREE.Vector3(q.x, q.y, q.z).normalize();
    expect(axis.x).toBeLessThan(-0.3);
    expect(axis.y).toBeGreaterThan(0.8);
    expect(Math.abs(axis.z)).toBeLessThan(1e-9);
    steer.pose(0, (id) => rigs.get(id), () => undefined);
    expect(rigs.get('steer')!.quaternion.w).toBeCloseTo(1, 9);
  });
});
