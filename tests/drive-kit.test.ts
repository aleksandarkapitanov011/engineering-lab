/** Verify the two factory presets, intentional fits, ghost materials and rejected designs. */
import { expect, it } from 'vitest';
import { Box3, Mesh, MeshBasicMaterial } from 'three';
import { makeDrive } from '../src/mechanisms/drive-kit';
import { design } from '../src/mechanisms/drive-kit/design';
import { solveSpeeds } from '../src/core/kinematics';
import { createGhostKit } from '../src/three/materials';
import * as parts from '../src/components3d';
import { checkDrive } from './helpers/drive-audit';

const pair = { type: 'gear-pair', driver: 20, driven: 40 } as const;
const single = { type: 'single-shaft', diameter: 80 } as const;

it('gives the drawing tab numeric zoom dimensions and dark ink on paper', () => {
  for (const spec of [pair, single]) {
    const svg = makeDrive('bench', spec).drawings[0].render();
    expect(svg).toMatch(/^<svg width="[1-9]\d*" height="[1-9]\d*"/);
    expect(svg).toContain('color="#14273e"');
  }
});

it('drives the output backwards at half speed with clearance over a tooth pitch', () => {
  const model = makeDrive('bench-pair', pair);
  expect(solveSpeeds(model.kinematics, 600).get('s2')).toBe(-300);
  const report = checkDrive(model);
  expect(report.minimumMeasuredGapMm).toBeGreaterThan(0.001);
  expect(report.insertionSamples).toBe(44);
}, 30000);

it('rejects teeth meeting tip to tip when the driven gear slips by half a pitch', () => {
  const model = makeDrive('bench-pair', pair);
  const wheel = model.parts.find(p => p.id === 'wheel2')!;
  const build = wheel.build;
  wheel.build = ctx => build(ctx).rotateZ(Math.PI / pair.driven);
  expect(() => checkDrive(model)).toThrow(/Unexpected clearance wheel1\/wheel2/);
});

it('checks the rotating journal and detects a misplaced support', () => {
  const model = makeDrive('bench-disc', single);
  const report = checkDrive(model);
  expect(report.minimumMeasuredGapMm).toBeCloseTo(0.1, 2);
  expect(report.insertionSamples).toBe(22);
  model.parts[0].position[0] += 1;
  expect(() => checkDrive(model)).toThrow(/support\/s1/);
}, 15000);

it('flags a detached disc and a sideways insertion through the plate', () => {
  const model = makeDrive('bench-disc', single);
  model.parts[2].position = [0, 0, 120];
  expect(() => checkDrive(model)).toThrow(/Detached/);
  model.parts[2].position = [0, 0, 0];
  model.parts[1].approach = [40, 0, -40];
  expect(() => checkDrive(model)).toThrow(/Insertion collision/);
}, 15000);

it('refuses impossible gears, ball sets, bends and compressed turns', () => {
  const kit = createGhostKit(new MeshBasicMaterial());
  expect(() => design({ ...pair, driver: 0 })).toThrow();
  expect(() => parts.buildGear({ m: 2, z: 20, b: 10, boreD: 40 }, kit)).toThrow();
  expect(() => parts.buildHose({ outerD: 2, minBendR: 10, points: [[0,0,0],[1,1,0],[2,0,0]] }, kit)).toThrow();
  expect(() => parts.buildSpring({ d: 2, D: 12, L0: 12, nActive: 6, G: 80000 }, kit)).toThrow();
  expect(() => parts.buildBearing({ designation: 'test', d: 10, D: 30, B: 12, C: 1, C0: 1, kind: 'ball',
    balls: { count: 8, diameter: 5, pitchDiameter: 12, source: 'fixture' } }, kit)).toThrow();
});

it('preserves the shared ghost material and the length of a stepped shaft', () => {
  const ghost = new MeshBasicMaterial(), kit = createGhostKit(ghost);
  const shaft = parts.buildShaft({ segments: [{ length: 10, d: 8 }, { length: 14, d: 12 }] }, kit);
  expect(new Box3().setFromObject(shaft).min.z).toBeCloseTo(-12);
  for (const object of [shaft, parts.buildGear({ m: 2, z: 20, b: 16 }, kit), parts.buildDisc(50, 20, 10, kit),
    parts.buildBolt({ thread: 'M6', head: 'hex', d: 6, length: 30, pitch: 1 }, kit),
    parts.buildSpring({ d: 2, D: 12, L0: 40, nActive: 6, G: 80000 }, kit),
    parts.buildHose({ points: [[0,0,0],[0,20,0]], outerD: 4 }, kit),
    parts.buildBearing({ designation: 'test', d: 10, D: 30, B: 12, C: 1, C0: 1, kind: 'ball',
      balls: { count: 8, diameter: 5, pitchDiameter: 20, source: 'fixture' } }, kit)]) {
    object.traverse(o => { if (o instanceof Mesh) expect(o.material).toBe(ghost); });
  }
});

it('separates direction mistakes from inverted ratios without duplicating equal gears', () => {
  for (const [driver, driven, expected] of [[20, 40, 300], [40, 20, 1200], [24, 24, 600]]) {
    const q = makeDrive('bench', { type: 'gear-pair', driver, driven }).quiz[2];
    expect(q.options[q.correct]).toEqual({ bg: '−' + expected + ',0 об/мин', en: '−' + expected + '.0 rpm' });
    expect(q.options.map(o => o.en)).toContain('+' + expected + '.0 rpm');
    if (driver !== driven) expect(q.options.map(o => o.en)).toContain(driver === 20 ? '−1200.0 rpm' : '−300.0 rpm');
    for (const lang of ['bg', 'en'] as const) {
      expect(new Set(q.options.map(o => o[lang])).size).toBe(q.options.length);
    }
  }
});

it('uses radius and diameter mistakes as alternatives to the true rim speed', () => {
  const q = makeDrive('bench', single).quiz[2];
  expect(q.options[q.correct].bg).toBe('2,51 м/с');
  expect(q.options.map(o => o.en)).toEqual(['5.03 m/s', '2.51 m/s', '1.26 m/s']);
});
