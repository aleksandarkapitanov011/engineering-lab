/** The CFD section of the superbike: the shipped flow file, and the numbers it gives at every speed. */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { FlowDef, FlowState } from '../src/core/types';
import { getMechanism } from '../src/core/registry';
import '../src/mechanisms/index';
import { dragAt, dynamic, outline, powerAt, useFlow } from '../src/mechanisms/superbike/flow';
import { FW, RW } from '../src/mechanisms/superbike/params';
import { CDA } from '../src/mechanisms/superbike/physics';
import { CP_RANGE, SPEED_RANGE, fromByte, readFlow, writeFlow, type FlowData } from '../src/three/flowPack';

let d: FlowData;
let def: FlowDef;
const at = (over: Partial<FlowState> = {}): FlowState => ({ speed: 200, view: 'surface', fixed: true, lines: true, ...over });
const number = (s: string): number => Number(/^[\d\s]+([.,]\d+)?/.exec(s)![0].replace(/\s/g, '').replace(',', '.'));

beforeAll(async () => {
  const b = readFileSync('public/models/superbike.flow');
  d = await readFlow(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
  useFlow(d);
  def = getMechanism('superbike')!.flow!;
});

/** c_p of the volume at a point (mm). */
const cpAt = (x: number, y: number, z: number): number => {
  const { n, from, step } = d.volume;
  const [i, j, k] = [x, y, z].map((v, a) => Math.round((v - from[a]) / step[a]));
  return fromByte(d.cp[i + n[0] * (j + n[1] * k)], CP_RANGE);
};
/** u/V in the slice at a point (mm); null inside the body. */
const speedAt = (x: number, y: number): number | null => {
  const { n, from, step } = d.slice;
  const o = 4 * (Math.round((x - from[0]) / step[0]) + n[0] * Math.round((y - from[1]) / step[1]));
  return d.plane[o + 2] === 255 ? fromByte(d.plane[o], SPEED_RANGE) : null;
};

describe('the flow file', () => {
  it('is complete: every array as long as its grid or its lists say', () => {
    const size = (n: number[]): number => n.reduce((a, b) => a * b, 1);
    expect(d.cp.length).toBe(size(d.volume.n));
    expect(d.plane.length).toBe(4 * size(d.slice.n));
    const points = d.lines.reduce((a, b) => a + b, 0);
    expect(d.lines.length).toBeGreaterThan(50);
    expect([d.linePoints.length / 3, d.lineSpeed.length, d.lineTime.length]).toEqual([points, points, points]);
    expect(d.wakeSpeed.length).toBe(d.wake.length / 3);
    for (const [index, pts] of [[d.wakeIndex, d.wake], [d.bodyIndex, d.body]] as const) {
      expect(index.length).toBeGreaterThan(3000);
      expect(index.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(pts.length / 3);
    }
  });

  it('is read as it was written', async () => {
    const again = await readFlow(writeFlow(d).buffer as ArrayBuffer);
    expect(again).toEqual(d);
  });

  it('shows what the air does round a motorcycle', () => {
    // It stops on the front tyre and presses there; behind the bike it is slow; far ahead and above it is free.
    expect(cpAt(FW.x + FW.y - 10, FW.y, 0)).toBeGreaterThan(0.6);
    expect(speedAt(2400, 1500)!).toBeGreaterThan(0.93);
    expect(speedAt(2400, 1500)!).toBeLessThan(1.07);
    expect(speedAt(RW.x - 600, 500)!).toBeLessThan(0.7);
    // Over the helmet it is faster than the wind.
    const over = Math.max(...[1330, 1350, 1370, 1390].map((y) => speedAt(940, y) ?? 0));
    expect(over).toBeGreaterThan(1.1);
    // The road moves with the wind: no slow layer on it ahead of the bike.
    expect(speedAt(2300, 60)!).toBeGreaterThan(0.93);
    // Pressure falls from the nose to the top of the helmet.
    const cp = outline(d).map((p) => p[1]);
    expect(Math.max(...cp)).toBeGreaterThan(0.6);
    expect(Math.min(...cp)).toBeLessThan(-0.3);
  });

  it('has a drag near the known one of a sports bike with the rider tucked in', () => {
    expect(d.area).toBeGreaterThan(0.45);
    expect(d.area).toBeLessThan(0.65);
    // (The other pages use the usual 0.32 m²; a coarse calculation gives more, never less than three quarters of it.)
    expect(d.cda / CDA).toBeGreaterThan(0.75);
    expect(d.cda / CDA).toBeLessThan(1.4);
  });
});

describe('the section', () => {
  it('force grows with the square of the speed and power with the cube', () => {
    expect(dragAt(d.cda, 200) / dragAt(d.cda, 100)).toBeCloseTo(4, 9);
    expect(powerAt(d.cda, 300) / powerAt(d.cda, 100)).toBeCloseTo(27, 9);
    expect(dynamic(200)).toBeCloseTo(1851.85, 1);
    const [a, b] = [100, 200].map((speed) => def.evaluate(at({ speed })).values.map((v) => number(v.value)));
    expect(b[0] / a[0]).toBeGreaterThan(3.9);
    expect(b[0] / a[0]).toBeLessThan(4.1);
    expect(b[1] / a[1]).toBeGreaterThan(7.7);
    expect(b[1] / a[1]).toBeLessThan(8.3);
  });

  it('labels the colours: fixed scales stay, the others follow the speed', () => {
    const labels = (o: Partial<FlowState>): string => def.evaluate(at(o)).legends.map((l) => l.labels.join(' ')).join(' | ');
    expect(labels({ speed: 80 })).toBe(labels({ speed: 280 }));
    expect(labels({ speed: 80, fixed: false })).not.toBe(labels({ speed: 280, fixed: false }));
    for (const v of def.views) expect(def.evaluate(at({ view: v.id, lines: false })).legends.length, v.id).toBeGreaterThan(0);
  });

  it('has numbers at the slowest and the fastest speed, and texts in both languages', () => {
    for (const speed of [def.speed.min!, def.speed.max!])
      for (const v of def.evaluate(at({ speed })).values) expect(v.value).not.toMatch(/NaN|Infinity|undefined/);
    for (const x of [def.title, def.intro, def.note(), ...def.views.flatMap((v) => [v.label, v.hint!])]) {
      expect(x.bg).toMatch(/[а-я]/);
      expect(x.en).toBeTruthy();
      expect(x.en).not.toMatch(/[а-я]/i);
    }
  });

  it('draws the air and puts everything away again', () => {
    const o = def.createOverlay();
    for (const v of def.views) o.set(at({ view: v.id, lines: def.lines(v.id) }));
    o.set(at());
    expect(o.update(0.1)).toBe(true);
    o.set(at({ lines: false }));
    expect(o.update(0.1)).toBe(false);
    const ids = new Set(getMechanism('superbike')!.parts.map((p) => p.id));
    for (const id of o.hidden) expect(ids.has(id), id).toBe(true);
    o.dispose();
  });
});
