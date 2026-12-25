/** The bike's heat section: a front brake disc warming up and cooling down, and the stresses of it. */
import { describe, expect, it } from 'vitest';
import { holdPlate, rectangleMesh, solveSwollen } from '../src/core/fem2d';
import { lt } from '../src/i18n';
import { superbike } from '../src/mechanisms/superbike';
import { ROTOR, DISC_HALF } from '../src/mechanisms/superbike/brakes';
import { modelOf } from '../src/mechanisms/superbike/fea';
import { DISC_Z } from '../src/mechanisms/superbike/glb';
import { discRun, timeToRegain, worstPlain } from '../src/mechanisms/superbike/heatDiscCase';
import { STEEL, TO_DISC, cooling, discPower, flash, grid, ringStress, rowAt, solveDisc, yieldAt, type Ride } from '../src/mechanisms/superbike/heatDisc';
import { HOLE_CONVERGENCE, heatedSector, holeEdges, sectorModel, solveHoleStudy, worstAtHoles } from '../src/mechanisms/superbike/heatRing';
import { S } from '../src/mechanisms/superbike/params';
import { CDA, G, MASS, RHO, C_ROLL } from '../src/mechanisms/superbike/physics';
import { BRAKE, M_DISC, frontShare } from '../src/mechanisms/superbike/physicsMore';

const ONE: Ride = { from: 250, to: 80, g: 1, stops: 1, gap: 20, air: 25 };
const SIX: Ride = { ...ONE, stops: 6 };
const last = (a: Float64Array): number => a[a.length - 1];

describe('heat of the front brake disc – temperatures', () => {
  it('what goes in is what stays and what the air takes, at every moment', () => {
    for (const ride of [ONE, SIX, { ...ONE, from: 300, to: 0, g: 1.1, stops: 3, gap: 5, air: 0 }]) {
      const d = solveDisc(ride);
      for (let i = 0; i < d.t.length; i += 7) expect(Math.abs(d.into[i] - d.out[i] - d.held[i]) / last(d.into)).toBeLessThan(1e-9);
      expect(last(d.out)).toBeGreaterThan(0);
    }
  });

  it('the heat of a stop is the energy the bike loses, less the drag, shared by the front discs and their pads', () => {
    const d = solveDisc(ONE);
    const [v0, v1] = [250 / 3.6, 80 / 3.6];
    // Energy the air and the tyres take: with an even deceleration ∫F v dt = ∫F v dv / a.
    const drag = (RHO * CDA * (v0 ** 4 - v1 ** 4)) / 8 / G + (C_ROLL * MASS * (v0 * v0 - v1 * v1)) / 2;
    const energy = ((MASS * (v0 * v0 - v1 * v1)) / 2 - drag) * frontShare(1) * TO_DISC;
    expect(last(d.into) / (energy / 2)).toBeCloseTo(1, 2);
    expect(TO_DISC).toBeGreaterThan(0.9);
    expect(TO_DISC).toBeLessThan(1);
    expect(discPower(10, 1)).toBeLessThan(discPower(20, 1));
  });

  it('the ring weighs what its drawing says, and spread evenly the heat warms it by Q / (m·c)', () => {
    const g = grid();
    const dr = (ROTOR.rOut - ROTOR.rIn) / g.nr;
    const area = g.r.reduce((s, r, i) => s + 2 * Math.PI * r * dr * (1 - g.open[i]), 0);
    expect((area * 2 * DISC_HALF * 1e-9 * BRAKE.rho) / M_DISC).toBeCloseTo(1, 6);
    expect(g.rim.reduce((s, x) => s + x, 0)).toBeCloseTo(ROTOR.holes.length * 2 * Math.PI * ROTOR.hole, 6);
    const d = solveDisc(ONE);
    const m = d.t.length - 1;
    const mean = g.r.reduce((s, r, i) => s + d.mean[m * g.nr + i] * r * (1 - g.open[i]), 0) / g.r.reduce((s, r, i) => s + r * (1 - g.open[i]), 0);
    expect(mean - 25).toBeCloseTo(d.held[m] / (M_DISC * STEEL.cp), 1);
  });

  it('finer cells and shorter steps change the peak by less than 1 %', () => {
    for (const ride of [ONE, SIX]) {
      const T = solveDisc(ride).hottest.T;
      expect(Math.abs(solveDisc(ride, grid(98, 10), 2).hottest.T / T - 1)).toBeLessThan(0.01);
    }
  });

  it('through the thickness: the face runs ahead of the mean by q·s / 3k, as in a wall warmed evenly', () => {
    const d = solveDisc({ ...ONE, to: 100 });
    const { nr, r } = d.grid;
    const i = r.findIndex((x) => x > 145);
    const m = d.t.findIndex((t) => t > 2.5);
    // Heat per area of one face there: the power spread in proportion to the radius over the pads' path.
    const { rIn, rOut } = ROTOR.pad;
    const q = (d.power[m] / 2) * (r[i] / 1000) / ((2 * Math.PI * (rOut ** 3 - rIn ** 3)) / 3e9);
    const ahead = d.face[m * nr + i] - d.mean[m * nr + i];
    expect(ahead / ((q * DISC_HALF) / 1000 / 3 / STEEL.k)).toBeGreaterThan(0.85);
    expect(ahead / ((q * DISC_HALF) / 1000 / 3 / STEEL.k)).toBeLessThan(1.15);
  });

  it('hottest under the pads at the end of a stop; more stops, harder stops and warmer air make it hotter; it cools towards the air', () => {
    const T = (o: Partial<Ride>): number => solveDisc({ ...ONE, ...o }).hottest.T;
    const d = solveDisc(ONE);
    expect(d.t[d.hottest.i]).toBeCloseTo(d.brakings[0][1], 0);
    expect(T({ stops: 3 })).toBeGreaterThan(T({}) + 100);
    expect(T({ g: 0.5 })).toBeLessThan(T({}));
    expect(T({ air: 40 })).toBeGreaterThan(T({}) + 10);
    expect(T({ from: 150 })).toBeLessThan(T({}) / 1.8);
    expect(T({ stops: 6, gap: 60 })).toBeLessThan(T({ stops: 6 }));
    const long = solveDisc({ ...ONE, gap: 600 });
    for (const x of rowAt(long, long.mean, long.grid.nr, last(long.t))) expect(x).toBeLessThan(28);
    // Known to be warm but whole after one stop, too hot for the pads after six in a row.
    expect(T({})).toBeGreaterThan(300);
    expect(T({})).toBeLessThan(500);
    expect(T({ stops: 6 })).toBeGreaterThan(650);
  });

  it('air: more speed cools better; the jump under the pads is a fraction of the whole', () => {
    expect(cooling(0)).toBe(8);
    for (let v = 5; v < 90; v += 5) expect(cooling(v)).toBeGreaterThan(cooling(v - 5));
    expect(flash(70, 1)).toBeGreaterThan(20);
    expect(flash(70, 1)).toBeLessThan(200);
  });
});

describe('heat of the front brake disc – stresses', () => {
  it('a plate that swells evenly is free of stress; held at two sides it bears E·α·ΔT', () => {
    const mesh = rectangleMesh(20, 10, 10, 5);
    const mat = { E: 200000, nu: 0.3, t: 3 };
    const free = new Float64Array(mesh.x.length).fill(1e-3);
    const corner = (x: number, y: number): number => mesh.x.findIndex((v, n) => Math.abs(v - x) < 1e-9 && Math.abs(mesh.y[n] - y) < 1e-9);
    const [x0, x1, y0] = [Math.min(...mesh.x), Math.max(...mesh.x), Math.min(...mesh.y)];
    const [a, b] = [corner(x0, y0), corner(x1, y0)];
    const loose = solveSwollen(holdPlate(mesh, mat, [2 * a, 2 * a + 1, 2 * b + 1]), mesh, mat, free);
    expect(Math.max(...loose.vm)).toBeLessThan(1e-6);
    expect(loose.u[2 * b] - loose.u[2 * a]).toBeCloseTo(0.02, 9);
    const sides = [...mesh.x].flatMap((x, n) => (Math.abs(x - x0) < 1e-9 || Math.abs(x - x1) < 1e-9 ? [2 * n] : []));
    const held = solveSwollen(holdPlate(mesh, mat, [...sides, 2 * a + 1]), mesh, mat, free);
    for (const s of held.sx) expect(s).toBeCloseTo(-200, 6);
  });

  it('the exact ring: free edges, no force left on a cut, no stress when evenly warm', () => {
    const d = solveDisc(ONE);
    const { r, nr } = d.grid;
    const T = d.mean.subarray(d.hottest.i * nr, (d.hottest.i + 1) * nr);
    const { hoop, radial, growth } = ringStress(r, T, 25);
    const top = Math.max(...hoop.map(Math.abs));
    expect(Math.abs(radial[0]) / top).toBeLessThan(0.02);
    expect(Math.abs(radial[nr - 1]) / top).toBeLessThan(0.02);
    expect(Math.abs(hoop.reduce((s, x) => s + x, 0)) / nr / top).toBeLessThan(0.002);
    // The cold inner edge is pulled, the hot path pressed.
    expect(hoop[0]).toBeGreaterThan(300);
    expect(hoop[r.findIndex((x) => x > 150)]).toBeLessThan(-150);
    const even = ringStress(r, new Float64Array(nr).fill(125), 25);
    for (const x of [...even.hoop, ...even.radial]) expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(even.growth).toBeCloseTo(ROTOR.rOut * STEEL.alpha * 100, 9);
    expect(growth).toBeGreaterThan(0.1);
  });

  it('finite elements at the holes against the hand formula 3σ + 2σ′a − σr, and the plain ring between them', () => {
    const d = solveDisc(ONE);
    const { r, nr } = d.grid;
    const m = worstAtHoles(d);
    const T = d.mean.subarray(m * nr, (m + 1) * nr);
    const { sol } = heatedSector(r, T, 25);
    const { mesh, fem } = sol;
    expect(fem.converged).toBe(true);
    const middle = (e: number): [number, number] => {
      const n = [mesh.tri[3 * e], mesh.tri[3 * e + 1], mesh.tri[3 * e + 2]];
      return [n.reduce((k, i) => k + mesh.x[i], 0) / 3, n.reduce((k, i) => k + mesh.y[i], 0) / 3];
    };
    const worst = holeEdges(r, T, 25).reduce((a, b) => (Math.abs(b.stress) > Math.abs(a.stress) ? b : a));
    expect(Math.abs(Math.hypot(...sol.peakAt) - worst.r)).toBeLessThan(1);
    expect(sol.peak / Math.abs(worst.stress)).toBeGreaterThan(0.88);
    expect(sol.peak / Math.abs(worst.stress)).toBeLessThan(1.08);
    // At the inner edge, five hole radii from the nearest hole.
    const exact = ringStress(r, T, 25).hoop[0];
    const edge: number[] = [];
    for (let e = 0; e < fem.vm.length; e++) {
      const [x, y] = middle(e);
      if (Math.hypot(x, y) < ROTOR.rIn + 0.9 && Math.hypot(x, y) > ROTOR.rIn + 0.2) edge.push((fem.sx[e] * y * y + fem.sy[e] * x * x - 2 * fem.txy[e] * x * y) / (x * x + y * y));
    }
    expect(edge.length).toBeGreaterThan(20);
    expect(edge.reduce((s, x) => s + x, 0) / edge.length / exact).toBeCloseTo(1, 1);
  });

  it('the peak at the holes hardly changes on a finer mesh', () => {
    const now = solveHoleStudy();
    expect(HOLE_CONVERGENCE.elements).toEqual(now.elements);
    HOLE_CONVERGENCE.peak.forEach((v, i) => expect(v / now.peak[i]).toBeCloseTo(1, 6));
    expect(Math.abs(now.peak[2] / now.peak[3] - 1)).toBeLessThan(0.05);
    // The peak is at a hole on every mesh, not at the cuts of the sector.
    for (const p of now.peak) expect(Math.abs(p / now.peak[3] - 1)).toBeLessThan(0.15);
  }, 30_000);

  it('no neighbouring moment is harder on the holes than the one that is shown', () => {
    const d = solveDisc(SIX);
    const { r, nr } = d.grid;
    const plate = modelOf(sectorModel(0.7));
    const use = (m: number): number => {
      const { sol, T } = heatedSector(r, d.mean.subarray(m * nr, (m + 1) * nr), 25, plate);
      let top = 0;
      sol.fem.vm.forEach((s, e) => {
        if (sol.far[e]) top = Math.max(top, s / (yieldAt(25) + yieldAt(T[sol.mesh.tri[3 * e]])));
      });
      return top;
    };
    const shown = worstAtHoles(d);
    const best = use(shown);
    for (const [, end] of d.brakings) for (const s of [-1, 0, 3]) expect(use(d.t.findIndex((t) => t >= end + s))).toBeLessThan(1.05 * best);
  }, 30_000);

  it('the steel softens with the heat', () => {
    for (let T = 40; T < 900; T += 20) expect(yieldAt(T)).toBeLessThanOrEqual(yieldAt(T - 20));
    expect(worstPlain(solveDisc(SIX)).limit).toBeLessThan(worstPlain(solveDisc(ONE)).limit);
  });
});

describe('heat section', () => {
  const heat = superbike.heat!.cases[0];
  const first = Object.fromEntries(heat.params.map((p) => [p.id, p.default]));

  it('every setting gives sound numbers, plots that draw and three checks', () => {
    for (const p of heat.params)
      for (const x of [p.min!, p.max!]) {
        const r = heat.run({ ...first, [p.id]: x }, {});
        expect(r.duration, p.id).toBeGreaterThan(5);
        expect(r.start).toBeLessThan(r.duration);
        const T = new Float32Array(r.map.w * r.map.h);
        for (const t of [0, r.start, r.duration]) {
          r.temperatures(t, T);
          for (const v of T) {
            expect(v).toBeGreaterThanOrEqual(r.range[0] - 1e-3);
            expect(v).toBeLessThanOrEqual(r.range[1] + 1e-3);
          }
          expect(r.now(t).map((v) => v.value).join()).not.toMatch(/NaN|∞|Infinity/);
        }
        expect(r.values.map((v) => v.value).join()).not.toMatch(/NaN|∞|Infinity/);
        expect(r.warnings.map((w) => w.text.bg + w.text.en).join()).not.toMatch(/NaN|Infinity/);
      }
  });

  it('checks: whole after one stop, not after ten hard ones; warns of too hot pads and of a pace the bike has no power for', () => {
    const one = heat.run(first, {}).checks();
    expect(one).toHaveLength(3);
    for (const c of one) expect(c.safety, c.label.en).toBeGreaterThan(1);
    const hard = discRun({ from: 300, to: 80, g: 1.1, stops: 10, gap: 5, air: 40 });
    for (const c of hard.checks()) expect(c.safety, c.label.en).toBeLessThan(1);
    expect(hard.warnings.filter((w) => w.level === 'warn')).toHaveLength(2);
    expect(heat.run(first, {}).warnings).toHaveLength(0);
    expect(timeToRegain(80, 250)).toBeGreaterThan(5);
    expect(timeToRegain(80, 250)).toBeLessThan(20);
    expect(timeToRegain(0, 100)).toBeGreaterThan(2.5);
  });

  it('the growth in diameter is twice that of the radius', () => {
    const r = discRun(ONE);
    const { nr } = r.heat.grid;
    const m = r.heat.hottest.i;
    const mm = 2 * ringStress(r.heat.grid.r, r.heat.mean.subarray(m * nr, (m + 1) * nr), ONE.air).growth;
    const shown = r.values.find((v) => lt(v.label).includes('диаметър'))!.value;
    expect(parseFloat(shown.replace(',', '.'))).toBeCloseTo(mm, 1);
    // Between a ring warmed evenly by the least and by the most of its temperatures.
    expect(mm).toBeGreaterThan(0.2);
    expect(mm).toBeLessThan(2 * ROTOR.rOut * STEEL.alpha * (r.heat.hottest.T - ONE.air));
  });

  it('colours the two steel rings only, inner edge to outer edge; the parts stay the same from case to case', () => {
    const { fields } = heat.run(first, {});
    expect(heat.run({ ...first, stops: 2 }, {}).fields).toBe(fields);
    const place = fields[0].place;
    for (const side of [-1, 1]) {
      expect(place([ROTOR.rIn * S, 0, side * DISC_Z * S])![0]).toBeCloseTo(0, 6);
      expect(place([0, ROTOR.rOut * S, side * DISC_Z * S])![0]).toBeCloseTo(1, 6);
      expect(place([0, (ROTOR.rIn - 5) * S, side * DISC_Z * S])).toBeNull();
    }
    expect(place([140 * S, 0, 0])).toBeNull();
  });
});
