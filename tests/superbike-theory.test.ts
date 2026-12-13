import { describe, expect, it } from 'vitest';
import { theory } from '../src/mechanisms/superbike/theory';
import {
  DISPLACEMENT,
  PEAK,
  STOPPIE_G,
  V_POWER,
  V_REV,
  WHEELIE_F,
  WHEELIE_G,
  powerNeeded,
  speedKmh,
  totalRatio,
  tractive,
  wheelLoads,
  CHAIN_STRENGTH,
  CLUTCH_F,
  CLUTCH_T,
  F_NAT,
  OVERLAP,
  VALVES,
  chainPull,
  clutchTorque,
  leanBike,
  leanIdeal,
  polygonEffect,
  valveAccel,
  valveLift,
  wheelRate,
} from '../src/mechanisms/superbike/physics';
import { I_TOTAL } from '../src/mechanisms/superbike/params';
import { CYLS, valveLift as engineLift } from '../src/mechanisms/superbike/engine';

describe('superbike physics', () => {
  it('engine: 81 × 53.5 mm, four cylinders ≈ 1103 cm³, peak power near the red line', () => {
    expect(DISPLACEMENT).toBeCloseTo(1103, 0);
    expect(PEAK.p / 1000).toBeGreaterThan(150);
    expect(PEAK.p / 1000).toBeLessThan(170);
    expect(PEAK.n).toBeGreaterThan(12500);
  });

  it('6th gear matches the overall ratio of the model and the speeds grow gear by gear', () => {
    expect(totalRatio(5)).toBeCloseTo(I_TOTAL, 10);
    for (let k = 1; k < 6; k++) expect(speedKmh(14000, k)).toBeGreaterThan(speedKmh(14000, k - 1));
    expect(V_REV).toBeGreaterThan(290);
    expect(V_REV).toBeLessThan(330);
  });

  it('1st and 2nd gear can lift the front wheel, 3rd and up cannot', () => {
    expect(WHEELIE_G).toBeGreaterThan(1);
    expect(tractive(9500, 0)).toBeGreaterThan(WHEELIE_F);
    expect(tractive(9500, 1)).toBeGreaterThan(WHEELIE_F);
    expect(tractive(9500, 2)).toBeLessThan(WHEELIE_F);
  });

  it('braking moves load to the front and unloads the rear at the stoppie limit', () => {
    const still = wheelLoads(0);
    const hard = wheelLoads(-1);
    expect(hard.front + hard.rear).toBeCloseTo(still.front + still.rear, 6);
    expect(hard.front).toBeGreaterThan(still.front);
    expect(wheelLoads(-STOPPIE_G).rear).toBeCloseTo(0, 6);
  });

  it('drag power grows with the cube of the speed and limits the top speed above the rev limiter', () => {
    const ratio = powerNeeded(300) / powerNeeded(150);
    expect(ratio).toBeGreaterThan(7);
    expect(ratio).toBeLessThan(8);
    expect(V_POWER).toBeGreaterThan(V_REV);
  });

  it('clutch: the spring force carries the torque on the basket with 30 % reserve', () => {
    expect(clutchTorque(CLUTCH_F) / CLUTCH_T).toBeCloseTo(1.3, 9);
    expect(CLUTCH_F).toBeGreaterThan(1000);
    expect(CLUTCH_F).toBeLessThan(6000);
  });

  it('valves: closed outside their event, full lift in the middle, 40° overlap round the TDC of the gas exchange', () => {
    const v = VALVES.intake;
    expect(valveLift(v, v.open - 1)).toBe(0);
    expect(valveLift(v, v.open + v.dur / 2)).toBeCloseTo(v.lift, 9);
    expect(OVERLAP).toBe(40);
    // The same lift law as the model's cams (engine.ts), cylinder 1 fires at 0°.
    for (let a = 0; a < 720; a += 7) {
      expect(valveLift(VALVES.intake, a)).toBeCloseTo(engineLift(CYLS[0], 'I', a * (Math.PI / 180)), 6);
      expect(valveLift(VALVES.exhaust, a)).toBeCloseTo(engineLift(CYLS[0], 'E', a * (Math.PI / 180)), 6);
    }
    expect(valveLift(VALVES.exhaust, 360) > 0 && valveLift(v, 360) > 0).toBe(true);
    expect(valveAccel(14000) / 9.81).toBeGreaterThan(1000);
  });

  it('chain: the polygon effect is far smaller on the big sprocket, the pull stays under the strength', () => {
    expect(polygonEffect(15)).toBeCloseTo(1 - Math.cos(Math.PI / 15), 12);
    expect(polygonEffect(41)).toBeLessThan(polygonEffect(15) / 5);
    expect(chainPull(0)).toBeLessThan(CHAIN_STRENGTH);
    expect(chainPull(5)).toBeLessThan(chainPull(0));
  });

  it('suspension: rising rate, natural frequency about 2 Hz', () => {
    expect(wheelRate(120)).toBeGreaterThan(wheelRate(0));
    expect(F_NAT).toBeGreaterThan(1.5);
    expect(F_NAT).toBeLessThan(2.5);
  });

  it('lean: the round tyre makes the bike lean further than atan(v²/gR)', () => {
    expect(leanIdeal(25, 60)).toBeCloseTo(Math.atan(625 / (9.81 * 60)), 12);
    expect(leanBike(25, 60)).toBeGreaterThan(leanIdeal(25, 60));
    expect(leanBike(1, 60)).toBeCloseTo(0, 2);
  });
});

describe('superbike theory notebook', () => {
  it('has eleven pages, each with 3–5 sentences in both languages', () => {
    expect(theory).toHaveLength(11);
    expect(new Set(theory.map((p) => p.id)).size).toBe(11);
    for (const p of theory) {
      expect(p.sentences.length).toBeGreaterThanOrEqual(3);
      expect(p.sentences.length).toBeLessThanOrEqual(5);
      for (const s of [p.title, ...p.sentences]) {
        expect(s.en).toBeTruthy();
        expect(s.en).not.toMatch(/[Ѐ-ӿ]/);
        expect(s.bg).not.toMatch(/NaN|undefined|Infinity/);
      }
      expect(p.formula).not.toMatch(/[Ѐ-ӿ]/);
    }
  });
});
