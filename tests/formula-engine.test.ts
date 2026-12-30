/** The formula car's engine: published limits, the crank mechanism, valves, gears, masses, motions, and its way in from the car. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import '../src/mechanisms';
import { solveSpeeds } from '../src/core/kinematics';
import { getMechanism } from '../src/core/registry';
import { formulaCar } from '../src/mechanisms/formula-car';
import { formulaEngine } from '../src/mechanisms/formula-engine';
import castings from '../src/mechanisms/formula-engine/castings.json';
import { BODIES, LINKS, TURNS } from '../src/mechanisms/formula-engine/build';
import { MASS } from '../src/mechanisms/formula-engine/drawings/moving';
import { TIMES } from '../src/mechanisms/formula-engine/drawings/timing';
import { GATE_LIFT, gateAt, pedalAt, strokeAt } from '../src/mechanisms/formula-engine/motion';
import * as P from '../src/mechanisms/formula-engine/params';
import { ELECTRIC, fuelEnergy, intakeBar, power, torque } from '../src/mechanisms/formula-engine/physics';

const deg = Math.PI / 180;
const between = (v: number, lo: number, hi: number): void => {
  expect(v).toBeGreaterThanOrEqual(lo);
  expect(v).toBeLessThanOrEqual(hi);
};

describe('published limits', () => {
  it('keeps the sizes', () => {
    between(P.VOLUME, 1590, 1600);
    between(P.BORE, 79.9, 80.1);
    between(P.PITCH, 99, 103);
    between(P.ROD, 119.5, 120.5);
    between(2 * P.PIN_R, 18, 19);
    between(2 * P.VALVE.I.r, 32.5, 34.5);
    between(2 * P.VALVE.E.r, 27, 29);
    expect(P.DECK).toBeGreaterThanOrEqual(168);
    expect(2 * P.STEM_R).toBeGreaterThanOrEqual(4.95);
    expect(2 * P.MAIN.r).toBeGreaterThanOrEqual(44.95);
    expect(P.MAIN.w).toBeGreaterThanOrEqual(18.95);
    expect(2 * P.CRANKPIN.r).toBeGreaterThanOrEqual(41.95);
    expect(P.CRANKPIN.w / 2).toBeGreaterThanOrEqual(17.95);
    expect(2 * P.FACE).toBe(480);
  });
  it('keeps the turbocharger and the electric machine within theirs', () => {
    const { compressor, turbine, maxRpm, bar } = P.TURBO;
    between(2 * compressor.r, 100, 110);
    between(2 * turbine.r, 90, 100);
    expect(compressor.x - turbine.x).toBeLessThanOrEqual(175);
    expect(maxRpm).toBeLessThanOrEqual(150000);
    expect(P.MACHINE_RATIO * P.RPM.max).toBeLessThanOrEqual(60000);
    expect(ELECTRIC).toBeLessThanOrEqual(350);
    for (let n = P.RPM.idle; n <= P.RPM.max; n += 500) expect(intakeBar(n)).toBeLessThan(bar);
  });
  it('is not lighter than allowed where it moves', () => {
    expect(MASS.piston + MASS.pin + MASS.rings).toBeGreaterThanOrEqual(350);
    expect(MASS.rod).toBeGreaterThanOrEqual(320);
    expect(MASS.crank).toBeGreaterThanOrEqual(5.8);
  });
  it('burns no more fuel than allowed, and gains nothing over 10,500', () => {
    expect(fuelEnergy(10500)).toBe(3000);
    expect(fuelEnergy(8000)).toBeCloseTo(0.27 * 8000 + 165);
    expect(power(12500)).toBeCloseTo(power(10500));
    expect(torque(12500)).toBeLessThan(torque(10500));
  });
});

describe('crank mechanism', () => {
  it('has the stroke and the compression ratio it says', () => {
    for (const c of P.CYLINDERS) {
      expect(P.pistonPin(c, c.fire) - P.pistonPin(c, c.fire + Math.PI)).toBeCloseTo(P.STROKE);
      expect(P.pistonPin(c, c.fire) + P.COMP + P.SQUISH).toBeCloseTo(P.DECK);
    }
    expect((P.SWEPT + P.CHAMBER) / P.CHAMBER).toBeCloseTo(P.RATIO);
  });
  it('joins every rod to its crank pin and its piston at any angle', () => {
    for (const c of P.CYLINDERS)
      for (let a = 0; a < 720; a += 45) {
        const pin = P.crankPin(c.throwNo, a * deg);
        const [, y, z] = P.bank(c.side, 0, P.pistonPin(c, a * deg), 0);
        expect(Math.hypot(y - pin[0], z - pin[1])).toBeCloseTo(P.ROD, 6);
      }
  });
  it('fires all six in two turns, 90° and 150° apart', () => {
    expect([...P.FIRING].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    const at = P.CYLINDERS.map((c) => Math.round(c.fire / deg)).sort((a, b) => a - b);
    expect(at.map((a, i) => (at[(i + 1) % 6] - a + 720) % 720)).toEqual([90, 150, 90, 150, 90, 150]);
    expect(strokeAt(P.CYLINDERS[0], 0.1).stroke).toBe(0);
    expect(strokeAt(P.CYLINDERS[0], 2 * Math.PI + 0.1).stroke).toBe(2);
  });
});

describe('valves and gears', () => {
  it('opens and shuts the valves when the drawing says', () => {
    const c = P.CYLINDERS[0];
    const open = (k: P.Kind, a: number): boolean => P.valveLift(c, k, c.fire + a * deg) > 0;
    expect([open('I', 360 - TIMES.intakeOpens - 1), open('I', 360 - TIMES.intakeOpens + 6)]).toEqual([false, true]);
    expect([open('I', 540 + TIMES.intakeShuts - 6), open('I', 540 + TIMES.intakeShuts + 1)]).toEqual([true, false]);
    expect([open('E', 180 - TIMES.exhaustOpens - 1), open('E', 180 - TIMES.exhaustOpens + 6)]).toEqual([false, true]);
    expect([open('E', 360 + TIMES.exhaustShuts - 6), open('E', 360 + TIMES.exhaustShuts + 1)]).toEqual([true, false]);
    expect(TIMES.intakeOpens + TIMES.exhaustShuts).toBe(26);
  });
  it('meshes: the shafts of every pair stand half the sum of their teeth apart', () => {
    const place = new Map(BODIES.map((b) => [b.id, new THREE.Vector3(...b.origin)]));
    for (const l of LINKS) {
      if (l.kind !== 'external-gear') continue;
      const apart = place.get(l.from)!.distanceTo(place.get(l.to)!) / P.S;
      expect(apart, `${l.from}–${l.to}`).toBeCloseTo((1.5 * (l.zFrom + l.zTo)) / 2, 1);
    }
  });
  it('turns every camshaft at half the speed of the crankshaft, each bank’s two against each other', () => {
    for (const s of ['R', 'L']) {
      expect(Math.abs(TURNS.get(`camI${s}`)!)).toBeCloseTo(0.5);
      expect(TURNS.get(`camE${s}`)).toBeCloseTo(-TURNS.get(`camI${s}`)!);
    }
    expect(Math.abs(TURNS.get('machine')!)).toBeCloseTo(4.8);
  });
});

describe('in the app', () => {
  const way = formulaCar.closer!.find((c) => c.mechanism.id === 'formula-engine')!;
  it('opens from the car and from the catalogue', () => {
    expect(way.mechanism).toBe(formulaEngine);
    expect(getMechanism('formula-engine')).toBe(formulaEngine);
    const speeds = solveSpeeds(formulaEngine.kinematics, way.startRpm!);
    for (const r of formulaEngine.readouts) expect(r.value(speeds)).toMatch(/\d/);
  });
  it('is one part in the car, behind the tank and under the cover', () => {
    const steps = formulaCar.assembly.steps.map((s) => s.partId);
    expect(steps.indexOf('engine')).toBeLessThan(steps.indexOf('engineCover'));
    expect(formulaCar.parts.find((p) => p.id === 'fuelBay')!.fixed).toBe(true);
  });
  it('has parts with names of their own, on bodies that exist', () => {
    const bodies = new Set(BODIES.map((b) => b.id));
    for (const key of ['bg', 'en'] as const) {
      const all = formulaEngine.parts.map((p) => p.meta.name[key]);
      expect(all.filter((n, i) => all.indexOf(n) !== i), key).toEqual([]);
    }
    for (const p of formulaEngine.parts) {
      if (p.body) expect(bodies, p.id).toContain(p.body);
      expect(p.meta.func.bg.length, p.id).toBeGreaterThan(15);
      expect(p.meta.func.en!.length, p.id).toBeGreaterThan(15);
      for (const d of p.meta.dims) expect(d.value, p.id).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
  it('names no racing series, team or maker', () => {
    const said = JSON.stringify([formulaEngine.parts.map((p) => p.meta), formulaEngine.theory, formulaEngine.quiz, formulaEngine.title, formulaEngine.subtitle, formulaEngine.loadingTips]);
    expect(said).not.toMatch(/\bF1\b|Formula (1|One)|Формула 1|\bFIA\b|Ferrari|Mercedes|Honda|Renault|Audi|Red Bull/i);
  });
  it('lets the pedal and the wastegates go back to where they were', () => {
    expect(gateAt(0)).toBe(0);
    expect(gateAt(10)).toBe(0);
    expect(gateAt(6)).toBe(1);
    expect(pedalAt(9)).toBe(1);
    expect(GATE_LIFT).toBeGreaterThan(3);
  });
  it('draws its sections from the solids of today', () => {
    // The outlines are cut by scripts/draw-engine.mjs: the bore, the pin and the liners have to be there.
    const o = JSON.parse(readFileSync('src/mechanisms/formula-engine/outlines.json', 'utf8')) as Record<string, Record<string, number[][]>>;
    const wide = (l: number[][]): number => Math.max(...l.flat().filter((_, i) => i % 2 === 0));
    expect(wide(o.rodAcross.wristPin)).toBeCloseTo(P.PIN_R, 0);
    expect(wide(o.rodAcross.rings)).toBeCloseTo(P.BORE / 2, 0);
    expect(Object.keys(o.along)).toContain('block');
    expect(castings.volumes.block).toBeGreaterThan(1000);
  });
});
