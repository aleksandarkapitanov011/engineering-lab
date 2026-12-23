/**
 * V-belt drive (Learn basics → belt and chain drives): data checks with English inline everywhere, the lesson checks
 * (every worked problem recomputed), the catalogue design worked by hand – centre distance, arc, number of belts,
 * forces and the deflection test – the belt loop against the standard length, the kinematics, every part builds into
 * a model of a sensible size, the belt marks move with the motor, and every sheet draws.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../src/mechanisms';
import { getMechanism } from '../src/core/registry';
import { checkMechanism } from '../src/core/quality';
import { checkLesson, lessonAt } from '../src/core/education';
import { GDT_NOTES } from '../src/ui/gdt';
import { createMaterialKit } from '../src/three/materials';
import { vBeltDrive } from '../src/mechanisms/v-belt-drive';
import * as P from '../src/mechanisms/v-belt-drive/params';
import { lt } from '../src/i18n';
import * as LD from '../src/mechanisms/v-belt-drive/loads';
import { pointAt, tensionLoop } from '../src/mechanisms/v-belt-drive/closeup';
import { stressModel, IRON_ALLOW } from '../src/mechanisms/v-belt-drive/stress';
import { ALLOWED_DEG, mountedOf } from '../src/mechanisms/v-belt-drive/mounting';
import { failureTorques } from '../src/mechanisms/v-belt-drive/overload';
import { BELT_LIFE, fatigueOf } from '../src/mechanisms/v-belt-drive/fatigue';
import { STAGES, cycleAt } from '../src/mechanisms/v-belt-drive/motion';

type P3 = [number, number, number];

describe('V-belt drive', () => {
  it('is registered in the belt and chain drives folder', () => {
    expect(getMechanism('v-belt-drive')?.category).toBe('belt-chain');
  });

  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(vBeltDrive, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(vBeltDrive.lesson!)).toEqual([]);
    const at = (l: 'beginner' | 'intermediate' | 'engineer') => lessonAt(vBeltDrive.lesson!, l);
    expect(at('beginner').formulas.length).toBeLessThan(at('intermediate').formulas.length);
    expect(at('intermediate').examples.length).toBeLessThan(at('engineer').examples.length);
    expect(vBeltDrive.quiz).toBe(vBeltDrive.lesson!.quiz);
  });

  it('designs the drive by the catalogue method', () => {
    const d = P.D0;
    expect(d.T1).toBeCloseTo(49.39, 2);
    expect(d.i).toBeCloseTo(200 / 140, 9);
    expect(d.n2).toBeCloseTo(1004.85, 1);
    expect(d.v).toBeCloseTo(10.629, 3);
    expect(d.Pd).toBeCloseTo(9, 9);
    // The standard length 1400 gives the centre distance; the loop of the model closes on it.
    expect(d.a).toBeCloseTo(431.92, 1);
    expect(P.LD_CHECK).toBeCloseTo(P.LD, 6);
    expect(P.SPA_LENGTHS).toContain(P.LD);
    expect(P.BETA1_DEG).toBeCloseTo(172.03, 2);
    expect(d.c1).toBeCloseTo(0.9822, 4);
    expect(d.c3).toBe(0.91);
    // ø140 at 1450 min⁻¹: 5.56 kW and 0.44 for the ratio 1.43.
    expect(d.Pbasic).toBeCloseTo(5.56, 9);
    expect(d.Padd).toBeCloseTo(0.44, 9);
    expect(d.Pbelt).toBeCloseTo(5.363, 3);
    expect(d.zExact).toBeCloseTo(1.678, 3);
    expect(d.z).toBe(2);
    // ISO 4183: above ø118 the SPA groove is 38°.
    expect(P.SPA.angle(P.D1)).toBe(38);
    expect(P.SPA.angle(118)).toBe(34);
  });

  it('works out the tension, the deflection test and the shaft load', () => {
    const f = P.D0.forces;
    expect(f.Fu).toBeCloseTo(423.4, 1);
    expect(f.Fc).toBeCloseTo(14.69, 2);
    expect(f.F1 - f.F2).toBeCloseTo(f.Fu, 6);
    expect(f.F1).toBeCloseTo(553.5, 1);
    expect(f.F2).toBeCloseTo(130.1, 1);
    expect(f.T0).toBeCloseTo(307.6, 1);
    expect(f.shaftMin).toBeCloseTo(1227.4, 0);
    expect(f.shaftMax).toBeCloseTo(1.5 * f.shaftMin, 6);
    // The method tensions the belt right up to Euler’s limit at the design power.
    expect(P.D0.euler).toBeCloseTo(4.656, 3);
    expect(Math.abs(P.D0.ratio - P.D0.euler) / P.D0.euler).toBeLessThan(0.01);
    expect(P.D0.span).toBeCloseTo(430.88, 1);
    expect(P.D0.deflection).toBeCloseTo(6.89, 2);
    expect(P.D0.testMin).toBeCloseTo(20.86, 2);
    expect(P.D0.testMax).toBeCloseTo(30.47, 2);
    // The key is only a reserve; even alone it would carry the torque.
    expect(P.D0.keyFanP).toBeGreaterThan(P.D0.keyMotorP);
    expect(P.D0.keyFanP).toBeLessThan(100);
  });

  it('turns the fan the same way, slower by the ratio of the diameters', () => {
    const link = vBeltDrive.kinematics.links[0];
    expect(link).toMatchObject({ from: 'motor', to: 'fan', zFrom: P.D1, zTo: P.D2 });
    const fan = vBeltDrive.kinematics.bodies.find((b) => b.id === 'fan')!;
    expect(Math.hypot(fan.origin[0], fan.origin[1])).toBeCloseTo(P.D0.a, 6);
    expect((Math.atan2(fan.origin[1], -fan.origin[0]) * 180) / Math.PI).toBeCloseTo(P.INCLINE_DEG, 6);
  });

  it('builds every part into a model of a sensible size', () => {
    const kit = createMaterialKit();
    const all = new THREE.Box3();
    for (const p of vBeltDrive.parts) {
      const o = p.build({ materials: kit });
      o.position.set(...p.position);
      const pivot = new THREE.Group();
      const body = vBeltDrive.kinematics.bodies.find((b) => b.id === p.body);
      if (body) pivot.position.set(...body.origin);
      pivot.add(o);
      pivot.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(pivot);
      expect(b.isEmpty(), p.id).toBe(false);
      all.union(b);
    }
    const size = all.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(P.BASE.x1 - P.BASE.x0, -2);
    expect(size.x).toBeLessThan(1200);
    expect(size.y).toBeLessThan(1100);
  });

  it('the belts are closed and face outwards (a single-sided material shows them solid)', () => {
    const kit = createMaterialKit();
    const g = vBeltDrive.parts.find((p) => p.id === 'belts')!.build({ materials: kit });
    const mesh = g.children.find((c) => (c as THREE.Mesh).isMesh && !(c as THREE.InstancedMesh).isInstancedMesh) as THREE.Mesh;
    const pos = mesh.geometry.getAttribute('position');
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let volume = 0;
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);
      volume += a.dot(b.clone().cross(c)) / 6;
    }
    // Outward winding gives a positive volume: two belts of the section area times the loop length.
    expect(volume).toBeGreaterThan(0);
    expect(volume / (2 * LD.BELT_AREA * P.LD)).toBeGreaterThan(0.85);
    expect(volume / (2 * LD.BELT_AREA * P.LD)).toBeLessThan(1.15);
  });

  it('moves the belt marks with the motor, by the datum radius', () => {
    const kit = createMaterialKit();
    const def = vBeltDrive.parts.find((p) => p.id === 'belts')!;
    const g = def.build({ materials: kit });
    const marks = g.getObjectByName('marks') as THREE.InstancedMesh;
    const at = (angle: number): THREE.Vector3 => {
      def.drive!(g, angle);
      const m = new THREE.Matrix4();
      marks.getMatrixAt(0, m);
      return new THREE.Vector3().setFromMatrixPosition(m);
    };
    const p0 = at(0);
    // A full turn of the loop brings every mark back to where it was.
    const turn = (2 * P.LD) / P.D1;
    expect(at(turn).distanceTo(p0)).toBeLessThan(1);
    // A small turn moves the mark by the same arc as the pulley’s datum circle.
    const small = 0.05;
    expect(at(small).distanceTo(p0)).toBeCloseTo((small * P.D1) / 2, 0);
  });

  it('runs the belts: the grip is the service factor at T₀, the pull goes to the front bearing', () => {
    const s = LD.beltState(P.D0, P.POWER_KW, 1);
    // At T₀ the belts grip exactly the design power, so the reserve at the rated power is Ks.
    expect(s.slipSafety).toBeCloseTo(P.KS, 2);
    expect(LD.beltState(P.D0, P.D0.Pd, 1).slipSafety).toBeCloseTo(1, 2);
    // The strands split the mean tension T₀/0.9 by the effective pull.
    expect(s.F1 - s.F2).toBeCloseTo(s.Fu, 6);
    expect((s.F1 + s.F2) / 2).toBeCloseTo(P.D0.forces.T0 / 0.9, 6);
    // The tight strand is the lower one, and both pull the motor pulley towards the fan (up and to the left).
    expect(LD.STRANDS.tight.atMotor[1]).toBeLessThan(LD.STRANDS.slack.atMotor[1]);
    expect(s.onMotor[0]).toBeLessThan(0);
    // The front bearing carries more than the whole pull (the pulley hangs out), the rear one little.
    expect(s.front).toBeGreaterThan(s.shaftLoad);
    expect(s.rear).toBeLessThan(0.3 * s.front);
    expect(s.lifeFront).toBeGreaterThan(LD.L10H_REQUIRED);
    // A new set left at 1.5·T₀ wears the front bearing out before a fan’s five years.
    expect(LD.beltState(P.D0, P.POWER_KW, 1.5).lifeFront).toBeLessThan(LD.L10H_REQUIRED);
  });

  it('the lab rebuilds the drive and finds what limits it', () => {
    const lab = vBeltDrive.lab!;
    const at = (i: number) => lab.evaluate(lab.presets[i].values);
    const by = (i: number, level: string) => at(i).warnings.filter((w) => w.level === level).map((w) => w.text.en ?? '');
    expect(at(0).warnings[0].level).toBe('ok');
    // A new set at 1.5·T₀ wears the front bearing, slack belts slip, 2·T₀ is over the limit.
    expect(by(1, 'warn').some((t) => t.startsWith('The front bearing'))).toBe(true);
    expect(by(2, 'error').some((t) => t.startsWith('At 0.70·T₀'))).toBe(true);
    expect(by(3, 'warn').some((t) => t.startsWith('2.00·T₀'))).toBe(true);
    // 11 kW needs a third belt; the two-pole motor needs only one but spins the fan twice as fast.
    expect(by(4, 'error').some((t) => t.includes('→ 3 belts'))).toBe(true);
    expect(by(5, 'info').some((t) => t.startsWith('1 belt is enough'))).toBe(true);
    expect(by(5, 'warn').some((t) => t.includes('8.00 times'))).toBe(true);
    // The rebuilt model follows the configuration.
    expect(at(5).mechanism.maxInputRpm).toBe(2900);
    for (let i = 0; i < lab.presets.length; i++) expect(JSON.stringify(at(i).values)).not.toMatch(/NaN|Infinity/);
  });

  it('the forces pull the shafts together far harder than the belts pull round', () => {
    const f = vBeltDrive.forces!;
    const r = f.evaluate({ power: P.POWER_KW, k: 1 }, P.RPM);
    expect(r.warnings[0].level).toBe('ok');
    expect(r.checks.every((c) => c.safety >= c.required)).toBe(true);
    // Four strand arrows, two on the shafts, the fan shaft with its weight and two bearings.
    const n = (g: string) => r.arrows.filter((a) => a.group === g).length;
    expect([n('strands'), n('shafts'), n('bearings')]).toEqual([4, 2, 4]);
    const shaft = r.arrows.find((a) => a.group === 'shafts')!.magnitude;
    expect(shaft).toBeGreaterThan(1.5 * 2 * LD.beltState(P.D0, P.POWER_KW, 1).Fu);
    // Slack belts slip and say so; at rest there is still the full pull on the shafts.
    expect(f.evaluate({ power: P.POWER_KW, k: 0.6 }, P.RPM).warnings[0].level).toBe('error');
    expect(f.evaluate({ power: 0, k: 1 }, P.RPM).arrows.find((a) => a.group === 'shafts')!.magnitude).toBeGreaterThan(1000);
  });

  it('the close-up keeps the tension over the idle arc and changes it over the active arc', () => {
    const s = LD.beltState(P.D0, P.POWER_KW, 1);
    const loop = tensionLoop(s);
    // The loop is the belt’s datum length.
    expect(loop.at(-1)!.s).toBeCloseTo(P.LD, -1);
    // The strands carry F₁ and F₂; round the pulleys the tension runs between them.
    expect(loop.filter((q) => q.zone === 'tight').every((q) => q.T === s.F1)).toBe(true);
    expect(loop.filter((q) => q.zone === 'slack').every((q) => q.T === s.F2)).toBe(true);
    expect(Math.max(...loop.map((q) => q.T))).toBeCloseTo(s.F1, 6);
    expect(Math.min(...loop.map((q) => q.T))).toBeCloseTo(s.F2, 0);
    // At the rated power the active arc is a part of the arc on the small pulley; at slip it fills it.
    expect(s.active).toBeLessThan(P.D0.beta1);
    expect(LD.beltState(P.D0, P.POWER_KW, 0.6).active).toBeGreaterThan(P.D0.beta1);
    // The marked piece runs with the motor: a turn moves it by π·d₁.
    expect(pointAt(loop, 0).T).toBeCloseTo(s.F1, 6);
    const c = vBeltDrive.closeUp!.createOverlay();
    const counts = Array.from({ length: 40 }, (_, i) => c.update(i * 0.5).contacts);
    expect(Math.max(...counts)).toBe(Math.round(s.F1));
    expect(Math.min(...counts)).toBeLessThan(s.F2 + 5);
    c.dispose();
    expect(JSON.stringify(vBeltDrive.closeUp!.facts(P.RPM))).not.toMatch(/NaN|Infinity/);
  });

  it('the stress view: the belts work, the shafts rest, the bush screws load the hub', () => {
    const m = stressModel(P.D0, P.POWER_KW, 1, P.BUSH.screwTorque);
    // The belt is most stressed where the tight strand bends round the small pulley.
    expect(m.beltPeak).toBeCloseTo(m.s.F1 / LD.BELT_AREA + m.s.bend1, 6);
    // The shafts are used little; the moment at the front fan bearing is the pull times the overhang.
    expect(m.motorShaft.peak).toBeLessThan(40);
    expect(m.fanShaft.peak).toBeLessThan(40);
    const at = m.fanShaft.momentAt(P.PILLOW_Z[0] + 1e-6);
    expect(Math.hypot(at[0], at[1])).toBeCloseTo(m.s.shaftLoad * (P.BELT_Z - P.PILLOW_Z[0]), 0);
    // The loads balance: 1 mm in front of the impeller’s centre only its weight bends the shaft, over 1 mm.
    const end = m.fanShaft.momentAt(LD.IMPELLER.z + 1);
    expect(Math.hypot(end[0], end[1])).toBeCloseTo(LD.IMPELLER.mass * 9.81, 3);
    // The bush holds several times the torque; 30 N·m on its screws cracks the cast-iron hub.
    expect(m.bush1.T).toBeGreaterThan(4 * m.s.T1);
    expect(m.hub).toBeLessThan(IRON_ALLOW);
    expect(stressModel(P.D0, P.POWER_KW, 1, 30).hub).toBeGreaterThan(IRON_ALLOW);
    const r = vBeltDrive.stress!.evaluate({ power: P.POWER_KW, k: 1, screw: 20 }, P.RPM, { motor: 0.3, fan: 0.2 });
    expect(r.warnings[0].level).toBe('ok');
    for (const f of r.fields) for (const p of [[60, 10, 40], [0, -30, 57], [-30, 20, -100]] as P3[]) expect(Number.isFinite(f.stress(p))).toBe(true);
  });

  it('the mounting view adds the offset and the angle and finds the wrong fitting', () => {
    const mt = vBeltDrive.mounting!;
    const levels = (v: Record<string, number>) => mt.evaluate(v, P.RPM).warnings.map((w) => w.level);
    // Every preset gives a full result; the right one is the only one without an error.
    for (const pr of mt.presets) {
      const r = mt.evaluate(pr.values, P.RPM);
      expect(r.warnings.length).toBeGreaterThan(0);
      expect(JSON.stringify(r.values)).not.toMatch(/NaN|Infinity/);
    }
    expect(levels(mt.presets[0].values)).toEqual(['ok']);
    // 5 mm over the centre distance is within the limit alone; 2 mm and 0.3° are each fine but together too much.
    const off = mountedOf(P.D0, 5, 0, 0, 1);
    expect(off.offsetDeg).toBeCloseTo(Math.atan(5 / P.D0.a) * (180 / Math.PI), 9);
    expect(mountedOf(P.D0, 0, 0.3, 0, 1).use).toBeLessThan(1);
    expect(mountedOf(P.D0, 2, 0, 0, 1).use).toBeLessThan(1);
    expect(mountedOf(P.D0, 2, 0.3, 0, 1).totalDeg).toBeGreaterThan(ALLOWED_DEG);
    expect(levels({ offset: 0, angular: 1, mixed: 0, fitting: 1 })).toContain('error');
    // A mixed set loads the new belt more.
    const mixed = mountedOf(P.D0, 0, 0, 1, 1);
    expect(mixed.shareNew).toBeGreaterThan(0.55);
    expect(levels({ offset: 0, angular: 0, mixed: 0, fitting: 2 })).toEqual(['error']);
    expect(levels({ offset: 0, angular: 0, mixed: 0, fitting: 3 })).toEqual(['error']);
    // The fan pulley stays where it is when nothing is wrong: its middle maps to the pulley centre.
    const pose = mt.evaluate(mt.presets[0].values, P.RPM).poses.fan;
    expect(pose.origin).toEqual([P.FAN.x, P.FAN.y, 0]);
    expect(pose.axis).toEqual([0, 0, 1]);
  });

  it('the measuring exercise: the shaft under the insert bearings is h7, so the nominal size is good', () => {
    const ms = vBeltDrive.measure!;
    expect(ms.spec).toEqual({ nominal: 40, es: 0, ei: -0.025 });
    let seed = 7;
    const rng = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const samples = ms.samples(8, rng);
    expect(samples).toHaveLength(8);
    // The model’s own shaft comes first and is good; every kind of verdict turns up.
    expect(samples[0]).toMatchObject({ actual: 39.99, verdict: 'ok' });
    expect(new Set(samples.map((x) => x.verdict))).toEqual(new Set(['ok', 'large', 'small']));
    for (const x of samples) {
      const v = x.actual > 40 + 1e-9 ? 'large' : x.actual < 39.975 ? 'small' : 'ok';
      expect(x.verdict).toBe(v);
      expect(Math.round(x.actual * 100)).toBeCloseTo(x.actual * 100, 6);
      expect(x.explain.en).not.toMatch(/NaN|undefined/);
    }
    // 40.00 itself is good here, unlike a pressed-on bearing seat.
    expect(samples.some((x) => x.actual === 40 && x.verdict === 'ok')).toBe(true);
  });

  it('overloaded, the belts slip long before any steel part gives way', () => {
    const f = failureTorques(P.D0);
    // The belts are the fuse: above the nominal, but below the motor’s breakdown torque.
    expect(f.belts).toBeGreaterThan(P.D0.T1);
    expect(f.belts).toBeLessThan(f.motor);
    const steel = [f.bush2, f.bush1, f.fanKeyway, f.fanKey, f.motorKeyway, f.motorKey, f.fanShaft, f.motorShaft];
    expect(Math.min(...steel)).toBeGreaterThan(f.motor);
    // A key in a taper bush works only after its bush has slipped; the shafts are last, tens of times above the grip.
    expect(f.fanKeyway).toBeGreaterThanOrEqual(f.bush2);
    expect(f.motorKey).toBeGreaterThanOrEqual(f.bush1);
    expect(Math.min(f.fanShaft, f.motorShaft) / f.belts).toBeGreaterThan(20);
    const study = vBeltDrive.overload!;
    const r = study.evaluate({ load: f.belts * 1.01 }, P.RPM);
    expect(JSON.stringify(r.warnings)).toMatch(/slip/);
    expect(r.marks?.some((m) => m.partId === 'belts')).toBe(true);
  });

  it('fatigue: the belt life peaks at the right tension, the shaft hardly tires', () => {
    const at = (k: number, t = 30) => fatigueOf(P.D0, P.POWER_KW, k, t).belt.hours;
    // Calibrated at the model; slack belts slip and burn, tight ones tire, heat halves the life every 10 °C.
    expect(at(1)).toBeCloseTo(BELT_LIFE.hours, 6);
    expect(at(0.7)).toBeLessThan(at(1) / 20);
    expect(at(1.5)).toBeLessThan(at(1) / 4);
    expect(at(1, 40)).toBeCloseTo(at(1) / 2, 6);
    const f = fatigueOf(P.D0, P.POWER_KW, 1, 30);
    expect(f.belt.peak[0]).toBeGreaterThan(f.belt.peak[1]);
    expect(f.shaft.S).toBeGreaterThan(5);
    expect(f.shaft.N).toBe(Infinity);
    const st = vBeltDrive.fatigue!;
    expect(st.evaluate(st.presets![0].values, P.RPM).warnings.map((w) => w.level)).toEqual(['ok']);
    for (const pr of st.presets!.slice(1)) {
      const r = st.evaluate(pr.values, P.RPM);
      expect(r.warnings.some((w) => w.level === 'error')).toBe(true);
      expect(JSON.stringify(r.values)).not.toMatch(/NaN|Infinity/);
    }
  });

  it('the working cycle: the belts slip at the start, grip while running and the drive comes to rest', () => {
    const m = vBeltDrive.motions![0];
    const grip = LD.beltState(P.D0, P.POWER_KW, 1).Tgrip / P.D0.T1;
    // At the start the motor runs ahead and the belts pass no more than their grip.
    const early = cycleAt(P.D0, 0.8);
    expect(early.slipping).toBe(true);
    expect(early.fan).toBeLessThan(early.motor);
    expect(early.torque).toBeCloseTo(grip, 6);
    for (let t = 0; t < m.duration; t += 0.05) {
      const c = cycleAt(P.D0, t);
      expect(c.fan).toBeLessThanOrEqual(c.motor + 1e-9);
      expect(c.torque).toBeLessThanOrEqual(grip + 1e-9);
      expect(lt(m.captionAt!(t))).not.toMatch(/NaN|undefined/);
    }
    expect(cycleAt(P.D0, (STAGES.start + STAGES.run) / 2)).toEqual({ motor: 1, fan: 1, torque: 1, slipping: false });
    expect(m.rates!(STAGES.rest - 0.1)).toEqual({ motor: 0, fan: 0 });
  });

  it('draws every sheet', () => {
    for (const d of vBeltDrive.drawings) {
      const svg = d.render();
      expect(svg.startsWith('<svg'), d.id).toBe(true);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });
});
