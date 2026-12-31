/**
 * Plain bearing: the design point worked out by hand, the geometry of the ring and the shells, the parts, the
 * drawings, the notebook and the lesson.
 */
import { describe, expect, it } from 'vitest';
import { createMaterialKit } from '../src/three/materials';
import { ALPHA, AREA, B, CAP_BOLT, CLEARANCE, D, DEFAULT_CONFIG, HOUSING, J0, LIMITS, LOAD, PSI, RING, RING_DROP, RING_RATIO, RPM, SHELL, analyse, ringClearAngle } from '../src/mechanisms/plain-bearing/params';
import { OIL_LITRES, makeParts } from '../src/mechanisms/plain-bearing/parts';
import { assembly } from '../src/mechanisms/plain-bearing/assembly';
import { drawings } from '../src/mechanisms/plain-bearing/drawings';
import { bearingMass, heatCapacity } from '../src/mechanisms/plain-bearing/drawings/assembly';
import { shellMass } from '../src/mechanisms/plain-bearing/drawings/shell';
import { warmUp } from '../src/mechanisms/plain-bearing/theoryFigs';
import { GDT_NOTES } from '../src/ui/gdt';
import { setLang } from '../src/i18n';
import { checkLesson, lessonAt } from '../src/core/education';
import { plainBearing } from '../src/mechanisms/plain-bearing';

describe('plain bearing – the calculation', () => {
  it('works out the design point by hand', () => {
    expect(CLEARANCE).toEqual({ min: 80, max: 119 });
    expect(PSI.mean * 1000).toBeCloseTo(1.244, 3);
    expect(J0.pMean).toBeCloseTo(LOAD / (B * D), 6);
    expect(J0.v).toBeCloseTo((Math.PI * D * RPM) / 60000, 6);
    expect(J0.c).toBeCloseTo(49.75, 2);
    // The heat balance: the friction leaves through the housing at the working temperature.
    const P = J0.point;
    expect(P.Pf).toBeCloseTo(ALPHA * AREA * (P.T - DEFAULT_CONFIG.ambient), 0);
    expect(P.T).toBeGreaterThan(65);
    expect(P.T).toBeLessThan(LIMITS.TLim);
    expect(P.h0).toBeCloseTo(J0.c * (1 - P.film.eps), 6);
    expect(J0.Sh).toBeGreaterThan(1.5);
    expect(J0.Tf).toBeCloseTo((P.mu * LOAD * D) / 2000, 6);
    expect(J0.pMax).toBeLessThan(10);
  });

  it('runs hotter but thinner as the speed, the oil and the clearance change', () => {
    const fast = analyse({ ...DEFAULT_CONFIG, rpm: 1500 });
    const slow = analyse({ ...DEFAULT_CONFIG, rpm: 300 });
    const thin = analyse({ ...DEFAULT_CONFIG, vg: 32 });
    expect(fast.point.T).toBeGreaterThan(LIMITS.TLim);
    expect(slow.point.T).toBeLessThan(J0.point.T);
    expect(thin.point.h0).toBeLessThan(J0.point.h0);
    expect(thin.nTransition).toBeGreaterThan(J0.nTransition);
    expect(J0.nTransition).toBeLessThan(RPM / 2);
    // The cold oil is thicker: a thicker film, more friction.
    expect(J0.cold.h0).toBeGreaterThan(J0.point.h0);
    expect(J0.cold.Pf).toBeGreaterThan(J0.point.Pf);
    const tight = analyse({ ...DEFAULT_CONFIG, psi: PSI.min });
    const loose = analyse({ ...DEFAULT_CONFIG, psi: PSI.max });
    expect(tight.point.T).toBeGreaterThan(loose.point.T);
  });

  it('warms up from cold towards the balance and draws the cap down to the VDI torque', () => {
    const run = warmUp();
    expect(run[0].T).toBe(DEFAULT_CONFIG.ambient);
    const last = run[run.length - 1];
    expect(Math.abs(last.T - J0.point.T)).toBeLessThan(1.5);
    for (let i = 1; i < run.length; i++) expect(run[i].T).toBeGreaterThanOrEqual(run[i - 1].T - 1e-9);
    expect(heatCapacity() / (ALPHA * AREA) / 3600).toBeGreaterThan(0.8);
    expect(CAP_BOLT.torque).toBe(180);
  });
});

describe('plain bearing – the geometry', () => {
  it('hangs the ring through the window of the upper shell into the oil, clear of the walls', () => {
    expect(SHELL.windowDeg).toBeGreaterThan(ringClearAngle());
    const bottom = -RING_DROP - RING.innerD / 2 - RING.section;
    expect(bottom).toBeLessThan(HOUSING.oilY);
    expect(bottom).toBeGreaterThan(HOUSING.sumpY);
    expect(RING.innerD / 2 + RING.section).toBeLessThan(HOUSING.halfWidth - HOUSING.wall);
    expect(RING_RATIO).toBeCloseTo((D / RING.innerD) * 0.5, 9);
    expect(OIL_LITRES).toBeGreaterThan(0.3);
    expect(OIL_LITRES).toBeLessThan(0.6);
  });

  it('builds every part, and the assembly mounts each part but the base once', () => {
    const kit = createMaterialKit();
    const parts = makeParts();
    const ids = parts.map((p) => p.id);
    for (const p of parts) expect(p.build({ materials: kit })).toBeTruthy();
    for (const s of assembly.steps) {
      expect(ids).toContain(s.partId);
      for (const r of s.requires) expect(ids).toContain(r);
    }
    const stepped = assembly.steps.map((s) => s.partId);
    expect(new Set(stepped).size).toBe(stepped.length);
    expect([...stepped, 'base'].sort()).toEqual([...ids].sort());
  });
});

describe('plain bearing – the drawings', () => {
  it('has the assembly, the shell and the calculation sheet', () => {
    expect(drawings.map((d) => d.id)).toEqual(['assembly', 'shell', 'calculation']);
  });

  for (const lang of ['bg', 'en'] as const) {
    for (const d of drawings) {
      it(`${d.id} (${lang}): an A3 sheet where every tappable element has an explanation`, () => {
        setLang(lang);
        const svg = d.render();
        expect(svg.startsWith('<svg')).toBe(true);
        expect(svg).toContain('viewBox="0 0 420 297"');
        expect(svg).not.toMatch(/NaN|undefined|Infinity/);
        const keys = [...svg.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]);
        expect(keys.length).toBeGreaterThan(8);
        expect([...new Set(keys)].filter((k) => !d.notes[k] && !GDT_NOTES[k])).toEqual([]);
        expect(svg).toContain(`MD-PB-00${drawings.indexOf(d) + 1}`);
        expect(svg).toContain(`${drawings.indexOf(d) + 1}/3`);
        setLang('bg');
      });
    }
  }

  it('the bearing weighs about 30 kg and one shell under a kilogram', () => {
    expect(bearingMass()).toBeGreaterThan(25);
    expect(bearingMass()).toBeLessThan(36);
    expect(shellMass()).toBeGreaterThan(0.5);
    expect(shellMass()).toBeLessThan(1);
  });
});

describe('plain bearing – the notebook and the lesson', () => {
  it('has five theory pages and a lesson whose printed answers match the engineering library', () => {
    expect(plainBearing.theory.map((t) => t.id)).toEqual(['wedge', 'sommerfeld', 'heat', 'ring', 'mixed']);
    expect(checkLesson(plainBearing.lesson!)).toEqual([]);
    expect(plainBearing.quiz).toBe(plainBearing.lesson!.quiz);
    for (const l of ['beginner', 'intermediate', 'engineer'] as const) expect(lessonAt(plainBearing.lesson!, l).quiz.length).toBeGreaterThanOrEqual(3);
  });

  it('the theory pages print no stray numbers in either language', () => {
    for (const t of plainBearing.theory) {
      for (const s of [t.title, ...t.sentences, t.annotations?.caption, t.annotations?.formulaNote, t.annotations?.sticky]) {
        if (!s) continue;
        expect(s.bg + s.en).not.toMatch(/NaN|undefined|Infinity/);
        expect(s.en).not.toMatch(/\d,\d/);
        expect(s.en).not.toMatch(/'/);
      }
    }
  });

  it('the exercises give the answers their explanations print', () => {
    const solve = (id: string) => {
      const x = plainBearing.lesson!.exercises.find((e) => e.id === id)!;
      return x.solve(Object.fromEntries(x.given.map((g) => [g.symbol, g.value])));
    };
    expect(solve('pressure-25')).toBeCloseTo(3.125, 3);
    expect(solve('speed-120')).toBeCloseTo(9.42, 2);
    expect(solve('psi-60')).toBeCloseTo(1.5, 6);
    expect(solve('friction-power')).toBeCloseTo(160, 6);
    expect(solve('housing-temp')).toBeCloseTo(69.4, 1);
    expect(solve('petroff-light')).toBeCloseTo(0.094, 3);
  });

  it('has a cover sketch and a catalogue picture', () => {
    expect(plainBearing.coverSketch!()).toContain('<svg');
    expect(plainBearing.preview).toBeDefined();
  });
});
