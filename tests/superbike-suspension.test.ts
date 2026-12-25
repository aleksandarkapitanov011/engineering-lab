import { describe, expect, it } from 'vitest';
import '../src/mechanisms/superbike';
import { FRONT_SHARE, F_NAT, G, MASS, SAG, SUSP } from '../src/mechanisms/superbike/physics';
import { RAKE_DEG } from '../src/mechanisms/superbike/params';
import { SHOCK_STROKE } from '../src/mechanisms/superbike/shock';
import {
  CLICKS, ENDS, ENDS_DATA, HUMP, RIDER, STANDARD, STOP, character, damping, ride, roadAt, sag, springForce, springTravel, sprungMass, stiffness,
  type End, type EndSetup,
} from '../src/mechanisms/superbike/suspension';

const COS2 = Math.cos((RAKE_DEG * Math.PI) / 180) ** 2;
const FLAT = (): number => 0;
/** The slowest screws and springs a rider can choose, and the hardest: every corner of what the panel offers. */
const corners = (end: End): EndSetup[] => {
  const [soft, stiff] = end === 'front' ? [15, 28] : [70, 130];
  return [soft, stiff].flatMap((spring) => [0, 30].flatMap((preload) => [0, CLICKS.max].flatMap((compression) => [0, CLICKS.max].map((rebound) => ({ spring, preload, compression, rebound })))));
};

describe('superbike suspension: springs and sag by hand', () => {
  it('has the masses, the shock and the travel of the notebook', () => {
    expect(sprungMass('front', RIDER.kg) + sprungMass('rear', RIDER.kg)).toBeCloseTo(MASS, 9);
    expect(sprungMass('front', RIDER.kg)).toBeCloseTo(MASS * FRONT_SHARE, 9);
    // The rider's kilos all go somewhere.
    expect(sprungMass('front', 100) + sprungMass('rear', 100)).toBeCloseTo(MASS + 25, 9);
    // Over the notebook's 130 mm the shock goes in by its whole stroke.
    expect(springTravel('rear', SUSP.travel)).toBeGreaterThan(SHOCK_STROKE - 1);
    expect(springTravel('rear', SUSP.travel)).toBeLessThan(SHOCK_STROKE + 1);
  });

  it('fork: k·(preload + s / cos ε) / cos ε carries the load, solved for s by hand', () => {
    const set = STANDARD.front;
    const cos = Math.sqrt(COS2);
    const load = MASS * FRONT_SHARE * G;
    const byHand = ((load * cos) / set.spring - set.preload) * cos;
    expect(sag('front', set, MASS * FRONT_SHARE)).toBeCloseTo(byHand, 2);
  });

  it('rear: the sag lies in the 30–35 mm of the notebook; without preload it is close to the notebook’s number', () => {
    const s = sag('rear', STANDARD.rear, SUSP.ms);
    expect(s).toBeGreaterThan(30);
    expect(s).toBeLessThan(35);
    // (The notebook takes the rate at the sag times the travel, here the force is summed up along the travel; the
    // spring alone, as the model's stop would already help.)
    let x = 0;
    while (springForce('rear', { ...STANDARD.rear, preload: 0 }, x) < SUSP.ms * G) x += 0.01;
    expect(Math.abs(x - SAG) / SAG).toBeLessThan(0.06);
  });

  it('the force at the wheel is the slope of the energy in the spring (virtual work)', () => {
    const set = STANDARD.rear;
    const energy = (s: number): number => (set.spring * (set.preload + springTravel('rear', s)) ** 2) / 2;
    for (const s of [10, 35, 60]) expect(springForce('rear', set, s)).toBeCloseTo((energy(s + 0.01) - energy(s - 0.01)) / 0.02, 2);
  });

  it('gets stiffer along the travel at the rear, not at the front', () => {
    expect(stiffness('rear', STANDARD.rear, 50)).toBeGreaterThan(stiffness('rear', STANDARD.rear, 15) * 1.05);
    expect(stiffness('front', STANDARD.front, 50)).toBeCloseTo((STANDARD.front.spring * 1000) / COS2, 0);
  });
});

describe('superbike suspension: oscillation by hand', () => {
  it('natural frequency: √(k/m)/2π, close to the notebook’s, and the one the calculation swings with', () => {
    const c = character('front', STANDARD.front, RIDER.kg);
    const kWheel = (STANDARD.front.spring * 1000) / COS2;
    expect(c.hz).toBeCloseTo(Math.sqrt(kWheel / (MASS * FRONT_SHARE)) / (2 * Math.PI), 3);
    expect(Math.abs(character('rear', STANDARD.rear, RIDER.kg).hz - F_NAT)).toBeLessThan(0.05);
    // Let go 6 mm up, screws open: the time from top to top. The tyre is a second spring in the row.
    const open = { ...STANDARD.front, compression: 0, rebound: 0 };
    const r = ride('front', open, RIDER.kg, { road: FLAT, lift: 6, time: 1.6 });
    const tops = peaks(r.body);
    const row = 1 / (1 / kWheel + 1 / ENDS_DATA.front.kt);
    const period = (2 * Math.PI) / Math.sqrt(row / (MASS * FRONT_SHARE));
    expect(((tops[1].at - tops[0].at) * r.every) / period).toBeCloseTo(1, 1);
  });

  it('logarithmic decrement: ln(x₁/x₂) = 2πζ/√(1 − ζ²) for equal damping both ways', () => {
    // Clicks that give the same damping in and out.
    const { c } = ENDS_DATA.front;
    const same = CLICKS.mid - 9;
    const rebound = same - Math.log(c.rebound / c.compression) / Math.log(CLICKS.step);
    const set = { ...STANDARD.front, compression: same, rebound };
    const z = character('front', set, RIDER.kg);
    expect(z.compression).toBeCloseTo(z.rebound, 6);
    const r = ride('front', set, RIDER.kg, { road: FLAT, lift: 6, time: 1.6 });
    const tops = peaks(r.body);
    const decrement = Math.log(tops[0].v / tops[1].v);
    const byHand = (2 * Math.PI * z.rebound) / Math.sqrt(1 - z.rebound ** 2);
    // (The tyre in the row takes a tenth of the movement away from the damper: a little less than by hand.)
    expect(decrement / byHand).toBeGreaterThan(0.7);
    expect(decrement / byHand).toBeLessThan(1.02);
  });

  it('damping goes with the square of the ratio and by the same factor for every click', () => {
    const at = (s: number, rebound: number): number => damping('rear', { ...STANDARD.rear, rebound }, s, 'rebound');
    expect(at(0, 10)).toBeCloseTo(ENDS_DATA.rear.c.rebound / SUSP.lrTop ** 2, 6);
    expect(at(0, 11) / at(0, 10)).toBeCloseTo(CLICKS.step, 9);
    expect(damping('rear', STANDARD.rear, 30, 'rebound')).toBeGreaterThan(2 * damping('rear', STANDARD.rear, 30, 'compression'));
  });
});

describe('superbike suspension: over the hump', () => {
  it('stands still on a flat road', () => {
    for (const end of ENDS) {
      const r = ride(end, STANDARD[end], RIDER.kg, { road: FLAT, time: 0.5 });
      for (const v of r.travel) expect(v).toBeCloseTo(r.sag, 5);
      expect(r.load[0]).toBeCloseTo((r.mass + ENDS_DATA[end].mu) * G, 3);
      expect(r.air).toBe(0);
    }
  });

  it('the hump is as high as it says and level at both ends', () => {
    const over = HUMP.len / 1000 / (HUMP.speed / 3.6);
    expect(roadAt(over / 2) * 1000).toBeCloseTo(HUMP.h, 9);
    expect(roadAt(0)).toBe(0);
    expect(roadAt(over)).toBe(0);
  });

  it('energy: the work of the road is the heat in the damper and what the bike still holds', () => {
    for (const end of ENDS)
      for (const set of [STANDARD[end], ...corners(end)]) {
        const r = ride(end, set, RIDER.kg);
        expect(Math.abs(r.energy.road - r.energy.heat - r.energy.held)).toBeLessThan(0.005 * Math.abs(r.energy.road) + 0.05);
        expect(r.energy.heat).toBeGreaterThan(0);
      }
  });

  it('a step four times finer gives the same ride', () => {
    for (const end of ENDS)
      for (const set of [STANDARD[end], ...corners(end)]) {
        const a = ride(end, set, 120);
        const b = ride(end, set, 120, { step: 5e-5 });
        expect(Math.abs(a.top - b.top)).toBeLessThan(0.1);
        let most = 0;
        a.travel.forEach((v, i) => (most = Math.max(most, Math.abs(v - b.travel[i]))));
        expect(most).toBeLessThan(0.3);
      }
  });

  it('never passes the ends of the travel, whatever is set and whoever rides', () => {
    for (const end of ENDS)
      for (const set of [STANDARD[end], ...corners(end)])
        for (const rider of [50, 75, 120]) {
          const r = ride(end, set, rider);
          expect(Math.min(...r.travel)).toBeGreaterThan(0);
          expect(r.top).toBeLessThan(ENDS_DATA[end].stroke);
          expect(Number.isFinite(r.travel[r.travel.length - 1])).toBe(true);
        }
  });

  it('the standard setting takes the hump with travel to spare; the extremes do what a rider would expect', () => {
    for (const end of ENDS) {
      const std = STANDARD[end];
      const room = ENDS_DATA[end].stroke;
      const run = (d: Partial<EndSetup>, rider = RIDER.kg) => ride(end, { ...std, ...d }, rider);
      const base = run({});
      const [soft, stiff] = end === 'front' ? [15, 28] : [70, 130];
      expect(base.top).toBeLessThan(room - STOP.bump * 0.5);
      expect(Math.abs(base.travel[base.travel.length - 1] - base.sag)).toBeLessThan(1);
      // Softer: deeper, harder into the stop. Stiffer: less travel. Heavier rider: deeper.
      expect(run({ spring: soft }).top).toBeGreaterThan(base.top + 3);
      expect(run({ spring: soft }).push).toBeGreaterThan(base.push * 1.4);
      expect(run({ spring: stiff }).top).toBeLessThan(base.top - 5);
      expect(run({}, 120).top).toBeGreaterThan(base.top + 2);
      expect(run({}, 50).hop).toBeGreaterThan(base.hop);
      // Little rebound damping: it swings on. Much: the wheel is held in and loses the road.
      const late = (r: ReturnType<typeof run>): number => Math.max(...r.travel.slice(500).map((v) => Math.abs(v - r.sag)));
      expect(late(run({ rebound: 0 }))).toBeGreaterThan(3 * late(base));
      expect(run({ rebound: 20 }).hop).toBeGreaterThan(2 * base.hop);
      expect(run({ rebound: 20 }).air).toBeGreaterThan(base.air);
      // More compression damping: less travel.
      expect(run({ compression: 20 }).top).toBeLessThan(base.top - 5);
      expect(run({ compression: 0 }).top).toBeGreaterThan(base.top + 2);
    }
  });
});

/** Highest points of a swing: sample number and value. */
function peaks(v: Float64Array): { at: number; v: number }[] {
  const out: { at: number; v: number }[] = [];
  for (let i = 5; i < v.length - 1; i++) if (v[i] > v[i - 1] && v[i] >= v[i + 1] && v[i] > 0) out.push({ at: i, v: v[i] });
  return out;
}
