/** Cockpit of the formula car: room for the steering wheel and the driver, what the motions show, and the published rules. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import '../src/mechanisms';
import { readPack } from '../src/three/partsPack';
import { PADDING, RECLINE, STEER, THROTTLE, poseDash, posePaddle, poseThrottle } from '../src/mechanisms/formula-car/cockpit';
import { GEARS, TURN, dashAt, motions, pullAt, wheelOff } from '../src/mechanisms/formula-car/motion';
import { S } from '../src/mechanisms/formula-car/params';
import { DRIVER, G, TOP_SPEED, beltForce, braking } from '../src/mechanisms/formula-car/physics';
import { COLUMN } from '../src/mechanisms/formula-car/suspensionParts';
import { audit, setUnit } from '../scripts/collision-audit';

let pack: Map<string, THREE.Object3D>;
beforeAll(async () => {
  setUnit(S);
  const b = readFileSync(resolve(__dirname, '../public/models/formula-car.pack'));
  pack = (await readPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)) as Map<string, THREE.Object3D>;
});
/** What is round the driver, and what the steering wheel passes on its way out. */
const AROUND = ['chassis', 'halo', 'headrest', 'windscreen', 'engineCover', 'hoop', 'seat', 'harness', 'steeringColumn', 'steeringWheel', 'legPadding', 'throttlePedal', 'brakePedal', 'masterCylinders', 'heelRest', 'extinguisher', 'cockpitFloor', 'brakeLines', 'steeringRack'];
const MOVED = /steeringWheel|throttlePedal/;
function clashes(change: (part: (id: string) => THREE.Object3D) => void): string[] {
  const root = new THREE.Group();
  const parts = new Map<string, { wrapper: THREE.Object3D }>();
  for (const id of AROUND) {
    const wrapper = new THREE.Group().add(pack.get(id)!.clone(true));
    root.add(wrapper);
    parts.set(id, { wrapper });
  }
  change((id) => parts.get(id)!.wrapper.children[0]);
  root.updateMatrixWorld(true);
  return audit({ root, parts } as never).map((c) => `${c.a}|${c.b}`).filter((pair) => MOVED.test(pair));
}
const box = (o: THREE.Object3D): THREE.Box3 => {
  o.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(o, true);
  return new THREE.Box3(b.min.divideScalar(S), b.max.divideScalar(S));
};

describe('the cockpit of the formula car', () => {
  it('has a steering wheel of the size it states, behind nothing that is closer to the driver', () => {
    const b = box(pack.get('steeringWheel')!.clone(true));
    expect(Math.abs(b.max.z - b.min.z - STEER.width)).toBeLessThan(3);
    expect(Math.abs((b.max.y - b.min.y) * Math.hypot(COLUMN.dir.x, 0) - STEER.height)).toBeLessThan(12);
    // It comes off by a pull at the ring, which stands at least 50 mm behind the front edge of the opening (x = 520).
    expect(COLUMN.to[0]).toBeLessThan(520 - 50);
    expect(TURN).toBeGreaterThan(150);
    expect(TURN).toBeLessThan(220);
  });

  it('lets the steering wheel out through the halo without touching anything, and back to its place', () => {
    for (const t of [1.2, 1.8, 2.2, 2.5, 2.8, 3.1, 3.5, 4.5]) expect(clashes((part) => part('steeringWheel').position.add(wheelOff(t).at.clone().multiplyScalar(S))), `${t} s`).toEqual([]);
    const end = motions.find((m) => m.id === 'wheelOff')!.duration;
    for (const t of [0, end]) expect(wheelOff(t).at.length() + wheelOff(t).ring).toBeCloseTo(0);
    for (let t = 0; t < end; t += 0.01) expect(wheelOff(t + 0.01).at.distanceTo(wheelOff(t).at)).toBeLessThan(8);
    expect(wheelOff(5).at.y).toBeGreaterThan(300);
  });

  it('presses the throttle and pulls the paddle freely', () => {
    expect(
      clashes((part) => {
        poseThrottle(part('throttlePedal'), 1);
        posePaddle(part('steeringWheel'), 'up', 1);
        posePaddle(part('steeringWheel'), 'down', 1);
      }),
    ).toEqual([]);
    const o = pack.get('throttlePedal')!.clone(true);
    const before = box(o).max.x;
    poseThrottle(o, 1);
    // The pad goes forwards, the lever turns about its pivot by no more than a foot can.
    expect(box(o.getObjectByName('turn')!).max.x).toBeGreaterThan(THROTTLE.x);
    expect(before).toBeLessThan(THROTTLE.x + 70);
    poseThrottle(o, 0);
    expect(box(o).max.x).toBeCloseTo(before);
  });

  it('shows the gears one after the other, each up to its speed, and clears the display at rest', () => {
    expect([...GEARS].sort((a, b) => a - b)).toEqual(GEARS);
    expect(GEARS).toHaveLength(8);
    expect(GEARS[7]).toBeLessThanOrEqual(TOP_SPEED);
    let last = dashAt(0.01);
    let pulls = 0;
    for (let t = 0.02; t < 8.3; t += 0.01) {
      const d = dashAt(t);
      expect(d.speed).toBeGreaterThanOrEqual(last.speed - 1e-9);
      expect(d.speed - last.speed).toBeLessThan(2);
      if (d.gear !== last.gear) {
        expect(d.gear).toBe(last.gear + 1);
        expect(last.lights).toBe(15);
        expect(pullAt(t)).toBeGreaterThan(0.8);
        pulls++;
      }
      last = d;
    }
    expect(pulls).toBe(3);
    const wheel = pack.get('steeringWheel')!.clone(true);
    poseDash(wheel, dashAt(3));
    expect(wheel.getObjectByName('dash')!.children.length).toBeGreaterThan(3);
    expect(wheel.getObjectByName('idle')!.visible).toBe(false);
    poseDash(wheel, null);
    expect(wheel.getObjectByName('dash')).toBeUndefined();
    expect(wheel.getObjectByName('idle')!.visible).toBe(true);
  });

  it('keeps to the published rules for the padding, and holds the driver by the belts', () => {
    expect(PADDING).toBeGreaterThanOrEqual(25);
    // The padding reaches from the knees to some 100 mm behind the pedals.
    const b = box(pack.get('legPadding')!.clone(true));
    expect(b.min.x).toBeLessThan(640);
    expect(b.max.x).toBeGreaterThan(THROTTLE.x - 180);
    expect(RECLINE).toBeGreaterThan(30);
    expect(RECLINE).toBeLessThan(60);
    expect(beltForce(300)).toBeCloseTo(DRIVER * braking(300).g * G, 6);
  });
});
