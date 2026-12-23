/** The heat section of the bike: the tyres. */
import { describe, expect, it } from 'vitest';
import { superbike } from '../src/mechanisms/superbike';
import { COLD, K, LAP, M, TURNS, WIDTH, bulkAt, contact, isRight, moment, pressure, roadFilm, strip, tyreHeat, windFilm, type TyreHeat, type TyreRide } from '../src/mechanisms/superbike/heatTyre';
import { WINDOW, grip, tyreRun } from '../src/mechanisms/superbike/heatTyreCase';
import { G, MASS } from '../src/mechanisms/superbike/physics';
import { S } from '../src/mechanisms/superbike/params';
import { FRONT_TYRE, REAR_TYRE } from '../src/mechanisms/superbike/tyres';

const FAST: TyreRide = { pace: 0.9, right: 6, laps: 6, road: 35, air: 25, start: 80 };
const REAR = strip(REAR_TYRE);
const rowOf = (d: TyreHeat, i = d.t.length - 1): Float32Array => d.T.subarray(i * WIDTH, (i + 1) * WIDTH);

describe('the lap', () => {
  it('has the right-hand corners asked for, spread over it, leaning that way', () => {
    for (let right = 0; right <= TURNS; right++) {
      let n = 0;
      for (let i = 0; i < TURNS; i++) {
        if (isRight(i, right)) n++;
        const { lean } = moment({ ...FAST, right }, i * (LAP / TURNS) + 4);
        expect(Math.sign(lean)).toBe(isRight(i, right) ? 1 : -1);
      }
      expect(n).toBe(right);
    }
  });

  it('the tyres carry the bike, and more in a corner', () => {
    for (let t = 0; t < LAP; t += 0.7) {
      const m = moment(FAST, t);
      expect(m.load[0] + m.load[1]).toBeGreaterThan(MASS * G * 0.999);
      expect(m.load[0] + m.load[1]).toBeLessThan(MASS * G * 1.8);
      expect(Math.min(...m.slides)).toBeGreaterThanOrEqual(0);
    }
  });

  it('the contact is on the middle upright and moves to the side it leans to, never off the tread', () => {
    for (const spec of [FRONT_TYRE, REAR_TYRE]) {
      const s = strip(spec);
      const middle = (lean: number): number => contact(s, lean).reduce((z, w, j) => z + w * s.z[j], 0);
      expect(Math.abs(middle(0))).toBeLessThan(1);
      expect(middle(50)).toBeGreaterThan(spec.width * 0.25);
      expect(middle(-50)).toBeCloseTo(-middle(50), 3);
      expect(middle(30)).toBeLessThan(middle(50));
      expect(contact(s, 50).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      expect(middle(89)).toBeLessThan(spec.width / 2);
    }
  });
});

describe('the heat of the tyres', () => {
  it('energy: sliding and squeezing go to the wind, to the road or stay in the rubber', () => {
    for (const q of [FAST, { ...FAST, start: 25, pace: 0.5 }]) {
      const { sums, t } = tyreHeat(q);
      const i = t.length - 1;
      const into = sums.slides[i] + sums.rolls[i];
      expect(Math.abs(into - sums.wind[i] - sums.road[i] - sums.held[i]) / into).toBeLessThan(1e-6);
    }
  });

  it('nothing drives it: a tyre as warm as the air and the road stays so', () => {
    const d = tyreHeat({ ...FAST, pace: 1e-6, air: 30, road: 30, start: 30, laps: 1 });
    for (const T of rowOf(d)) {
      expect(T).toBeGreaterThan(29.99);
      expect(T).toBeLessThan(33);
    }
  });

  it('as many corners each way: both sides the same', () => {
    // (Averaged over the last lap, as the corners take turns.)
    const d = tyreHeat({ ...FAST, right: 5, laps: 8 });
    const lap = d.t.map((t, i) => (t > 7 * LAP ? i : -1)).filter((i) => i >= 0);
    const at = (j: number): number => lap.reduce((s, i) => s + bulkAt(rowOf(d, i), 1, j), 0) / lap.length;
    for (const j of [16, 19, 22]) expect(Math.abs(at(j) - at(M - 1 - j))).toBeLessThan(4);
  });

  it('more right-hand corners: the left side cools and the panel says so', () => {
    const r = tyreRun({ ...FAST, right: 9 });
    const end = rowOf(r.heat);
    expect(r.zone(end, 1, 'right')).toBeGreaterThan(r.zone(end, 1, 'left') + 25);
    expect(r.warnings.some((w) => w.text.en!.includes('left side goes cold'))).toBe(true);
    const mirrored = tyreRun({ ...FAST, right: 1 });
    expect(mirrored.warnings.some((w) => w.text.en!.includes('right side goes cold'))).toBe(true);
  });

  it('a shorter step changes little', () => {
    const [a, b] = [rowOf(tyreHeat({ ...FAST, laps: 2 })), rowOf(tyreHeat({ ...FAST, laps: 2 }, 0.125))];
    for (let j = 0; j < M; j += 3) expect(Math.abs(bulkAt(a, 1, j) - bulkAt(b, 1, j))).toBeLessThan(1.5);
  });

  it('a fast lap holds the window; a slow cold ride does not; faster and on a hotter road is hotter', () => {
    const r = tyreRun(FAST);
    for (const c of r.checks()) expect(c.safety, c.label.en).toBeGreaterThan(1);
    expect(r.warnings).toEqual([]);
    const slow = tyreRun({ ...FAST, pace: 0.4, air: 5, road: 5, start: 5 });
    expect(slow.warnings.some((w) => w.text.en!.includes('never warms up'))).toBe(true);
    const hot = tyreRun({ ...FAST, pace: 1, road: 60 });
    expect(hot.checks()[1].stress).toBeGreaterThan(r.checks()[1].stress + 5);
  });

  it('films, grip and pressure are of the usual size', () => {
    expect(windFilm(160, 322)).toBeGreaterThan(50);
    expect(windFilm(160, 322)).toBeLessThan(150);
    expect(roadFilm(160, REAR)).toBeGreaterThan(100);
    expect(roadFilm(160, REAR)).toBeLessThan(500);
    expect(grip(WINDOW.best)).toBe(1);
    expect(grip(20)).toBeLessThan(0.5);
    // Gas in a closed space: as its absolute temperature.
    expect(pressure(COLD.rear, 20)).toBeCloseTo(COLD.rear, 9);
    expect((pressure(COLD.rear, 80) + 1.013) / (COLD.rear + 1.013)).toBeCloseTo(353.15 / 293.15, 6);
  });
});

describe('the tyres on the model', () => {
  it('the rubber of both wheels is coloured, the hot side where the corners are; rims and discs are not', () => {
    const c = superbike.heat!.cases.find((q) => q.id === 'tyres')!;
    const r = c.run({ ...Object.fromEntries(c.params.map((p) => [p.id, p.default])), right: 9 }, {});
    const T = new Float32Array(r.map.w * r.map.h);
    r.temperatures(r.duration, T);
    for (const [part, spec] of [['wheelF', FRONT_TYRE], ['wheelR', REAR_TYRE]] as const) {
      const { place } = r.fields.find((f) => f.partId === part)!;
      const s = strip(spec);
      const read = (rad: number, z: number, turn: number): number => {
        const q = place([rad * Math.cos(turn) * S, rad * Math.sin(turn) * S, z * S])!;
        expect(q).not.toBeNull();
        return T[Math.floor(q[1] * r.map.h) * r.map.w + Math.floor(q[0] * r.map.w)];
      };
      const [l, m] = [18, M - 19];
      expect(read(s.r[m], s.z[m], 1)).toBeGreaterThan(read(s.r[l], s.z[l], 2.5) + 10);
      expect(read(s.r[m], s.z[m], 1)).toBe(read(s.r[m], s.z[m], 4));
      expect(read(spec.bead - 3, 0, 1)).toBeGreaterThan(20);
      expect(place([150 * S, 0, 70 * S])).toBeNull();
      expect(place([(spec.bead - 12) * S, 0, 0])).toBeNull();
    }
    expect(T.length).toBe(4 * M);
    expect(K).toBeGreaterThan(3);
  });
});
