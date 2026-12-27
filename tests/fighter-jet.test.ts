/** The fighter jet: the numbers in the code agree with the script that cuts the model, and with each other. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { MAIN_AXLE, NOSE_AXLE, R_MAIN, R_NOSE } from '../src/mechanisms/fighter-jet/params';
import { motions, TAXI, TURNS, wheelTurn } from '../src/mechanisms/fighter-jet/motion';
import { V_BEST, WEIGHT, level, RHO, WING } from '../src/mechanisms/fighter-jet/physics';
import { ELECTRICS, electricParts } from '../src/mechanisms/fighter-jet/electrics';
import { AIR_PARTS, FUEL_PARTS, HYDRAULIC_PARTS, ON_SKIN, systemParts } from '../src/mechanisms/fighter-jet/systems';
import { cushions, pedal, pedalAxle } from '../src/mechanisms/fighter-jet/cockpit';
import { CANOPY, ENGINE_COVERS, GEAR_DOORS, SKIN } from '../src/mechanisms/fighter-jet/parts';

const jet = getMechanism('fighter-jet')!;
const script = readFileSync(resolve(__dirname, '../scripts/compress-jet.mjs'), 'utf8');

/** Pieces of the right engine that stand; the left engine is one part. */
const ENGINE = ['fanCase', 'frame', 'compressorCase', 'combustor', 'turbineCase', 'exhaust', 'bypass', 'afterburner', 'gearbox', 'mounts'].map((id) => `${id}R`);

describe('fighter jet', () => {
  it('turns its wheels about the axles the script cuts them round', () => {
    const axle = (name: string): number[] => JSON.parse(new RegExp(`const ${name} = (\\[[^\\]]+\\])`).exec(script)![1]);
    expect(axle('MAIN_AXLE')).toEqual([MAIN_AXLE.x, MAIN_AXLE.y]);
    expect(axle('NOSE_AXLE')).toEqual([NOSE_AXLE.x, NOSE_AXLE.y]);
  });

  it('rolls without slipping when it taxis: every tyre has the same speed on the ground', () => {
    const nose = wheelTurn('nose', 1) * R_NOSE;
    expect(Math.abs(nose / (wheelTurn('main', 1) * R_MAIN) - 1)).toBeLessThan(0.001);
    expect((wheelTurn('main', 1) * R_MAIN * 3.6) / 1000).toBeCloseTo(TAXI);
    // One run is a whole number of turns: the loop does not jump.
    const run = motions.find((m) => m.id === 'taxi')!.duration;
    expect(wheelTurn('main', run) / (2 * Math.PI)).toBeCloseTo(TURNS.main);
    expect(Number.isInteger(TURNS.main) && Number.isInteger(TURNS.nose)).toBe(true);
  });

  it('balances the forces in level flight, with the least drag at V_BEST', () => {
    for (const v of [300, 500, 900]) expect(0.5 * RHO * (v / 3.6) ** 2 * WING * level(v).cl).toBeCloseTo(WEIGHT);
    expect(level(V_BEST).drag).toBeLessThan(level(V_BEST - 20).drag);
    expect(level(V_BEST).drag).toBeLessThan(level(V_BEST + 20).drag);
  });

  it('has the parts its buttons take off, and the airframe the same on both sides', () => {
    const ids = jet.parts.map((p) => p.id);
    for (const id of [...SKIN, ...CANOPY, ...GEAR_DOORS, ...ENGINE_COVERS, ...ELECTRICS]) expect(ids).toContain(id);
    for (const p of jet.parts) if (/[a-z]R$/.test(p.id) && !p.body && !ENGINE.includes(p.id)) expect(ids).toContain(p.id.replace(/R$/, 'L'));
  });

  it('explains every part of the electrical system, in both languages, each under a name of its own', () => {
    const parts = electricParts();
    for (const lang of ['bg', 'en'] as const) {
      expect(new Set(jet.parts.map((p) => p.meta.name[lang])).size).toBe(jet.parts.length);
      for (const p of parts) expect(p.meta.func?.[lang]?.length ?? 0, p.id).toBeGreaterThan(40);
    }
    for (const p of parts) expect(p.meta.dims!.length, p.id).toBeGreaterThan(0);
    // The frames stay when the wiring goes: they belong to the airframe.
    expect(ELECTRICS).not.toContain('frames');
    expect(ELECTRICS).toHaveLength(parts.length - 1);
  });

  it('explains every part of the fuel, hydraulic and air systems, and puts each behind one button at most', () => {
    const parts = systemParts();
    for (const lang of ['bg', 'en'] as const) for (const p of parts) expect(p.meta.func?.[lang]?.length ?? 0, p.id).toBeGreaterThan(40);
    for (const p of parts) expect(p.meta.dims!.length, p.id).toBeGreaterThan(0);
    // Every part of the jet is taken off by one button only; what stands on the skin goes with the skin.
    const taken = jet.toggles!.flatMap((t) => t.parts);
    expect(new Set(taken).size).toBe(taken.length);
    for (const id of [...FUEL_PARTS, ...HYDRAULIC_PARTS, ...AIR_PARTS, ...ON_SKIN]) expect(taken).toContain(id);
    expect(SKIN).toEqual(expect.arrayContaining(ON_SKIN));
    // Only the parachute's box, inside the tail, has no button.
    expect(parts.map((p) => p.id).filter((id) => !taken.includes(id))).toEqual(['parachute']);
  });

  it('puts cushions and straps inside the seat, and pedals inside the cockpit', () => {
    const inside = (shape: ReturnType<typeof cushions>, lo: number[], hi: number[]): void => {
      for (const g of Object.values(shape).flat()) {
        g.computeBoundingBox();
        const { min, max } = g.boundingBox!;
        min.toArray().forEach((v, i) => expect(v).toBeGreaterThan(lo[i]));
        max.toArray().forEach((v, i) => expect(v).toBeLessThan(hi[i]));
      }
    };
    // Measured on the model (mm): between the sides of the seat; between the floor and the wall ahead of the feet.
    inside(cushions(), [7925, 2145, -199], [8380, 2815, 199]);
    for (const piece of [pedalAxle(), pedal(1), pedal(-1)]) inside(piece, [8850, 1895, -250], [9000, 2060, 250]);
  });

  it('names no maker or type in what the user reads', () => {
    const { credit, ...shown } = jet;
    expect(credit!.text.en).toContain('Rifeor');
    const words = JSON.stringify([shown.title, shown.subtitle, shown.loadingTips, shown.parts.map((p) => p.meta), shown.assembly, shown.quiz, shown.theory, shown.drawings.map((d) => [d.title, d.render(), d.notes])]);
    expect(words).not.toMatch(/mig|миг-|rsk|fulcrum/i);
  });
});
