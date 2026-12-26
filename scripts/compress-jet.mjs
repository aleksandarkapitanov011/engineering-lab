/**
 * Makes the fighter jet's 3D file for the app: assets-src/fighter_jet.glb (274 MB, not in the repository) →
 * public/models/fighter-jet.glb (about 2.5 MB).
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

const [src, out] = process.argv.slice(2).length ? process.argv.slice(2) : ['assets-src/fighter_jet.glb', 'public/models/fighter-jet.glb'];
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
const PAIRED = new Set(['intake', 'wing', 'slat', 'flap', 'aileron', 'stab', 'fin', 'rudder', 'nozzle', 'mainLeg', 'wheel', 'bay', 'mainDoor']);
/** Largest shift of the surface (mm), by part; and what a turned normal counts for (mm). */
const TOLERANCE = {
  ...{ fuselage: 5, intake: 4, wing: 4, slat: 4, flap: 4, aileron: 4, stab: 4, fin: 4, rudder: 4, mainDoor: 5, noseDoors: 5 },
  ...{ nozzle: 5, canopy: 4, windscreen: 4, sensor: 3, cockpit: 3, seat: 3, sight: 3 },
  ...{ wheel: 3, noseWheels: 3, mainLeg: 8, noseLeg: 8, bay: 16, noseBay: 16, lights: 12 },
};
const SHADING = { fuselage: 2.2, intake: 2.2, wing: 2.2, slat: 1.5, stab: 2.5, fin: 2.5, rudder: 2.5, flap: 2, aileron: 2, canopy: 2, windscreen: 2, wheel: 1, noseWheels: 1 };

/** Screws and pins of the cockpit's instruments shorter than this (mm) are left out: nobody sees them. */
const SCREW = { cockpit: 10, sight: 16 };

const dist = (c, [x, y]) => Math.hypot((c.lo[0] + c.hi[0]) / 2 - x, (c.lo[1] + c.hi[1]) / 2 - y);

/** The part a body belongs to ("+" or "−" for its side comes later); null: left out; '?': the nearest part. */
function owner(group, material, c) {
  const x = (c.lo[0] + c.hi[0]) / 2;
  const y = (c.lo[1] + c.hi[1]) / 2;
  const z = Math.abs(c.lo[2] + c.hi[2]) / 2;
  switch (group) {
    case 'Fuselage':
      if (material === 'Air_intake') return 'intake';
      if (z > 900 && x > 1500 && x < 4600) return 'mainDoor';
      if (z > 200 && z < 400 && x > 5000 && y < 1900) return 'noseDoors';
      return 'fuselage';
    case 'Nozzle':
      return x > 3000 ? 'fan' : 'nozzle'; // (the fan is left out below)
    case 'Fasteners':
      return '?';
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
      if (x > 4400 && z > 1100) return 'lights';
      return z < 500 && x > 4600 ? 'noseBay' : 'bay';
    case 'Chassis':
      if (x > 5000) return dist(c, NOSE_AXLE) < 15 || (z > 95 && dist(c, NOSE_AXLE) < 200) ? 'noseWheels' : 'noseLeg';
      return dist(c, MAIN_AXLE) < 420 && z > 1520 ? 'wheel' : 'mainLeg';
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

// ------------------------------------------------------------------------------------- One mesh per part and material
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
  if (!b.part || Math.hypot(...b.hi.map((v, a) => v - b.lo[a])) < (SCREW[b.part] ?? 0)) continue;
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
  const [short] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(index), P, 3, new Float32Array(nor), 3, [w, w, w], null, 0, TOLERANCE[part] ?? 6, ['ErrorAbsolute', 'Prune']);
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

await Promise.all(
  [...materials].map(async ([from, to]) => {
    const name = from.getName();
    const size = SIZE[name] ?? 512;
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
