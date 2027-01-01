/**
 * Plain bearing: the design point worked out by hand, the geometry of the ring and the shells, the parts, the
 * drawings, the notebook and the lesson.
 */
import { describe, expect, it } from 'vitest';
import { createMaterialKit } from '../src/three/materials';
import { ALPHA, AREA, B, CAP_BOLT, CLEARANCE, D, DEFAULT_CONFIG, HOUSING, J0, LIMITS, LOAD, PSI, RING, RING_DROP, RING_RATIO, RPM, SHELL, analyse, ringClearAngle, transitionAt } from '../src/mechanisms/plain-bearing/params';
import { OIL_LITRES, makeParts } from '../src/mechanisms/plain-bearing/parts';
import { assembly } from '../src/mechanisms/plain-bearing/assembly';
import { drawings } from '../src/mechanisms/plain-bearing/drawings';
import { bearingMass, heatCapacity } from '../src/mechanisms/plain-bearing/drawings/assembly';
import { shellMass } from '../src/mechanisms/plain-bearing/drawings/shell';
import { warmUp } from '../src/mechanisms/plain-bearing/theoryFigs';
import { GDT_NOTES } from '../src/ui/gdt';
import { lt, setLang } from '../src/i18n';
import { checkLesson, lessonAt } from '../src/core/education';
import { plainBearing } from '../src/mechanisms/plain-bearing';
import { dirAt, filmOf } from '../src/mechanisms/plain-bearing/film';
import { COLORS as FORCE_COLORS, RING_MASS } from '../src/mechanisms/plain-bearing/forces';
import { failureLoads } from '../src/mechanisms/plain-bearing/overload';
import { checksOf, labConfig } from '../src/mechanisms/plain-bearing/lab';
import { STAGES, speedAt, warmingOf } from '../src/mechanisms/plain-bearing/motion';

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
  it('has seven theory pages and a lesson whose printed answers match the engineering library', () => {
    expect(plainBearing.theory.map((t) => t.id)).toEqual(['wedge', 'sommerfeld', 'heat', 'ring', 'mixed', 'ladder', 'shell']);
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

describe('plain bearing – the Model-tab tools', () => {
  it('the film carries the load: its pressure sums to F against the load, whichever way the load is', () => {
    for (const dir of ['down', 'up'] as const) {
      const f = filmOf(J0, dir);
      let Fy = 0;
      let Fz = 0;
      const n = 180;
      const m = 20;
      for (let i = 0; i < n; i++)
        for (let k = 0; k < m; k++) {
          const psi = (2 * Math.PI * (i + 0.5)) / n;
          const p = f.p(psi, -1 + (2 * (k + 0.5)) / m);
          const u = dirAt(psi);
          const dA = (D / 2) * ((2 * Math.PI) / n) * (B / m);
          Fy -= p * u[1] * dA;
          Fz -= p * u[2] * dA;
        }
      expect(Fy * (dir === 'down' ? 1 : -1)).toBeCloseTo(LOAD, -2);
      expect(Math.abs(Fz)).toBeLessThan(0.01 * LOAD);
      // The thinnest film is off the load in the direction of rotation, as thin as the working point says.
      expect(f.h(f.psiMin)).toBeCloseTo(J0.point.h0, 6);
      expect(f.psiMin - f.psiLoad).toBeCloseTo((J0.point.film.beta * Math.PI) / 180, 6);
      expect(f.pMax).toBeCloseTo(J0.pMax, 0);
      // No pressure at the sides.
      expect(f.p(f.psiPeak, 1)).toBeCloseTo(0, 6);
    }
  });

  it('the forces: the pressure arrows stand round the loaded side, the bolts carry the load only towards the cap', () => {
    const down = plainBearing.forces!.evaluate({ load: 10, rpm: 1000, dir: 0 }, 0);
    const film = down.arrows.filter((a) => a.group === 'shaft' && a.color === FORCE_COLORS.film);
    expect(film.length).toBeGreaterThan(8);
    // Pushing the journal up, all of them.
    for (const a of film) expect(a.dir[1]).toBeGreaterThan(-0.2);
    const sum = film.reduce((s, a) => s + a.dir[1] * a.magnitude, 0);
    expect(sum).toBeGreaterThan(0);
    expect(down.arrows.some((a) => a.group === 'cap' && a.label.includes('F/2'))).toBe(false);
    const up = plainBearing.forces!.evaluate({ load: 10, rpm: 1000, dir: 1 }, 0);
    expect(up.arrows.filter((a) => a.group === 'shaft' && a.color === FORCE_COLORS.film).every((a) => a.dir[1] < 0.2)).toBe(true);
    expect(up.arrows.some((a) => a.group === 'cap' && a.label.includes('F/2'))).toBe(true);
    expect(up.warnings.some((w) => w.level === 'warn')).toBe(true);
    expect(down.checks.every((c) => c.safety >= c.required)).toBe(true);
    expect(RING_MASS).toBeGreaterThan(0.2);
    expect(RING_MASS).toBeLessThan(0.4);
  });

  it('the stress view paints the lining by the film and leaves the steel back out', () => {
    const r = plainBearing.stress!.evaluate({ load: 10, rpm: 1000, width: 60 }, 0, {});
    const lining = r.fields.find((f) => f.partId === 'shellLower')!;
    const f = filmOf(J0);
    const bore = (psi: number, x = 0): [number, number, number] => [x, (D / 2 + 0.05) * Math.cos(psi), (D / 2 + 0.05) * Math.sin(psi)];
    expect(lining.stress(bore(f.psiPeak))).toBeCloseTo(f.pMax, 1);
    expect(lining.stress(bore(f.psiPeak, B / 2))).toBeLessThan(0.05);
    expect(lining.stress([0, -SHELL.outerD / 2, 0])).toBe(0);
    expect(r.plots).toHaveLength(2);
    expect(r.checks[0].safety).toBeGreaterThan(2);
  });

  it('under overload the film goes first and the bearing seizes last', () => {
    const f = failureLoads(J0);
    expect(f.mixed).toBeGreaterThan(1.5 * LOAD);
    expect(f.mixed).toBeLessThan(f.pressure);
    expect(f.pressure).toBeLessThan(f.temperature);
    expect(f.temperature).toBeLessThan(f.lining);
    expect(f.lining).toBeLessThan(f.seizure);
    expect(analyse({ ...DEFAULT_CONFIG, load: f.mixed }).point.h0).toBeCloseTo(LIMITS.hLim, 2);
    const r = plainBearing.overload!.evaluate({ load: f.mixed / 1000 + 1 }, 0);
    expect(r.marks?.some((m) => m.partId === 'shellLower')).toBe(true);
  });

  it('the lab: the model by default, too hot when fast, thin film when heavy, unsteady when light', () => {
    const lab = plainBearing.lab!;
    const def = Object.fromEntries(lab.params.map((p) => [p.id, p.default]));
    expect(labConfig(def)).toEqual(DEFAULT_CONFIG);
    const level = (o: Record<string, number>) => checksOf(analyse(labConfig({ ...def, ...o }))).map((w) => w.level);
    expect(level({})[0]).toBe('ok');
    expect(level({ rpm: 3000 })).toContain('error');
    expect(level({ load: 20, rpm: 100 })).toContain('error');
    expect(level({ load: 2 })).toContain('warn');
    for (const pr of lab.presets) {
      const r = lab.evaluate({ ...def, ...pr.values });
      expect(r.values.length).toBeGreaterThan(8);
      expect(r.mechanism?.maxInputRpm).toBe(labConfig({ ...def, ...pr.values }).rpm);
    }
  });

  it('the start and stop: metal on metal at rest, floats cold at a few dozen min⁻¹, mixed friction much sooner when stopped warm', () => {
    const m = plainBearing.motions![0];
    expect(m.rates!(0.5)).toEqual({ shaft: 0, ring: 0 });
    expect(m.rates!((STAGES.warm + STAGES.run) / 2).shaft).toBe(1);
    // The ring starts after the shaft.
    const t = STAGES.rest + 0.3;
    expect(m.rates!(t).ring).toBeLessThan(m.rates!(t).shaft);
    expect(speedAt(STAGES.end - 0.1)).toBe(0);
    const warm = warmingOf(J0);
    expect(warm[warm.length - 1].T).toBeGreaterThan(J0.cfg.ambient + 0.97 * (J0.point.T - J0.cfg.ambient));
    expect(warm[warm.length - 1].s / 3600).toBeGreaterThan(0.5);
    expect(transitionAt(J0.cfg, J0.point.T)).toBeGreaterThan(4 * transitionAt(J0.cfg, J0.cfg.ambient));
    for (const lang of ['bg', 'en'] as const) {
      setLang(lang);
      for (let s = 0; s < STAGES.end; s += 0.5) expect(lt(m.captionAt!(s)).length).toBeGreaterThan(20);
    }
    setLang('bg');
  });
});
