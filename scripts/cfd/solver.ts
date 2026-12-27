/**
 * The air-flow solver: a lattice Boltzmann method (D3Q19, regularised collision) with Smagorinsky's model for the
 * turbulence smaller than a cell, on the graphics card through WebGPU. The road moves with the wind and the wheels turn,
 * as they do for somebody riding along. The flow is unsteady; what is kept is its mean over time.
 *
 * Lattice units: cell = 1, step = 1; the wind blows at U = 0.075 towards +i, the pressure is ρ/3. Results come out as
 * u/U and c_p = (p − p∞) / (½ρU²), which hardly depend on the speed for a body with a wake like this one: that is why
 * one calculation serves every road speed.
 */
import type { Grid } from './shape';

const U = 0.075;
const NU = 0.0003; // the air's own viscosity (as thin as the grid stays stable with; the wake is up to the turbulence model)

const C = [
  [0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  [1, 1, 0], [-1, -1, 0], [1, -1, 0], [-1, 1, 0], [1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1],
  [0, 1, 1], [0, -1, -1], [0, 1, -1], [0, -1, 1],
];
const W = C.map((c) => [1 / 3, 1 / 18, 1 / 36][c.filter((v) => v !== 0).length]);
const OPP = C.map((c) => C.findIndex((d) => d.every((v, a) => v === -c[a])));

/** Settings the checks play with. */
export const TUNE = { nu: NU, start: 0.3, friction: 0.02 };
const head = (g: Grid, wheels: number[]): string => /* wgsl */ `
const NX = ${g.nx}u; const NY = ${g.ny}u; const NZ = ${g.nz}u; const N = ${g.nx * g.ny * g.nz}u;
const U = ${U}; const TAU0 = ${3 * TUNE.nu + 0.5};
const WF = vec3f(${wheels.slice(0, 3).join(',')}); const WR = vec3f(${wheels.slice(4, 7).join(',')});
const C = array<vec3f, 19>(${C.map((c) => `vec3f(${c.join(',')})`).join(',')});
const STEP = array<i32, 19>(${C.map((c) => c[0] + g.nx * (c[1] + g.ny * c[2])).join(',')});
const W = array<f32, 19>(${W.map((w) => w.toFixed(9)).join(',')});
const OPP = array<u32, 19>(${OPP.map((o) => `${o}u`).join(',')});
struct Param { gain: f32, count: u32, a: u32, b: u32 };
@group(0) @binding(0) var<storage, read_write> src: array<f32>;
@group(0) @binding(1) var<storage, read_write> dst: array<f32>;
@group(0) @binding(2) var<storage, read> kind: array<u32>;
@group(0) @binding(3) var<storage, read_write> mean: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> rows: array<vec4f>;
@group(0) @binding(5) var<uniform> par: Param;
fn wall(flag: u32, p: vec3f) -> vec3f {
  if (flag == 2u) { return vec3f(U, 0, 0); }
  if (flag == 3u) { let r = p - WF; return vec3f(-r.y, r.x, 0) * (U / WF.z); }
  if (flag == 4u) { let r = p - WR; return vec3f(-r.y, r.x, 0) * (U / WR.z); }
  return vec3f(0);
}
fn eq(q: u32, rho: f32, u: vec3f) -> f32 {
  let cu = dot(C[q], u);
  return W[q] * rho * (1.0 + 3.0 * cu + 4.5 * cu * cu - 1.5 * dot(u, u));
}
/**
 * What the wall next to the air cell c sees: the density there and, for a surface at rest, the air's velocity along the
 * surface (w = 1 when it has a clear normal: not at an edge).
 */
struct Beside { rho: f32, slip: vec4f };
fn beside(c: u32) -> Beside {
  var r = 0.0; var m = vec3f(0);
  for (var q = 0u; q < 19u; q++) { let f = src[q * N + c]; r += f; m += f * C[q]; }
  let bits = kind[c];
  let n = vec3f(f32((bits >> 4u) & 511u), f32((bits >> 13u) & 511u), f32((bits >> 22u) & 511u)) / 255.0 - 1.0;
  let u = m / r;
  return Beside(clamp(r, 0.8, 1.2), vec4f((u - dot(u, n) * n) * ${(1 - TUNE.friction).toFixed(4)}, select(0.0, 1.0, dot(n, n) > 0.5)));
}
/**
 * The population q arriving in the air cell c at p: from its neighbour, or from a wall. A wall sends off air at the
 * pressure in front of it, moving as the surface moves (the road, the wheels), or, on the bike and the rider, sliding
 * along the surface with a little friction: at road speeds the layer that sticks to them is a few millimetres thin, far
 * thinner than a cell. At sharp edges and in narrow gaps the wall throws back what hit it.
 */
fn arriving(q: u32, c: u32, p: vec3f, by: Beside) -> f32 {
  let n = u32(i32(c) - STEP[q]);
  let k = kind[n] & 15u;
  if (k == 0u || k >= 5u) { return src[q * N + n]; }
  if (k > 1u) { return eq(q, by.rho, wall(k, p - 0.5 * C[q])); }
  if (by.slip.w > 0.5) { return eq(q, by.rho, by.slip.xyz); }
  return src[OPP[q] * N + c];
}
`;

/** A cell of air with a wall next to it (the rest, kind 0, take their populations straight from their neighbours). */
const NEAR = 7;

/** One step, written out population by population: the card is several times faster at that than at loops over C. */
function stepCode(): string {
  const qs = C.map((_, q) => q);
  /** Sum over q of f_q times the integer weight. */
  const sum = (w: (c: number[]) => number): string => qs.map((q) => [w(C[q]), `f${q}`] as const).filter(([v]) => v !== 0).map(([v, n], i) => `${v < 0 ? '-' : i ? '+' : ''} ${n}`).join(' ');
  const term = (v: number, n: string): string => (v === 0 ? '' : v > 0 ? ` + ${n}` : ` - ${n}`);
  const out: string[] = [];
  for (const q of qs) {
    const [x, y, z] = C[q];
    if (q && OPP[q] < q) continue; // (written with its opposite)
    const even = `base${x ? ' + A.x' : ''}${y ? ' + A.y' : ''}${z ? ' + A.z' : ''}${x * y ? term(x * y, 'B.x') : ''}${y * z ? term(y * z, 'B.y') : ''}${z * x ? term(z * x, 'B.z') : ''}`;
    if (!q) {
      out.push(`dst[c] = ${W[0].toFixed(9)} * base;`);
      continue;
    }
    const o = OPP[q];
    out.push(`{ let e = ${even}; let o = 3.0 * rho * (0.0${term(x, 'u.x')}${term(y, 'u.y')}${term(z, 'u.z')}); dst[${q}u * N + c] = ${W[q].toFixed(9)} * (e + o); dst[${o}u * N + c] = ${W[q].toFixed(9)} * (e - o); }`);
  }
  return /* wgsl */ `
@compute @workgroup_size(64, 1, 1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = id.x + NX * (id.y + NY * id.z);
  let k = kind[c] & 15u;
  if (k >= 1u && k <= 4u) { return; }
  let p = vec3f(id);
  if (k == 5u || k == 6u) {
    // The free stream on every side; at the back what leaves the cell before it, at the pressure of the air around.
    var u = vec3f(U * par.gain, 0, 0);
    if (k == 6u) {
      let b = c - 1u; var r = 0.0; var m = vec3f(0);
      for (var q = 0u; q < 19u; q++) { let f = src[q * N + b]; r += f; m += f * C[q]; }
      u = m / max(r, 0.5); u.x = max(u.x, 0.0);
    }
    for (var q = 0u; q < 19u; q++) { dst[q * N + c] = eq(q, 1.0, u); }
    return;
  }
  ${qs.map((q) => `var f${q}: f32;`).join(' ')}
  if (k == 0u) {
    ${qs.map((q) => `f${q} = src[u32(${q} * i32(N) + i32(c) - STEP[${q}])];`).join('\n    ')}
  } else {
    let by = beside(c);
    ${qs.map((q) => `f${q} = arriving(${q}u, c, p, by);`).join('\n    ')}
  }
  let rho = clamp(${sum(() => 1)}, 0.7, 1.3);
  var u = vec3f(${sum((v) => v[0])}, ${sum((v) => v[1])}, ${sum((v) => v[2])}) / rho;
  let s = length(u); if (s > 0.25) { u *= 0.25 / s; }
  // The part out of balance: the stress (xx yy zz, xy yz zx), which also sets the turbulent viscosity.
  var d = vec3f(${sum((v) => v[0] ** 2)}, ${sum((v) => v[1] ** 2)}, ${sum((v) => v[2] ** 2)}) - rho * (1.0 / 3.0 + u * u);
  let o = vec3f(${sum((v) => v[0] * v[1])}, ${sum((v) => v[1] * v[2])}, ${sum((v) => v[2] * v[0])}) - rho * u * u.yzx;
  let size = sqrt(dot(d, d) + 2.0 * dot(o, o));
  // A thicker air near the way out swallows what the wake would throw back.
  let tau0 = TAU0 + 0.25 * smoothstep(f32(NX) - 60.0, f32(NX), p.x);
  let tau = 0.5 * (tau0 + sqrt(tau0 * tau0 + 0.7355 * size / rho));
  let keep = 1.0 - 1.0 / tau;
  // w · (ρ (1 + 3 c·u + 4.5 (c·u)² − 1.5 u²) + 4.5 (c c − δ/3) : keep Π)
  let base = rho * (1.0 - 1.5 * dot(u, u)) - 1.5 * keep * (d.x + d.y + d.z);
  let A = 4.5 * (rho * u * u + keep * d);
  let B = 9.0 * (rho * u * u.yzx + keep * o);
  ${out.join('\n  ')}
  if (par.count > 0u) { mean[c] += (vec4f(u / U, (rho - 1.0) / (1.5 * U * U)) - mean[c]) / f32(par.count); }
}`;
}

/** Force of the air on the solid cells, one number per row of cells (momentum of what the walls throw back). */
const forceCode = /* wgsl */ `
@compute @workgroup_size(8, 8, 1) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= NY || id.y >= NZ) { return; }
  var sum = vec3f(0); var all = 0.0;
  let base = NX * (id.x + NY * id.y);
  for (var i = 1u; i < NX - 1u; i++) {
    let c = base + i;
    if ((kind[c] & 15u) != 7u) { continue; }
    let by = beside(c);
    let p = vec3f(f32(i), f32(id.x), f32(id.y));
    for (var q = 1u; q < 19u; q++) {
      let k = kind[u32(i32(c) - STEP[q])] & 15u;
      if (k == 1u || k == 3u || k == 4u) {
        let away = OPP[q];
        // (less the push of the still air, which cancels out round a closed body but would drown the rest in rounding)
        let push = src[away * N + c] + arriving(q, c, p, by) - 2.0 * W[q];
        sum += push * C[away];
        if (k != 1u) { all += push * C[away].x; }
      }
    }
  }
  rows[id.x + NY * id.y] = vec4f(sum, all);
}`;

export interface FlowResult {
  /** Mean u/U (along the stream, up, across) and c_p of every cell. */
  mean: Float32Array;
  /** Drag, lift and side coefficients times area (m²), sampled along the averaging. */
  cda: [number, number, number][];
  seconds: number;
  /** The last force, row by row (up, across): along the stream, up, across, and the wheels' share. */
  rows: Float32Array;
}

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The cells within three cells, with their distance. */
const ROUND: [number, number, number, number][] = [];
for (let k = -3; k <= 3; k++) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i || j || k) if (i * i + j * j + k * k <= 10) ROUND.push([i, j, k, Math.hypot(i, j, k)]);
/** Below this share of the solid a flat wall would have round a cell, the surface there is a sharp edge. */
const EDGE = 0.66;

/**
 * The surface's normal at an air cell next to it (away from the solids round it), packed 3 × 9 bits from bit 4 on. None
 * at a sharp edge or in a narrow gap: the air sticks to the wall there, and so it leaves an edge instead of
 * following it round.
 */
function normalAt(g: Grid, kind: Uint32Array, c: number): number {
  const i = c % g.nx;
  const j = Math.floor(c / g.nx) % g.ny;
  const k = Math.floor(c / (g.nx * g.ny));
  const v = [0, 0, 0];
  let n = 0;
  const solid = ROUND.map(([di, dj, dk, d]) => {
    if (i + di < 0 || i + di >= g.nx || j + dj < 1 || j + dj >= g.ny || k + dk < 0 || k + dk >= g.nz) return false;
    const f = kind[i + di + g.nx * (j + dj + g.ny * (k + dk))];
    if (f !== 1 && f !== 3 && f !== 4) return false;
    v[0] -= di / (d * d);
    v[1] -= dj / (d * d);
    v[2] -= dk / (d * d);
    n += 1 / d;
    return true;
  });
  const l = Math.hypot(...v);
  let u = l > 0.3 * n ? v.map((q) => q / l) : null;
  if (u) {
    // How much of the half space behind the nearest solid is solid.
    const w = u;
    const depth = ROUND.map(([di, dj, dk]) => -(di * w[0] + dj * w[1] + dk * w[2]));
    let near = 9;
    solid.forEach((s, q) => s && depth[q] > 0.3 && (near = Math.min(near, depth[q])));
    let has = 0;
    let all = 0;
    depth.forEach((d, q) => {
      if (d < near - 0.2) return;
      all++;
      if (solid[q]) has++;
    });
    if (has < EDGE * all) u = null;
  }
  return (u ?? [0, 0, 0]).reduce((bits, q, a) => bits + (Math.round((q + 1) * 255) << (4 + 9 * a)), 0);
}

/** Runs `settle` steps, then averages over `average` more. `log` hears how it goes. */
export async function solve(g: Grid, kind: Uint32Array, wheels: number[], settle: number, average: number, log: (s: string) => void): Promise<FlowResult> {
  const B = (globalThis as Any).GPUBufferUsage;
  const adapter = await (navigator as Any).gpu.requestAdapter({ powerPreference: 'high-performance' });
  const n = g.nx * g.ny * g.nz;
  const bytes = n * 19 * 4;
  const device = await adapter.requestDevice({ requiredLimits: { maxBufferSize: Math.max(bytes, n * 16), maxStorageBufferBindingSize: Math.max(bytes, n * 16) } });
  let lost = '';
  device.lost.then((i: Any) => (lost = i.message));
  device.addEventListener('uncapturederror', (e: Any) => log(`GPU: ${e.error.message.slice(0, 400)}`));
  log(`${adapter.info?.vendor} ${adapter.info?.architecture}: ${g.nx} × ${g.ny} × ${g.nz} = ${(n / 1e6).toFixed(1)} M cells, ${((2 * bytes) / 1e9).toFixed(2)} GB`);
  const buf = (size: number, usage: number): Any => device.createBuffer({ size, usage });
  const f = [buf(bytes, B.STORAGE | B.COPY_DST), buf(bytes, B.STORAGE | B.COPY_DST)];
  const kinds = buf(n * 4, B.STORAGE | B.COPY_DST);
  const mean = buf(n * 16, B.STORAGE | B.COPY_SRC);
  const rows = buf(g.ny * g.nz * 16, B.STORAGE | B.COPY_SRC);
  const par = buf(16, B.UNIFORM | B.COPY_DST);
  const back = buf(g.ny * g.nz * 16, B.MAP_READ | B.COPY_DST);
  const near = kind.slice();
  const ways = C.slice(1).map((c) => c[0] + g.nx * (c[1] + g.ny * c[2]));
  for (let c = 0; c < n; c++) if (kind[c] === 0 && ways.some((w) => kind[c + w] >= 1 && kind[c + w] <= 4)) near[c] = NEAR | normalAt(g, kind, c);
  device.queue.writeBuffer(kinds, 0, near);
  // At the start the whole air moves with the wind (at rest inside the solids).
  const chunk = new Float32Array(n);
  for (let q = 0; q < 19; q++) {
    const cu = C[q][0] * U * TUNE.start;
    chunk.fill(W[q] * (1 + 3 * cu + 4.5 * cu * cu - 1.5 * (TUNE.start * U) ** 2));
    for (const b of f) device.queue.writeBuffer(b, q * n * 4, chunk);
  }
  const layout = device.createBindGroupLayout({
    entries: [0, 1, 2, 3, 4, 5].map((binding) => ({ binding, visibility: 4, buffer: { type: binding === 2 ? 'read-only-storage' : binding === 5 ? 'uniform' : 'storage' } })),
  });
  const pipe = (code: string): Any =>
    device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), compute: { module: device.createShaderModule({ code: head(g, wheels) + code }), entryPoint: 'main' } });
  const step = pipe(stepCode());
  const force = pipe(forceCode);
  const groups = [0, 1].map((a) =>
    device.createBindGroup({ layout, entries: [f[a], f[1 - a], kinds, mean, rows, par].map((buffer, binding) => ({ binding, resource: { buffer } })) }),
  );
  const t0 = performance.now();
  const cda: [number, number, number][] = [];
  const area = (g.h / 1000) ** 2;
  const readForce = async (): Promise<[number, number, number]> => {
    const enc = device.createCommandEncoder();
    const pass = enc.beginComputePass();
    pass.setPipeline(force);
    pass.setBindGroup(0, groups[now % 2]);
    pass.dispatchWorkgroups(Math.ceil(g.ny / 8), Math.ceil(g.nz / 8), 1);
    pass.end();
    enc.copyBufferToBuffer(rows, 0, back, 0, g.ny * g.nz * 16);
    device.queue.submit([enc.finish()]);
    await back.mapAsync(1);
    const a = new Float32Array(back.getMappedRange());
    const s = [0, 0, 0];
    let turning = 0;
    for (let i = 0; i < a.length; i += 4) {
      for (let d = 0; d < 3; d++) s[d] += a[i + d];
      turning += a[i + 3];
    }
    wheelDrag = (turning / (0.5 * U * U)) * area;
    lastRows = a.slice();
    back.unmap();
    return s.map((v) => (v / (0.5 * U * U)) * area) as [number, number, number];
  };
  let now = 0;
  let wheelDrag = 0;
  let lastRows = new Float32Array(0);
  let count = 0;
  const total = settle + average;
  const RAMP = 1500;
  while (now < total) {
    // A few steps at a time, so that the card stays free for the screen; one in eight goes into the mean.
    const averaging = now >= settle;
    if (averaging) count++;
    device.queue.writeBuffer(par, 0, new Float32Array([TUNE.start + (1 - TUNE.start) * Math.min(1, now / RAMP)]));
    device.queue.writeBuffer(par, 4, new Uint32Array([0]));
    const run = (steps: number): void => {
      const enc = device.createCommandEncoder();
      for (let s = 0; s < steps; s++) {
        const pass = enc.beginComputePass();
        pass.setPipeline(step);
        pass.setBindGroup(0, groups[now % 2]);
        pass.dispatchWorkgroups(g.nx / 64, g.ny, g.nz);
        pass.end();
        now++;
      }
      device.queue.submit([enc.finish()]);
    };
    run(7);
    if (averaging) device.queue.writeBuffer(par, 4, new Uint32Array([count]));
    run(1);
    await device.queue.onSubmittedWorkDone();
    if (lost) throw new Error(`the graphics card stopped: ${lost}`);
    if (now % 80 === 0 && averaging) cda.push(await readForce());
    if (now % 1000 === 0) {
      const c = await readForce();
      if (!Number.isFinite(c[0])) throw new Error(`the calculation blew up at step ${now}`);
      const s = (performance.now() - t0) / 1000;
      log(`step ${now} / ${total}  c·A = ${c[0].toFixed(3)} m²  lift ${c[1].toFixed(3)}  side ${c[2].toFixed(3)}  wheels ${wheelDrag.toFixed(3)}  ${((n * now) / s / 1e6).toFixed(0)} M cells/s, ${s.toFixed(0)} s`);
    }
  }
  const out = buf(n * 16, B.MAP_READ | B.COPY_DST);
  for (const b of f) b.destroy();
  const enc = device.createCommandEncoder();
  enc.copyBufferToBuffer(mean, 0, out, 0, n * 16);
  device.queue.submit([enc.finish()]);
  await out.mapAsync(1);
  const result = new Float32Array(out.getMappedRange().slice(0));
  device.destroy();
  return { mean: result, cda, rows: lastRows, seconds: (performance.now() - t0) / 1000 };
}
