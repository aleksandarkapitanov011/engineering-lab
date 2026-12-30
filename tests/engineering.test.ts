/**
 * Engineering library: every function against a value worked out by hand (the arithmetic is in the comment),
 * and its input checks.
 */
import { describe, expect, it } from 'vitest';
import * as E from '../src/core/engineering';

describe('units', () => {
  it('converts both ways', () => {
    expect(E.rpmToRadS(60)).toBeCloseTo(2 * Math.PI, 12);
    expect(E.radSToRpm(E.rpmToRadS(1234))).toBeCloseTo(1234, 9);
    expect(E.degToRad(180)).toBeCloseTo(Math.PI, 12);
    expect(E.barToMpa(10)).toBe(1);
    expect(E.lpmToMm3s(60)).toBe(1e6); // 60 L/min = 1 L/s = 10⁶ mm³/s
    expect(E.mm3sToLpm(1e6)).toBe(60);
    expect(E.kmhToMs(36)).toBe(10);
  });
  it('rejects bad input with the argument name', () => {
    expect(() => E.assertPositive('d', 0)).toThrow(/d must be > 0/);
    expect(() => E.assertFinite('x', NaN)).toThrow(RangeError);
    expect(() => E.assertInteger('z', 12.5)).toThrow(/z must be an integer/);
  });
});

describe('mechanics', () => {
  it('torque and power', () => {
    // T = 1000 W / (2π·1000/60 rad/s) = 9.5493 N·m
    expect(E.torqueFromPower(1, 1000)).toBeCloseTo(9.5493, 4);
    expect(E.thermalElongation(11.5e-6, 100, 30)).toBeCloseTo(0.0345, 12);
    expect(E.thermalElongation(11.5e-6, 100, -10)).toBeCloseTo(-0.0115, 12); // cooling shrinks
    // P = 100 N·m · 314.159 rad/s = 31.416 kW
    expect(E.powerFromTorque(100, 3000)).toBeCloseTo(31.416, 3);
    expect(E.powerFromTorque(E.torqueFromPower(7.5, 1450), 1450)).toBeCloseTo(7.5, 10);
    expect(() => E.torqueFromPower(1, 0)).toThrow(/rpm/);
  });
  it('speeds, forces, inertia, energy', () => {
    expect(E.tangentialSpeed(100, 1000)).toBeCloseTo(5.236, 3); // π·0.1 m·1000/60
    expect(E.centrifugalForce(1, 100, 1000)).toBeCloseTo(1096.6, 1); // 1·104.72²·0.1
    expect(E.inertiaSolidCylinder(2, 200)).toBeCloseTo(0.01, 12); // 2·0.1²/2
    expect(E.inertiaHollowCylinder(2, 200, 100)).toBeCloseTo(0.0125, 12); // 2·(0.01+0.0025)/2
    expect(E.rotationalEnergy(0.01, 3000)).toBeCloseTo(493.48, 2); // 0.01·314.159²/2
    expect(E.seriesEfficiency([0.98, 0.98])).toBeCloseTo(0.9604, 12);
    expect(() => E.seriesEfficiency([1.2])).toThrow(/etas\[0\]/);
    expect(() => E.inertiaHollowCylinder(1, 50, 60)).toThrow(/d must be < D/);
  });
});

describe('shafts', () => {
  it('torsion and bending of a Ø20 shaft', () => {
    // Wp = π·8000/16 = 1570.8 mm³; τ = 100 000 N·mm / 1570.8 = 63.66 MPa
    expect(E.shaftTorsionStress(100, 20)).toBeCloseTo(63.66, 2);
    // W = 785.4 mm³; σ = 50 000 / 785.4 = 63.66 MPa
    expect(E.shaftBendingStress(50, 20)).toBeCloseTo(63.66, 2);
    expect(E.vonMisesBendingTorsion(30, 40)).toBeCloseTo(Math.sqrt(900 + 4800), 12);
    expect(E.minShaftDiameterTorsion(100, 40)).toBeCloseTo(23.35, 2);
    // φ = 100 000·1000 / (81 000·15 708) = 0.0786 rad
    expect(E.shaftTwistAngle(100, 1000, 20, 81000)).toBeCloseTo(0.0786, 4);
    expect(E.safetyFactor(300, 100)).toBe(3);
    expect(E.safetyFactor(300, 0)).toBe(Infinity);
  });
});

describe('interference fits', () => {
  it('pressure of a ring on a solid shaft and the force to press it on', () => {
    // Thin ring, D = 2d: p = E·δ/(2d)·(3/4).
    expect(E.shrinkFitPressure(0.02, 40, 80)).toBeCloseTo(((210000 * 0.02) / 80) * 0.75, 9);
    expect(E.shrinkFitPressure(-0.01, 40, 50)).toBe(0);
    // A thicker ring presses harder for the same interference.
    expect(E.shrinkFitPressure(0.01, 40, 60)).toBeGreaterThan(E.shrinkFitPressure(0.01, 40, 48));
    expect(() => E.shrinkFitPressure(0.01, 40, 40)).toThrow();
    expect(E.pressFitForce(10, 40, 18, 0.15)).toBeCloseTo(0.15 * 10 * Math.PI * 40 * 18, 9);
  });
});

describe('keyed shaft', () => {
  it('loses torsion section modulus to its keyway', () => {
    expect(E.keyedShaftWt(30, 8, 4)).toBeCloseTo(4940.9, 1);
  });
});

describe('fatigue', () => {
  it('reads the life and the amplitude off a Wöhler curve', () => {
    expect(E.wohlerLife(100, 50, 2e6, 3)).toBeCloseTo(2.5e5, 0);
    expect(E.wohlerLife(50, 50, 2e6, 3)).toBe(Infinity);
    expect(E.wohlerAmplitude(2.5e5, 50, 2e6, 3)).toBeCloseTo(100, 6);
    expect(E.wohlerAmplitude(1e8, 50, 2e6, 3)).toBe(50);
    expect(E.wohlerAmplitude(10, 50, 2e6, 3, 400)).toBe(400);
  });
  it('lowers the endurance limit for size, surface and notch (DIN 743)', () => {
    expect(E.sizeFactor(5)).toBe(1);
    expect(E.sizeFactor(40)).toBeCloseTo(0.888, 3);
    expect(E.surfaceFactor(16, 600)).toBeCloseTo(0.874, 3);
    expect(E.partEnduranceLimit(275, 2, E.sizeFactor(40), E.surfaceFactor(16, 600))).toBeCloseTo(114.8, 1);
    expect(E.goodmanAmplitude(100, 300, 600)).toBe(50);
  });
});

describe('gears', () => {
  it('ratios, speeds and torques', () => {
    expect(E.gearRatio(20, 40)).toBe(2);
    expect(E.trainRatio([2, 3.5])).toBe(7);
    expect(E.outputSpeed(1500, 3)).toBe(500);
    expect(E.outputTorque(10, 3, 0.98)).toBeCloseTo(29.4, 12);
    expect(E.pitchDiameter(2, 20)).toBe(40);
    expect(E.pitchDiameter(2, 20, 20)).toBeCloseTo(42.567, 3); // 40 / cos 20°
    expect(() => E.gearRatio(0, 40)).toThrow(/zDriver/);
  });
  it('tooth forces', () => {
    const f = E.toothForces(100, 80);
    expect(f.Ft).toBeCloseTo(2500, 9); // 2·100 000 / 80
    expect(f.Fr).toBeCloseTo(909.93, 2); // 2500·tan 20°
    expect(f.Fa).toBe(0);
    const h = E.toothForces(100, 80, 20, 15);
    expect(h.Fa).toBeCloseTo(2500 * Math.tan(E.degToRad(15)), 9);
  });
  it('planetary sets', () => {
    expect(E.planetaryProblems(24, 12, 48, 3)).toEqual([]);
    expect(E.planetaryProblems(24, 12, 50, 3)[0]).toMatch(/z_ring/);
    expect(E.planetaryProblems(25, 12, 49, 3).some((p) => /divisible/.test(p))).toBe(true);
    // 4 planets z=30 around z=12: spacing 2·21·sin 45° = 29.7 m < tip circle 32 m
    expect(E.planetaryProblems(12, 30, 72, 4).some((p) => /overlap/.test(p))).toBe(true);
    // Ring fixed, sun drives: i = 1 + z_ring/z_sun = 3 → carrier at 1000/3 rpm
    expect(E.planetarySpeeds(24, 48, { sun: 1000, ring: 0 }).carrier).toBeCloseTo(333.333, 3);
    // Carrier fixed: ring turns backwards at −z_sun/z_ring of the sun
    expect(E.planetarySpeeds(24, 48, { sun: 1000, carrier: 0 }).ring).toBeCloseTo(-500, 9);
    expect(E.planetarySpeeds(24, 48, { ring: 0, carrier: 100 }).sun).toBeCloseTo(300, 9);
    expect(() => E.planetarySpeeds(24, 48, { sun: 1 })).toThrow(/exactly two/);
  });
  it('re-exports the involute geometry', () => {
    expect(E.gearDims(2, 20).d).toBe(40);
    expect(E.centreDistance(2, 20, 40)).toBe(60);
  });
});

describe('bearings', () => {
  it('ISO 281 basic life', () => {
    expect(E.bearingL10(10000, 1000, 'ball')).toBeCloseTo(1000, 9);
    expect(E.bearingL10(10000, 1000, 'roller')).toBeCloseTo(10 ** (10 / 3), 6); // 2154.4
    expect(E.bearingL10h(10000, 1000, 'ball', 1000)).toBeCloseTo(16666.7, 1);
    expect(E.equivalentLoad(1000, 500, 0.56, 1.8)).toBeCloseTo(1460, 9);
    expect(E.staticSafety(5000, 2500)).toBe(2);
  });
  it('deep groove ball bearing under radial and axial load', () => {
    // Fa/Fr below e: the axial load does not count.
    expect(E.deepGrooveLoad(2000, 300, 19000)).toMatchObject({ X: 1, Y: 0, P: 2000 });
    expect(E.deepGrooveLoad(2000, 0, 19000).P).toBe(2000);
    // Fa/C0 = 0.0453 lies between 0.028 and 0.056: e and Y interpolated.
    const r = E.deepGrooveLoad(2000, 860, 19000);
    const u = (860 / 19000 - 0.028) / 0.028;
    expect(r.e).toBeCloseTo(0.22 + u * 0.04, 9);
    expect(r.Y).toBeCloseTo(1.99 - u * 0.28, 9);
    expect(r.P).toBeCloseTo(0.56 * 2000 + r.Y * 860, 9);
    // Outside the table the ends hold.
    expect(E.deepGrooveLoad(100, 5000, 1000).Y).toBe(1);
    expect(E.deepGrooveStaticLoad(2000, 860)).toBe(2000);
    expect(E.deepGrooveStaticLoad(1000, 2000)).toBe(1600);
  });
  it('load of the rolling elements', () => {
    // 14 rollers, one on the load line: the balance holds and the top roller carries about 4·Fr/Z (no clearance).
    const psi = Array.from({ length: 14 }, (_, i) => (2 * Math.PI * i) / 14);
    const q = E.rollingElementLoads(5000, psi, 'roller');
    expect(q.reduce((s, x, i) => s + x * Math.cos(psi[i]), 0)).toBeCloseTo(5000, 6);
    expect((q[0] * 14) / 5000).toBeGreaterThan(3.9);
    expect((q[0] * 14) / 5000).toBeLessThan(4.3);
    expect(q[7]).toBe(0); // the side away from the load is free
    expect(Math.max(...q)).toBe(q[0]);
    // Balls carry the load on fewer, more loaded elements: a larger share for the top one.
    const b = E.rollingElementLoads(5000, psi, 'ball');
    expect(b[0]).toBeGreaterThan(q[0]);
    expect(E.rollingElementLoads(0, psi, 'ball').every((x) => x === 0)).toBe(true);
    expect(E.stribeckMaxLoad(5000, 14, 'roller')).toBeCloseTo(1642.857, 3);
    expect(E.stribeckMaxLoad(1800, 9, 'ball')).toBe(1000);
  });
  it('jaw couplings: rating, spider legs, stiffness, twist and misalignment force', () => {
    expect(E.elastomerTemperatureFactor(20)).toBe(1);
    expect(E.elastomerTemperatureFactor(40)).toBeCloseTo(1.2, 12);
    expect(E.elastomerTemperatureFactor(50)).toBeCloseTo(1.3, 12);
    expect(E.elastomerTemperatureFactor(80)).toBeCloseTo(1.8, 12);
    expect(() => E.elastomerTemperatureFactor(90)).toThrow();
    expect(E.requiredCouplingTorque(49.4, 1.25, 1.2)).toBeCloseTo(74.1, 9);
    expect(() => E.requiredCouplingTorque(49.4, 0.9)).toThrow();
    // Three loaded legs on a mean radius of 33 mm.
    expect(E.spiderLegForce(49.4, 3, 33)).toBeCloseTo(49400 / 99, 9);
    expect(E.spiderPressure(49.4, 3, 33, 14, 20)).toBeCloseTo(49400 / 99 / 280, 9);
    const CT = E.legTorsionalStiffness(35, 14, 20, 13.8, 3, 33);
    expect(CT).toBeCloseTo((3 * ((35 * 280) / 13.8) * 33 * 33) / 1000, 6);
    // The twist times the stiffness is the torque again, and the leg squeeze φ·Rm is F / k.
    const phi = E.couplingTwist(49.4, CT);
    expect(phi * CT).toBeCloseTo(49.4, 9);
    expect(phi * 33).toBeCloseTo(E.spiderLegForce(49.4, 3, 33) / ((35 * 280) / 13.8), 9);
    expect(E.misalignmentForce(1500, -0.2)).toBeCloseTo(300, 9);
  });
  it('frequency factor of an elastomer (DIN 740-2)', () => {
    expect(E.vibrationFrequencyFactor(0)).toBe(1);
    expect(E.vibrationFrequencyFactor(10)).toBe(1);
    expect(E.vibrationFrequencyFactor(40)).toBeCloseTo(2, 12);
    expect(() => E.vibrationFrequencyFactor(-1)).toThrow(RangeError);
  });
  it('life factor for reliability (ISO 281)', () => {
    expect(E.reliabilityFactor(90)).toBeCloseTo(1, 12);
    // The ISO 281 table: 95 % → 0.64, 97 % → 0.47, 99 % → 0.25.
    expect(E.reliabilityFactor(95)).toBeCloseTo(0.64, 2);
    expect(E.reliabilityFactor(97)).toBeCloseTo(0.47, 2);
    expect(E.reliabilityFactor(99)).toBeCloseTo(0.25, 2);
    expect(() => E.reliabilityFactor(80)).toThrow();
  });
  it('Hertz contact of rollers and balls', () => {
    // Two steel cylinders: b = √(8QR / (π·l·E′)), p0 = 2Q / (π·b·l).
    const Ep = 210000 / 0.91;
    const line = E.hertzLineContact(1570, 10, 5.5, 25);
    const R = 1 / (1 / 5.5 + 1 / 25);
    expect(line.b).toBeCloseTo(Math.sqrt((8 * 1570 * R) / (Math.PI * 10 * Ep)), 9);
    expect(line.p0).toBeCloseTo(Math.sqrt((1570 * Ep) / (2 * Math.PI * 10 * R)), 6);
    // The pressure grows with the square root of the load on a line, the cube root on a point.
    expect(E.hertzLineContact(4 * 1570, 10, 5.5, 25).p0 / line.p0).toBeCloseTo(2, 9);
    const ball = E.hertzPointContact(960, 5, 160);
    expect(E.hertzPointContact(8 * 960, 5, 160).p0 / ball.p0).toBeCloseTo(2, 9);
    // Two equal balls: the exact circle a = (3QR / (2E′))^(1/3) with 1/R = 2/r; the approximation is within 3 %.
    const r = 10;
    const exact = ((3 * 1000 * (r / 2)) / (2 * Ep)) ** (1 / 3);
    const sphere = E.hertzPointContact(1000, r / 2, r / 2);
    expect(Math.abs(sphere.a / exact - 1)).toBeLessThan(0.03);
    expect(Math.abs(sphere.b / exact - 1)).toBeLessThan(0.03);
    expect(sphere.p0).toBeCloseTo((3 * 1000) / (2 * Math.PI * sphere.a * sphere.b), 9);
    expect(() => E.hertzLineContact(100, 10, 5, -5)).toThrow();
  });
  it('rating for a life, cage speed and the outer race pass frequency', () => {
    expect(E.requiredDynamicRating(1000, 16666.667, 'ball', 1000)).toBeCloseTo(10000, 1);
    const C = E.requiredDynamicRating(5000, 20000, 'roller', 960);
    expect(E.bearingL10h(C, 5000, 'roller', 960)).toBeCloseTo(20000, 6);
    expect(E.cageSpeedRatio(12.7, 60)).toBeCloseTo(0.39417, 5);
    expect(E.cageSpeedRatio(10, 50, 40)).toBeCloseTo(0.5 * (1 - 0.2 * Math.cos(Math.PI * 40 / 180)), 12);
    expect(() => E.cageSpeedRatio(60, 60)).toThrow();
    expect(E.outerRacePassFrequency(9, 12.7, 60, 960)).toBeCloseTo((9 * 16 * 0.39417), 2);
  });
});

describe('springs', () => {
  const s = { d: 2, D: 16, nActive: 10, nTotal: 12, L0: 60, G: 81500 };
  it('rate, stress and force', () => {
    expect(E.springIndex(s)).toBe(8);
    expect(E.springRate(s)).toBeCloseTo(3.979, 3); // 81 500·16 / (8·4096·10)
    expect(E.bergstrasserFactor(8)).toBeCloseTo(8.5 / 7.25, 12);
    // τ = 8·50·16 / (π·8) = 254.65 MPa uncorrected
    expect(E.springStress(s, 50, false)).toBeCloseTo(254.65, 2);
    expect(E.springForce(s, 10)).toBeCloseTo(39.79, 2);
    expect(() => E.springForce(s, 40)).toThrow(/solid length/); // 60 − 40 < 24
  });
  it('solid length, gaps, buckling and surge (EN 13906-1)', () => {
    const v = { d: 4, D: 25, nActive: 7, nTotal: 9, L0: 70, G: 81500 };
    expect(E.springSolidLength(v)).toBe(36);
    expect(E.springMinGaps(v)).toBeCloseTo((0.0015 * 625 / 4 + 0.4) * 7, 12); // 4.44 mm
    expect(E.springStaticAllowable(1740)).toBe(870);
    // Both ends square (ν = 0.5): π·25/35 = 2.244, 2.244²·0.6044/0.8956 = 3.40 > 1 – it cannot buckle.
    expect(E.springBucklingDeflection(v, 206000, 0.5)).toBe(Infinity);
    // Both ends on balls (ν = 1): 70·0.5/0.6044·(1 − √(1 − 0.6749·1.122²)) = 35.5 mm.
    expect(E.springBucklingDeflection(v, 206000, 1)).toBeCloseTo(35.46, 1);
    // 0.004/(2π·7·0.025²) = 0.1455 1/m · √(81.5e9/15 700) = 2278 m/s → 331.5 Hz.
    expect(E.springSurgeFrequency(v)).toBeCloseTo(331.5, 0);
    expect(() => E.springBucklingDeflection(v, 206000, 0)).toThrow();
  });
});

describe('poppet valve', () => {
  it('flow through the gap and the lift it needs', () => {
    // 0.7·π·8·0.25·sin45°·1e-6 m² · √(2·1e7/870) m/s = 3.110e-6 · 151.6 = 4.716e-4 m³/s = 28.3 L/min
    expect(E.poppetFlow(8, 0.25, 45, 10)).toBeCloseTo(28.29, 1);
    expect(E.poppetLift(8, E.poppetFlow(8, 0.3, 45, 9), 45, 9)).toBeCloseTo(0.3, 12);
    expect(E.poppetFlow(8, 0, 45, 10)).toBe(0);
    expect(() => E.poppetLift(8, 10, 45, 0)).toThrow();
  });
});

describe('fasteners', () => {
  it('pitches, stress area, classes, torque', () => {
    expect(E.coarsePitch('M8')).toBe(1.25);
    expect(() => E.coarsePitch('M7')).toThrow();
    expect(E.stressArea(8, 1.25)).toBeCloseTo(36.6, 1); // published As for M8 = 36.6 mm²
    expect(E.stressArea(12, 1.75)).toBeCloseTo(84.3, 1); // published As for M12 = 84.3 mm²
    expect(E.propertyClass('8.8')).toEqual({ Rm: 800, Re: 640 });
    expect(E.propertyClass('10.9')).toEqual({ Rm: 1000, Re: 900 });
    expect(E.tighteningTorque(10000, 8, 0.2)).toBeCloseTo(16, 12);
    expect(() => E.propertyClass('8,8')).toThrow();
  });
});

describe('transmission', () => {
  it('belts and chains', () => {
    expect(E.beltRatio(100, 250)).toBe(2.5);
    expect(E.beltSpeed(100, 1000)).toBeCloseTo(5.236, 3);
    expect(E.sprocketPitchDiameter(15.875, 15)).toBeCloseTo(76.35, 2);
    expect(E.chainSpeed(15.875, 15, 1000)).toBeCloseTo(3.969, 3); // 15·15.875·1000/60 000
    expect(E.chainRatio(15, 45)).toBe(3);
    // 2·500/15.875 + 30 + (30/2π)²·15.875/500 = 63.0 + 30 + 0.72 = 93.7 → 94
    expect(E.chainLinks(15.875, 15, 45, 500)).toBe(94);
  });
  it('roller chain: centre distance, rating, polygon effect, forces and wear', () => {
    // 88 links of 16A on 19 and 38 teeth: 6.35·(59.5 + √(59.5² − 8·3.024²)) = 751.7 mm.
    const a = E.chainCentreDistance(25.4, 19, 38, 88);
    expect(a).toBeCloseTo(751.73, 1);
    // chainLinks rounds up to an even number: at a it is exactly 88.
    expect(E.chainLinks(25.4, 19, 38, a - 0.01)).toBe(88);
    expect(E.chainLinks(15.875, 15, 45, E.chainCentreDistance(15.875, 15, 45, 94))).toBe(94);
    expect(() => E.chainCentreDistance(25.4, 19, 38, 28)).toThrow(RangeError);
    // ACA: No. 80 on 19 teeth at 207.1 min⁻¹ – link plates 11.69 hp = 8.72 kW; the rollers are far from their limit.
    const r = E.chainRating(25.4, 19, 207.14);
    expect(r.linkPlate).toBeCloseTo(8.716, 3);
    expect(r.rollerBush).toBeGreaterThan(100);
    expect(r.rated).toBe(r.linkPlate);
    // No. 40 on 17 teeth at 1000 min⁻¹: 0.004·17^1.08·1000^0.9·0.5^2.965 = 5.48 hp.
    expect(E.chainRating(12.7, 17, 1000).linkPlate / 0.7457).toBeCloseTo(5.48, 1);
    // At high speed the rollers and bushes govern.
    const fast = E.chainRating(25.4, 19, 3000);
    expect(fast.rated).toBe(fast.rollerBush);
    expect(E.polygonVariation(19)).toBeCloseTo(0.01364, 5);
    expect(E.polygonVariation(11)).toBeCloseTo(0.0405, 4);
    expect(E.chordalRise(25.4, 19)).toBeCloseTo(1.052, 3);
    const f = E.chainForces(7.2, 1.666, 2.6);
    expect(f.F).toBeCloseTo(4321.7, 1);
    expect(f.Fc).toBeCloseTo(7.22, 2);
    expect(f.shaft).toBeCloseTo(1.15 * f.F, 9);
    expect(E.chainWearLimit(38)).toBe(0.03);
    expect(E.chainWearLimit(100)).toBeCloseTo(0.02, 12);
  });
  it('V-belt drive: length, centre distance and arc of contact', () => {
    expect(E.beltDatumLength(140, 200, 450)).toBeCloseTo(1436.07, 1);
    const a = E.beltCentreDistance(1400, 140, 200);
    expect(a).toBeCloseTo(431.96, 1);
    expect(E.beltDatumLength(140, 200, a)).toBeCloseTo(1400, 9);
    expect(E.radToDeg(E.wrapAngle(140, 200, a))).toBeCloseTo(172.03, 2);
    expect(E.wrapAngle(150, 150, 300)).toBeCloseTo(Math.PI, 12);
    expect(() => E.beltCentreDistance(500, 140, 200)).toThrow(RangeError);
  });
  it('V-belt drive: correction factor and number of belts', () => {
    expect(E.arcCorrectionFactor(100, 100, 400)).toBe(1);
    expect(E.arcCorrectionFactor(100, 140, 200)).toBeCloseTo(0.97, 12);
    expect(E.arcCorrectionFactor(140, 200, 431.96)).toBeCloseTo(0.9822, 4);
    expect(E.beltsNeeded(9, 6, 0.9822, 0.91)).toBe(2);
    expect(E.beltsNeeded(9, 4.5, 1, 1)).toBe(2);
    expect(E.beltsNeeded(9.0001, 4.5, 1, 1)).toBe(3);
  });
  it('V-belt drive: forces, tension and the slip limit', () => {
    const f = E.beltForces(9, 2, 10.629, 0.9822, 0.13, E.degToRad(172.04));
    expect(f.Fu).toBeCloseTo(423.4, 1);
    expect(f.F1 - f.F2).toBeCloseTo(f.Fu, 9);
    expect(f.T0).toBeCloseTo(307.6, 0);
    expect(f.shaftMin).toBeCloseTo(1227.4, 0);
    expect(f.shaftMax / f.shaftMin).toBeCloseTo(1.5, 12);
    // At 180° the catalogue method works with F1/F2 = 5 (centrifugal force left out).
    const g = E.beltForces(9, 2, 10, 1, 0, Math.PI);
    expect(g.F1 / g.F2).toBeCloseTo(5, 12);
    expect(E.eulerLimit(Math.log(5) / Math.PI, Math.PI)).toBeCloseTo(5, 12);
    expect(E.wedgeFriction(0.3, 38)).toBeCloseTo(0.9215, 3);
  });
});

describe('hydraulics', () => {
  it('Pascal, areas, speed, power', () => {
    expect(E.pistonArea(20)).toBeCloseTo(314.159, 3);
    expect(E.annulusArea(50, 30)).toBeCloseTo(1256.64, 2); // π·(2500−900)/4
    expect(E.forceFromPressure(10, 314.159)).toBeCloseTo(3141.59, 2);
    expect(E.pascalForce(100, 12.7, 38)).toBeCloseTo(895.3, 1); // 100·(38/12.7)²
    expect(E.pistonSpeed(6, 1000)).toBeCloseTo(0.1, 12); // 10⁵ mm³/s / 1000 mm² = 100 mm/s
    expect(E.hydraulicPowerKw(20, 30)).toBe(10); // 20 MPa · 0.5 L/s
  });
});

describe('materials and geometry', () => {
  it('cites a standard for every material', () => {
    for (const m of E.MATERIALS) {
      expect(m.source).toMatch(/EN \d/);
      // isotropic relation G ≈ E / (2(1 + ν)) holds to the rounding of the standards
      expect(Math.abs(m.G - m.E / (2 * (1 + m.nu))) / m.G).toBeLessThan(0.03);
    }
  });
  it('mass, volume, path length and bend radius', () => {
    // a Ø20 × 100 steel bar: 31 416 mm³ · 7850 kg/m³ = 0.2466 kg
    expect(E.massOf(E.cylinderVolume(20, 100), E.STEEL)).toBeCloseTo(0.2466, 4);
    expect(E.tubeVolume(20, 10, 100)).toBeCloseTo((Math.PI * 300 * 100) / 4, 9);
    expect(E.polylineLength([[0, 0, 0], [3, 4, 0], [3, 4, 12]])).toBe(17);
    // points on a circle of radius 50
    const arc = [0, 0.3, 0.6].map((a) => [50 * Math.cos(a), 50 * Math.sin(a), 0] as [number, number, number]);
    expect(E.minBendRadius(arc)).toBeCloseTo(50, 9);
    expect(E.minBendRadius([[0, 0, 0], [1, 0, 0], [2, 0, 0]])).toBe(Infinity);
  });
});

describe('optional component geometry', () => {
  it('bolt heads: the tables match the standards and every entry passes its own check', () => {
    // ISO 4762:2004 Table 1 (M8) and ISO 4017:2022 Table 1 (M6), read from the standards.
    expect(E.boltHead('M8', 'socket')).toMatchObject({ dk: 13, k: 8, socketS: 6, socketT: 4 });
    expect(E.boltHead('M6', 'hex')).toMatchObject({ s: 10, k: 4 });
    expect(() => E.boltHead('M20', 'hex')).toThrow(/no verified hex head/);
    for (const [size, head, table] of [
      ...Object.keys(E.HEX_HEAD).map((s) => [s, 'hex', E.HEX_HEAD] as const),
      ...Object.keys(E.SOCKET_HEAD).map((s) => [s, 'socket', E.SOCKET_HEAD] as const),
    ]) {
      const d = Number(size.slice(1));
      const spec = { thread: size, d, pitch: E.coarsePitch(size), length: 20, head, headDims: table[size] };
      expect(E.boltHeadProblems(spec), `${size} ${head}`).toEqual([]);
    }
  });

  it('bolt heads: inconsistent dimensions are reported', () => {
    const base = { thread: 'M8', d: 8, pitch: 1.25, length: 30, head: 'socket' as const };
    expect(E.boltHeadProblems(base)).toEqual([]); // no head geometry: nothing to check
    const bad = E.boltHeadProblems({ ...base, headDims: { k: 8, dk: 13, socketS: 12, socketT: 9, source: '' } });
    expect(bad.join('\n')).toMatch(/name the source/);
    expect(bad.join('\n')).toMatch(/socket 12 does not fit in dk 13/); // 12 / cos 30° = 13.9 mm across corners
    expect(bad.join('\n')).toMatch(/socket depth 9 must be less than the head height 8/);
    expect(E.boltHeadProblems({ ...base, head: 'hex', headDims: { k: 5, source: 'x' } })).toEqual(['M8 hex head: needs the width across flats s']);
  });

  it('thread diameters, lead and friction angles match ISO 724 and the handbook values', () => {
    const t = E.threadDiameters(10, 1.5); // ISO 724: d2 9.026, D1 8.376; ISO 898-1: d3 8.160
    expect(t.d2).toBeCloseTo(9.026, 3);
    expect(t.D1).toBeCloseTo(8.376, 3);
    expect(t.d3).toBeCloseTo(8.160, 3);
    expect(t.H).toBeCloseTo(1.299, 3);
    expect(E.leadAngle(1.5, t.d2)).toBeCloseTo(3.03, 2);
    expect(E.threadFrictionAngle(0.12)).toBeCloseTo(7.89, 2); // atan(0.12 / cos 30°)
    expect(E.threadFrictionAngle(0.1, 0)).toBeCloseTo(5.71, 2); // flat thread: plain friction angle
  });

  it('tightening stresses, fatigue limit, surface pressure, embedding and tilt bending', () => {
    // Preload from a torque is the inverse of the VDI torque.
    const T = E.tighteningTorqueVdi(25000, 1.5, 9.026, 0.12, 0.12, 13.25);
    expect(E.preloadFromTorque(T, 1.5, 9.026, 0.12, 0.12, 13.25)).toBeCloseTo(25000, 6);
    // M10 at 70 % of Re of 8.8: σM = 25984 / 57.99, MG = 25984·(0.24 + 0.58·0.12·9.026), Wp = π·8.5927³/16.
    const s = E.tighteningStresses(25984, 10, 1.5, 9.026, 0.12);
    expect(s.sigma).toBeCloseTo(448.08, 1);
    expect(s.tau).toBeCloseTo(181.1, 1);
    expect(s.sigmaRed).toBeCloseTo(546.96, 1);
    expect(E.threadFatigueLimit(10)).toBeCloseTo(51, 6); // 0.85·(15 + 45)
    expect(E.threadFatigueLimit(12)).toBeCloseTo(48.875, 6);
    expect(E.bearingPressure(26000, 20, 11)).toBeCloseTo(118.65, 2);
    expect(() => E.bearingPressure(1000, 10, 11)).toThrow();
    expect(E.preloadLossFromEmbedding(0.011, 400000, 2000000)).toBeCloseTo(3666.67, 1);
    expect(E.tiltBendingStress(210000, 10, 0.5, 34)).toBeCloseTo(269.5, 1);
    expect(E.tiltBendingStress(210000, 10, 0, 34)).toBe(0);
  });

  it('preload scatter of a tightening method', () => {
    const s = E.preloadScatter(26000, 1.6);
    expect(s.min).toBeCloseTo(20000, 6);
    expect(s.max).toBeCloseTo(32000, 6);
    expect(s.max / s.min).toBeCloseTo(1.6, 12);
    expect(E.preloadScatter(26000, 1)).toEqual({ min: 26000, max: 26000 });
  });

  it('thread load shares and flank pressure', () => {
    const q = E.threadLoadShares(5.6);
    expect(q).toHaveLength(6);
    expect(q.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(q[0]).toBeGreaterThan(0.3); // the first turn carries about a third
    expect(q[0]).toBeLessThan(0.38);
    for (let i = 1; i < q.length; i++) expect(q[i]).toBeLessThan(q[i - 1]);
    expect(E.threadLoadShares(4, 0)).toEqual([0.25, 0.25, 0.25, 0.25]); // a perfectly even share without λ
    expect(E.flankPressure(25984, 9.026, 1.5, 8.4)).toBeCloseTo(25984 / (Math.PI * 9.026 * 0.541266 * 1.5 * 5.6), 6);
    expect(E.flankPressure(25984, 9.026, 1.5, 8.4)).toBeCloseTo(201.5, 0);
  });

  it('preload, VDI tightening torque and the joint diagram', () => {
    const As = E.stressArea(10, 1.5);
    const Fv = E.preloadFromYield(640, As);
    expect(Fv).toBeCloseTo(0.7 * 640 * As, 6);
    // M10 – 8.8, μ = 0.12, DKm = 13.5 mm: about 44 N·m (handbook tables give 44–46 N·m for 0.7·Re).
    const { d2 } = E.threadDiameters(10, 1.5);
    const T = E.tighteningTorqueVdi(Fv, 1.5, d2, 0.12, 0.12, 13.5);
    expect(T).toBeGreaterThan(42);
    expect(T).toBeLessThan(46);
    // The thread part grows with friction, the head part is μK·DKm/2.
    expect(E.tighteningTorqueVdi(Fv, 1.5, d2, 0.12, 0.2, 13.5) - T).toBeCloseTo((Fv * 0.08 * 13.5) / 2 / 1000, 6);
    expect(E.axialStiffness(210000, 100, 50)).toBe(420000);
    expect(E.loadFactor(1, 3)).toBe(0.25);
    const j = E.boltedJointForces(20000, 8000, 0.25);
    expect(j).toEqual({ FSA: 2000, FS: 22000, FK: 14000, opens: false });
    expect(E.boltedJointForces(20000, 30000, 0.25).opens).toBe(true); // 0.75 · 30 kN > 20 kN
    expect(() => E.preloadFromYield(640, As, 1.2)).toThrow();
    expect(() => E.loadFactor(0, 1)).toThrow();
  });

  it('parallel keys: the ISO/R 773 row for a shaft, effective length, pressure, shear and length', () => {
    expect(E.parallelKeyFor(30)).toMatchObject({ b: 8, h: 7, t1: 4, t2: 3.3 }); // 22 < d ≤ 30
    expect(E.parallelKeyFor(30.5).b).toBe(10);
    expect(E.parallelKeyFor(45)).toMatchObject({ b: 14, h: 9, t1: 5.5 });
    expect(() => E.parallelKeyFor(100)).toThrow(/no parallel key/);
    // The rows join without gaps and every key sits deeper in the shaft than in the hub.
    for (let i = 1; i < E.PARALLEL_KEYS.length; i++) expect(E.PARALLEL_KEYS[i].over).toBe(E.PARALLEL_KEYS[i - 1].upTo);
    for (const k of E.PARALLEL_KEYS) expect(k.t1 + k.t2).toBeGreaterThan(k.h * 0.9);
    expect(E.keyEffectiveLength(56, 14, 'A')).toBe(42);
    expect(E.keyEffectiveLength(40, 8, 'B')).toBe(40);
    expect(E.keyEffectiveLength(40, 8, 'C')).toBe(36);
    // 2 · 149 200 N·mm / (30 · 3 · 40) = 82.9 MPa; / (30 · 8 · 40) = 31.1 MPa
    expect(E.keyBearingPressure(149.2, 30, 7, 4, 40)).toBeCloseTo(82.89, 2);
    expect(E.keyShearStress(149.2, 30, 8, 40)).toBeCloseTo(31.08, 2);
    expect(E.keyBearingPressure(149.2, 30, 7, 4, 40, 2)).toBeCloseTo(82.89 / 1.5, 2); // two keys: 1.5 × not 2 ×
    expect(E.requiredKeyLength(149.2, 30, 7, 4, 100)).toBeCloseTo(33.16, 2);
    expect(() => E.keyBearingPressure(100, 30, 4, 4, 40)).toThrow(/more than the shaft depth/);
    expect(() => E.keyBearingPressure(100, 30, 7, 4, 40, 3)).toThrow(/1 or 2/);
  });

  it('shaft on two supports: reactions, moment, deflection, critical speed and diameter', () => {
    const r = E.simplySupportedPointLoad(2000, 40, 120); // RA = 2000·80/120, Mmax = 2000·40·80/120 N·mm
    expect(r.RA).toBeCloseTo(1333.33, 2);
    expect(r.RB).toBeCloseTo(666.67, 2);
    expect(r.Mmax).toBeCloseTo(53.333, 3);
    expect(r.RA + r.RB).toBeCloseTo(2000, 9);
    expect(E.simplySupportedPointLoad(1000, 60, 120).Mmax).toBeCloseTo(30, 9); // F·L/4 in the middle
    // Overhung force: the near support carries more than the force, the far one is pulled the other way.
    const o = E.overhungPointLoad(3000, 60, 100);
    expect(o).toEqual({ RA: 1800, RB: 4800, Mmax: 180 });
    expect(o.RB - o.RA).toBeCloseTo(3000, 9);
    // 3000 · 60² · 160 / (3 · 210 000 · π·40⁴/64 = 7.9168e10) = 0.021827 mm; the slope at B twice that at A.
    const oy = E.overhangDeflection(3000, 60, 100, 210000, 40);
    expect(oy.y).toBeCloseTo(0.021827, 5);
    expect(oy.slopeB).toBeCloseTo(2 * oy.slopeA, 12);
    expect(oy.slopeB).toBeCloseTo((3000 * 60 * 100) / (3 * 210000 * Math.PI * 40 ** 4 / 64), 12);
    // 2.048e10 / (3 · 210 000 · π·35⁴/64 · 120 = 5.5688e12) = 0.0036776 mm
    expect(E.pointLoadDeflection(2000, 40, 120, 210000, 35)).toBeCloseTo(0.0036776, 6);
    expect(E.criticalSpeed(0.01)).toBeCloseTo(9458.1, 1); // 30/π · √(9810/0.01)
    // The elastic line: the deflection under the force, its mirror image, straight overhangs, and the slopes.
    const y0 = E.pointLoadDeflection(2000, 40, 120, 210000, 35);
    expect(E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, 40)).toBeCloseTo(y0, 12);
    expect(E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, 0)).toBe(0);
    expect(E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, 120)).toBeCloseTo(0, 12);
    expect(E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, 100)).toBeCloseTo(E.pointLoadDeflectionAt(2000, 80, 120, 210000, 35, 20), 12);
    const sl = E.pointLoadSlopes(2000, 40, 120, 210000, 35);
    expect(sl.A).toBeCloseTo(1.1493e-4, 7); // 2000·80·(120² − 80²) / (6·E·I·120)
    expect(sl.B).toBeCloseTo(0.9194e-4, 7);
    const h = 1e-4;
    expect((E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, h) - 0) / h).toBeCloseTo(sl.A, 7);
    expect(E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, -10)).toBeCloseTo(-10 * sl.A, 12);
    expect(E.pointLoadDeflectionAt(2000, 40, 120, 210000, 35, 130)).toBeCloseTo(-10 * sl.B, 12);
    // ∛(32 · √(56 450² + 0.75 · 99 470²) / (π · 60)) = 25.95 mm
    expect(E.minShaftDiameterBendingTorsion(56.45, 99.47, 60)).toBeCloseTo(25.955, 2);
    expect(E.minShaftDiameterBendingTorsion(0, 100, 40 * Math.sqrt(3))).toBeCloseTo(E.minShaftDiameterTorsion(100, 40), 6); // pure torsion: same as τ = σ/√3
    expect(() => E.simplySupportedPointLoad(100, 130, 120)).toThrow();
    expect(() => E.criticalSpeed(0)).toThrow();
  });

  it('straight-sided spline: bearing pressure on the teeth', () => {
    // 6 × 26 × 30, c = 0.3: dm = 28, h′ = 1.4; 298 400 / (28 · 1.4 · 40 · 6 · 0.75) = 42.3 MPa
    expect(E.splineBearingPressure(149.2, 26, 30, 40, 6, 0.3)).toBeCloseTo(42.29, 2);
    expect(() => E.splineBearingPressure(100, 30, 26, 40, 6)).toThrow();
    expect(() => E.splineBearingPressure(100, 26, 30, 40, 6, 1)).toThrow(/no bearing height/);
  });

  it('straight-sided splines: the ISO 14 sizes, the shear of the teeth and the force to shift a hub', () => {
    // ISO 14 table 1: the light and medium series of d 42 differ only in D.
    expect(E.straightSplineFor(42, 'medium')).toEqual({ N: 8, d: 42, D: 48, B: 8 });
    expect(E.straightSplineFor(42, 'light')).toEqual({ N: 8, d: 42, D: 46, B: 8 });
    expect(E.straightSplineFor(11)).toEqual({ N: 6, d: 11, D: 14, B: 3 });
    expect(E.STRAIGHT_SPLINES.light).toHaveLength(15);
    expect(E.STRAIGHT_SPLINES.medium).toHaveLength(20);
    // Every row has room between the teeth on the minor circle and more splines on bigger shafts.
    for (const s of [...E.STRAIGHT_SPLINES.light, ...E.STRAIGHT_SPLINES.medium]) {
      expect(s.D).toBeGreaterThan(s.d);
      expect((s.d / 2) * Math.sin(Math.PI / s.N)).toBeGreaterThan(s.B / 2);
    }
    expect(() => E.straightSplineFor(11, 'light')).toThrow(/no light spline/);
    // 8 × 42 × 48, 54 long, 420.17 N·m: 840 340 / (45 · 8 · 54 · 8 · 0.75) = 7.2 MPa, under a third of the pressure.
    expect(E.splineShearStress(420.17, 42, 48, 8, 54, 8)).toBeCloseTo(7.2046, 3);
    expect(E.splineShearStress(420.17, 42, 48, 8, 54, 8)).toBeLessThan(E.splineBearingPressure(420.17, 42, 48, 54, 8, 0.4) / 3);
    // μ · 2T / dm = 0.12 · 840 340 / 45 = 2241 N.
    expect(E.splineShiftForce(420.17, 42, 48, 0.12)).toBeCloseTo(2240.9, 1);
    expect(() => E.splineShiftForce(100, 42, 48, 0.8)).toThrow();
    expect(() => E.splineShearStress(100, 48, 42, 8, 54, 8)).toThrow(/larger than d/);
  });

  it('bearing balls: consistent geometry passes, impossible geometry is reported', () => {
    // Made-up numbers to exercise the check, not the data of a real bearing.
    const spec = { designation: 'test', d: 20, D: 47, B: 14, C: 1, C0: 1, kind: 'ball' as const };
    const balls = { count: 9, diameter: 7.9, pitchDiameter: 33.5, source: 'test data' };
    expect(E.bearingGeometryProblems(spec)).toEqual([]);
    expect(E.bearingGeometryProblems({ ...spec, balls })).toEqual([]);
    // 14 balls: centre spacing 33.5 · sin(π/14) = 7.45 mm < 7.9 mm, so they overlap.
    expect(E.bearingGeometryProblems({ ...spec, balls: { ...balls, count: 14 } }).join()).toMatch(/overlap on the pitch circle \(centre spacing 7\.45\)/);
    expect(E.bearingGeometryProblems({ ...spec, balls: { ...balls, pitchDiameter: 50 } }).join()).toMatch(/must lie between d 20 and D 47/);
    expect(E.bearingGeometryProblems({ ...spec, balls: { ...balls, diameter: 14 } }).join()).toMatch(/does not fit in the ring section 13.5/);
    expect(E.bearingGeometryProblems({ ...spec, balls: { ...balls, count: 8.5 } }).join()).toMatch(/whole number/);
    expect(E.bearingGeometryProblems({ ...spec, kind: 'roller', balls }).join()).toMatch(/for a roller bearing/);
    expect(E.bearingGeometryProblems({ ...spec, balls: { ...balls, source: ' ' } }).join()).toMatch(/name the source/);
  });
});
