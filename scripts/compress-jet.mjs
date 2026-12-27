/**
 * Makes the fighter jet's 3D file for the app: assets-src/fighter_jet.glb (274 MB, not in the repository) →
 * public/models/fighter-jet.glb (about 2.5 MB), and its cockpit in finer detail → public/models/jet-cockpit.glb.
 *   node scripts/compress-jet.mjs
 *
 * 1. Every mesh is taken apart into its connected bodies, moved into the app's frame (mm; x forward, y up, z to the
 *    right, ground at y = 0) and given to one of our parts by where it lies (`owner`). Weapons and pylons are left out.
 * 2. Parts that come in pairs are kept on the right only and mirrored to the left: both sides are exactly alike.
 * 3. Simplified to a tolerance in mm, with the shading watched too (a flat fin stays flat).
 * 4. Insignia, the side number and the coloured stencils are painted out of the textures; the paint's own tone is
 *    divided out, so the colour panel can repaint the jet and the panel lines stay.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const [src = 'assets-src/fighter_jet.glb', out = 'public/models/fighter-jet.glb', cabin = 'public/models/jet-cockpit.glb'] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

/** The file is in metres with +z forward, and its middle plane lies at x = −0.8901. */
const MIDDLE = -0.8901;
/** The tyres touch the ground 11 mm above the file's zero. */
const GROUND = 0.011;
/** Middle of the axles (mm): main wheels and nose wheels. params.ts has the same numbers; a test compares them. */
const MAIN_AXLE = [2969, 402];
const NOSE_AXLE = [6320, 305];

const GROUPS = new Set(['Fuselage', 'Nozzle', 'Fasteners', 'Cockpit', 'Wing', 'Flaps', 'Keel', 'Cabin', 'Niche', 'Chassis']);
/** Weapons and what they hang on: left out. */
const ARMS = new Set(['Pylons', 'Rockets']);
const PAIRED = new Set(['intake', 'wing', 'slat', 'flap', 'aileron', 'stab', 'fin', 'rudder', 'nozzle', 'wheel', 'frontDoor', 'legDoor', 'jackDoor', 'doorLamp', 'noseDoor', 'petals', 'intakeDoor']);
/** Largest shift of the surface (mm), by part; and what a turned normal counts for (mm). */
const TOLERANCE = {
  ...{ fuselage: 5, intake: 4, wing: 4, slat: 4, flap: 4, aileron: 4, stab: 4, fin: 4, rudder: 4, frontDoor: 5, legDoor: 5, jackDoor: 5, noseDoor: 5 },
  ...{ nozzle: 5, petals: 5, intakeDoor: 3, ...Object.fromEntries([0, 1, 2, 3, 4].flatMap((i) => [[`louvre${i}R`, 3], [`louvre${i}L`, 3]])) },
  ...{ canopy: 4, windscreen: 4, sensor: 3, cockpit: 3, stick: 3, seat: 3, sight: 3 },
  ...{ wheel: 3, noseWheels: 3, doorLamp: 4, brakeTopR: 3, brakeTopL: 3, brakeLowR: 3, brakeLowL: 3 },
};
const SHADING = { fuselage: 2.2, intake: 2.2, wing: 2.2, slat: 1.5, stab: 2.5, fin: 2.5, rudder: 2.5, flap: 2, aileron: 2, canopy: 2, windscreen: 2, wheel: 1, noseWheels: 1 };

/** Screws and pins of the cockpit's instruments shorter than this (mm) are left out: nobody sees them. */
const SCREW = { cockpit: 10, sight: 16 };

/** The cockpit alone: how far a surface may move (mm). */
const FINE = { canopy: 1, windscreen: 1, skin: 2, tub: 1, seat: 0.8, headrest: 0.8, handles: 0.6, booms: 0.5, sight: 0.8, stick: 0.5, throttle: 0.5, instruments: 0.5, display: 0.5, leftConsole: 0.5, rightConsole: 0.5 };
/** The piece of the nose the cockpit is shown in: x from … to, and to both sides (params.ts of jet-cockpit has the same; a test compares). */
const SECTION = [7050, 9540, 600];
/** The part of the cockpit alone that a body belongs to; null: not in it. */
function cabinPart(b) {
  const [x, y, z] = [0, 1, 2].map((a) => (b.lo[a] + b.hi[a]) / 2);
  const long = b.hi[0] - b.lo[0];
  switch (b.part) {
    case 'fuselage':
    case 'sensor':
      return b.lo[0] < SECTION[1] && b.hi[0] > SECTION[0] ? 'skin' : null;
    case 'canopy':
    case 'windscreen':
    case 'sight':
    case 'stick':
      return b.part;
    case 'seat':
      if (b.lo[1] > 2860 && b.tris > 130 && Math.abs(z) < 100) return 'headrest';
      if (b.lo[0] > 8300 && b.hi[0] < 8400 && Math.abs(z) < 50) return 'handles';
      return b.lo[1] > 2780 && Math.abs(z) > 190 ? 'booms' : 'seat';
    case 'cockpit':
      if (['Black', 'Material.002'].includes(b.material.getName())) return 'sight';
      if (b.material.getName() === 'Wall' || long > 900 || b.tris <= 2) return 'tub';
      if (x > 8650 && y > 2730 && z > 110 && z < 400) return 'display';
      if (x > 8680) return 'instruments';
      if (Math.abs(z) < 75 && x > 8490) return b.lo[1] > 2200 ? 'stick' : 'tub'; // (below it: its base and the housing in front)
      if (z > 0) return 'rightConsole';
      return x > 8160 && x < 8510 && y > 2420 && y < 2470 && z > -430 && (long > 300 || b.tris > 150) ? 'throttle' : 'leftConsole';
  }
  return null;
}

const dist = (c, [x, y]) => Math.hypot((c.lo[0] + c.hi[0]) / 2 - x, (c.lo[1] + c.hi[1]) / 2 - y);

/** The part a body belongs to ("+" or "−" for its side comes later); null: left out; '?': the nearest part. */
function owner(group, material, c) {
  const x = (c.lo[0] + c.hi[0]) / 2;
  const y = (c.lo[1] + c.hi[1]) / 2;
  const z = Math.abs(c.lo[2] + c.hi[2]) / 2;
  switch (group) {
    case 'Fuselage':
      if (material === 'Air_intake') return 'intake';
      // Doors of the main gear: the big one in front, the one beside the leg, the strip under the jack.
      if (z > 900 && x > 1500 && x < 4600) return x < 2300 ? 'jackDoor' : y > 1700 ? 'legDoor' : 'frontDoor';
      if (z > 200 && z < 400 && x > 5000 && y < 1900) return 'noseDoor';
      return 'fuselage';
    case 'Nozzle':
      return x > 3000 ? 'fan' : 'nozzle'; // (the fan is left out below)
    case 'Fasteners':
      return y < 1900 && c.lo[0] > 5640 && c.hi[0] < 6580 && z > 350 && z < 1030 ? 'intakeDoor' : '?';
    case 'Cockpit':
      if (c.lo[0] > 9200) return 'sensor';
      return c.hi[0] < 8700 ? 'canopy' : 'windscreen';
    case 'Wing':
      if (c.tris > 60 && c.lo[0] > 1800) return 'slat';
      return 'wing';
    case 'Flaps':
      if (x < -100) return 'stab';
      return z > 3400 ? 'aileron' : 'flap';
    case 'Keel':
      return c.hi[0] < -1100 && c.lo[1] > 2400 && c.hi[1] < 3800 && c.hi[1] - c.lo[1] > 1000 ? 'rudder' : 'fin';
    case 'Cabin':
      if (material === 'Seat') return 'seat';
      return material === 'ASP-17ML' || material === 'Glass.002' ? 'sight' : 'cockpit';
    case 'Niche':
      // The bays are built in src/mechanisms/fighter-jet/gear.ts; of the source's only the lamps on the doors stay.
      return x > 4390 && z > 1100 && c.hi[1] < 1190 ? 'doorLamp' : null;
    case 'Chassis':
      // So are the legs, which have to move in pieces.
      if (x > 5000) return dist(c, NOSE_AXLE) < 15 || (z > 95 && dist(c, NOSE_AXLE) < 200) ? 'noseWheels' : null;
      return dist(c, MAIN_AXLE) < 420 && z > 1520 ? 'wheel' : null;
  }
  throw new Error(`no rule for ${group}`);
}

// ------------------------------------------------------------------------------------------------- Taking apart
const file = await io.read(src);
const mul = (m, v, w) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * w, m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * w, m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * w];
const bodies = [];
for (const node of file.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  let g = node;
  while (g && !GROUPS.has(g.getName()) && !ARMS.has(g.getName())) g = g.getParentNode();
  if (!g || ARMS.has(g.getName())) continue;
  const M = node.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    const P = p.getAttribute('POSITION').getArray();
    const Nn = p.getAttribute('NORMAL').getArray();
    const uv = p.getAttribute('TEXCOORD_0')?.getArray();
    const ix = p.getIndices().getArray();
    const n = P.length / 3;
    const pos = new Float32Array(3 * n);
    const nor = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      const v = mul(M, [P[3 * i], P[3 * i + 1], P[3 * i + 2]], 1);
      const w = mul(M, [Nn[3 * i], Nn[3 * i + 1], Nn[3 * i + 2]], 0);
      const l = Math.hypot(...w) || 1;
      pos.set([v[2] * 1000, (v[1] - GROUND) * 1000, (MIDDLE - v[0]) * 1000], 3 * i);
      nor.set([w[2] / l, w[1] / l, -w[0] / l], 3 * i);
    }
    // Bodies: triangles joined by corners in the same place (0.1 mm).
    const parent = [];
    const find = (a) => {
      while (parent[a] !== a) a = parent[a] = parent[parent[a]];
      return a;
    };
    const at = new Map();
    const corner = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const k = `${Math.round(pos[3 * i] * 10)},${Math.round(pos[3 * i + 1] * 10)},${Math.round(pos[3 * i + 2] * 10)}`;
      let q = at.get(k);
      if (q === undefined) {
        at.set(k, (q = parent.length));
        parent.push(q);
      }
      corner[i] = q;
    }
    for (let i = 0; i < ix.length; i += 3) {
      const a = find(corner[ix[i]]);
      parent[find(corner[ix[i + 1]])] = a;
      parent[find(corner[ix[i + 2]])] = a;
    }
    const by = new Map();
    for (let i = 0; i < ix.length; i += 3) {
      const q = find(corner[ix[i]]);
      if (!by.has(q)) by.set(q, []);
      by.get(q).push(ix[i], ix[i + 1], ix[i + 2]);
    }
    for (const t of by.values()) {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (const i of t)
        for (let a = 0; a < 3; a++) {
          lo[a] = Math.min(lo[a], pos[3 * i + a]);
          hi[a] = Math.max(hi[a], pos[3 * i + a]);
        }
      const c = { pos, nor, uv, t, lo, hi, tris: t.length / 3, material: p.getMaterial() };
      c.part = owner(g.getName(), p.getMaterial().getName(), c);
      bodies.push(c);
    }
  }
}

// Room for the engines built in src/mechanisms/fighter-jet/engine.ts: the source closes the nozzles with a painted
// disc and a box, the intakes with a picture of a fan and a wall, and has a sheet and a bulkhead where the engines go.
/** Middle of the right engine's nozzle (y, z), mm. */
const NOZZLE = [1642, 868];
for (const b of bodies) {
  if (b.part === 'fan') b.part = null;
  if (b.part !== 'nozzle' && b.part !== 'intake' && b.part !== 'fuselage') continue;
  if (b.part === 'nozzle' && b.lo[0] > -700 && b.hi[0] < -280 && b.hi[1] - b.lo[1] < 900) b.part = null; // disc, box
  const keep = [];
  for (let i = 0; i < b.t.length; i += 3) {
    const t = [b.t[i], b.t[i + 1], b.t[i + 2]];
    const xs = t.map((v) => b.pos[3 * v]);
    const rs = t.map((v) => Math.hypot(b.pos[3 * v + 1] - NOZZLE[0], Math.abs(b.pos[3 * v + 2]) - NOZZLE[1]));
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const sheet = b.part === 'nozzle' && x1 > -380 && Math.max(...rs) < 470;
    const bulkhead = b.part === 'fuselage' && x0 > -330 && x1 < -270 && Math.min(...rs) < 440;
    const wall = b.part === 'intake' && x0 > 4410 && x1 < 4450;
    if (!sheet && !bulkhead && !wall) keep.push(...t);
  }
  b.t = keep;
  b.tris = keep.length / 3;
}
// The plates of the nozzle move (nozzles.ts); the shroud round their front ends stands still.
for (const b of bodies) if (b.part === 'nozzle' && b.lo[0] < -1800) b.part = 'petals';

// The deck behind the seat and the bulkhead under it are built in src/mechanisms/fighter-jet/deck.ts; here they are a
// smooth sheet with the holes painted on. The box's sides stay.
for (const b of bodies.filter((c) => c.material.getName() === 'Wall')) {
  const keep = [];
  for (let i = 0; i < b.t.length; i += 3) {
    const t = [b.t[i], b.t[i + 1], b.t[i + 2]];
    if (t.some((v) => b.pos[3 * v + 1] < 2900) && t.some((v) => b.pos[3 * v] < 7690)) keep.push(...t);
  }
  b.t = keep;
  b.tris = keep.length / 3;
}

// Fasteners, aerials and static wicks: with the part whose surface is nearest.
const near = bodies.filter((b) => b.part !== '?' && b.tris > 200);
for (const c of bodies.filter((b) => b.part === '?')) {
  const m = [0, 1, 2].map((a) => (c.lo[a] + c.hi[a]) / 2);
  let best = Infinity;
  for (const b of near) {
    if (m.some((v, a) => v < b.lo[a] - 400 || v > b.hi[a] + 400)) continue;
    for (const i of b.t) {
      const d = (b.pos[3 * i] - m[0]) ** 2 + (b.pos[3 * i + 1] - m[1]) ** 2 + (b.pos[3 * i + 2] - m[2]) ** 2;
      if (d < best) {
        best = d;
        c.part = b.part;
      }
    }
  }
}

// ------------------------------------------------------------------------------------------------------ Textures
/** Painted skin: these take the colour panel's paint. The tone (sRGB) divided out of them is the factory colour. */
const SKIN = ['Fuselage', 'Air_intake', 'Wing', 'Flaps', 'Keel', 'Cockpit', 'Fasteners'];
const TONE = [185, 189, 192];
const SIZE = { Fuselage: 2048, Air_intake: 1024, Wing: 1024, Flaps: 1024, Keel: 1024, Cockpit: 512, Cabin: 1024, Seat: 1024, chassis: 1024 };
/** Finer relief (rivets, panel lines) only on the skin, the wheels and the nozzles. */
const RELIEF = new Set(['Fuselage', 'Air_intake', 'Wing', 'Flaps', 'Keel', 'chassis', 'Nozzle']);

/** Grows (r > 0) a mask by a square of 2r + 1 pixels, or shrinks it (r < 0). */
function grow(mask, w, h, r) {
  const want = r > 0 ? 1 : 0;
  const n = Math.abs(r);
  let a = mask;
  for (const [step, len, lines, lineStep] of [
    [1, w, h, w],
    [w, h, w, 1],
  ]) {
    const b = new Uint8Array(a.length);
    for (let l = 0; l < lines; l++) {
      let last = -Infinity;
      const row = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        if (a[l * lineStep + i * step] === want) last = i;
        row[i] = i - last <= n ? 1 : 0;
      }
      last = Infinity;
      for (let i = len - 1; i >= 0; i--) {
        if (a[l * lineStep + i * step] === want) last = i;
        if (last - i <= n) row[i] = 1;
      }
      for (let i = 0; i < len; i++) b[l * lineStep + i * step] = row[i] ? want : 1 - want;
    }
    a = b;
  }
  return a;
}

/** Paints out what is strongly red or blue: stars with their white rims, the number, stencils. */
function paintOut(px, w, h) {
  const strong = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = [px[3 * i], px[3 * i + 1], px[3 * i + 2]];
    strong[i] = r - Math.max(g, b) > 45 || b - Math.max(r, g) > 45 ? 1 : 0;
  }
  const u = w / 2048;
  // Big emblems: closed between their points, then grown past the white rim. Small stencils: grown a little.
  const core = grow(grow(strong, w, h, -Math.round(3 * u)), w, h, Math.round(3 * u));
  const big = grow(grow(grow(core, w, h, Math.round(60 * u)), w, h, -Math.round(60 * u)), w, h, Math.round(24 * u));
  const small = grow(strong, w, h, Math.max(1, Math.round(3 * u)));
  const bad = strong.map((_, i) => big[i] | small[i]);
  // Filled from the edge inwards with the mean of the neighbours already known.
  const out = Float32Array.from(px);
  let edge = [];
  for (let i = 0; i < bad.length; i++) if (bad[i]) edge.push(i);
  while (edge.length) {
    const done = [];
    const rest = [];
    for (const i of edge) {
      const x = i % w;
      const s = [0, 0, 0];
      let n = 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w, x > 0 ? i - w - 1 : -1, x < w - 1 ? i + w + 1 : -1])
        if (j >= 0 && j < bad.length && !bad[j]) {
          n++;
          for (let c = 0; c < 3; c++) s[c] += out[3 * j + c];
        }
      if (n) {
        for (let c = 0; c < 3; c++) out[3 * i + c] = s[c] / n;
        done.push(i);
      } else rest.push(i);
    }
    if (!done.length) break;
    for (const i of done) bad[i] = 0;
    edge = rest;
  }
  return out;
}
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** The triangles of a body on the inner side of planes [nx, ny, nz, d] (n · p ≤ d), cut where they cross them. */
function clip(b, planes, t = b.t) {
  const { pos, nor, uv } = Object.assign(b, { pos: Array.from(b.pos), nor: Array.from(b.nor), uv: b.uv && Array.from(b.uv) });
  const between = (i, j, f) => {
    for (const [a, n] of [[pos, 3], [nor, 3], [uv ?? [], 2]]) if (a.length) for (let c = 0; c < n; c++) a.push(a[n * i + c] + (a[n * j + c] - a[n * i + c]) * f);
    return pos.length / 3 - 1;
  };
  const out = [];
  for (let i = 0; i < t.length; i += 3) {
    let loop = [t[i], t[i + 1], t[i + 2]];
    for (const [nx, ny, nz, d] of planes) {
      const inside = (k) => d - nx * pos[3 * k] - ny * pos[3 * k + 1] - nz * pos[3 * k + 2];
      const next = [];
      loop.forEach((p, k) => {
        const q = loop[(k + 1) % loop.length];
        const [e, f] = [inside(p), inside(q)];
        if (e >= 0) next.push(p);
        if (e >= 0 !== f >= 0) next.push(between(p, q, e / (e - f)));
      });
      loop = next;
    }
    for (let k = 1; k + 1 < loop.length; k++) out.push(loop[0], loop[k], loop[k + 1]);
  }
  return out;
}
const turned = ([x, y, z, d], gap = 0) => [-x, -y, -z, -d - gap];
/** Closes a cut: between the two lines that `t` has on a plane, crosswise at every corner of them, with their paint. */
function lid(b, t, [nx, ny, nz, d], way) {
  const { pos, nor, uv } = b;
  const on = (k) => Math.abs(nx * pos[3 * k] + ny * pos[3 * k + 1] + nz * pos[3 * k + 2] - d) < 0.02;
  const edges = [];
  for (let i = 0; i < t.length; i += 3) for (const [m, n] of [[0, 1], [1, 2], [2, 0]]) if (on(t[i + m]) && on(t[i + n])) edges.push([t[i + m], t[i + n]]);
  if (!edges.length) return []; // (the plane misses this body)
  const ends = [...new Set(edges.flat())];
  const size = [0, 1, 2].map((c) => Math.max(...ends.map((k) => pos[3 * k + c])) - Math.min(...ends.map((k) => pos[3 * k + c])));
  const [along, over] = [0, 1, 2].sort((i, j) => size[j] - size[i]);
  const stops = ends.map((k) => pos[3 * k + along]).sort((i, j) => i - j).filter((v, i, all) => i === 0 || v - all[i - 1] > 0.5);
  const corner = ([p, q], v) => {
    const [u0, u1] = [pos[3 * p + along], pos[3 * q + along]];
    const f = Math.min(1, Math.max(0, (v - u0) / (u1 - u0)));
    for (const [list, n] of [[pos, 3], [uv ?? [], 2]]) if (list.length) for (let c = 0; c < n; c++) list.push(list[n * p + c] + (list[n * q + c] - list[n * p + c]) * f);
    nor.push(way * nx, way * ny, way * nz);
    return pos.length / 3 - 1;
  };
  const out = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const mid = (stops[i] + stops[i + 1]) / 2;
    const height = ([p, q]) => pos[3 * p + over] + ((pos[3 * q + over] - pos[3 * p + over]) * (mid - pos[3 * p + along])) / (pos[3 * q + along] - pos[3 * p + along]);
    const here = edges.filter(([p, q]) => pos[3 * p + along] < mid !== pos[3 * q + along] < mid).sort((e, f) => height(e) - height(f));
    if (here.length < 2) continue;
    const [low, high] = [here[0], here[here.length - 1]];
    const [k0, k1, k2, k3] = [corner(low, stops[i]), corner(low, stops[i + 1]), corner(high, stops[i + 1]), corner(high, stops[i])];
    out.push(k0, k1, k2, k0, k2, k3);
  }
  return out;
}
/** A new body of the given triangles. */
const body = (b, part, t) => ({ ...b, part, t, tris: t.length / 3 });

/** Gives a sheet a back side, `dy` higher, and edges between the two. */
function slab(b, dy) {
  const { pos, nor, uv } = Object.assign(b, { pos: Array.from(b.pos), nor: Array.from(b.nor), uv: Array.from(b.uv) });
  const copy = (k, d, n) => {
    pos.push(pos[3 * k], pos[3 * k + 1] + d, pos[3 * k + 2]);
    nor.push(...n);
    uv.push(uv[2 * k], uv[2 * k + 1]);
    return pos.length / 3 - 1;
  };
  const key = (k) => [0, 1, 2].map((i) => Math.round(10 * pos[3 * k + i])).join();
  const rim = new Map();
  for (let i = 0; i < b.t.length; i += 3) for (const [m, n] of [[0, 1], [1, 2], [2, 0]]) {
    const [p, q] = [b.t[i + m], b.t[i + n]];
    if (key(p) === key(q)) continue;
    const k = [key(p), key(q)].sort().join('|');
    rim.set(k, rim.has(k) ? null : [p, q]);
  }
  const back = new Map([...new Set(b.t)].map((k) => [k, copy(k, dy, [0, 1, 2].map((i) => -nor[3 * k + i]))]));
  const out = [];
  for (let i = 0; i < b.t.length; i += 3) out.push(back.get(b.t[i]), back.get(b.t[i + 2]), back.get(b.t[i + 1]));
  for (const e of rim.values()) if (e) {
    const [p, q] = e;
    const n = [(pos[3 * q + 2] - pos[3 * p + 2]) * Math.sign(dy), 0, -(pos[3 * q] - pos[3 * p]) * Math.sign(dy)];
    const l = Math.hypot(...n) || 1;
    // (Outwards: away from the middle of the plate; the loops of the sheet run round it the same way.)
    const m = n.map((v) => v / l);
    const [a, d] = [copy(p, 0, m), copy(q, 0, m)];
    const [f, g] = [copy(p, dy, m), copy(q, dy, m)];
    out.push(a, f, g, a, g, d);
  }
  b.t = [...b.t, ...out];
  b.tris = b.t.length / 3;
  return b;
}

// ------------------------------------------------------------------------------------ Control surfaces cut to move
/**
 * Hinges of the aileron and the rudder (right side): inner end, outer end, and the radius of the nose there. The strip of
 * skin in front of the hinge goes to the wing or the fin, where it covers the round nose that
 * src/mechanisms/fighter-jet/surfaces.ts builds; a test compares the numbers.
 */
const HINGES = {
  aileron: { a: [946.6, 1976.3, 3480], b: [606.8, 1893.2, 4730], to: 'wing' },
  rudder: { a: [-1236.8, 2480, 1679.2], b: [-1536.6, 3715, 1799.8], to: 'fin' },
};
/** Is it the body whose rear end is at x and whose outer end is at z? */
const at = (b, x, z) => Math.abs(b.lo[0] - x) < 4 && Math.abs(b.hi[2] - z) < 4;
/** The fins lean outwards, so the rudder's lower edge dips when it turns: cut higher towards its rear end. */
const RUDDER_END = [-0.035, -1, 0, -2470 + 0.035 * 1236];
const right = bodies.filter((b) => b.lo[2] + b.hi[2] > 0);
for (const [part, { a, b, to }] of Object.entries(HINGES)) {
  const h = b.map((v, i) => v - a[i]);
  const l2 = h[0] ** 2 + h[1] ** 2 + h[2] ** 2;
  const n = [1 - (h[0] * h[0]) / l2, (-h[0] * h[1]) / l2, (-h[0] * h[2]) / l2];
  const l = Math.hypot(...n);
  const plane = [...n.map((v) => v / l), 0];
  plane[3] = plane[0] * a[0] + plane[1] * a[1] + plane[2] * a[2];
  /** The rear piece of a body cut at the hinge: 3 mm behind it, and 4 mm thinner there, to go under the strip as it turns. */
  const behind = (c) => {
    const t = clip(c, [[...plane.slice(0, 3), plane[3] - 3]]);
    for (const k of new Set(t)) {
      const q = [0, 1, 2].map((i) => c.pos[3 * k + i] - a[i]);
      const far = -(q[0] * plane[0] + q[1] * plane[1] + q[2] * plane[2]) - 3;
      if (far > 45) continue;
      const u = (q[0] * h[0] + q[1] * h[1] + q[2] * h[2]) / l2;
      const v = q.map((x, i) => x - u * h[i]);
      const across = v.map((x, i) => x + (far + 3) * plane[i]);
      const f = (4 * (1 - far / 45)) / (Math.hypot(...across) || 1);
      for (const i of [0, 1, 2]) c.pos[3 * k + i] -= f * across[i];
    }
    return t;
  };
  // The bracket in the middle of the aileron is shared out in the same way.
  if (part === 'aileron')
    for (const c of right.filter((x) => x.part === 'wing' && at(x, 726, 4137))) {
      bodies.push(body(c, 'aileron', behind(c)));
      c.t = clip(c, [turned(plane, 1)]);
    }
  for (const c of right.filter((x) => x.part === part && x.tris > 200)) {
    // The seam is 4 mm wide; the front face lies against the wing's own rear face and is left out.
    const strip = clip(c, [turned(plane, 1)]);
    if (part === 'rudder') {
      c.t = clip(c, [RUDDER_END]);
      c.t.push(...lid(c, c.t, RUDDER_END, 1));
      // Room round the corner of the fin that stands in the rudder's front edge.
      const [x, y0, y1] = [[1, 0, 0, -1398], [0, 1, 0, 2640], [0, -1, 0, -2742]];
      const upper = clip(c, [turned(x), y1]);
      c.t = [...clip(c, [x]), ...clip(c, [turned(x), y0]), ...upper, ...lid(c, clip(c, [turned(x), turned(y0), turned(y1)]), turned(x), -1), ...lid(c, upper, y1, 1)];
    } else {
      c.t = clip(c, [[0, 0, 1, 4725]]);
      c.t.push(...lid(c, c.t, [0, 0, 1, 4725], 1));
    }
    const keep = [];
    for (let i = 0; i < strip.length; i += 3) if (![0, 1, 2].every((k) => c.nor.slice(3 * strip[i + k], 3 * strip[i + k] + 3).reduce((s, v, m) => s + v * plane[m], 0) > 0.8)) keep.push(strip[i], strip[i + 1], strip[i + 2]);
    // (The rudder's notch: the strip ends short of it.)
    if (part === 'rudder') bodies.push(body(c, to, [...clip(c, [[0, 1, 0, 2630]], keep), ...clip(c, [[0, -1, 0, -2740]], keep)]));
    else bodies.push(body(c, to, keep));
    c.t = behind(c);
  }
}
/** The slat moves square to the leading edge: its outer end is cut that way, and the wedge stays on the wing. */
const SLAT_END = [-0.6736, 0, 0.7391, -0.6736 * 2036 + 0.7391 * 4740];
for (const c of right.filter((x) => x.part === 'slat' && x.tris > 200)) {
  const [inner, outer] = [[...SLAT_END.slice(0, 3), SLAT_END[3] - 3], turned(SLAT_END)];
  const [t, wedge] = [clip(c, [inner]), clip(c, [outer])];
  bodies.push(body(c, 'wing', [...wedge, ...lid(c, wedge, SLAT_END, -1)]));
  c.t = [...t, ...lid(c, t, inner, 1)];
}
/**
 * The stabiliser turns about a shaft square to the middle plane (surfaces.ts). Its root stands in the side of the body in
 * places: cut back along that side. The bulge under the shaft is shared out: the inner half stays on the body.
 */
const ROOT = [-0.075, 0, 1, 1722 + 0.075 * 763];
const [REAR, FRONT] = [[1, 0, 0, -600], [0, 0, 1, 1734]];
for (const c of right.filter((x) => x.part === 'stab' && x.tris > 1000)) {
  const [rear, front] = [clip(c, [REAR, turned(ROOT)]), clip(c, [turned(REAR), turned(FRONT)])];
  c.t = [...rear, ...front, ...lid(c, rear, turned(ROOT), 1), ...lid(c, front, turned(FRONT), 1)];
}
const BULGE = [0, 0, 1, 1684];
for (const c of right.filter((x) => x.part === 'fuselage' && x.tris > 200 && x.lo[0] > -870 && x.hi[0] < -660 && x.lo[2] > 1600)) {
  const outer = clip(c, [turned(BULGE, 6)]);
  bodies.push(body(c, 'stab', [...outer, ...lid(c, outer, turned(BULGE, 6), 1)]));
  const inner = clip(c, [BULGE]);
  c.t = [...inner, ...lid(c, inner, BULGE, 1)];
}
/**
 * The flap stood in the side of the body at its inner end, and the bracket round its outer end in the wing and the aileron:
 * both cut back. Of the block in its front edge the front half stays in the wing.
 */
const BLOCK = [1, 0, 0.278, 1930];
for (const c of right.filter((b) => b.part === 'wing' && at(b, 1198, 2476))) {
  const front = clip(c, [turned(BLOCK, 5)]);
  bodies.push(body(c, 'wing', [...front, ...lid(c, front, turned(BLOCK, 5), 1)]));
}
for (const [part, x, z, planes] of [['flap', 432, 3469, [[0.02, 0, -1, -1729 + 0.02 * 735]]], ['wing', 701, 3487, [[0, 0, 1, 3470], [1, 0, 0.2715, 1916]]], ['wing', 1198, 2476, [BLOCK]]])
  for (const c of right.filter((b) => b.part === part && at(b, x, z))) {
    c.part = 'flap';
    for (const plane of planes) {
      c.t = clip(c, [plane]);
      c.t.push(...lid(c, c.t, plane, 1));
    }
  }
// ------------------------------------------------------------------------------------------------ The landing gear
/**
 * The nose tyres are 194 mm wide in the source, too wide for the bay: narrowed about their inner faces to the 140 mm of
 * the published size (570 × 140), and set evenly on both sides of the middle plane; the hub caps are flattened.
 */
for (const b of bodies.filter((c) => c.part === 'noseWheels')) {
  const s = b.lo[2] + b.hi[2] > 29 ? 1 : -1;
  const to = (z) => {
    let u = (z - 14.5) * s;
    if (u > 80.5) u = 80.5 + (u - 80.5) * 0.722;
    if (u > 232) u = 232 + (u - 232) * 0.35;
    // (Nearer the leg, too: folded they lie between the doors.)
    return (u - 12) * s;
  };
  for (const i of new Set(b.t)) b.pos[3 * i + 2] = to(b.pos[3 * i + 2]);
  [b.lo[2], b.hi[2]] = [to(b.lo[2]), to(b.hi[2])];
}
/** The doors of the nose gear overlapped when closed: cut where they meet at the middle plane, 1.5 mm from it (NOSE_DOOR in gear.ts). */
const NOSE_DOOR = { y: 1888, z: 262, deg: 72 };
for (const c of right.filter((b) => b.part === 'noseDoor')) {
  const [sn, cs] = [Math.sin((NOSE_DOOR.deg * Math.PI) / 180), Math.cos((NOSE_DOOR.deg * Math.PI) / 180)];
  for (const plane of [[0, -sn, -cs, NOSE_DOOR.z - 1.5 - NOSE_DOOR.y * sn - NOSE_DOOR.z * cs], [-1, 0, 0, -4537], [1, 0, 0, 6546]]) {
    c.t = clip(c, [plane]);
    c.t.push(...lid(c, c.t, plane, 1));
  }
}
/**
 * The big door reached into the skin round its opening when closed: its inner edge behind the step and the edge of the
 * step itself are pressed in until they lie beside the rim of the air duct (the hinge is DOORS.frontDoor in gear.ts).
 */
const BIG_DOOR = { p: [3663, 1541, 1196], d: [850, -1, -41], deg: -150 };
for (const c of right.filter((b) => b.part === 'frontDoor')) {
  const long = Math.hypot(...BIG_DOOR.d);
  const k = BIG_DOOR.d.map((v) => v / long);
  const turn = (p, deg) => {
    const [s, o] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
    const r = p.map((v, i) => v - BIG_DOOR.p[i]);
    const along = (1 - o) * (k[0] * r[0] + k[1] * r[1] + k[2] * r[2]);
    const cross = [k[1] * r[2] - k[2] * r[1], k[2] * r[0] - k[0] * r[2], k[0] * r[1] - k[1] * r[0]];
    return r.map((v, i) => BIG_DOOR.p[i] + v * o + cross[i] * s + k[i] * along);
  };
  for (const i of new Set(c.t)) {
    const q = turn([0, 1, 2].map((n) => c.pos[3 * i + n]), BIG_DOOR.deg);
    const rim = 1295 - 0.0737 * (q[0] - 3310);
    if (q[0] < 3668 && q[1] < 1778 && q[2] < 1262) q[0] = 3668;
    else if (q[0] < 3660 && q[2] < rim) [q[1], q[2]] = [q[1] + 0.55 * (rim - q[2]), rim];
    else continue;
    turn(q, -BIG_DOOR.deg).forEach((v, n) => (c.pos[3 * i + n] = v));
  }
}
/** The strip under the main gear's jack is made narrower on the inner side: closed it stood in the cowling of the air duct;
 * and shorter at its front end, where it reached over the next door. */
const STRIP = [[-0.0418, 0, -1, -1473 - 0.0418 * 1491], [0.9328, -0.3605, 0, 1683.7]];
for (const c of right.filter((b) => b.part === 'jackDoor')) for (const plane of STRIP) {
  c.t = clip(c, [plane]);
  c.t.push(...lid(c, c.t, plane, 1));
}
/**
 * The air brakes: four plates cut out of the tail between the engines, beside the box of the parachute (BRAKE in brakes.ts;
 * a test compares the numbers). The skin is a single sheet, so the plates get a back side and edges.
 */
const BRAKE = { x0: -1200, x1: -700, z0: 122, z1: 345, thick: 8 };
const SEAM = 2;
/** Cuts a rectangle (x0…x1 along the jet, z0…z1 out from its middle on side s) out of a sheet, with a narrow gap round it: gives the triangles inside. */
function cutOut(c, { x0, x1, z0, z1 }, s, above = -Infinity) {
  const inner = [0, 0, -s];
  const touched = [];
  const rest = [];
  for (let i = 0; i < c.t.length; i += 3) {
    const t = [c.t[i], c.t[i + 1], c.t[i + 2]];
    const [xs, ys, zs] = [t.map((k) => c.pos[3 * k]), t.map((k) => c.pos[3 * k + 1]), t.map((k) => s * c.pos[3 * k + 2])];
    (Math.max(...xs) > x0 - SEAM && Math.min(...xs) < x1 + SEAM && Math.max(...zs) > z0 - SEAM && Math.min(...zs) < z1 + SEAM && Math.min(...ys) > above ? touched : rest).push(...t);
  }
  if (!touched.length) return [];
  const plate = clip(c, [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 0, s, z1], [...inner, -z0]], touched);
  const long = [[1, 0, 0, x1 + SEAM], [-1, 0, 0, SEAM - x0]];
  c.t = [...rest, ...clip(c, [[-1, 0, 0, -x1 - SEAM]], touched), ...clip(c, [[1, 0, 0, x0 - SEAM]], touched), ...clip(c, [...long, [...inner, -z1 - SEAM]], touched), ...clip(c, [...long, [0, 0, s, z0 - SEAM]], touched)];
  c.tris = c.t.length / 3;
  return plate;
}
for (const c of bodies.filter((b) => b.part === 'fuselage' && b.lo[0] < BRAKE.x0 && b.hi[0] > BRAKE.x1))
  for (const [s, w] of [[1, 'R'], [-1, 'L']]) {
    const plate = cutOut(c, BRAKE, s);
    for (const [name, way] of [['brakeTop', 1], ['brakeLow', -1]]) {
      const t = [];
      for (let i = 0; i < plate.length; i += 3) {
        const k = plate.slice(i, i + 3);
        const mid = k.reduce((sum, v) => sum + c.pos[3 * v + 1] - 2005 - 0.056 * (c.pos[3 * v] + 700), 0);
        if (mid * way > 0) t.push(...k);
      }
      if (t.length) bodies.push(slab(body(c, name + w, t), -way * BRAKE.thick));
    }
  }
/**
 * The louvres over the air ducts, five on each side (LOUVRE in intake.ts; a test compares the numbers). The source has them
 * twice, shut and, right below, open: the lower sheets are left out, the upper ones become plates that move.
 */
const LOUVRE = { x: [5523, 5740, 5942, 6155, 6405, 6608], z0: 560, z1: 1000, thick: 4 };
for (const c of bodies.filter((b) => b.part === 'fuselage' && b.lo[0] < LOUVRE.x[0] && b.hi[0] > LOUVRE.x[5])) {
  const P = (k) => [c.pos[3 * k], c.pos[3 * k + 1], c.pos[3 * k + 2]];
  for (const [s, w] of [[1, 'R'], [-1, 'L']]) {
    const near = [];
    for (let i = 0; i < c.t.length; i += 3) {
      const q = [0, 1, 2].map((k) => P(c.t[i + k]));
      if (q.every(([x, y, z]) => x > 5480 && x < 6700 && y > 2200 && s * z > 500 && s * z < 1060)) near.push([i, q]);
    }
    if (!near.length) continue;
    /** Whether something of the skin lies over the middle of a triangle. */
    const covered = ([, q]) => {
      const [x, y, z] = [0, 1, 2].map((a) => (q[0][a] + q[1][a] + q[2][a]) / 3);
      return near.some(([, [a, b, d]]) => {
        const n = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2]);
        if (Math.abs(n) < 1) return false;
        const u = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / n;
        const v = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / n;
        return u >= 0 && v >= 0 && u + v <= 1 && u * a[1] + v * b[1] + (1 - u - v) * d[1] > y + 2;
      });
    };
    const drop = new Set(near.filter(covered).map(([i]) => i));
    c.t = c.t.filter((_, k) => !drop.has(k - (k % 3)));
    const { x, z0, z1, thick } = LOUVRE;
    const plate = cutOut(c, { x0: x[0], x1: x[5], z0, z1 }, s, 2200);
    for (let i = 0; i < 5; i++) bodies.push(slab(body(c, `louvre${i}${w}`, clip(c, [[-1, 0, 0, -x[i] - (i ? 2 : 0)], [1, 0, 0, x[i + 1] - (i < 4 ? 2 : 0)]], plate)), -thick));
  }
}
/** The door of the intake is a little wider than the duct behind it: made narrower, so that it can swing up. */
for (const c of bodies.filter((b) => b.part === 'intakeDoor' && b.tris > 50))
  for (const k of new Set(c.t)) {
    const z = c.pos[3 * k + 2];
    const s = Math.sign(z);
    const u = Math.min(1, Math.max(0, (6565 - c.pos[3 * k]) / 915));
    const [a, b] = [360 + 102 * u, 905 + 121 * u];
    const v = Math.min(1, Math.max(0, (s * z - a) / (b - a)));
    c.pos[3 * k + 2] += s * ((1 - v) * 10 - v * (14 + 20 * u));
  }
/** The slot in front of the nose gear's bay, through which the source's jack passed: closed. */
for (const c of bodies.filter((b) => b.part === 'fuselage' && b.tris > 5000 && b.lo[0] < 6600 && b.hi[0] > 7500)) {
  Object.assign(c, { pos: Array.from(c.pos), nor: Array.from(c.nor), uv: Array.from(c.uv) });
  const key = (i) => [0, 1, 2].map((k) => Math.round(c.pos[3 * i + k])).join();
  const count = new Map();
  for (let i = 0; i < c.t.length; i += 3) for (const [m, n] of [[0, 1], [1, 2], [2, 0]]) {
    const [a, b] = [c.t[i + m], c.t[i + n]];
    const k = [key(a), key(b)].sort().join('|');
    count.set(k, count.has(k) ? null : [a, b]);
  }
  const P = (i) => [c.pos[3 * i], c.pos[3 * i + 1], c.pos[3 * i + 2]];
  const rim = [...count.values()].filter((e) => e && e.every((i) => { const [x, y, z] = P(i); return x > 6545 && x < 7546 && y < 1800 && z > -6 && z < 94; }));
  if (!rim.length) continue;
  const edge = (keep) => rim.filter(([a, b]) => keep((P(a)[2] + P(b)[2]) / 2) && Math.abs(P(a)[0] - P(b)[0]) > 2).map(([a, b]) => (P(a)[0] < P(b)[0] ? [a, b] : [b, a])).sort((e, f) => P(e[0])[0] - P(f[0])[0]);
  const [low, high] = [edge((z) => z < 40), edge((z) => z > 50)];
  const stops = [...new Set([...low, ...high].flat().map((i) => Math.round(P(i)[0])))].sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1] > 3);
  const on = (list, x) => {
    const [a, b] = list.find(([p, q]) => P(p)[0] <= x + 1e-3 && P(q)[0] >= x - 1e-3) ?? (x < P(list[0][0])[0] ? list[0] : list[list.length - 1]);
    const f = Math.min(1, Math.max(0, (x - P(a)[0]) / (P(b)[0] - P(a)[0])));
    for (const [l, n] of [[c.pos, 3], [c.nor, 3], [c.uv, 2]]) for (let k = 0; k < n; k++) l.push(l[n * a + k] + (l[n * b + k] - l[n * a + k]) * f);
    return c.pos.length / 3 - 1;
  };
  for (let i = 0; i + 1 < stops.length; i++) {
    const [a, b, d, e] = [on(low, stops[i]), on(low, stops[i + 1]), on(high, stops[i + 1]), on(high, stops[i])];
    // (The two edges lie on different pictures of the texture: the paint of the left one goes across.)
    for (const k of [0, 1]) [c.uv[2 * d + k], c.uv[2 * e + k]] = [c.uv[2 * b + k], c.uv[2 * a + k]];
    c.t.push(a, b, d, a, d, e);
  }
}

// The stick turns on its own.
for (const b of bodies) if (b.part === 'cockpit' && cabinPart(b) === 'stick') b.part = 'stick';

// ------------------------------------------------------------------------------------------------- Writing a file
/** One mesh per part and material of the bodies, simplified, with their textures. */
async function write(out, bodies, { tolerance, screw, sizes }) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene();
  const materials = new Map();
  const materialOf = (m) => {
    if (!materials.has(m)) materials.set(m, doc.createMaterial(m.getName()).setBaseColorFactor(m.getBaseColorFactor()).setAlphaMode(m.getAlphaMode()).setRoughnessFactor(m.getRoughnessFactor()).setMetallicFactor(m.getMetallicFactor()).setDoubleSided(true));
    return materials.get(m);
  };
  const groups = new Map();
  for (const b of bodies) {
    if (!b.part || Math.hypot(...b.hi.map((v, a) => v - b.lo[a])) < (screw[b.part] ?? 0)) continue;
    if (PAIRED.has(b.part) && b.lo[2] + b.hi[2] < 0) continue; // the left one is the mirror image
    const k = `${b.part}|${b.material.getName()}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(b);
  }
  const nodes = new Map();
  const report = {};
  function add(part, material, pos, nor, uv, index) {
    if (!nodes.has(part)) {
      const node = doc.createNode(part).setMesh(doc.createMesh(part));
      nodes.set(part, node);
      scene.addChild(node);
    }
    const p = doc.createPrimitive().setMaterial(materialOf(material));
    const accessor = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buffer);
    p.setAttribute('POSITION', accessor('VEC3', pos)).setAttribute('NORMAL', accessor('VEC3', nor)).setIndices(accessor('SCALAR', index));
    if (material.getBaseColorTexture()) p.setAttribute('TEXCOORD_0', accessor('VEC2', uv));
    nodes.get(part).getMesh().addPrimitive(p);
    report[part] = (report[part] ?? 0) + index.length / 3;
  }
  for (const [k, list] of groups) {
    const part = k.split('|')[0];
    const pos = [];
    const nor = [];
    const uv = [];
    const index = [];
    const seen = new Map();
    for (const b of list)
      for (const i of b.t) {
        const v = [b.pos[3 * i], b.pos[3 * i + 1], b.pos[3 * i + 2], b.nor[3 * i], b.nor[3 * i + 1], b.nor[3 * i + 2], b.uv?.[2 * i] ?? 0, b.uv?.[2 * i + 1] ?? 0];
        const id = v.map((x, a) => Math.round(x * (a < 3 ? 100 : a < 6 ? 500 : 20000))).join();
        let j = seen.get(id);
        if (j === undefined) {
          seen.set(id, (j = pos.length / 3));
          pos.push(v[0], v[1], v[2]);
          nor.push(v[3], v[4], v[5]);
          uv.push(v[6], v[7]);
        }
        index.push(j);
      }
    const P = new Float32Array(pos);
    const w = SHADING[part] ?? 0.5;
    const [short] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index), P, 3, new Float32Array(nor), 3, [w, w, w], null, 0, tolerance[part] ?? 6, ['ErrorAbsolute', 'Prune']);
    if (!short.length) continue;
    // Only the corners still used.
    const to = new Map();
    const I = short.map((i) => to.get(i) ?? (to.set(i, to.size), to.size - 1));
    const pick = (a, n) => {
      const r = new Float32Array(to.size * n);
      for (const [from, t] of to) for (let c = 0; c < n; c++) r[n * t + c] = a[n * from + c];
      return r;
    };
    const [p2, n2, u2] = [pick(pos, 3), pick(nor, 3), pick(uv, 2)];
    const { material } = list[0];
    if (!PAIRED.has(part)) add(part, material, p2, n2, u2, I);
    else {
      add(`${part}R`, material, p2, n2, u2, I);
      const flip = (a) => a.map((v, i) => (i % 3 === 2 ? -v : v));
      const J = I.slice();
      for (let i = 0; i < J.length; i += 3) [J[i + 1], J[i + 2]] = [I[i + 2], I[i + 1]];
      add(`${part}L`, material, flip(p2), flip(n2), u2.slice(), J);
    }
  }

  await Promise.all(
    [...materials].map(async ([from, to]) => {
      const name = from.getName();
      const size = sizes[name] ?? 512;
      const picture = async (tex, edit) => {
        let img = sharp(Buffer.from(tex.getImage()), { limitInputPixels: false }).removeAlpha().resize(size, size, { fit: 'inside' });
        if (edit) {
          const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
          img = sharp(Buffer.from(edit(data, info.width, info.height)), { raw: { width: info.width, height: info.height, channels: 3 } });
        }
        return img.webp({ quality: 84 }).toBuffer();
      };
      const texture = async (kind, tex, edit) => doc.createTexture(`${name}-${kind}`).setMimeType('image/webp').setImage(await picture(tex, edit));
      if (from.getBaseColorTexture())
        to.setBaseColorTexture(
          await texture('colour', from.getBaseColorTexture(), !SKIN.includes(name) ? null : (px, w, h) => Uint8Array.from(paintOut(px, w, h), (v, i) => Math.round(255 * srgb(Math.min(1, linear(v / 255) / linear(TONE[i % 3] / 255)))))),
        );
      if (RELIEF.has(name) && from.getNormalTexture()) to.setNormalTexture(await texture('relief', from.getNormalTexture()));
    }),
  );
  doc.createExtension(EXTTextureWebP).setRequired(true);

  await doc.transform(prune(), weld(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(out, doc);
  console.table(report);
  console.log(`${Object.values(report).reduce((a, b) => a + b, 0)} triangles, ${nodes.size} parts, ${(statSync(out).size / 1e6).toFixed(2)} MB`);
}

await write(out, bodies, { tolerance: TOLERANCE, screw: SCREW, sizes: SIZE });

// The cockpit alone (src/mechanisms/jet-cockpit): the same bodies, nearly as fine as in the source, in more parts.
for (const b of bodies) b.part = cabinPart(b);
for (const b of bodies) {
  // The tub's shelves reach out to the skin of the wing roots, which is cut away here.
  if (b.part === 'tub') b.t = b.t.filter((_, i) => [0, 1, 2].every((k) => Math.abs(b.pos[3 * b.t[i - (i % 3) + k] + 2]) < 590));
  if (b.part === 'skin' || b.part === 'tub') b.t = clip(b, [[-1, 0, 0, -SECTION[0]], [1, 0, 0, SECTION[1]], [0, 0, -1, SECTION[2]], [0, 0, 1, SECTION[2]]]);
}
await write(cabin, bodies, { tolerance: FINE, screw: {}, sizes: { Cabin: 2048, Seat: 1024, 'ASP-17ML': 1024, Fuselage: 1024 } });
