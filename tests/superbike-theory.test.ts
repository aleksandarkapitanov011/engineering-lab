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
} from '../src/mechanisms/superbike/physics';
import { I_TOTAL } from '../src/mechanisms/superbike/params';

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
});

describe('superbike theory notebook', () => {
  it('has six pages, each with 3–5 sentences in both languages', () => {
    expect(theory).toHaveLength(6);
    expect(new Set(theory.map((p) => p.id)).size).toBe(6);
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
