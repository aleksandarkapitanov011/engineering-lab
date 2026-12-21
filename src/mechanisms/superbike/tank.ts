/**
 * The fuel tank's filler: an aero-style racing cap in place of the model's cap (glb.ts leaves that out, with
 * its emblem). A turned aluminium flange is screwed down round the tank's opening with eight socket screws;
 * in it a black anodised lid swings up on a hinge at its front and is held shut by a key lock at its back.
 * Built in mm in the bike's frame and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { aluminium, anodised, carbon, rubber } from './look';
import { canvasTexture } from '../../three/decals';
import { S } from './params';
import { yLathe } from './clipOn';
import { buttonScrew, place, socketCap } from './fasteners';
import { mergeAll } from './rearBrake';

/**
 * The filler's axis (upright) and the heights of its flange. The tank's opening is about 52 mm in radius
 * round CAP; the top of the tank round it lies 996.5–1003 mm high out to 62 mm and dips to 990 by 70 mm
 * (measured). The flange covers it to R_OUT, its foot sunk under the paint, and a polished bezel runs from its
 * top edge down onto the paint all round (sampled on the tank), so no wall of it stands in shadow above the
 * paint.
 */
const CAP = { x: 866, z: 0 };
const R_OUT = 58;
const R_BEZEL = 70;
const FOOT = 990;
const TOP = 1004.5;
const R_LID = 40;
/** Screws round the flange: how many, on what radius. */
const SCREWS = { n: 10, r: 50.5 };

/**
 * An aero racing filler: a machined aluminium flange screwed down round the tank's opening with ten titanium
 * screws, its bezel faired down into the paint; in it a black anodised lid with a bright machined edge cut by
 * grip slots, swinging up on a hinge at its front. A red flip lever lies across the lid in a recess: lift it,
 * turn the key in its tail, and the lid opens. `tank` is the tank part (its paint is sampled).
 */
/**
 * Takes the livery out from under the cap's bezel (within `r` mm of its axis): the stickers are drawn with a
 * depth offset to win over the paint, which would let them show through the bezel's foot too. Triangles across
 * the edge are split (three times in four) and only the pieces outside are kept.
 */
function clearLiveryUnder(tank: THREE.Object3D, r: number): void {
  const out = (x: number, z: number): boolean => Math.hypot(x / S - CAP.x, z / S - CAP.z) >= r;
  tank.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !o.name.endsWith(':livery') || m.geometry.index) return;
    const src = m.geometry;
    const names = Object.keys(src.attributes);
    const kept: Record<string, number[]> = Object.fromEntries(names.map((n) => [n, []]));
    const vert = (i: number): Record<string, number[]> =>
      Object.fromEntries(names.map((n) => [n, Array.from({ length: src.attributes[n].itemSize }, (_, c) => src.attributes[n].getComponent(i, c))]));
    const mid = (a: Record<string, number[]>, b: Record<string, number[]>): Record<string, number[]> =>
      Object.fromEntries(names.map((n) => [n, a[n].map((v, c) => (v + b[n][c]) / 2)]));
    const keep = (t: Record<string, number[]>[], depth: number): void => {
      const xs = t.map((v) => out(v.position[0], v.position[2]));
      if (xs.every((x) => x)) {
        for (const v of t) for (const n of names) kept[n].push(...v[n]);
        return;
      }
      if (depth === 0) {
        const c = t.reduce((sx, v) => [sx[0] + v.position[0] / 3, sx[1] + v.position[2] / 3], [0, 0]);
        if (out(c[0], c[1])) for (const v of t) for (const n of names) kept[n].push(...v[n]);
        return;
      }
      if (xs.every((x) => !x)) return; // wholly under the bezel (a disc holds any triangle of its points)
      const [a, b, c] = t;
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      for (const q of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) keep(q, depth - 1);
    };
    for (let i = 0; i < src.attributes.position.count; i += 3) keep([vert(i), vert(i + 1), vert(i + 2)], 3);
    const g = new THREE.BufferGeometry();
    for (const n of names) g.setAttribute(n, new THREE.Float32BufferAttribute(kept[n], src.attributes[n].itemSize));
    m.geometry = g;
    src.dispose();
  });
}

export function fuelCap(k: MaterialKit, tank: THREE.Object3D): THREE.Group {
  clearLiveryUnder(tank, R_BEZEL - 0.5);
  const at = (r: number, a: number, y: number): THREE.Vector3 => new THREE.Vector3(CAP.x + r * Math.cos(a), y, CAP.z + r * Math.sin(a));
  // The paint's height round the cap (mm, the livery's where it lies on top), sampled straight down.
  const targets: THREE.Mesh[] = [];
  tank.updateMatrixWorld(true);
  tank.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !/grip|fuel|head/.test(o.name)) targets.push(o as THREE.Mesh); // the livery too: it lies on the paint
  });
  const toLocal = new THREE.Matrix4().copy(tank.matrixWorld).invert();
  const ray = new THREE.Raycaster();
  const paint = (r: number, a: number): number => {
    const from = at(r, a, 1060).multiplyScalar(S).applyMatrix4(tank.matrixWorld);
    ray.set(from, new THREE.Vector3(0, -1, 0).transformDirection(tank.matrixWorld));
    const h = ray.intersectObjects(targets, false)[0];
    return h ? h.point.clone().applyMatrix4(toLocal).divideScalar(S).y : TOP - 8;
  };
  // The bezel: from the flange's top edge (r R_OUT, TOP − 1.5) in a fillet down onto the paint at R_BEZEL,
  // kept 0.5 mm over the paint everywhere between, and on 1 mm under it at its foot.
  const NA = 96;
  const RADII = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 2;
    const yEnd = paint(R_BEZEL, a);
    const ring = RADII.map((t) => {
      const r = R_OUT + (R_BEZEL - R_OUT) * t;
      const fillet = yEnd + (TOP - 1.5 - yEnd) * (1 - t) ** 2;
      const y = t === 1 ? yEnd : Math.max(fillet, t === 0 ? 0 : paint(r, a) + 0.5);
      return at(r, a, y);
    });
    ring.push(at(R_BEZEL + 0.3, a, yEnd - 1));
    for (const p of ring) pos.push(p.x, p.y, p.z);
  }
  const M = RADII.length + 1;
  for (let i = 0; i < NA; i++)
    for (let j = 0; j + 1 < M; j++) {
      const p = i * M + j;
      const q = p + M;
      idx.push(p, q, p + 1, p + 1, q, q + 1); // facing up
    }
  const bezel = new THREE.BufferGeometry();
  bezel.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bezel.setIndex(idx);
  bezel.computeVertexNormals();
  // The flange: its top face from the seal out to the chamfer at its edge, down into the tank inside.
  const flange = yLathe(
    [
      [R_LID + 1.5, FOOT],
      [R_OUT, FOOT],
      [R_OUT, TOP - 1.5],
      [R_OUT - 1.5, TOP],
      [R_LID + 4, TOP],
      [R_LID + 3, TOP - 1],
      [R_LID + 1.5, TOP - 1],
      [R_LID + 1.5, FOOT],
    ],
    96,
  ).translate(CAP.x, 0, CAP.z);
  // The lid's seal: a black ring in the gap between the lid and the flange.
  const seal = yLathe([[R_LID + 0.2, TOP - 1.2], [R_LID + 1.6, TOP - 1.2], [R_LID + 1.6, TOP - 0.6], [R_LID + 0.2, TOP - 0.6]], 64).translate(CAP.x, 0, CAP.z);
  const screws = Array.from({ length: SCREWS.n }, (_, i) => place(socketCap(5), at(SCREWS.r, ((i + 0.5) * Math.PI * 2) / SCREWS.n, TOP), new THREE.Vector3(0, 1, 0)));
  // The lid: a low dome inside a bright machined edge, the edge cut by grip slots.
  const dome = yLathe([[0, TOP - 7], [R_LID - 5, TOP - 7], [R_LID - 5, TOP + 1.2], [R_LID - 14, TOP + 2], [0, TOP + 2.2]], 64).translate(CAP.x, 0, CAP.z);
  const edge = yLathe([[R_LID - 5.5, TOP - 7], [R_LID, TOP - 7], [R_LID, TOP - 0.3], [R_LID - 1.5, TOP + 1], [R_LID - 5.5, TOP + 1.4]], 96).translate(CAP.x, 0, CAP.z);
  const slots = Array.from({ length: 16 }, (_, i) => {
    const a = ((i + 0.5) * Math.PI * 2) / 16;
    const c = at(R_LID - 2.6, a, TOP + 0.9);
    return new THREE.BoxGeometry(5.4, 1.4, 2.2).rotateY(-a).translate(c.x, c.y, c.z);
  });
  // The hinge at the lid's front: a knuckle on the flange each side and the lid's own between them, on a pin.
  const knuckle = (z0: number, z1: number, r: number): THREE.BufferGeometry =>
    new THREE.CylinderGeometry(r, r, z1 - z0, 20).rotateX(Math.PI / 2).translate(CAP.x + R_LID + 0.5, TOP + 0.6, CAP.z + (z0 + z1) / 2);
  const hinge = [knuckle(-14, -6.5, 3.2), knuckle(6.5, 14, 3.2)];
  const lidKnuckle = [knuckle(-6, 6, 3.2), new THREE.BoxGeometry(8, 2.4, 12).translate(CAP.x + R_LID - 3, TOP + 0.6, CAP.z)];
  const pin = knuckle(-15, 15, 1.4);
  // The flip lever: lying fore and aft across the lid in a dark recess, pivoting on a boss near the hinge,
  // its tail rounded to lift with a finger, the key barrel in it.
  const recess = new THREE.BoxGeometry(56, 0.6, 13).translate(CAP.x - 2, TOP + 2.05, CAP.z);
  const lever = new THREE.Shape();
  const L0 = -30;
  const L1 = 24;
  lever.moveTo(L0 + 5, -5);
  lever.lineTo(L1 - 5, -4);
  lever.quadraticCurveTo(L1, -4, L1, 0);
  lever.quadraticCurveTo(L1, 4, L1 - 5, 4);
  lever.lineTo(L0 + 5, 5);
  lever.quadraticCurveTo(L0, 5, L0, 0);
  lever.quadraticCurveTo(L0, -5, L0 + 5, -5);
  const bar = new THREE.ExtrudeGeometry(lever, { depth: 2.6, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.6, bevelOffset: -0.6, bevelSegments: 2, curveSegments: 10 })
    .rotateX(Math.PI / 2)
    .translate(CAP.x, TOP + 5, CAP.z);
  const boss = new THREE.CylinderGeometry(4.2, 4.2, 11, 20).rotateX(Math.PI / 2).translate(CAP.x + L1 - 3, TOP + 3.6, CAP.z);
  const lockAt = at(18, Math.PI, 0);
  const lock = yLathe([[0, TOP + 5], [3.4, TOP + 5], [3.4, TOP + 5.6], [3, TOP + 6], [0, TOP + 6]], 24).translate(lockAt.x, 0, lockAt.z);
  const slot = new THREE.BoxGeometry(0.8, 0.5, 4).translate(lockAt.x, TOP + 6, lockAt.z);
  const mesh = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list).scale(S, S, S), mat);
    m.name = name;
    return m;
  };
  const g = new THREE.Group();
  g.name = 'fuel-cap';
  g.add(
    mesh('fuel-cap:flange', [flange, bezel, edge, ...hinge], aluminium(k)),
    mesh('fuel-cap:lid', [dome, ...lidKnuckle, recess, ...slots, seal], anodised(k, '#141518')),
    mesh('fuel-cap:lever', [bar, boss], anodised(k, '#c4141a')),
    mesh('fuel-cap:screws', screws, anodised(k, '#8f949b')),
    mesh('fuel-cap:steel', [pin, slot], k.darkSteel()),
    mesh('fuel-cap:lock', [lock], k.chrome()),
  );
  return g;
}

/**
 * Knee grip pads: a sheet of textured rubber stuck on each side of the tank at its back, where the rider's
 * knees press in braking and in corners. Each is laid on the tank itself: rays across its outline find the
 * paint, the pad stands 2.4 mm proud of it (its foot 0.6 mm under it) and rounds off over its last 3 mm.
 * The outline keeps clear of the side fairing's back edge, in front and below. In tests (no DOM) the pads
 * have no texture.
 */
const PAD = { o: new THREE.Vector3(663, 891, 90), n: new THREE.Vector3(-0.45, 0.4, 0.8).normalize(), a: 52, b: 43, p: 3.4, t: 2.4, foot: 0.6 };

/** The pad's outline (mm, along the tank u and up v): a rounded box, its lower front corner cut back. */
function padOutline(th: number): [number, number] {
  const c = Math.cos(th);
  const s = Math.sin(th);
  let u = PAD.a * Math.sign(c) * Math.abs(c) ** (2 / PAD.p);
  const v = PAD.b * Math.sign(s) * Math.abs(s) ** (2 / PAD.p);
  if (u > 0 && v < 0) u *= 1 - 0.35 * (-v / PAD.b) ** 1.5;
  return [u, v];
}

function gripTexture(): THREE.Texture | null {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#202020';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d8d8d8';
    const step = 32;
    for (let row = 0; row * step * 0.866 < h + step; row++)
      for (let col = -1; col * step < w + step; col++) {
        const x = col * step + (row % 2 ? step / 2 : 0);
        const y = row * step * 0.866;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) ctx.lineTo(x + 11 * Math.cos((i * Math.PI) / 3 + Math.PI / 6), y + 11 * Math.sin((i * Math.PI) / 3 + Math.PI / 6));
        ctx.fill();
      }
  });
}

export function gripPads(k: MaterialKit, tank: THREE.Object3D): THREE.Group {
  const targets: THREE.Mesh[] = [];
  tank.updateMatrixWorld(true);
  tank.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !o.name.includes('livery')) targets.push(o as THREE.Mesh);
  });
  const toLocal = new THREE.Matrix4().copy(tank.matrixWorld).invert();
  const ray = new THREE.Raycaster();
  const NA = 96;
  const RINGS = [0, 0.25, 0.5, 0.7, 0.82, 0.9, 0.945, 0.97, 0.99, 1];
  const mat = (rubber(k) as THREE.Material).clone();
  const tex = gripTexture();
  if (tex && mat instanceof THREE.MeshStandardMaterial) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    mat.bumpMap = tex;
    mat.bumpScale = 1.2;
    mat.roughness = 0.95;
  }
  const g = new THREE.Group();
  g.name = 'grip-pads';
  for (const side of [1, -1]) {
    const n = PAD.n.clone().setZ(PAD.n.z * side);
    const o = PAD.o.clone().setZ(PAD.o.z * side);
    const U = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
    const V = new THREE.Vector3().crossVectors(n, U).normalize();
    if (V.y < 0) V.negate();
    // Each sample: the point on the paint and its outward normal there (mm, bike frame).
    const hit = (u: number, v: number): { p: THREE.Vector3; f: THREE.Vector3 } => {
      const from = o.clone().addScaledVector(U, u).addScaledVector(V, v).addScaledVector(n, 150);
      const world = from.clone().multiplyScalar(S).applyMatrix4(tank.matrixWorld);
      const dir = n.clone().negate().transformDirection(tank.matrixWorld);
      ray.set(world, dir);
      const h = ray.intersectObjects(targets, false)[0];
      if (!h) return { p: from.addScaledVector(n, -150), f: n.clone() };
      const p = h.point.clone().applyMatrix4(toLocal).divideScalar(S);
      const f = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(toLocal) : n.clone();
      if (f.dot(n) < 0) f.negate();
      return { p, f };
    };
    const lift = (s: number): number => (s <= 0.94 ? PAD.t : PAD.t * (0.3 + 0.7 * Math.sqrt(Math.max(0, 1 - ((s - 0.94) / 0.06) ** 2))));
    const top: number[] = [];
    const bottom: number[] = [];
    const uv: number[] = [];
    const ring: { p: THREE.Vector3; f: THREE.Vector3; u: number; v: number }[][] = RINGS.map((s) =>
      Array.from({ length: NA }, (_, j) => {
        const [u, v] = padOutline((j / NA) * Math.PI * 2);
        return { ...hit(u * s, v * s), u: u * s, v: v * s };
      }),
    );
    RINGS.forEach((s, i) =>
      ring[i].forEach(({ p, f, u, v }) => {
        top.push(...p.clone().addScaledVector(f, lift(s)).toArray());
        bottom.push(...p.clone().addScaledVector(f, -PAD.foot).toArray());
        uv.push((side * u) / 40, v / 40);
      }),
    );
    const R = RINGS.length;
    const pos = [...top, ...bottom];
    const uvs = [...uv, ...uv];
    const idx: number[] = [];
    const at = (i: number, j: number, b = 0): number => b * R * NA + i * NA + (j % NA);
    for (let i = 0; i < R - 1; i++)
      for (let j = 0; j < NA; j++) {
        const [a, bq, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        idx.push(a, bq, c, a, c, d);
        idx.push(a + R * NA, c + R * NA, bq + R * NA, a + R * NA, d + R * NA, c + R * NA);
      }
    // The edge: from the top's last ring down to the foot's.
    for (let j = 0; j < NA; j++) {
      const [a, bq, c, d] = [at(R - 1, j), at(R - 1, j, 1), at(R - 1, j + 1, 1), at(R - 1, j + 1)];
      idx.push(a, bq, c, a, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    // Winding: the top must face out, along n.
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    if (new THREE.Vector3(nrm.getX(0), nrm.getY(0), nrm.getZ(0)).dot(n) < 0) {
      for (let q = 0; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]];
      geo.setIndex(idx);
      geo.computeVertexNormals();
    }
    const m = new THREE.Mesh(geo.scale(S, S, S), mat);
    m.name = `grip-pad:${side > 0 ? 'right' : 'left'}`;
    g.add(m);
  }
  return g;
}

/**
 * The cover in front of the tank (bike frame, mm): a carbon panel over the frame between the tank's front and
 * the steering head, where the model left a deep slot either side of the head and open frame out to the
 * fairing. Its back tucks under the tank's front edge; its middle lies low, under the steering head's housing
 * (whose underside comes down to 888 mm at full lock), and its sides rise towards the tank; its front stops
 * short of the stem's parts (down to 853 mm past x 1100) and its sides of the fork legs' sweep. Its front
 * corners are rounded wide, on 26 mm: at full lock the top clamp's ears swing back over them (to x 1101 at the
 * cover's side), and they stay 2.5 mm clear. Out at the sides it starts only at x 1084: further back the side
 * panels' top flanges come in under the tank (to z ±83). On the left a notch in its front edge lets the steering damper's bracket stand up from the frame
 * (x 1094–1105, z −74…−65). A skirt runs down its front and sides, and two button screws hold it at the
 * front corners.
 */
const HEAD_COVER = { back: 1035, sideBack: 1084, narrow: 78, front: 1108, notch: 1096, half: 104, corner: 26, low: 878, rise: 27, t: 2.5, skirt: 18 };
/** The damper bracket's notch in the front edge (left): from z0 to z1, back to x. */
const BRACKET_NOTCH = { z0: -80, z1: -59, x: 1090 };

/** Where the cover's back edge lies at z: under the tank, further forwards out by the side panels. */
function coverBack(z: number): number {
  const { back, sideBack, narrow } = HEAD_COVER;
  return back + (sideBack - back) * THREE.MathUtils.smoothstep(Math.abs(z), narrow, narrow + 6);
}

/** The cover's top (mm) over (x, z). */
function coverTop(z: number): number {
  const { low, rise } = HEAD_COVER;
  const a = THREE.MathUtils.smoothstep(Math.abs(z), 42, 100);
  return low + rise * a;
}

/** Where the cover's front edge lies at z: back by the stem in the middle, rounded at the outer corners. */
function coverFront(z: number): number {
  const { front, notch, half } = HEAD_COVER;
  const a = Math.abs(z);
  const x = notch + (front - notch) * THREE.MathUtils.smoothstep(a, 28, 40);
  const r = HEAD_COVER.corner;
  const round = a > half - r ? x - r * (1 - Math.sqrt(Math.max(0, 1 - ((a - (half - r)) / r) ** 2))) : x;
  const { z0, z1, x: xn } = BRACKET_NOTCH;
  const inNotch = THREE.MathUtils.smoothstep(z, z0 - 3, z0 + 1) * (1 - THREE.MathUtils.smoothstep(z, z1 - 1, z1 + 3));
  return round + (Math.min(round, xn) - round) * inNotch;
}

export function headCover(k: MaterialKit): THREE.Group {
  const { half, t, skirt } = HEAD_COVER;
  const NZ = 104;
  const NX = 18;
  const pt = (i: number, j: number, down: number): THREE.Vector3 => {
    const z = -half + (2 * half * i) / NZ;
    const x = coverBack(z) + ((coverFront(z) - coverBack(z)) * j) / NX;
    return new THREE.Vector3(x, coverTop(z) - down, z);
  };
  // A sheet over the (i, j) grid, faced up or down.
  const sheet = (down: number, up: boolean): THREE.BufferGeometry => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NX; j++) pos.push(...pt(i, j, down).toArray());
    for (let i = 0; i < NZ; i++)
      for (let j = 0; j < NX; j++) {
        const a = i * (NX + 1) + j;
        const b = a + NX + 1;
        if (up) idx.push(a, a + 1, b, a + 1, b + 1, b);
        else idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g.toNonIndexed();
  };
  // The skirt: a wall t thick down the front and both sides, along the edge's outward normal.
  const edge: THREE.Vector3[] = [];
  for (let j = 0; j <= NX; j++) edge.push(pt(0, j, 0));
  for (let i = 1; i < NZ; i++) edge.push(pt(i, NX, 0));
  for (let j = NX; j >= 0; j--) edge.push(pt(NZ, j, 0));
  const walls: THREE.BufferGeometry[] = [];
  for (let n = 0; n + 1 < edge.length; n++) {
    const p = edge[n];
    const q = edge[n + 1];
    const d = new THREE.Vector3(q.x - p.x, 0, q.z - p.z).normalize();
    const out = new THREE.Vector3(d.z, 0, -d.x); // the edge runs round the panel anticlockwise seen from above
    const pi = p.clone().addScaledVector(out, -t);
    const qi = q.clone().addScaledVector(out, -t);
    const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3): number[] => [...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...e.toArray()];
    const dn = (v: THREE.Vector3, h: number): THREE.Vector3 => v.clone().setY(v.y - h);
    const pos = [
      ...quad(p, dn(p, skirt), dn(q, skirt), q), // outside
      ...quad(qi, dn(qi, skirt), dn(pi, skirt), pi), // inside
      ...quad(dn(p, skirt), dn(pi, skirt), dn(qi, skirt), dn(q, skirt)), // its lower edge
    ];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    walls.push(g);
  }
  const panel = new THREE.Mesh(mergeAll([sheet(0, true), sheet(t, false), ...walls]), carbon(k));
  panel.name = 'head-cover';
  // Two button screws at the front corners, upright on the panel.
  const screws: THREE.BufferGeometry[] = [];
  for (const e of [-1, 1]) {
    const z = e * 82;
    const x = coverFront(z) - 9;
    const n = new THREE.Vector3(0, 1, coverTop(z - 0.5) - coverTop(z + 0.5)).normalize(); // the top's slope across
    for (const g of buttonScrew(5, true)) screws.push(place(g, new THREE.Vector3(x, coverTop(z), z), n));
  }
  const bolts = new THREE.Mesh(mergeAll(screws), k.darkSteel());
  bolts.name = 'head-cover-screws';
  const g = new THREE.Group();
  g.name = 'head-cover';
  g.scale.setScalar(S);
  g.add(panel, bolts);
  return g;
}
