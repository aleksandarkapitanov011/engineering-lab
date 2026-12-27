import { describe, expect, it } from 'vitest';
import * as current from '../src/mechanisms/superbike/physicsCurrent';
import { theory } from '../src/mechanisms/superbike/theory';
import {
  DISPLACEMENT,
  PEAK,
  STOPPIE_G,
  V_POWER,
  V_REV,
  WHEELIE_F,
  WHEELIE_G,
  powerNeeded,
  speedKmh,
  totalRatio,
  tractive,
  wheelLoads,
  CHAIN_STRENGTH,
  CLUTCH_F,
  CLUTCH_T,
  F_NAT,
  OVERLAP,
  VALVES,
  chainPull,
  clutchTorque,
  leanBike,
  leanIdeal,
  polygonEffect,
  valveAccel,
  valveLift,
  wheelRate,
} from '../src/mechanisms/superbike/physics';
import {
  BRAKE,
  COOL,
  A_MASTER,
  A_PAD,
  S_BEST,
  WET,
  afterUpshift,
  brakeChain,
  discHeat,
  emergencyStop,
  filmLoad,
  filmThickness,
  eccentricity,
  BEARING,
  grip,
  meanPistonSpeed,
  piston,
  radiatorUA,
  waterHeat,
} from '../src/mechanisms/superbike/physicsMore';
import * as ride from '../src/mechanisms/superbike/physicsRide';
import { CRANK_R, ROD } from '../src/mechanisms/superbike/engine';
import { I_TOTAL } from '../src/mechanisms/superbike/params';
import { CYLS, valveLift as engineLift } from '../src/mechanisms/superbike/engine';

describe('superbike physics', () => {
  it('engine: 81 × 53.5 mm, four cylinders ≈ 1103 cm³, peak power near the red line', () => {
    expect(DISPLACEMENT).toBeCloseTo(1103, 0);
    expect(PEAK.p / 1000).toBeGreaterThan(150);
    expect(PEAK.p / 1000).toBeLessThan(170);
    expect(PEAK.n).toBeGreaterThan(12500);
  });

  it('6th gear matches the overall ratio of the model and the speeds grow gear by gear', () => {
    expect(totalRatio(5)).toBeCloseTo(I_TOTAL, 10);
    for (let k = 1; k < 6; k++) expect(speedKmh(14000, k)).toBeGreaterThan(speedKmh(14000, k - 1));
    expect(V_REV).toBeGreaterThan(290);
    expect(V_REV).toBeLessThan(330);
  });

  it('1st and 2nd gear can lift the front wheel, 3rd and up cannot', () => {
    expect(WHEELIE_G).toBeGreaterThan(1);
    expect(tractive(9500, 0)).toBeGreaterThan(WHEELIE_F);
    expect(tractive(9500, 1)).toBeGreaterThan(WHEELIE_F);
    expect(tractive(9500, 2)).toBeLessThan(WHEELIE_F);
  });

  it('braking moves load to the front and unloads the rear at the stoppie limit', () => {
    const still = wheelLoads(0);
    const hard = wheelLoads(-1);
    expect(hard.front + hard.rear).toBeCloseTo(still.front + still.rear, 6);
    expect(hard.front).toBeGreaterThan(still.front);
    expect(wheelLoads(-STOPPIE_G).rear).toBeCloseTo(0, 6);
  });

  it('drag power grows with the cube of the speed and limits the top speed above the rev limiter', () => {
    const ratio = powerNeeded(300) / powerNeeded(150);
    expect(ratio).toBeGreaterThan(7);
    expect(ratio).toBeLessThan(8);
    expect(V_POWER).toBeGreaterThan(V_REV);
  });

  it('clutch: the spring force carries the torque on the basket with 30 % reserve', () => {
    expect(clutchTorque(CLUTCH_F) / CLUTCH_T).toBeCloseTo(1.3, 9);
    expect(CLUTCH_F).toBeGreaterThan(1000);
    expect(CLUTCH_F).toBeLessThan(6000);
  });

  it('valves: closed outside their event, full lift in the middle, 40° overlap round the TDC of the gas exchange', () => {
    const v = VALVES.intake;
    expect(valveLift(v, v.open - 1)).toBe(0);
    expect(valveLift(v, v.open + v.dur / 2)).toBeCloseTo(v.lift, 9);
    expect(OVERLAP).toBe(40);
    // The same lift law as the model's cams (engine.ts), cylinder 1 fires at 0°.
    for (let a = 0; a < 720; a += 7) {
      expect(valveLift(VALVES.intake, a)).toBeCloseTo(engineLift(CYLS[0], 'I', a * (Math.PI / 180)), 6);
      expect(valveLift(VALVES.exhaust, a)).toBeCloseTo(engineLift(CYLS[0], 'E', a * (Math.PI / 180)), 6);
    }
    expect(valveLift(VALVES.exhaust, 360) > 0 && valveLift(v, 360) > 0).toBe(true);
    expect(valveAccel(14000) / 9.81).toBeGreaterThan(1000);
  });

  it('chain: the polygon effect is far smaller on the big sprocket, the pull stays under the strength', () => {
    expect(polygonEffect(15)).toBeCloseTo(1 - Math.cos(Math.PI / 15), 12);
    expect(polygonEffect(41)).toBeLessThan(polygonEffect(15) / 5);
    expect(chainPull(0)).toBeLessThan(CHAIN_STRENGTH);
    expect(chainPull(5)).toBeLessThan(chainPull(0));
  });

  it('suspension: rising rate, natural frequency about 2 Hz', () => {
    expect(wheelRate(120)).toBeGreaterThan(wheelRate(0));
    expect(F_NAT).toBeGreaterThan(1.5);
    expect(F_NAT).toBeLessThan(2.5);
  });

  it('lean: the round tyre makes the bike lean further than atan(v²/gR)', () => {
    expect(leanIdeal(25, 60)).toBeCloseTo(Math.atan(625 / (9.81 * 60)), 12);
    expect(leanBike(25, 60)).toBeGreaterThan(leanIdeal(25, 60));
    expect(leanBike(1, 60)).toBeCloseTo(0, 2);
  });
});

describe('superbike physics, pages 12–17', () => {
  it('brakes: one pressure, forces as the areas, and enough torque to brake the wheel at 1 g', () => {
    const b = brakeChain(1);
    expect(b.pad / (b.finger * BRAKE.lever)).toBeCloseTo(A_PAD / A_MASTER, 9);
    expect((b.p * A_PAD) / b.pad).toBeCloseTo(1, 9);
    expect(brakeChain(0.5).torque).toBeLessThan(b.torque / 2); // (less load goes to the front)
    expect(b.p / 1e5).toBeGreaterThan(10);
    expect(b.p / 1e5).toBeLessThan(60);
    expect(discHeat(200)).toBeCloseTo(4 * discHeat(100), 6);
  });

  it('ABS: the grip peaks at a small slip; the locked wheel needs a longer way', () => {
    expect(grip(S_BEST)).toBeCloseTo(WET.peak, 9);
    expect(grip(1)).toBeLessThan(WET.peak);
    const abs = emergencyStop(100, true);
    const locked = emergencyStop(100, false);
    const ideal = (100 / 3.6) ** 2 / (2 * WET.peak * 9.81);
    expect(abs.distance).toBeGreaterThan(ideal);
    expect(abs.distance).toBeLessThan(ideal * 1.15);
    expect(locked.distance).toBeGreaterThan(abs.distance * 1.1);
    expect(Math.max(...locked.s)).toBeCloseTo(1, 3);
    expect(Math.max(...abs.s.slice(0, 300))).toBeLessThan(0.35);
  });

  it('gear change: the revs drop less and less towards the top gears, with the same road speed', () => {
    for (let k = 0; k < 5; k++) expect(speedKmh(afterUpshift(14000, k), k + 1)).toBeCloseTo(speedKmh(14000, k), 6);
    expect(afterUpshift(14000, 4)).toBeGreaterThan(afterUpshift(14000, 0));
  });

  it('piston: the full stroke, r·ω²·(1 + r/l) at the top, less at the bottom', () => {
    const w = (14000 * Math.PI) / 30;
    expect(piston(180, 14000).x).toBeCloseTo(2 * CRANK_R, 6);
    expect(piston(0, 14000).acc / ((CRANK_R / 1000) * w * w * (1 + CRANK_R / ROD))).toBeCloseTo(1, 4);
    expect(-piston(180, 14000).acc).toBeLessThan(piston(0, 14000).acc);
    expect(piston(0, 14000).acc / piston(0, 7000).acc).toBeCloseTo(4, 6);
    expect(meanPistonSpeed(14000)).toBeCloseTo(24.97, 2);
  });

  it('cooling: the wind is enough on the move, at a standstill only the fans are', () => {
    const away = (v: number, fan: boolean, T: number): number => radiatorUA(v, fan) * (T - COOL.air);
    for (const v of [50, 130]) expect(away(v, false, COOL.full)).toBeGreaterThan(waterHeat(v));
    expect(away(0, false, COOL.fanOn)).toBeLessThan(waterHeat(0));
    expect(away(0, true, COOL.fanOff)).toBeGreaterThan(waterHeat(0));
  });

  it('oil film: it carries the load, and grows with the speed', () => {
    expect(filmLoad(6000, eccentricity(6000)) / BEARING.load).toBeCloseTo(1, 6);
    expect(filmThickness(14000)).toBeGreaterThan(filmThickness(1200));
    expect(filmThickness(1200)).toBeGreaterThan(1);
    expect(filmThickness(14000)).toBeLessThan(BEARING.c * 1000);
  });
});

describe('superbike physics, pages 18–23', () => {
  it('grip: braking and cornering together stay on the circle', () => {
    for (const a of [0, 0.4, 0.8, 1.1]) expect(Math.hypot(a, ride.gripLeft(a))).toBeCloseTo(ride.gripLeft(0), 9);
    expect(ride.gripLeft(5)).toBe(0);
  });

  it('countersteering: the wheel first points the other way, then into the turn, and holds the lean', () => {
    const run = Array.from({ length: 91 }, (_, i) => ride.turnIn(i / 100, 100));
    expect(run[10].steer).toBeLessThan(-0.05);
    expect(run[10].lean).toBeGreaterThan(0);
    for (let i = 1; i < run.length; i++) expect(run[i].lean).toBeGreaterThanOrEqual(run[i - 1].lean);
    const end = run[90];
    expect(end.lean).toBeCloseTo(35, 6);
    // Steady: the sideways acceleration balances the lean.
    expect(ride.sideAccel(end.steer, 100) / 9.81).toBeCloseTo(Math.tan((35 * Math.PI) / 180), 2);
    expect(ride.leanTorque(1, 100)).toBeGreaterThan(20 * ride.gyroTorque(20, 100));
  });

  it('intake: the air of one gulp, four times every two turns, is the flow through the engine', () => {
    const perSecond = (ride.AIR_SHOT * 4 * (14000 / 120)) / 1000; // g/s
    expect(perSecond / (ride.airFlow(14000) * 1.2)).toBeCloseTo(1, 6);
    expect(ride.AIR_SHOT / ride.FUEL_SHOT).toBeCloseTo(ride.AFR, 9);
    expect(ride.AFR).toBeLessThan(ride.AFR_EXACT);
    expect(ride.ramGain(300)).toBeCloseTo(4 * ride.ramGain(150), 9);
  });

  it('exhaust: at the tuned speed the wave is back in the middle of the overlap; a shorter pipe tunes higher', () => {
    expect(ride.waveBack(ride.tunedSpeed())).toBeCloseTo(360, 6);
    expect(ride.tunedSpeed(1)).toBeGreaterThan(ride.tunedSpeed(1.2));
    expect(ride.PIPE_LENGTH).toBeGreaterThan(0.8);
    expect(ride.PIPE_LENGTH).toBeLessThan(1.8);
    expect(ride.waveBack(6000)).toBeLessThan(ride.waveBack(14000));
  });

  it('bearing: twice the load, an eighth of the life; the balls together carry the load', () => {
    expect(ride.lifeKm(1) / ride.lifeKm(2)).toBeCloseTo(8, 9);
    let sum = 0;
    for (let i = 0; i < ride.BALL.balls; i++) {
      const cs = Math.max(0, Math.cos((i / ride.BALL.balls) * 2 * Math.PI));
      sum += ride.topBall() * cs ** 1.5 * cs;
    }
    expect(sum / ride.P_BEARING).toBeGreaterThan(0.9); // (Stribeck's 5 rather than 4.37 allows for the clearance)
    expect(sum / ride.P_BEARING).toBeLessThan(1.25);
    expect(ride.CAGE).toBeGreaterThan(0.5);
    expect(ride.CAGE).toBeLessThan(1);
  });

  it('bolt: safe when tight, the outside load is shared, a loose bolt takes it all', () => {
    const F0 = ride.preload(ride.BOLT.M);
    expect(ride.boltStress(F0)).toBeLessThan(0.7 * ride.BOLT.Rp);
    const j = ride.joint(F0, 10000);
    expect(j.bolt - j.clamp).toBeCloseTo(10000, 6);
    expect(j.bolt - F0).toBeLessThan(2500);
    expect(ride.joint(0, 10000)).toEqual({ bolt: 10000, clamp: 0 });
    expect(ride.USEFUL).toBeGreaterThan(0.1);
    expect(ride.USEFUL).toBeLessThan(0.2);
  });
});

describe('superbike physics, page 24', () => {
  it('current: the starter, the sparks and the turns of the generator’s current', () => {
    expect(current.electricPower(current.ELECTRIC.battery, current.ELECTRIC.starter)).toBe(1440);
    // Four cylinders, one spark each every two turns: 14 000 min⁻¹ is 233.3 turns a second.
    expect(current.sparks(14000)).toBeCloseTo(466.7, 1);
    expect(current.reversals(1200)).toBe(240); // “hundreds of times a second” already at idle
    // The starter pulls the voltage down; charging needs more than the battery's own.
    expect(current.ELECTRIC.cranking).toBeLessThan(current.ELECTRIC.battery);
    expect(current.ELECTRIC.regulated).toBeGreaterThan(current.ELECTRIC.battery);
  });
});

describe('superbike theory notebook', () => {
  it('has twenty-four pages, each with 3–5 sentences in both languages', () => {
    expect(theory).toHaveLength(24);
    expect(new Set(theory.map((p) => p.id)).size).toBe(24);
    for (const p of theory) {
      expect(p.sentences.length).toBeGreaterThanOrEqual(3);
      expect(p.sentences.length).toBeLessThanOrEqual(5);
      for (const s of [p.title, ...p.sentences]) {
        expect(s.en).toBeTruthy();
        expect(s.en).not.toMatch(/[Ѐ-ӿ]/);
        expect(s.bg).not.toMatch(/NaN|undefined|Infinity/);
      }
      expect(p.formula).not.toMatch(/[Ѐ-ӿ]/);
    }
  });
});
