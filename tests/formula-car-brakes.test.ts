/** Brakes of the formula car: sizes within the published limits of the class, torque, energy, and what the motion shows. */
import { describe, expect, it } from 'vitest';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { BRAKES } from '../src/mechanisms/formula-car/brakes';
import { STOP, pressAt, speedAt } from '../src/mechanisms/formula-car/motion';
import type { Axle } from '../src/mechanisms/formula-car/params';
import { CG, G, MASS, MU, P_MACHINE, WEIGHT, brakeTorque, braking, downforce, footForce, stop } from '../src/mechanisms/formula-car/physics';

describe('brakes of the formula car', () => {
  it('keep to the published limits: discs, pistons, torque of the rear brakes', () => {
    const limits: Record<Axle, [number, number]> = { front: [325, 345], rear: [260, 280] };
    for (const axle of ['front', 'rear'] as Axle[]) {
      const b = BRAKES[axle];
      expect(b.D).toBeGreaterThanOrEqual(limits[axle][0]);
      expect(b.D).toBeLessThanOrEqual(limits[axle][1]);
      expect(b.t).toBeLessThanOrEqual(34);
      expect(b.pistons.length).toBeLessThanOrEqual(4);
      // The pads lie on the disc and the pistons push on the pads.
      expect(b.pad.r[1]).toBeLessThan(b.D / 2);
      expect(b.pad.r[0]).toBeGreaterThan(b.bore);
      expect(b.rp - b.piston / 2).toBeGreaterThan(b.pad.r[0]);
      expect(b.rp + b.piston / 2).toBeLessThan(b.pad.r[1]);
    }
    // Without the electric machine the rear brakes must reach 2500 N·m at no more than 150 bar.
    expect(brakeTorque('rear', 150)).toBeGreaterThan(2500);
  });

  it('brake as hard as the tyres hold, and never harder than the front calipers can', () => {
    for (const v of [80, 150, 300]) {
      const b = braking(v);
      expect(b.force).toBeCloseTo(MU * (WEIGHT + downforce(v)), 3);
      expect(b.g).toBeCloseTo(b.force / (MASS * G), 6);
      expect(b.front).toBeGreaterThan(CG.front);
      expect(brakeTorque('front', b.bar.front)).toBeCloseTo(b.torque.front, 3);
      expect(brakeTorque('rear', b.bar.rear) + b.machine).toBeCloseTo(b.torque.rear, 3);
      expect(b.bar.front).toBeLessThan(150);
      expect(b.bar.rear).toBeLessThan(150);
    }
    // At 100 km/h the machine alone can slow the rear wheels, at 300 it cannot.
    expect(braking(100).bar.rear).toBeCloseTo(0);
    expect(braking(300).bar.rear).toBeGreaterThan(50);
    // A leg can do it: some 1 to 2 kN on the pedal.
    expect(footForce(braking(300).bar.front, braking(300).bar.front)).toBeGreaterThan(800);
    expect(footForce(braking(300).bar.front, braking(300).bar.front)).toBeLessThan(2200);
  });

  it('take away exactly the energy of motion', () => {
    const s = stop(STOP.from, STOP.to);
    expect(s.energy / ((MASS / 2) * ((STOP.from / 3.6) ** 2 - (STOP.to / 3.6) ** 2))).toBeCloseTo(1, 2);
    expect(s.machine).toBeLessThanOrEqual(P_MACHINE * s.t * 1.001);
    expect(s.front + s.machine).toBeLessThan(s.energy);
  });

  it('are shown from full speed down and back, without a jump, and end as they began', () => {
    const motion = getMechanism('formula-car')!.motions!.find((m) => m.id === 'brake')!;
    const end = motion.duration!;
    for (const f of [pressAt, speedAt]) for (let t = 0; t < end; t += 0.01) expect(Math.abs(f(t + 0.01) - f(t))).toBeLessThan(0.06);
    expect(speedAt(5)).toBeCloseTo(STOP.to / STOP.from);
    expect([pressAt(0), pressAt(end), speedAt(0), speedAt(end)]).toEqual([0, 0, 1, 1]);
  });
});
