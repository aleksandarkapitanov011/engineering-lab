import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply, dot, motionRatio, norm, poseAt, poseAtRise, steeringAxis, sub, turn, type V3 } from '../src/core/engineering/wishbones';
import { readSuspension } from '../src/mechanisms/car-suspension/glb';
import { motions, place, RIGS, rodFree, springLength } from '../src/mechanisms/car-suspension/motion';
import { DISC, POINTS as P, RACK, SPRING, TRAVEL } from '../src/mechanisms/car-suspension/params';
import { makeParts } from '../src/mechanisms/car-suspension/parts';
import { createMaterialKit } from '../src/three/materials';

const FILE = 'public/models/car-suspension.glb';
const parts = makeParts();
const built = new Map<string, THREE.Object3D>();
beforeAll(async () => {
  const b = readFileSync(FILE);
  await readSuspension(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  for (const p of parts) built.set(p.id, p.build({ materials: createMaterialKit() }));
});
const poses = [-80, -40, 0, 40, 80].flatMap((rise) => [-RACK, 0, RACK].map((rack) => ({ rise, rack, p: poseAtRise(P, rise, rack) })));

describe('double wishbone linkage', () => {
  it('stands still at rest and reaches the asked height', () => {
    const p = poseAt(P, 0);
    for (const q of [P.lowerBall, P.upperBall, P.tieOuter, P.wheel]) expect(norm(sub(apply(p.knuckle, q), q))).toBeLessThan(1e-9);
    for (const { rise, p: q } of poses) expect(q.rise).toBeCloseTo(rise, 6);
  });

  it('keeps every link at its length and every joint together', () => {
    const far = (a: V3, b: V3): number => norm(sub(a, b));
    for (const { rack, p } of poses) {
      const inner: V3 = [P.tieInner[0] + rack, P.tieInner[1], P.tieInner[2]];
      expect(far(apply(p.lower, P.lowerBall), apply(p.knuckle, P.lowerBall))).toBeLessThan(1e-9);
      expect(far(apply(p.upper, P.upperBall), apply(p.knuckle, P.upperBall))).toBeLessThan(1e-9);
      expect(far(apply(p.tie, P.tieOuter), apply(p.knuckle, P.tieOuter))).toBeLessThan(1e-9);
      expect(far(apply(p.tie, P.tieInner), inner)).toBeLessThan(1e-9);
      expect(far(apply(p.link, P.linkLow), apply(p.lower, P.linkLow))).toBeLessThan(1e-9);
      expect(far(apply(p.link, P.linkTop), apply(p.bar, P.linkTop))).toBeLessThan(1e-9);
      expect(far(apply(p.damperLow, P.damperLow), apply(p.lower, P.damperLow))).toBeLessThan(1e-9);
      expect(far(apply(p.damperTop, P.damperTop), P.damperTop)).toBeLessThan(1e-9);
      // both halves of the coil-over point along the same line
      const d = sub(P.damperTop, P.damperLow);
      expect(dot(turn(p.damperLow, d), turn(p.damperTop, d)) / dot(d, d)).toBeCloseTo(1, 9);
    }
  });

  it('leans the wheel inwards as it rises and hardly steers it', () => {
    let last = Infinity;
    for (let r = TRAVEL.droop; r <= TRAVEL.bump; r += 10) {
      const p = poseAtRise(P, r);
      expect(p.camber).toBeLessThan(last);
      last = p.camber;
      expect(Math.abs(p.toe)).toBeLessThan(0.05);
    }
  });

  it('has the steering axis of a road car', () => {
    const a = steeringAxis(P);
    expect(a.inclination).toBeCloseTo((Math.atan2(75, 515) * 180) / Math.PI, 6);
    expect(a.caster).toBeCloseTo((Math.atan2(51, 515) * 180) / Math.PI, 6);
    expect(a.scrub).toBeGreaterThan(0);
    expect(a.scrub).toBeLessThan(10);
    expect(a.trail).toBeGreaterThan(20);
    expect(motionRatio(P)).toBeGreaterThan(0.5);
    expect(motionRatio(P)).toBeLessThan(0.56);
    // the rack pushed outwards turns the front of the left wheel outwards
    expect(poseAtRise(P, 0, RACK).toe).toBeLessThan(-25);
    expect(poseAtRise(P, 0, -RACK).toe).toBeGreaterThan(25);
  });

  it('never squeezes the spring solid nor lets the rod run into the tube', () => {
    for (const { p } of poses) {
      expect(springLength(p.damper)).toBeGreaterThan((SPRING.turns + 1.6) * SPRING.d + 10);
      expect(rodFree(p.damper)).toBeGreaterThan(20);
    }
  });
});

describe('parts of the suspension', () => {
  it('are all in the file and stay light', () => {
    let triangles = 0;
    for (const o of built.values())
      o.traverse((c) => {
        const g = (c as THREE.Mesh).geometry;
        if (!g) return;
        triangles += (g.index?.count ?? g.attributes.position.count) / 3;
        expect(Array.from(g.attributes.position.array).every(Number.isFinite)).toBe(true);
      });
    expect(triangles).toBeLessThan(150000);
    expect(statSync(FILE).size).toBeLessThan(1024 * 1024);
  });

  it('stand where the sizes say', () => {
    const box = (id: string): THREE.Box3 => new THREE.Box3().setFromObject(built.get(id)!);
    // (the disc is built round z, the axis of its body)
    const d = box('disc');
    expect(d.max.y).toBeCloseTo(DISC.r, 0);
    expect(d.max.z).toBeLessThan(4);
    const s = box('spring');
    expect(s.max.x - s.min.x).toBeGreaterThan(SPRING.D + SPRING.d - 1);
    expect(box('hose').min.y).toBeGreaterThan(40); // (the sensor in the knuckle)
  });

  it('hang on the parts a car has there: subframe, rail and shock tower', () => {
    const box = (id: string): THREE.Box3 => new THREE.Box3().setFromObject(built.get(id)!);
    const at = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);
    for (const q of [P.lowerFront, P.lowerRear]) expect(box('subframe').containsPoint(at(q))).toBe(true);
    for (const q of [P.upperFront, P.upperRear]) expect(box('tower').containsPoint(at(q))).toBe(true);
    // the rack and the anti-roll bar rest on the subframe, the tower on the rail, the rail on the subframe
    for (const id of ['rack', 'barClamp', 'rail']) expect(box(id).intersectsBox(box('subframe')), id).toBe(true);
    expect(box('tower').intersectsBox(box('rail'))).toBe(true);
    for (const id of ['subframe', 'rail', 'tower']) expect(parts.find((p) => p.id === id)!.fixed, id).toBe(true);
  });

  it('are each moved by one rig at most, and only by parts that exist', () => {
    const moved = RIGS.flatMap((r) => r.parts);
    expect(new Set(moved).size).toBe(moved.length);
    for (const id of moved) expect(built.has(id), id).toBe(true);
    for (const p of parts.filter((q) => q.body)) expect(moved).not.toContain(p.id);
  });

  it('follow the wheel: spring, bellows and hose change shape and come back', () => {
    const rigs = new Map(RIGS.map((r) => [r.id, new THREE.Group()]));
    const flex = built.get('hose')!.getObjectByName('flex')!.children[0] as THREE.Mesh;
    const rest = Array.from(flex.geometry.attributes.position.array);
    const go = (rise: number, rack: number): void => place(poseAtRise(P, rise, rack), rack, (id) => rigs.get(id), (id) => built.get(id));
    go(60, 40);
    expect(built.get('spring')!.getObjectByName('squeeze')!.scale.y).toBeLessThan(0.9);
    expect(built.get('bellows')!.getObjectByName('stretch')!.scale.x).toBeGreaterThan(1.3);
    expect(Math.max(...Array.from(flex.geometry.attributes.position.array).map((v, i) => Math.abs(v - rest[i])))).toBeGreaterThan(30);
    go(0, 0);
    expect(Math.max(...Array.from(flex.geometry.attributes.position.array).map((v, i) => Math.abs(v - rest[i])))).toBeLessThan(1e-3);
    for (const g of rigs.values()) {
      expect(g.position.length()).toBeLessThan(1e-6);
      expect(Math.abs(g.quaternion.w)).toBeCloseTo(1, 9);
    }
  });

  it('play motions that begin at rest and explain themselves in both languages', () => {
    for (const m of motions) {
      const rigs = new Map(m.rigs.map((r) => [r.id, new THREE.Group()]));
      m.pose(0, (id) => rigs.get(id), (id) => built.get(id));
      for (const g of rigs.values()) expect(g.position.length()).toBeLessThan(1e-6);
      for (let t = 0; t < m.duration; t += 0.5) expect(m.captionAt!(t).en).not.toMatch(/[Ѐ-ӿ]|NaN/);
    }
  });
});
