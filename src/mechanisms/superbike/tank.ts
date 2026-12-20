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
 * round CAP; the top of the tank round it lies 996.5–1003 mm high out to 62 mm (measured). The flange covers
 * it to R_OUT, its foot sunk under the paint all round and its top just above the highest of it.
 */
const CAP = { x: 866, z: 0 };
const R_OUT = 60;
const FOOT = 990;
const TOP = 1004.5;
const R_LID = 40;

export function fuelCap(k: MaterialKit): THREE.Group {
  const at = (r: number, a: number, y: number): THREE.Vector3 => new THREE.Vector3(CAP.x + r * Math.cos(a), y, CAP.z + r * Math.sin(a));
  // The flange: a ring with a chamfered top edge, its bore stepped for the lid's seal.
  const flange = yLathe(
    [
      [R_LID + 1, FOOT],
      [R_OUT, FOOT],
      [R_OUT, TOP - 2],
      [R_OUT - 1.5, TOP - 0.4],
      [R_OUT - 3, TOP],
      [R_LID + 4, TOP],
      [R_LID + 2.5, TOP - 1],
      [R_LID + 1, TOP - 1],
      [R_LID + 1, FOOT],
    ],
    64,
  ).translate(CAP.x, 0, CAP.z);
  // Eight screws on the flange's middle, the first two either side of the hinge.
  const screws = Array.from({ length: 8 }, (_, i) => place(socketCap(5), at(50.5, ((i + 0.5) * Math.PI) / 4, TOP), new THREE.Vector3(0, 1, 0)));
  // The lid: a shallow dome, flush with the flange round its edge.
  const lid = yLathe(
    [
      [0, TOP - 7],
      [R_LID, TOP - 7],
      [R_LID, TOP - 0.2],
      [R_LID - 2, TOP + 0.8],
      [R_LID - 10, TOP + 1.6],
      [0, TOP + 2],
    ],
    64,
  ).translate(CAP.x, 0, CAP.z);
  // The hinge at the lid's front: a knuckle on the flange each side and the lid's own between them, on a pin.
  const knuckle = (z0: number, z1: number, r: number): THREE.BufferGeometry =>
    new THREE.CylinderGeometry(r, r, z1 - z0, 20).rotateX(Math.PI / 2).translate(CAP.x + R_LID + 0.5, TOP + 0.6, CAP.z + (z0 + z1) / 2);
  const hinge = [knuckle(-14, -6.5, 3.2), knuckle(6.5, 14, 3.2)];
  const lidKnuckle = [knuckle(-6, 6, 3.2), new THREE.BoxGeometry(8, 2.4, 12).translate(CAP.x + R_LID - 3, TOP + 0.6, CAP.z)];
  const pin = knuckle(-15, 15, 1.4);
  // The lock at the back: a barrel in the lid with a key slot, and the tab that lifts the lid beside it.
  const lockAt = at(R_LID - 18, Math.PI, 0);
  const lock = yLathe([[0, TOP], [6.5, TOP], [6.5, TOP + 1.6], [6, TOP + 2.4], [0, TOP + 2.4]], 32).translate(lockAt.x, 0, lockAt.z);
  const slot = new THREE.BoxGeometry(1.6, 0.8, 7).translate(lockAt.x, TOP + 2.4, lockAt.z);
  const tab = new THREE.BoxGeometry(9, 2, 16).translate(CAP.x - R_LID + 2.5, TOP + 1.2, CAP.z);
  const mesh = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list).scale(S, S, S), mat);
    m.name = name;
    return m;
  };
  const g = new THREE.Group();
  g.name = 'fuel-cap';
  g.add(
    mesh('fuel-cap:flange', [flange, ...hinge], aluminium(k)),
    mesh('fuel-cap:lid', [lid, ...lidKnuckle, tab], anodised(k, '#17181b')),
    mesh('fuel-cap:steel', [...screws, pin, slot], k.darkSteel()),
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
 * short of the stem's parts (down to 853 mm past x 1100) and its sides of the fork legs' sweep. Out at the
 * sides it starts only at x 1084: further back the side panels' top flanges come in under the tank (to
 * z ±83). On the left a notch in its front edge lets the steering damper's bracket stand up from the frame
 * (x 1094–1105, z −74…−65). A skirt runs down its front and sides, and two button screws hold it at the
 * front corners.
 */
const HEAD_COVER = { back: 1035, sideBack: 1084, narrow: 78, front: 1108, notch: 1096, half: 104, low: 878, rise: 27, t: 2.5, skirt: 18 };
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
  const r = 14;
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
