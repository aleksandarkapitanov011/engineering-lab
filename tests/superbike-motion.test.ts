import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { superbike } from '../src/mechanisms/superbike';
import { shockTravel, steerAngle, wheelTravel } from '../src/mechanisms/superbike/motion';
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

describe('superbike: sparks in the firing order', () => {
  it('lights each plug just before its own firing top dead centre, one cylinder at a time', async () => {
    const { valvetrain, driveValvetrain, CYLS } = await import('../src/mechanisms/superbike/engine');
    const { createMaterialKit } = await import('../src/three/materials');
    const vt = valvetrain(createMaterialKit());
    const lit = (deg: number): number[] => {
      driveValvetrain(vt, (deg * Math.PI) / 180);
      return CYLS.map((_, i) => i).filter((i) => vt.getObjectByName(`spark${i}`)!.visible);
    };
    CYLS.forEach((c, i) => expect(lit((c.fire * 180) / Math.PI - 5)).toEqual([i]));
    expect(lit(45)).toEqual([]);
    // The flame burns on after the spark, in the same cylinder.
    driveValvetrain(vt, ((CYLS[3].fire * 180) / Math.PI + 30) * (Math.PI / 180));
    expect(vt.getObjectByName('flame3')!.visible).toBe(true);
    expect(vt.getObjectByName('flame0')!.visible).toBe(false);
  });
});
