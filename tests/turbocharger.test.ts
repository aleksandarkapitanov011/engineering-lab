/** The turbocharger: the engineering behind it against hand-worked numbers, that nothing runs through anything else, and the data of its tabs. */
import { readFileSync, statSync } from 'node:fs';
import Module, { type Manifold } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { compressorOutletK, compressorPowerKw, engineAirKgS, EXHAUST, nozzleFlowKgS, pressureBeforeNozzle, tipSpeed, turbineOutletK, turbinePowerKw, wheelPressureRatio, wheelTipSpeed } from '../src/core/engineering';
import { checkLesson } from '../src/core/education';
import { checkMechanism } from '../src/core/quality';
import type { Pt } from '../src/core/involute';
import { turbocharger } from '../src/mechanisms/turbocharger';
import { readTurbo } from '../src/mechanisms/turbocharger/glb';
import { pose } from '../src/mechanisms/turbocharger/motion';
import * as P from '../src/mechanisms/turbocharger/params';
import { bladeEdge, CWHEEL, GATE, hubLine, SHAFT, THRUST, TWHEEL } from '../src/mechanisms/turbocharger/params';
import { makeParts } from '../src/mechanisms/turbocharger/parts';
import { createMaterialKit } from '../src/three/materials';
import { GDT_NOTES } from '../src/ui/gdt';

const HEXAGONS = ['clamp', 'nut'];
const FILE = 'public/models/turbocharger.glb';
let wasm: Awaited<ReturnType<typeof Module>>;
const solids = new Map<string, Manifold[]>();

/** The separate pieces of a triangle mesh (corners joined where they coincide). */
function pieces(g: THREE.BufferGeometry): Float32Array[] {
  const flat = g.index ? g.toNonIndexed() : g;
  const p = flat.attributes.position;
  const ids = new Map<string, number>();
  const root: number[] = [];
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const at = Array.from({ length: p.count }, (_, i) => {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 5000)).join();
    if (!ids.has(k)) root.push(ids.set(k, root.length).size - 1);
    return ids.get(k)!;
  });
  for (let i = 0; i < at.length; i += 3) for (const k of [1, 2]) root[find(at[i + k])] = find(at[i]);
  const out = new Map<number, number[]>();
  for (let i = 0; i < at.length; i += 3) {
    const r = find(at[i]);
    if (!out.has(r)) out.set(r, []);
    for (let k = 0; k < 3; k++) out.get(r)!.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
  }
  return [...out.values()].map((v) => Float32Array.from(v));
}

/** Every piece of an object as a closed solid, in the world frame; the flat bottoms of the screws' sockets are left out. */
function solidsOf(o: THREE.Object3D, name: string): Manifold[] {
  o.updateMatrixWorld(true);
  const out: Manifold[] = [];
  o.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const v of pieces(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld))) {
      if (v.length <= 6 * 9) continue;
      const m = new wasm.Mesh({ numProp: 3, vertProperties: v, triVerts: Uint32Array.from({ length: v.length / 3 }, (_, i) => i), tolerance: 2e-4 });
      m.merge();
      try {
        out.push(new wasm.Manifold(m));
      } catch (e) {
        // (the shared hexagon nuts are drawn without their seat: their hull stands for them)
        if (HEXAGONS.includes(name)) out.push(wasm.Manifold.hull(Array.from({ length: v.length / 3 }, (_, i) => [v[3 * i], v[3 * i + 1], v[3 * i + 2]] as [number, number, number])));
        else throw new Error(`${name}, a piece of ${v.length / 9} triangles: ${String(e)}`, { cause: e });
      }
    }
  });
  return out;
}

/** What the turning wheels sweep: their outline turned round the shaft. */
function swept(w: typeof CWHEEL | typeof TWHEEL, tail: Pt[]): Manifold {
  const edge = Array.from({ length: 25 }, (_, i) => bladeEdge(w, i / 24));
  const hub = Array.from({ length: 2 }, (_, i) => hubLine(w, i));
  const pts: Pt[] = [...tail, [w.r2, w.back], ...edge, hub[1], [w.hub, w.nose], [0, w.nose]];
  const area = pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0);
  return wasm.Manifold.revolve([area > 0 ? pts : pts.reverse()], 96);
}
/** Volume two parts share, mm³; faces that only touch (films below 0.03 mm, from the rounding in the file) do not count. */
function overlap(a: Manifold[], b: Manifold[]): number {
  let v = 0;
  for (const p of a)
    for (const q of b) {
      const both = p.intersect(q);
      if (both.volume() < 0.01) continue;
      for (const c of both.decompose()) {
        const { min, max } = c.boundingBox();
        if (Math.min(...[0, 1, 2].map((k) => max[k] - min[k])) > 0.03) v += c.volume();
      }
    }
  return v;
}

beforeAll(async () => {
  wasm = await Module();
  wasm.setup();
  const bytes = readFileSync(FILE);
  await readTurbo(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const kit = createMaterialKit();
  for (const p of makeParts()) {
    if (p.id === 'shaft') {
      const r = SHAFT.d / 2;
      const bar: Pt[] = [[0, SHAFT.seal1 + 0.01], [r, SHAFT.seal1 + 0.01], [r, SHAFT.step], [SHAFT.neck / 2, SHAFT.step], [SHAFT.neck / 2, SHAFT.end], [0, SHAFT.end]];
      solids.set(p.id, [swept(TWHEEL, [[0, SHAFT.seal0], [SHAFT.sealD / 2, SHAFT.seal0], [11, -34.6], [13, -36.6], [TWHEEL.r2, -36.6]]), wasm.Manifold.revolve([bar], 64)]);
      continue;
    }
    if (p.id === 'compressorWheel') {
      solids.set(p.id, [swept(CWHEEL, [[0, THRUST.front], [7.4, THRUST.front], [7.4, 14.7], [9, 14.9], [CWHEEL.r2, 15.1]]).subtract(wasm.Manifold.cylinder(60, CWHEEL.bore + 0.02, CWHEEL.bore + 0.02, 48))]);
      continue;
    }
    const o = p.build({ materials: kit });
    o.position.set(...p.position);
    const w = new THREE.Group().add(o);
    if (p.body) w.rotation.y = Math.PI;
    solids.set(p.id, solidsOf(w, p.id));
  }
}, 60_000);

describe('the parts of the turbocharger', () => {
  it('come in a light file', () => expect(statSync(FILE).size).toBeLessThan(520_000));

  it('do not run through one another', () => {
    const ids = [...solids.keys()];
    const bad: string[] = [];
    ids.forEach((a, i) => {
      for (const b of ids.slice(i + 1)) {
        if (a === 'shaft' && b === 'nut') continue; // on its thread
        const v = overlap(solids.get(a)!, solids.get(b)!);
        if (v > 0.4) bad.push(`${a} + ${b}: ${v.toFixed(2)} mm³`);
      }
    });
    expect(bad).toEqual([]);
  }, 60_000);

  it('let the wastegate swing open without touching the housing', () => {
    const kit = createMaterialKit();
    const parts = makeParts();
    for (const f of [0.25, 0.5, 0.75, 1]) {
      const [valve, rod] = ['wastegate', 'rod'].map((id) => {
        const p = parts.find((q) => q.id === id)!;
        const o = p.build({ materials: kit });
        o.position.set(...p.position);
        return new THREE.Group().add(o);
      });
      pose(GATE.open * f, valve, rod);
      const [v, r] = [solidsOf(valve, 'wastegate'), solidsOf(rod, 'rod')];
      for (const id of ['turbineHousing', 'shaft']) expect(overlap(v, solids.get(id)!), `${id} at ${f}`).toBeLessThan(0.4);
      for (const id of ['turbineHousing', 'bearingHousing', 'compressorHousing', 'actuator', 'clamp']) expect(overlap(r, solids.get(id)!), `rod + ${id} at ${f}`).toBeLessThan(id === 'actuator' ? 30 : 0.4);
      expect(overlap(v, r), `lever + rod at ${f}`).toBeLessThan(0.4);
    }
  }, 60_000);
});

describe('turbocharger engineering', () => {
  it('matches hand-worked numbers', () => {
    expect(tipSpeed(60, 100000)).toBeCloseTo(314.16, 2); // π · 0.06 m · 1666.7 1/s
    expect(compressorOutletK(293, 2, 1)).toBeCloseTo(357.2, 1); // 293 · 2^0.2857
    expect(compressorOutletK(293, 2, 0.7)).toBeCloseTo(384.7, 1); // 293 + 64.17 / 0.7
    expect(compressorPowerKw(0.1, 293, 2, 0.7)).toBeCloseTo(9.21, 2); // 0.1 · 1.005 · 91.67
    expect(wheelPressureRatio(350, 0.7, 0.75, 293)).toBeCloseTo(2.0, 1); // (1 + 64 313 / 294 465)^3.5 = 1.998
    expect(wheelTipSpeed(wheelPressureRatio(350, 0.7, 0.75, 293), 0.7, 0.75, 293)).toBeCloseTo(350, 6);
    expect(turbineOutletK(1100, 2, 0.7)).toBeCloseTo(978.3, 0); // 1100 · (1 − 0.7 · (1 − 0.842))
    expect(turbinePowerKw(0.1, 1100, 2, 0.7)).toBeCloseTo(0.1 * 1.15 * (1100 - turbineOutletK(1100, 2, 0.7)), 9);
    expect(engineAirKgS(2, 6000, 1, 1, 300)).toBeCloseTo(0.1161, 4); // 0.1 m³/s · 1.1614 kg/m³
  });

  it('lets no more gas through a choked throat, whatever is behind it', () => {
    const critical = ((EXHAUST.gamma + 1) / 2) ** (1 / EXHAUST.kappa); // 1.85
    expect(critical).toBeCloseTo(1.85, 2);
    expect(nozzleFlowKgS(500, 3, 1173, 1)).toBeCloseTo(nozzleFlowKgS(500, 3, 1173, 1.5), 9);
    expect(nozzleFlowKgS(500, 3, 1173, 2.5)).toBeLessThan(nozzleFlowKgS(500, 3, 1173, 1.5));
    expect(nozzleFlowKgS(500, 1, 1173, 1)).toBe(0);
    // Choked: A · p₀ · √(γ / (R·T)) · (2 / (γ + 1))^((γ + 1) / (2(γ − 1))) = 5e-4 · 3e5 · 1.988e-3 · 0.5834
    expect(nozzleFlowKgS(500, 3, 1173, 1)).toBeCloseTo(0.174, 3);
    expect(nozzleFlowKgS(500, pressureBeforeNozzle(500, 0.12, 1173, 1.1), 1173, 1.1)).toBeCloseTo(0.12, 6);
  });

  it('settles where the turbine gives what the compressor takes', () => {
    const q = P.turboInput(P.DEFAULT_CONFIG);
    const b = P.B0;
    expect(b.boostBar).toBeCloseTo(1, 6);
    expect(b.rpm).toBeGreaterThan(110000);
    expect(b.rpm).toBeLessThan(P.LIMIT.rpm);
    expect(turbinePowerKw(b.gasKgS * (1 - b.bypass), q.gasK, b.gasBar / q.backBar, q.etaT) * q.etaMech).toBeCloseTo(b.powerKw, 1);
    // Below the threshold the valve is shut and the boost is lower.
    const low = P.analyse({ ...P.DEFAULT_CONFIG, engineRpm: 1500 });
    expect(low.bypass).toBe(0);
    expect(low.boostBar).toBeLessThan(0.3);
    expect(turbinePowerKw(low.gasKgS, q.gasK, low.gasBar / q.backBar, q.etaT) * q.etaMech).toBeCloseTo(low.powerKw, 2);
    // A narrower turbine housing brings the boost earlier, at a higher gas pressure.
    const narrow = { ...P.DEFAULT_CONFIG, throat: 330 };
    expect(P.threshold(narrow)!).toBeLessThan(P.threshold(P.DEFAULT_CONFIG)!);
    expect(P.analyse(narrow).gasBar).toBeGreaterThan(b.gasBar);
    // The thrust bearing holds what is left of the two pulls.
    expect(b.Fa).toBeCloseTo(b.Fc - b.Ft, 9);
  });
});

describe('turbocharger in the app', () => {
  it('passes the data checks, English inline included', () => {
    const r = checkMechanism(turbocharger, { inlineEnglish: true, sharedNotes: Object.keys(GDT_NOTES) });
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('has a lesson whose printed answers match the engineering library', () => {
    expect(checkLesson(turbocharger.lesson!)).toEqual([]);
    expect(turbocharger.quiz).toBe(turbocharger.lesson!.quiz);
  });

  it('draws every sheet and explains every note on it', () => {
    for (const d of turbocharger.drawings) {
      const out = d.render();
      expect(out).not.toMatch(/NaN|undefined|Infinity/);
      const missing = [...new Set([...out.matchAll(/data-note="([^"]+)"/g)].map((m) => m[1]))].filter((k) => !d.notes[k] && !GDT_NOTES[k] && k !== 'part3d');
      expect(missing).toEqual([]);
      expect(Object.keys(d.notes).filter((k) => !out.includes(`data-note="${k}"`))).toEqual([]);
    }
  });

  it('warns in the lab where the turbocharger reaches its limits', () => {
    const lab = turbocharger.lab!;
    const levels = (v: Partial<P.Config>) => lab.evaluate({ ...P.DEFAULT_CONFIG, ...v }).warnings.map((w) => w.level);
    expect(levels({})).toEqual(['ok']);
    expect(levels({ gateBar: 2 })).toContain('error');
    for (const p of lab.presets) expect(lab.evaluate(p.values).values.every((x) => !/NaN|Infinity/.test(x.value))).toBe(true);
  });

  it('turns the picture slower than the numbers, clockwise from the front', () => {
    const [{ from, to }] = turbocharger.kinematics.links as { from: string; to: string }[];
    expect([from, to]).toEqual(['shaft', 'rotor']);
    expect(turbocharger.parts.some((p) => p.body === 'shaft')).toBe(false);
    expect(turbocharger.kinematics.bodies.every((b) => b.axis![2] === -1)).toBe(true);
  });

  it('names the author of the housings', () => {
    expect(turbocharger.credit!.text.en).toMatch(/Kappa_3D, CC BY 4\.0/);
    expect(readFileSync('public/models/CREDITS.txt', 'utf8')).toContain(turbocharger.credit!.href);
  });
});
