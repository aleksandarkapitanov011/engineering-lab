import { describe, expect, it } from 'vitest';
import { fighterJet } from '../src/mechanisms/fighter-jet';
import { DRY } from '../src/mechanisms/fighter-jet/cycle';
import { TILT, TEETH } from '../src/mechanisms/fighter-jet/engine';
import { CUT, inEngine } from '../src/mechanisms/fighter-jet/drawings/engine';
import { TURN } from '../src/mechanisms/fighter-jet/drawings/legs';
import { SPEEDS, STROKES } from '../src/mechanisms/fighter-jet/drawings/scheme';
import { FLAP_LINE, SWEEP } from '../src/mechanisms/fighter-jet/drawings/wing';
import { WHEELBASE } from '../src/mechanisms/fighter-jet/params';
import { HINGES } from '../src/mechanisms/fighter-jet/surfaces';
import { setLang } from '../src/i18n';

const sheets = fighterJet.drawings;

describe('fighter jet: drawings', () => {
  it('has the diagrams, the general view, the engine, both legs and the wing', () => {
    expect(sheets.map((d) => d.id)).toEqual(['scheme', 'general', 'engine', 'main-leg', 'nose-leg', 'wing']);
  });

  it('the views are pen drawings of parts the model has', () => {
    const ids = new Set(fighterJet.parts.map((p) => p.id));
    for (const d of sheets.slice(1)) {
      const views = [...d.render().matchAll(/data-view3d="([^"]+)"/g)].map((m) => JSON.parse(decodeURIComponent(m[1])).spec);
      expect(views.length).toBeGreaterThanOrEqual(2);
      for (const v of views) {
        expect(v.ink).toBeTruthy();
        expect([...(v.parts ?? []), ...(v.hide ?? []), ...(v.ink.ghost ?? [])].filter((id) => !ids.has(id))).toEqual([]);
      }
    }
  });

  it('a balloon for every row of each parts list', () => {
    for (const d of sheets.slice(1)) {
      const svg = d.render();
      const rows = [...svg.matchAll(/<g data-note="([^"]+)"><rect class="hit" x="[^"]+" y="[^"]+" width="\d+" height="6.4"/g)].map((m) => m[1]);
      const balloons = [...svg.matchAll(/<circle class="hit" cx="[^"]+" cy="[^"]+" r="6.3"/g)].length;
      expect(rows.length).toBeGreaterThan(7);
      expect(new Set(rows).size).toBe(rows.length);
      expect(balloons).toBe(rows.length);
    }
  });

  for (const lang of ['bg', 'en'] as const) {
    for (const d of sheets) {
      it(`${d.id} (${lang}): renders an A3 sheet, everything tappable is explained and nothing explained is missing`, () => {
        setLang(lang);
        const svg = d.render();
        expect(svg.startsWith('<svg')).toBe(true);
        expect(svg).toContain('viewBox="0 0 420 297"');
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        const keys = new Set([...svg.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]));
        expect(keys.size).toBeGreaterThan(5);
        expect([...keys].filter((k) => !d.notes[k])).toEqual([]);
        expect(Object.keys(d.notes).filter((k) => !keys.has(k))).toEqual([]);
        expect(svg).toContain(`${sheets.indexOf(d) + 1}/6`);
        if (lang === 'en') expect(svg.replace(/<[^>]+>/g, ' ')).not.toMatch(/[Ѐ-ӿ]/);
        setLang('bg');
      });
    }
  }

  it('drawing numbers are unique', () => {
    const nums = sheets.map((d) => [...d.render().matchAll(/EL-FJ-\d{3}/g)].pop()![0]);
    expect(new Set(nums).size).toBe(nums.length);
  });

  it('the shafts turn as their teeth ask', () => {
    expect(SPEEDS.high / SPEEDS.pump).toBeCloseTo((TEETH.tower / TEETH.spool) * (TEETH.drive / TEETH.top) * (TEETH.pump / TEETH.main), 9);
    expect(SPEEDS.high / SPEEDS.pump).toBeCloseTo(2.1, 9);
  });

  it('strokes of the cylinders: long for the legs, short for the surfaces, never negative', () => {
    for (const s of [STROKES.mainLeg, STROKES.noseLeg]) expect(s).toBeGreaterThan(350);
    for (const s of [STROKES.stab, STROKES.rudder, STROKES.flap, STROKES.aileron, STROKES.airBrake]) {
      expect(s).toBeGreaterThan(5);
      expect(s).toBeLessThan(45);
    }
  });

  it('the engine is cut through its own axis', () => {
    for (const z of [-1500, 0, 1500, 2700]) expect(Math.abs(CUT.keep.reduce((s, k, i) => s + k * inEngine(z)[i], 0) - CUT.at)).toBeLessThan(0.5);
    const [a, b] = [inEngine(0), inEngine(2000)];
    expect((Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI).toBeCloseTo(TILT.down, 1);
    expect(DRY.st['3'].p).toBeGreaterThan(DRY.st['5'].p);
  });

  it('the smallest turn: the nose axle points at its middle', () => {
    expect((Math.atan2(WHEELBASE, TURN) * 180) / Math.PI).toBeCloseTo(30, 9);
  });

  it('the flap drawn lowered lies behind its hinge; the leading edge leans back more than the flap', () => {
    const z = 2090;
    const [a, b] = HINGES.flap;
    const x = a[0] + ((z - a[2]) / (b[2] - a[2])) * (b[0] - a[0]);
    expect(Math.max(...FLAP_LINE.map((p) => p[0]))).toBeLessThan(x + 40);
    expect(Math.min(...FLAP_LINE.map((p) => p[0]))).toBeGreaterThan(x - 800);
    expect(SWEEP.slat).toBeGreaterThan(35);
    expect(SWEEP.slat).toBeGreaterThan(SWEEP.flap);
  });
});
