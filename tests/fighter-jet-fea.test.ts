import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fighterJet } from '../src/mechanisms/fighter-jet';
import { spinningDisc } from '../src/core/engineering/discs';
import { HPC, hpcHub } from '../src/mechanisms/fighter-jet/engine';
import { JACK, LINK, MAIN } from '../src/mechanisms/fighter-jet/gear';
import { LANDING, impact, touchDown } from '../src/mechanisms/fighter-jet/landing';
import { MAIN_AXLE, S } from '../src/mechanisms/fighter-jet/params';
import { PARTS, createStress } from '../src/mechanisms/fighter-jet/stress';
import { BLADE, COLLAR, COMPRESSOR, FAN_ROW, LINKS, TURBINE, bladeTheory, compressorFem, ringTheory, rings, toothForce, turbineFem, TOOTH_KNOWN } from '../src/mechanisms/fighter-jet/stressEngine';
import { AXLE_BEAM, BARREL_BEAM, LINK_BEAM, STRUT_BEAM, axleLoads, barrelFem, inLeg, legForces, linkFem, linkLoads, probe, runway, strutFem, strutPush, tube, tubeTheory } from '../src/mechanisms/fighter-jet/stressGear';
import { GEAR_STEEL, SHOWN, STEEL, TITANIUM, beamMesh, beamStress, chord, discTheory, fillet, grip, mix, outer, ringMesh, section, spin, type Beam, type JetCase } from '../src/mechanisms/fighter-jet/stressKit';
import { STUDY } from '../src/mechanisms/fighter-jet/stressStudy';
import { LIFT_OUT, LUG, ROOT, SHAFT_BEAM, SPAR, capForce, inside, lugFactor, rootForces, shaftLoads, sparLoads } from '../src/mechanisms/fighter-jet/stressWing';
import { WEIGHT } from '../src/mechanisms/fighter-jet/physics';
import type { PlateMesh } from '../src/mechanisms/superbike/fea';
import type { Vec3 } from '../src/core/types';

const at = (o: Partial<JetCase> = {}): JetCase => ({ n: 6, sink: 1.8, mu: 0.5, rpm: 15500, angles: {}, ...o });
const sound = (m: PlateMesh): boolean => {
  for (let e = 0; e < m.tri.length; e += 3) {
    const [p, q, r] = [m.tri[e], m.tri[e + 1], m.tri[e + 2]];
    if ((m.x[q] - m.x[p]) * (m.y[r] - m.y[p]) - (m.x[r] - m.x[p]) * (m.y[q] - m.y[p]) <= 0) return false;
  }
  return true;
};
/** What is left over of the forces on a part, against the largest of them. */
const left = (mesh: PlateMesh, loads: { node: number; fx: number; fy: number }[]): [number, number, number] => {
  const all = loads.reduce((t, l) => t + Math.hypot(l.fx, l.fy), 0);
  const sum = (of: (l: (typeof loads)[number]) => number): number => Math.abs(loads.reduce((t, l) => t + of(l), 0)) / all;
  return [sum((l) => l.fx), sum((l) => l.fy), sum((l) => mesh.x[l.node] * l.fy - mesh.y[l.node] * l.fx) / 1000];
};

describe('fighter jet FEA – forces', () => {
  it('the forces on every free body are in balance', () => {
    for (const [id, part] of Object.entries(PARTS)) {
      // (The tooth is the one part that is held, at its rim.)
      if (id === 'gearTooth') continue;
      const s = part.solution(at());
      for (const v of left(s.mesh, s.loads)) expect(v, id).toBeLessThan(1e-9);
    }
    for (const k of [0, 1, 2, 3]) {
      const s = barrelFem.sols()[k];
      for (const v of left(s.mesh, s.loads)) expect(v, `barrel ${k}`).toBeLessThan(1e-9);
    }
  });

  it('the strut is in balance in space: forces and moments about all three axes', () => {
    const { V, D } = runway(at());
    const { strut } = legForces(V, D);
    for (const k of [0, 1, 2]) expect(Math.abs(strut.reduce((t, q) => t + q.f[k], 0)) / V).toBeLessThan(1e-9);
    const m = strut.reduce((t, { at: p, f }) => t.add(new THREE.Vector3(...p).cross(new THREE.Vector3(...f))), new THREE.Vector3());
    expect(m.length() / (V * 1000)).toBeLessThan(1e-9);
  });

  it('the jack holds the whole leg still about its slanting folding shaft', () => {
    const { V, D } = runway(at());
    const axis = new THREE.Vector3(...MAIN.axis).normalize();
    const v = (p: readonly number[]): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
    const about = (p: THREE.Vector3, f: THREE.Vector3): number => p.clone().sub(v(MAIN.pivot)).cross(f).dot(axis);
    const push = v(JACK.eye).sub(v(JACK.foot)).normalize().multiplyScalar(legForces(V, D).jack);
    const wheel = about(v([MAIN_AXLE.x, MAIN_AXLE.y, MAIN_AXLE.z]), new THREE.Vector3(-D, V, 0));
    expect(Math.abs(wheel + about(v(JACK.eye), push)) / (V * 1000)).toBeLessThan(1e-9);
  });

  it('the push of the runway is that of the landing; a harder one pushes more', () => {
    expect(strutPush(LANDING.sink)).toBe(Math.max(...impact.map((p) => p.force)));
    expect(touchDown(3).length).toBe(impact.length);
    expect(strutPush(3)).toBeGreaterThan(1.5 * strutPush(1.8));
    const { V, D } = runway(at());
    expect(D / V).toBeCloseTo(0.5, 9);
    // Along the strut comes exactly what the gas and the oil give.
    expect(-legForces(V, D).strut[3].f[0]).toBeCloseTo(strutPush(1.8), 3);
  });

  it('the lift is spread as an ellipse and the spar carries its share of it', () => {
    // The middle of a quarter of an ellipse lies at 4/(3π) of the half-span.
    const n = 4000;
    let m = 0;
    for (let i = 0; i < n; i++) m += (inside((i + 1) / n) - inside(i / n)) * ((i + 0.5) / n);
    expect(m).toBeCloseTo(4 / (3 * Math.PI), 4);
    expect(inside(1)).toBeCloseTo(1, 12);
    expect(LIFT_OUT).toBeGreaterThan(0.25);
    expect(LIFT_OUT).toBeLessThan(0.35);
    expect(sparLoads.f).toBeLessThan(0.4 * LIFT_OUT);
    // Caps and web together give the bending moment of the lift.
    expect(rootForces.cap * rootForces.arm + sparLoads.f * 30).toBeCloseTo(sparLoads.m, 9);
    expect(capForce(2 * WEIGHT)).toBeCloseTo(2 * capForce(WEIGHT), 3);
  });
});

describe('fighter jet FEA – tools', () => {
  it('a plain beam gives F·l·c/I, and a round section its area and second moment', () => {
    const b: Beam = { from: 0, to: 600, half: () => 30, width: (_s, v) => chord(30, v) - chord(18, v) };
    const s = section(b, [{ at: [0, 0], f: [0, 1000] }], 200);
    expect(s.A / (Math.PI * (30 ** 2 - 18 ** 2))).toBeCloseTo(1, 2);
    expect(s.I / ((Math.PI / 4) * (30 ** 4 - 18 ** 4))).toBeCloseTo(1, 2);
    expect(s.M).toBeCloseTo(200000, 6);
    const m = beamMesh(b, 18);
    expect(sound(m)).toBe(true);
    const area = m.depth!.reduce((t, d, e) => t + (d * Math.abs((m.x[m.tri[3 * e + 1]] - m.x[m.tri[3 * e]]) * (m.y[m.tri[3 * e + 2]] - m.y[m.tri[3 * e]]) - (m.x[m.tri[3 * e + 2]] - m.x[m.tri[3 * e]]) * (m.y[m.tri[3 * e + 1]] - m.y[m.tri[3 * e]]))) / 2, 0) / 600;
    expect(Math.abs(area / (Math.PI * (30 ** 2 - 18 ** 2)) - 1)).toBeLessThan(0.02);
  });

  it('a grip gives exactly its force and its moment', () => {
    const m = ringMesh(20, 60, 5);
    expect(sound(m)).toBe(true);
    const l = grip(m, (x) => x > 30, [120, -70], 4321);
    expect(l.reduce((t, q) => t + q.fx, 0)).toBeCloseTo(120, 8);
    expect(l.reduce((t, q) => t + q.fy, 0)).toBeCloseTo(-70, 8);
    expect(l.reduce((t, q) => t + m.x[q.node] * q.fy - m.y[q.node] * q.fx, 0)).toBeCloseTo(4321, 5);
    expect(() => grip(m, (x) => x > 1000, [1, 0], 0)).toThrow();
  });

  it('a fillet touches both sides of its corner', () => {
    const p = fillet(10, 5, 1, -1, 4);
    const on = (x: number, y: number): boolean => p.some(([a, b]) => Math.hypot(a - x, b - y) < 1e-9);
    expect(on(10, 1)).toBe(true);
    expect(on(14, 5)).toBe(true);
  });

  it('solutions add up', () => {
    const [v, d] = strutFem.sols();
    const sum = mix([v, d], [3, -2]);
    expect(sum.fem.sx[50]).toBeCloseTo(3 * v.fem.sx[50] - 2 * d.fem.sx[50], 12);
    expect(sum.peak).toBeCloseTo(Math.max(...sum.fem.vm), 9);
  });

  it('the solution for a disc of changing thickness is that of a flat one when it is flat', () => {
    const w = 1500;
    const flat = spinningDisc(TITANIUM.rho, (w * 30) / Math.PI, 76, 200, 140, TITANIUM.nu);
    const t = discTheory({ a: 76, b: 200, depth: () => 9 }, TITANIUM, w, 0);
    const i = Math.round(((140 - 76) / 124) * (t.r.length - 1));
    expect(t.hoop[i] / flat.hoop).toBeCloseTo(1, 3);
    expect(t.radial[i] / flat.radial).toBeCloseTo(1, 3);
    expect(Math.abs(t.radial[0])).toBeLessThan(1e-9);
    // The pull of the blades comes out at the rim.
    const loaded = discTheory({ a: 76, b: 200, depth: () => 9 }, TITANIUM, 0, 1e5);
    expect(loaded.radial[loaded.r.length - 1]).toBeCloseTo(1e5 / (200 * 9), 6);
  });

  it('the theory of the ring holds itself in balance', () => {
    // At the lowest point nothing pulls sideways: the same from both sides.
    expect(ringTheory(Math.PI - 0.003, COLLAR.r1)).toBeCloseTo(ringTheory(-Math.PI + 0.003, COLLAR.r1), 6);
    // Each half hangs on its link: both links give 1 N upwards.
    expect(LINKS.reduce((t, l) => t + l.f[1], 0)).toBeCloseTo(1, 12);
    // A cut at the side (90°) carries the pull of what hangs below it, so the mean stress there is a pull or push far below the bending.
    const mid = (COLLAR.r0 + COLLAR.r1) / 2;
    expect(Math.abs(ringTheory(Math.PI / 2, mid))).toBeLessThan(0.2 * Math.abs(ringTheory(Math.PI / 2, COLLAR.r1)));
  });
});

describe('fighter jet FEA – against known solutions', () => {
  const near = (got: number, known: number, part: number, name: string): void => expect(Math.abs(got / known - 1), `${name}: ${got.toFixed(1)} / ${known.toFixed(1)}`).toBeLessThan(part);

  it('spar, stabiliser shaft and wheel axle bend as beams', () => {
    const F = 6 * WEIGHT;
    const spar = outer(PARTS.spar.solution(at()), -1).filter((q) => q.s > ROOT + 150 && q.s < 4600);
    const held = [{ at: [ROOT, 1] as [number, number], f: [sparLoads.m * F, 0] as [number, number] }, { at: [ROOT, 0] as [number, number], f: [-sparLoads.m * F, 0] as [number, number] }, { at: [ROOT, 0] as [number, number], f: [0, -sparLoads.f * F] as [number, number] }, ...sparLoads.air.map((l) => ({ ...l, f: [0, l.f[1] * F] as [number, number] }))];
    for (const q of spar.filter((_, i) => i % 20 === 0)) near(q.stress, beamStress(SPAR, held, q.s, q.v), 0.04, `spar at ${q.s.toFixed(0)}`);

    const P = 0.02 * F;
    const shaft = [shaftLoads.inner, shaftLoads.outer].map((l) => ({ ...l, f: [0, l.f[1] * P] as [number, number] }));
    for (const q of outer(PARTS.stabShaft.solution(at()), -1).filter((c) => c.s > 1560 && c.s < 1650)) near(q.stress, beamStress(SHAFT_BEAM, shaft, q.s, q.v), 0.04, 'shaft');

    const { V, D } = runway(at());
    const axle = axleLoads.map((l) => ({ ...l, f: [0, l.f[1] * Math.hypot(V, D)] as [number, number] }));
    for (const q of outer(PARTS.axle.solution(at()), -1).filter((c) => c.s > 1540 && c.s < 1590)) near(q.stress, beamStress(AXLE_BEAM, axle, q.s, q.v), 0.04, 'axle');
  });

  it('strut and barrel bend as beams in both planes at once', () => {
    const load = runway(at());
    const forces = legForces(load.V, load.D);
    const a = tube(strutFem, load);
    // (Up to the height of the knee: on paper the links push there, in the model at the foot, to which they carry the force.)
    for (const q of a.cells.filter((c) => c.s > 1240 && c.s < 1380)) near(q.top, tubeTheory(STRUT_BEAM, forces.strut, q.s, outer(a.side, 1).find((c) => c.s === q.s)!.v), 0.04, `strut at ${q.s.toFixed(0)}`);
    const b = tube(barrelFem, load);
    // The barrel from its lower end upwards, so that the pull of the arms, which is the rest, is not needed: a mirrored beam.
    const back: Beam = { from: -BARREL_BEAM.to, to: -BARREL_BEAM.from, half: (s) => BARREL_BEAM.half(-s), width: (s, v) => BARREL_BEAM.width(-s, v) };
    const list = forces.barrel.map(({ at: p, f }) => ({ at: [-p[0], p[1], p[2]] as [number, number, number], f: [-f[0], f[1], f[2]] as [number, number, number] }));
    // (Clear of the step in its width and of the upper bush.)
    const some = b.cells.filter((c) => c.s > 790 && c.s < 880);
    expect(some.length).toBeGreaterThan(1);
    for (const q of some) near(q.top, tubeTheory(back, list, -q.s, outer(b.side, 1).find((c) => c.s === q.s)!.v), 0.06, `barrel at ${q.s.toFixed(0)}`);
  });

  it('the arm of the torque links bends as an I-beam', () => {
    const q = probe(linkFem.sols()[0], (x, y) => Math.abs(x - LINK.l / 2) < 8 && y < -41);
    near(q.stress, beamStress(LINK_BEAM, linkLoads(1), q.s, q.v), 0.04, 'arm');
  });

  it('the lug follows the published factor', () => {
    const F = capForce(6 * WEIGHT);
    near(PARTS.lug.solution(at()).peak, (lugFactor(LUG.Ro / LUG.Ri) * F) / (2 * LUG.Ri * LUG.t), 0.12, 'lug');
  });

  it('the fan blade carries what hangs outside each section', () => {
    const v = PARTS.fanBlade.of(at()).values.find((q) => q.label.en?.startsWith('Check'))!;
    expect(v.value).toMatch(/[+−]0[,.]\d/);
    // By hand for a bar of even section: σ = ρω²(R² − r²)/2; the blade's broader outer half makes it a little more.
    const w = (11200 * Math.PI) / 30;
    near(bladeTheory(FAN_ROW.root, w), (spin(TITANIUM.rho, w) * (FAN_ROW.tip ** 2 - FAN_ROW.root ** 2)) / 2, 0.2, 'blade by hand');
    expect(bladeTheory(FAN_ROW.tip - 1e-6, w)).toBeLessThan(0.1);
    expect(BLADE.from).toBeLessThan(FAN_ROW.root);
  });

  it('both discs follow the exact solution along the whole radius', () => {
    for (const [name, q, f] of [['compressor', COMPRESSOR, compressorFem], ['turbine', TURBINE, turbineFem]] as const) {
      const s = f.sols()[0];
      // (First the mass of every node, then the blades on the rim.)
      const blades = s.loads.slice(s.mesh.x.length).reduce((t, l) => t + Math.hypot(l.fx, l.fy), 0) / (2 * Math.PI);
      const t = discTheory(q.disc, q.metal, 1000, blades);
      for (const c of rings(s, q.disc.a, q.disc.b).filter((c) => c.r < q.disc.b - 25)) {
        const i = Math.round(((c.r - q.disc.a) / (q.disc.b - q.disc.a)) * (t.r.length - 1));
        near(c.hoop, t.hoop[i], 0.03, `${name} hoop at ${c.r.toFixed(0)}`);
      }
    }
  });

  it('the collar follows the thin ring, the tooth the gear standard', () => {
    for (const id of ['mount', 'gearTooth']) {
      const v = PARTS[id].of(at()).values.find((q) => q.label.en?.startsWith('Check'))!.value;
      const [got, known] = v.split(' MPa')[0].split(' / ').map((t) => Number(t.replace(/\s/g, '').replace(',', '.')));
      near(got, known, id === 'mount' ? 0.07 : 0.06, id);
    }
    expect(TOOTH_KNOWN.YF * TOOTH_KNOWN.YS).toBeGreaterThan(2);
    expect(toothForce(0).Fn).toBe(0);
  });
});

describe('fighter jet FEA – shapes of the 3D model', () => {
  it('blades, hubs and the collar are those of the engine', () => {
    const [lead, trail] = HPC[3][0];
    expect(COMPRESSOR.disc.b).toBeCloseTo(hpcHub(lead) - 4, 9);
    expect(COMPRESSOR.row.long).toBeCloseTo(lead - trail, 9);
    const grey = new THREE.MeshStandardMaterial();
    const box = (id: string): THREE.Box3 => new THREE.Box3().setFromObject(fighterJet.parts.find((p) => p.id === id)!.build({ materials: new Proxy({}, { get: () => () => grey }) as never }));
    const fan = box('fanR');
    expect(fan.max.x / S).toBeGreaterThan(FAN_ROW.tip - 6);
    expect(box('generatorGearR').max.y / S).toBeGreaterThan(70);
    expect(inLeg([MAIN_AXLE.x, MAIN_AXLE.y, MAIN_AXLE.z])[2]).toBeCloseTo(199, 0);
  });
});

describe('fighter jet FEA – the panel', () => {
  const def = createStress();
  const ids = Object.keys(PARTS);
  const values = (o: Record<string, number>): Record<string, number> => ({ ...Object.fromEntries(def.params.map((p) => [p.id, p.default])), ...o });

  it('each choice shows its own part, without a wrong number at any setting', () => {
    for (let i = 0; i < ids.length; i++)
      for (const [n, sink, mu, rpm] of [[1, 0.6, 0, 0], [6, 1.8, 0.5, 13000], [9, 3, 0.8, 15500]]) {
        const r = def.evaluate(values({ part: i + 1, n, sink, mu }), rpm, { generatorR: 0.3 });
        for (const c of r.checks) {
          expect(Number.isFinite(c.stress) && c.stress > 0, `${ids[i]} ${c.label.en}`).toBe(true);
          expect(c.safety).toBeCloseTo(c.limit / c.stress, 6);
        }
        for (const v of r.values) expect(v.value, `${ids[i]} ${v.label.en}`).not.toMatch(/NaN|Infinity|undefined/);
        for (const f of r.fields) expect(fighterJet.parts.some((p) => p.id === f.partId), f.partId).toBe(true);
        expect(r.plots.length).toBeGreaterThanOrEqual(3);
        // Turning parts carry nothing while the engine stands, and the panel says so.
        const turns = ['fanBlade', 'compressorDisc', 'turbineDisc', 'gearTooth'].includes(ids[i]);
        expect(r.checks.length > 0).toBe(!(turns && rpm === 0));
        if (turns && rpm === 0) expect(r.warnings.some((w) => w.text.en?.startsWith('The engine is not running'))).toBe(true);
      }
  }, 30000);

  it('every part is strong enough as the panel opens, and a very hard landing is too much', () => {
    for (let i = 0; i < ids.length; i++) for (const c of def.evaluate(values({ part: i + 1 }), 15500, {}).checks) expect(c.safety, `${ids[i]} ${c.label.en}`).toBeGreaterThanOrEqual(c.required);
    const hard = def.evaluate(values({ part: ids.indexOf('leg') + 1, sink: 3, mu: 0.8 }), 0, {});
    expect(hard.checks.some((c) => c.safety < c.required)).toBe(true);
    expect(hard.warnings.some((w) => w.level === 'warn' || w.level === 'error')).toBe(true);
  }, 30000);

  it('the colours lie on the chosen part and on nothing else of the same 3D part', () => {
    const field = (id: string, rpm = 15500): ((p: Vec3) => number) => def.evaluate(values({ part: ids.indexOf(id) + 1 }), rpm, {}).fields[0].stress;
    const mm = (x: number, y: number, z: number): Vec3 => [x * S, y * S, z * S];
    expect(field('spar')(mm(3000, 2120, 2000))).toBeGreaterThan(field('spar')(mm(2000, 2000, 4800)));
    expect(field('lug')(mm(3200, 2120, 4000))).toBe(0);
    expect(field('stabShaft')(mm(-763, 1914, 3000))).toBe(0);
    const axle = mm(MAIN_AXLE.x, MAIN_AXLE.y + 42, 1530);
    expect(field('axle')(axle)).toBeGreaterThan(50);
    expect(field('leg')(axle)).toBe(0);
    expect(field('jackRod')(axle)).toBe(0);
    expect(field('torqueLink')(mm((LINK.a[0] + 2726.2) / 2, (LINK.a[1] + 604.6) / 2, 1462 + 38))).toBeGreaterThan(5);
    expect(field('fanBlade')(mm(200, 0, 2600))).toBeGreaterThan(50);
    expect(field('fanBlade')(mm(200, 0, 2400))).toBe(0);
    expect(field('turbineDisc')(mm(100, 0, 1040))).toBeGreaterThan(300);
    expect(field('turbineDisc', 0)(mm(100, 0, 1040))).toBe(0);
    for (const id of ids) for (const p of [mm(0, 0, 0), mm(70, 0, 1985), mm(1e4, 1e4, 1e4)]) expect(Number.isFinite(field(id)(p)), id).toBe(true);
  }, 30000);

  it('the plots draw without an error', () => {
    const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : () => undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
    for (let i = 0; i < ids.length; i++) for (const p of def.evaluate(values({ part: i + 1 }), 12000, {}).plots) expect(() => p.draw(ctx, 360, 260, () => '#fff'), `${ids[i]} ${p.label.en}`).not.toThrow();
  }, 30000);

  it('metals: limits below the stiffness, steel heavier than titanium', () => {
    expect(STEEL.Rp).toBeLessThan(GEAR_STEEL.Rp);
    expect(TITANIUM.rho).toBeLessThan(STEEL.rho);
  });
});

describe('fighter jet FEA – mesh convergence', () => {
  it.each(Object.keys(PARTS))('%s: the stored peaks are those worked out again, and the shown mesh is near the finest', (id) => {
    const now = PARTS[id].study();
    expect(now.elements).toEqual(STUDY[id].elements);
    now.peak.forEach((p, i) => expect(Math.abs(p / STUDY[id].peak[i] - 1)).toBeLessThan(0.002));
    expect(Math.abs(now.peak[SHOWN] / now.peak[3] - 1)).toBeLessThan(0.05);
    for (let i = 1; i < 4; i++) expect(now.elements[i]).toBeGreaterThan(now.elements[i - 1]);
  }, 30000);
});
