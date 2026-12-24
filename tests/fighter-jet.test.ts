/** The fighter jet: the numbers in the code agree with the script that cuts the model, and with each other. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { solveSpeeds } from '../src/core/kinematics';
import { MAIN_AXLE, NOSE_AXLE, R_MAIN, R_NOSE, N_WHEEL, kmh } from '../src/mechanisms/fighter-jet/params';
import { V_BEST, WEIGHT, level, RHO, WING } from '../src/mechanisms/fighter-jet/physics';
import { SKIN, GEAR_DOORS } from '../src/mechanisms/fighter-jet/parts';

const jet = getMechanism('fighter-jet')!;
const script = readFileSync(resolve(__dirname, '../scripts/compress-jet.mjs'), 'utf8');

describe('fighter jet', () => {
  it('turns its wheels about the axles the script cuts them round', () => {
    const axle = (name: string): number[] => JSON.parse(new RegExp(`const ${name} = (\\[[^\\]]+\\])`).exec(script)![1]);
    expect(axle('MAIN_AXLE')).toEqual([MAIN_AXLE.x, MAIN_AXLE.y]);
    expect(axle('NOSE_AXLE')).toEqual([NOSE_AXLE.x, NOSE_AXLE.y]);
  });

  it('rolls without slipping: every tyre has the same speed on the ground', () => {
    const n = solveSpeeds(jet.kinematics, 1000);
    expect(n.get('wheelL')).toBeCloseTo(1000);
    expect(n.get('noseWheels')! * R_NOSE).toBeCloseTo(1000 * R_MAIN);
    expect(kmh(N_WHEEL)).toBeGreaterThan(290);
    expect(kmh(N_WHEEL)).toBeLessThan(320);
  });

  it('balances the forces in level flight, with the least drag at V_BEST', () => {
    for (const v of [300, 500, 900]) expect(0.5 * RHO * (v / 3.6) ** 2 * WING * level(v).cl).toBeCloseTo(WEIGHT);
    expect(level(V_BEST).drag).toBeLessThan(level(V_BEST - 20).drag);
    expect(level(V_BEST).drag).toBeLessThan(level(V_BEST + 20).drag);
  });

  it('has the parts its buttons take off, each side with its mirror image', () => {
    const ids = jet.parts.map((p) => p.id);
    for (const id of [...SKIN, ...GEAR_DOORS]) expect(ids).toContain(id);
    for (const id of ids) if (/[a-z]R$/.test(id)) expect(ids).toContain(id.replace(/R$/, 'L'));
  });

  it('names no maker or type in what the user reads', () => {
    const { credit, ...shown } = jet;
    expect(credit!.text.en).toContain('Rifeor');
    const words = JSON.stringify([shown.title, shown.subtitle, shown.loadingTips, shown.parts.map((p) => p.meta), shown.assembly, shown.quiz, shown.theory, shown.drawings.map((d) => [d.title, d.render(), d.notes])]);
    expect(words).not.toMatch(/mig|миг-|rsk|fulcrum/i);
  });
});
