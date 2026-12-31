/**
 * Splined joint: the reference case worked out by hand, the shift positions, the parts and the drawings.
 */
import { describe, expect, it } from 'vitest';
import { createMaterialKit } from '../src/three/materials';
import { A, CHAMFER, DEFAULT_CONFIG, DM, GEAR1, GEAR2, H_BEAR, HUB_L, HUB_Z, J0, SPLINE, TRAVEL, Z, analyse } from '../src/mechanisms/splined-hub/params';
import { FORK_X, makeParts } from '../src/mechanisms/splined-hub/parts';
import { assembly } from '../src/mechanisms/splined-hub/assembly';
import { drawings } from '../src/mechanisms/splined-hub/drawings';
import { gearMass } from '../src/mechanisms/splined-hub/drawings/assembly';
import { GDT_NOTES } from '../src/ui/gdt';
import { setLang } from '../src/i18n';
import { checkLesson, lessonAt } from '../src/core/education';
import { splinedHub } from '../src/mechanisms/splined-hub';

describe('splined joint – the calculation', () => {
  it('works out the reference case by hand', () => {
    // 11 kW at 250 min⁻¹: T = 9549 · 11 / 250 = 420.2 N·m.
    expect(J0.T).toBeCloseTo(420.17, 1);
    // 8 × 42 × 48: dm = 45, h′ = 3 − 2 · 0.4 = 2.2.
    expect(SPLINE).toEqual({ N: 8, d: 42, D: 48, B: 8 });
    expect(DM).toBe(45);
    expect(H_BEAR).toBeCloseTo(3 - 2 * CHAMFER, 9);
    // p = 2T / (dm · h′ · L · z · φ) = 840 338 / (45 · 2.2 · 54 · 8 · 0.75) = 26.2 MPa.
    expect(J0.p).toBeCloseTo(840338 / (45 * 2.2 * 54 * 8 * 0.75), 2);
    expect(J0.p).toBeCloseTo(26.2, 1);
    // Shifted at a standstill: 40 MPa allowed, S = 1.53; 35 mm of hub would do.
    expect(J0.S).toBeCloseTo(40 / J0.p, 9);
    expect(J0.holds).toBe(true);
    expect(J0.Lneeded).toBeCloseTo((HUB_L * J0.p) / 40, 9);
    expect(J0.Tallow).toBeCloseTo(641.5, 1);
  });

  it('fails when shifted under load, and holds easily as a fixed hub', () => {
    const load = analyse({ ...DEFAULT_CONFIG, mode: 'load' });
    expect(load.S).toBeLessThan(0.5);
    expect(load.holds).toBe(false);
    expect(analyse({ ...DEFAULT_CONFIG, mode: 'fixed' }).S).toBeGreaterThan(3.5);
    // The pressure falls with the hub length; the torque the joint takes grows with it.
    const long = analyse({ ...DEFAULT_CONFIG, hubL: 80 });
    expect(long.p).toBeCloseTo((J0.p * HUB_L) / 80, 9);
    expect(long.Tallow).toBeGreaterThan(J0.Tallow);
  });

  it('compares the spline with a key and shows the small numbers next to the pressure', () => {
    // One key 12 × 8 in the same hub: 2T / (d · (h − t1) · lw) = 840 338 / (42 · 3 · 42) = 159 MPa – six times the spline.
    expect(J0.key).toMatchObject({ b: 12, h: 8, t1: 5 });
    expect(J0.keyP).toBeCloseTo(840338 / (42 * 3 * 42), 1);
    expect(J0.keyP / J0.p).toBeGreaterThan(6);
    expect(J0.tau).toBeCloseTo(7.2, 1);
    expect(J0.tauShaft).toBeCloseTo((16 * J0.T * 1000) / (Math.PI * 42 ** 3), 9);
    // Shifting under the full torque: μ · 2T / dm = 2.2 kN on the fork.
    expect(J0.shiftForce).toBeCloseTo(2241, 0);
  });

  it('takes the clearances and the play from the ISO 14 sliding fit', () => {
    expect(J0.clearance.d).toEqual({ min: 25, max: 75 });
    expect(J0.clearance.D).toEqual({ min: 320, max: 580 });
    expect(J0.clearance.B).toEqual({ min: 40, max: 188 });
    // The width clearance turns the hub by 0.040 … 0.188 mm on the 22.5 mm radius: up to 0.5 mm at the pitch circle.
    expect(J0.play.max).toBeCloseTo(0.188 / 22.5, 9);
    expect(J0.backlashAdd.max).toBeCloseTo(0.5013, 3);
  });

  it('meshes the gears at their centre distance and gives the output', () => {
    expect(A).toBe(135);
    expect(GEAR1.d).toBe(GEAR1.m * GEAR1.z);
    expect(GEAR2.d).toBe(GEAR2.m * GEAR2.z);
    expect(J0.n2).toBe(200);
    expect(J0.T2).toBeCloseTo((J0.T * 50) / 40, 9);
    expect(J0.Ftooth).toBeCloseTo((2000 * J0.T) / 120, 9);
  });
});

describe('splined joint – the geometry', () => {
  it('keeps the gear on the spline in both positions and out of mesh in neutral', () => {
    // In mesh the teeth face the mating gear exactly; in neutral they are clear of it.
    expect(Z.engaged + HUB_Z.start).toBe(14);
    expect(Z.engaged + HUB_Z.teethEnd).toBe(14 + GEAR2.b);
    expect(Z.neutral + HUB_Z.start).toBeGreaterThan(14 + GEAR2.b + 10);
    expect(Z.engaged + HUB_Z.start).toBeGreaterThan(Z.splineStart);
    expect(Z.neutral + HUB_Z.end).toBeLessThan(Z.splineEnd);
    expect(TRAVEL).toBe(40);
    expect(FORK_X).toBe(Z.engaged + HUB_Z.groove);
  });

  it('builds every part, and the assembly names only parts that exist', () => {
    const kit = createMaterialKit();
    const parts = makeParts();
    const ids = parts.map((p) => p.id);
    for (const p of parts) expect(p.build({ materials: kit })).toBeTruthy();
    for (const s of assembly.steps) {
      expect(ids).toContain(s.partId);
      for (const r of s.requires) expect(ids).toContain(r);
    }
    // Every part but the wall is mounted in a step, each once.
    const stepped = assembly.steps.map((s) => s.partId);
    expect(new Set(stepped).size).toBe(stepped.length);
    expect([...stepped, 'wall'].sort()).toEqual([...ids].sort());
  });
});

describe('splined joint – the drawings', () => {
  it('has the assembly, the gear and the calculation sheet', () => {
    expect(drawings.map((d) => d.id)).toEqual(['assembly', 'gear', 'calculation']);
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
        expect(svg).toContain(`MD-SP-00${drawings.indexOf(d) + 1}`);
        expect(svg).toContain(`${drawings.indexOf(d) + 1}/3`);
        setLang('bg');
      });
    }
  }

  it('the gear weighs about 2.3 kg', () => {
    // Steel 7.85 g/cm³: the toothed ring, the collar with its groove, less the splined bore.
    expect(gearMass()).toBeGreaterThan(2.1);
    expect(gearMass()).toBeLessThan(2.5);
  });
});

describe('splined joint – the notebook and the lesson', () => {
  it('has seven theory pages and a lesson whose printed answers match the engineering library', () => {
    expect(splinedHub.theory.map((t) => t.id)).toEqual(['spline', 'centring', 'shift', 'length', 'key', 'ladder', 'along']);
    expect(checkLesson(splinedHub.lesson!)).toEqual([]);
    expect(splinedHub.quiz).toBe(splinedHub.lesson!.quiz);
    for (const l of ['beginner', 'intermediate', 'engineer'] as const) expect(lessonAt(splinedHub.lesson!, l).quiz.length).toBeGreaterThanOrEqual(3);
  });

  it('the exercises give the answers their explanations print', () => {
    const solve = (id: string) => {
      const x = splinedHub.lesson!.exercises.find((e) => e.id === id)!;
      return x.solve(Object.fromEntries(x.given.map((g) => [g.symbol, g.value])));
    };
    expect(solve('clearance-d')).toBe(75);
    expect(solve('torque-15')).toBeCloseTo(143.2, 1);
    expect(solve('pressure-light')).toBeCloseTo(37.6, 1);
    expect(solve('length-load')).toBeCloseTo(141.5, 0);
    expect(solve('shift-mu')).toBeCloseTo(3735, -1);
  });

  it('has a cover sketch and a catalogue picture', () => {
    expect(splinedHub.coverSketch!()).toContain('<svg');
    expect(splinedHub.preview).toBeDefined();
  });
});

describe('splined joint – the Model-tab tools', () => {
  it('the flank forces carry the torque, and the mesh forces push the gear back', async () => {
    const { COLORS, flankAngles, atPhi, turnAt } = await import('../src/mechanisms/splined-hub/forces');
    const r = splinedHub.forces!.evaluate({ power: 11, KA: 1, load: 0 }, 0);
    const flanks = r.arrows.filter((a) => a.group === 'gear' && a.color === COLORS.flank);
    expect(flanks.length).toBe(SPLINE.N);
    // The torque of the flank forces about the axis: Σ (r × F)·x̂ = T.
    const T = flanks.reduce((t, a) => t + (a.at[1] * a.dir[2] - a.at[2] * a.dir[1]) * a.magnitude, 0) / 1000;
    expect(T).toBeCloseTo(J0.T, 6);
    // The leading flanks sit on the teeth of the shaft, and turn the gear the way the shaft goes.
    for (const phi of flankAngles(J0)) {
      const p = atPhi(0, DM / 2, phi);
      expect(Math.hypot(p[1], p[2])).toBeCloseTo(DM / 2, 9);
      expect(turnAt(phi)[1] * p[2] - turnAt(phi)[2] * p[1]).toBeLessThan(0);
    }
    expect(r.arrows.every((a) => Number.isFinite(a.magnitude) && a.magnitude > 0)).toBe(true);
    expect(r.checks.every((c) => c.safety >= c.required)).toBe(true);
    // Shifting under load: the fork pushes with μ·2T / dm, stopped with a few newtons.
    const fork = (load: number) => splinedHub.forces!.evaluate({ power: 11, KA: 1, load }, 0).arrows.find((a) => a.group === 'fork' && a.color === COLORS.shift)!;
    expect(fork(1).magnitude).toBeCloseTo(J0.shiftForce, 6);
    expect(fork(0).magnitude).toBeLessThan(5);
  });

  it('the pressure along the hub: mean p, the peak at the drive end, the torque handed over', async () => {
    const { jointFields, peakFactor } = await import('../src/mechanisms/splined-hub/stress');
    const m = jointFields(J0);
    const n = 2000;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += m.pAt(m.zA + ((i + 0.5) * HUB_L) / n);
    expect(sum / n).toBeCloseTo(J0.p, 3);
    expect(m.pAt(m.zA)).toBeCloseTo(peakFactor(HUB_L, SPLINE.d) * J0.p, 9);
    expect(m.torque(m.zA - 1)).toBeCloseTo(J0.T, 9);
    expect(m.torque(m.zB)).toBeCloseTo(0, 9);
    // A longer hub has a higher peak: the extra length carries less.
    expect(peakFactor(90, SPLINE.d)).toBeGreaterThan(peakFactor(HUB_L, SPLINE.d));
    const r = splinedHub.stress!.evaluate({ view: 2, power: 11, hubL: HUB_L }, 0, {});
    const shaft = r.fields.find((f) => f.partId === 'shaft')!;
    expect(shaft.stress([0, 20, Z.bearing])).toBeGreaterThan(shaft.stress([0, 20, 100]));
    expect(r.checks.every((c) => c.safety >= c.required)).toBe(true);
  });

  it('the overload: the spline stops doing its job long before anything breaks', async () => {
    const { failureTorques } = await import('../src/mechanisms/splined-hub/overload');
    const f = failureTorques(J0);
    expect(f.idle).toBeCloseTo(J0.Tallow, 6);
    expect(f.idle).toBeLessThan(f.fixed);
    expect(f.fixed).toBeLessThan(f.shaft);
    expect(f.tooth).toBeLessThan(f.shaft);
    expect(f.shaft).toBeLessThan(f.crush);
  });

  it('the lab: every preset works it out; under load and the short hub do not hold', () => {
    const lab = splinedHub.lab!;
    for (const p of lab.presets) {
      const r = lab.evaluate(p.values);
      expect(r.mechanism.parts.length).toBe(splinedHub.parts.length);
      expect(r.values.every((v) => !/NaN|undefined|Infinity/.test(JSON.stringify(v)))).toBe(true);
    }
    const at = (i: number) => lab.evaluate(lab.presets[i].values).warnings;
    expect(at(0)[0].level).toBe('ok');
    expect(at(1).some((w) => w.level === 'error')).toBe(true);
    expect(at(3).some((w) => w.level === 'warn' || w.level === 'error')).toBe(true);
    expect(at(2)[0].level).toBe('ok');
    // The light series has lower teeth: more pressure.
    expect(analyse({ ...DEFAULT_CONFIG, series: 'light' }).p).toBeGreaterThan(J0.p);
  });

  it('the shifting: the gear goes out and back, the output stands in neutral, the teeth find the gaps', async () => {
    const { STAGES, shiftAt } = await import('../src/mechanisms/splined-hub/motion');
    expect(shiftAt(1)).toEqual({ speed: 1, out: 0, meshed: true });
    expect(shiftAt((STAGES.stop + STAGES.out) / 2).speed).toBe(0);
    const neutral = shiftAt((STAGES.spin + STAGES.spun) / 2);
    expect(neutral).toEqual({ speed: 1, out: 1, meshed: false });
    expect(splinedHub.motions![0].rates!((STAGES.spin + STAGES.spun) / 2).out).toBe(0);
    expect(shiftAt(STAGES.end - 0.5)).toEqual({ speed: 1, out: 0, meshed: true });
    // Shifting happens only with the shaft stopped.
    for (let t = 0; t < STAGES.end; t += 0.05) {
      const c = shiftAt(t);
      if (c.out > 0 && c.out < 1) expect(c.speed).toBe(0);
    }
  });
});
