/**
 * Under-tail exhaust: in place of the stock silencer, the rear cylinders' headers run straight back to two
 * hexagonal silencers side by side under the tail, as on a race system – nothing along the side of the bike.
 * The two rear headers keep the model's sweep back from the rear heads; behind the engine they go on, side by
 * side, up in front of the rear tyre, the upper one to the left silencer and the lower one to the right, gold
 * up to a V-band clamp and titanium from there into each silencer's inlet cone. The riser from the front
 * cylinders' two-into-one collector joins the lower one from below. Each header feeds its own
 * silencer. The silencers rise towards the back, above the tyre (clear of it at full bump): a hexagonal
 * carbon sleeve between two brushed titanium bands, a carbon end cap cut at a slant – longer on top, a
 * hood over the outlet – and a hexagonal outlet with a titanium lip, sooty inside, behind a woven stainless
 * mesh; stainless rivets hold the bands and the cap. A short bridge between them ties them together. No
 * maker's name or badge on them.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { place } from './fasteners';

/** Each silencer's axis: front (inlet) and rear (outlet) at the middle of the outlet's slant, on z = ±SIDE. */
export const FRONT = new THREE.Vector3(175, 770, 0);
const REAR = new THREE.Vector3(-115, 836, 0);
export const SIDE = 56;
export const DIR = REAR.clone().sub(FRONT).normalize();
export const LEN = REAR.distanceTo(FRONT);
/** Up across the axis (in the bike's middle plane). */
const UP = new THREE.Vector3(-DIR.y, DIR.x, 0).multiplyScalar(-1);
/** Half the sleeve's width across its flats, and the rounding of its corners. */
export const FLAT = 45;
const ROUND = 8;
/** The end cap's slant: the top reaches this much further back than the middle, the bottom as much less. */
const SLANT = 24;
export const PIPE = 21; // the rear headers' radius on their way to the silencers
export const RISER = 19; // the riser's radius

/**
 * The rear headers on from where the model's are cut (x 580 mm, behind the rear heads – see dropRearHeaders):
 * the upper one, crossing over to the left, feeds the left silencer and the lower one the right. Each starts
 * 12 mm inside the model's pipe, on its centre line (measured), a touch wider, so the cut never shows; a V-band
 * clamp sits over the start. Gold (the model's heat-tinted steel) up to a second clamp, titanium from there
 * into the silencer's inlet cone.
 */
const HEADER_ON: Record<-1 | 1, THREE.Vector3[]> = {
  [-1]: [
    new THREE.Vector3(592, 559, 61.8),
    new THREE.Vector3(580, 557.8, 59),
    new THREE.Vector3(570, 557.9, 56.5),
    new THREE.Vector3(560, 561.2, 53.1),
    new THREE.Vector3(530, 584, 41),
    new THREE.Vector3(500, 602, 18),
    new THREE.Vector3(470, 616, -5),
    new THREE.Vector3(440, 634, -13),
    new THREE.Vector3(390, 652, -24),
    new THREE.Vector3(330, 672, -36),
    new THREE.Vector3(272, 700, -46),
  ],
  [1]: [
    new THREE.Vector3(592, 561.5, 2.6),
    new THREE.Vector3(580, 558.7, 3.8),
    new THREE.Vector3(570, 556.5, 4.9),
    new THREE.Vector3(560, 554.5, 7.4),
    new THREE.Vector3(530, 550, 16),
    new THREE.Vector3(500, 548, 20),
    new THREE.Vector3(470, 552, 21),
    new THREE.Vector3(440, 568, 27),
    new THREE.Vector3(390, 600, 35),
    new THREE.Vector3(330, 645, 43),
    new THREE.Vector3(272, 700, 50),
  ],
};
/**
 * The front cylinders' headers, rebuilt: each from its port (the model's pipe is kept for its first few
 * centimetres, seated in the head, and the new pipe starts inside it, a touch wider) down in front of the
 * engine into a two-into-one collector – its mouth an oval round both pipes, closing to one round pipe. From
 * there one pipe runs down, back under the engine (where the model's stock catalyst box was: gone, as on a race
 * system), through a reducer and up as the riser into the lower rear header, joining it from below at a
 * shallow angle, 5 mm right of the model's old pipe, clear of the shock linkage's pins.
 */
export const FRONT_A = [
  new THREE.Vector3(1049.2, 484, 24.6),
  new THREE.Vector3(1049, 470, 26.5),
  new THREE.Vector3(1043, 452, 30),
  new THREE.Vector3(1032, 428, 31.5),
  new THREE.Vector3(1013, 398, 31),
  new THREE.Vector3(1008, 372, 31),
  new THREE.Vector3(1007.4, 366, 31),
];
export const FRONT_B = [
  new THREE.Vector3(1040, 484, -43.1),
  new THREE.Vector3(1040.5, 470, -42),
  new THREE.Vector3(1037, 455, -38.5),
  new THREE.Vector3(1028, 432, -27),
  new THREE.Vector3(1013, 398, -13),
  new THREE.Vector3(1008, 372, -13),
  new THREE.Vector3(1007.4, 366, -13),
];
/** The collector's mouth (between the two pipes' ends), and from there the one pipe on to the lower header. */
export const COLLECTOR_ON = [
  new THREE.Vector3(1008, 372, 9),
  new THREE.Vector3(1004.4, 342.3, 9.5),
  new THREE.Vector3(999, 312, 8),
  new THREE.Vector3(994, 282, 2),
  new THREE.Vector3(990, 258, -8),
  new THREE.Vector3(978, 238, -20),
  new THREE.Vector3(960, 218, -28),
  new THREE.Vector3(945, 204, -32),
  new THREE.Vector3(930, 203, -35),
  new THREE.Vector3(900, 204, -37),
  new THREE.Vector3(870, 200, -40),
  new THREE.Vector3(840, 196, -42.5),
  new THREE.Vector3(800, 194, -41.5),
  new THREE.Vector3(749, 194, -40),
  new THREE.Vector3(700, 197, -39.5),
  new THREE.Vector3(640, 205, -37),
  new THREE.Vector3(590, 214, -32),
  new THREE.Vector3(545, 231, -26),
  new THREE.Vector3(505, 256, -20),
  new THREE.Vector3(472, 290, -14),
  new THREE.Vector3(452, 325, -10.5),
  new THREE.Vector3(444, 350, -9.5),
  new THREE.Vector3(443.8, 380, -5),
  new THREE.Vector3(441.2, 400, -1.5),
  new THREE.Vector3(438.4, 420, 9),
  new THREE.Vector3(436.1, 440, 24),
  new THREE.Vector3(435, 458, 31),
  new THREE.Vector3(433, 490, 44),
  new THREE.Vector3(424, 530, 50),
  new THREE.Vector3(410, 568, 44),
  new THREE.Vector3(393, 598, 36),
];
/** The front headers' radius, the one pipe's after the collector, and the collector's half-spread at its mouth. */
export const FRONT_PIPE = 23.6;
const ONE_PIPE = 23.6;
const SPREAD = 22;
/** How long the collector closes from the oval mouth to round (mm), and the reducer down to the riser. */
export const COLLECTOR_LEN = 60;
const REDUCER_LEN = 30;

/**
 * The collector: along `curve` from its start for `len` mm, a section closing from an oval (two half circles
 * of radius r0, `spread` either side of the middle along `side`) to a circle of radius r1.
 */
function collector(curve: THREE.Curve<THREE.Vector3>, len: number, side: THREE.Vector3, spread: number, r0: number, r1: number): THREE.BufferGeometry {
  const L = curve.getLength();
  const ALONG = 24;
  const ROUND = 64;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= ALONG; i++) {
    const u = ((len / L) * i) / ALONG;
    const f = THREE.MathUtils.smoothstep(i / ALONG, 0, 1);
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const e = side.clone().addScaledVector(t, -side.dot(t)).normalize();
    const n = new THREE.Vector3().crossVectors(t, e);
    const a = spread * (1 - f);
    const r = r0 + (r1 - r0) * f;
    for (let j = 0; j <= ROUND; j++) {
      const th = (2 * Math.PI * j) / ROUND;
      const c = Math.cos(th);
      const q = p.clone().addScaledVector(e, Math.sign(c) * a + r * c).addScaledVector(n, r * Math.sin(th));
      pos.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < ALONG; i++)
    for (let j = 0; j < ROUND; j++) {
      const a = i * (ROUND + 1) + j;
      const b = a + ROUND + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let pipeCentres: THREE.Vector3[] | null = null;
/**
 * Whether `c` (mm) lies inside the one pipe under the engine: the belly's inner flange ran through the stock
 * box there, and what of it the pipe now passes through is left out (glb.ts), hidden in the pipe.
 */
export function inFrontPipe(c: THREE.Vector3): boolean {
  if (c.x < 680 || c.x > 900) return false;
  pipeCentres ??= new THREE.CatmullRomCurve3(COLLECTOR_ON, false, 'centripetal').getSpacedPoints(400);
  return pipeCentres.some((p) => p.distanceToSquared(c) < (ONE_PIPE + 3) ** 2);
}

/** Where along `curve` (0 … 1 by length) it first passes `value` on axis `axis`, going from start to end. */
function along(curve: THREE.Curve<THREE.Vector3>, axis: 'x' | 'y', value: number): number {
  const start = curve.getPointAt(0)[axis];
  for (let u = 0; u <= 1; u += 0.002) if ((curve.getPointAt(u)[axis] - value) * (start - value) <= 0) return u;
  return 1;
}

/** A rear header from the cut into the silencer on side `side` (−1 left, 1 right), ending along its axis. */
export function header(side: -1 | 1): THREE.CatmullRomCurve3 {
  const front = FRONT.clone().setZ(side * SIDE);
  const pts = [...HEADER_ON[side], front.clone().addScaledVector(DIR, -42), front.clone().addScaledVector(DIR, 8)];
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

/** The part of `curve` between u0 and u1 (by length), as a curve of its own. */
function piece(curve: THREE.Curve<THREE.Vector3>, u0: number, u1: number): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) pts.push(curve.getPointAt(u0 + ((u1 - u0) * i) / 40));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

/**
 * The sleeve's section, a hexagon with rounded corners (corners up and down, flats on the sides), as points
 * (u up, w across) for an apothem of 1: 6 corners × `n + 1` points, starting in the middle of a flat.
 */
function hexSection(n = 4): [number, number][] {
  const r = ROUND / FLAT;
  const c = (1 - r) / Math.cos(Math.PI / 6);
  const pts: [number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 3 - Math.PI / 3; // corners at 30°, 90° (top), 150° …
    for (let m = 0; m <= n; m++) {
      const phi = a - Math.PI / 6 + ((Math.PI / 3) * m) / n;
      pts.push([c * Math.sin(a) + r * Math.sin(phi), c * Math.cos(a) + r * Math.cos(phi)]);
    }
  }
  // Start in the middle of the flat on the outer side (w > 0): the seam lies on a flat.
  const start = pts.findIndex(([u, w]) => w > 0.9 && u > 0);
  const out = [...pts.slice(start), ...pts.slice(0, start)];
  out.unshift([0, 1]);
  out.push([0, 1]);
  return out;
}

/**
 * A hexagonal tube along a silencer's axis: rings at the stations [t, scale] (t along the axis from the
 * front, scale × FLAT the apothem); `slant` moves each ring's points along the axis by slant × their height
 * (for the end cap's slanted cut); `round` (0 … 1) turns the hexagon into a circle of radius scale × FLAT
 * (for the inlet cone, round where it meets the pipe). Placed on side `side`. Its faces look outwards along
 * stations of growing t, inwards along stations that step back (the outlet's lip and the pipe inside it).
 * `colour`, if given, colours each point (t along, j round the section).
 */
function hexTube(stations: [number, number, number?, number?][], side: -1 | 1, colour?: (t: number, j: number) => THREE.Color): THREE.BufferGeometry {
  const sec = hexSection();
  const n = sec.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const front = FRONT.clone().setZ(side * SIDE);
  const W = new THREE.Vector3(0, 0, 1);
  for (const [t, sc, slant = 0, round = 0] of stations) {
    for (let j = 0; j < n; j++) {
      // `round` morphs the hexagon into the circle on its flats (0 hexagonal … 1 round).
      const [hu, hw] = sec[j];
      const k = round / Math.hypot(hu, hw) + 1 - round;
      const u = hu * k;
      const w = hw * k;
      uv.push((2 * j) / (n - 1), (t + slant * u) / 30); // round, and along (the carbon weave's tiles)
      const p = front
        .clone()
        .addScaledVector(DIR, t + slant * u)
        .addScaledVector(UP, u * sc * FLAT)
        .addScaledVector(W, w * sc * FLAT);
      pos.push(p.x, p.y, p.z);
      if (colour) {
        const c = colour(t, j);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  for (let i = 0; i < stations.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = a + n;
      idx.push(a, a + 1, b, a + 1, b + 1, b); // faces outwards where t grows (inwards where it falls back)
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colour) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 2×2 twill carbon weave for the end cap (seeded, so every build looks the same). */
let weave: THREE.Texture | null = null;
function carbonWeave(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!weave) {
    const n = 16; // tows per tile side
    const px = 16;
    const c = document.createElement('canvas');
    c.width = c.height = n * px;
    const g = c.getContext('2d')!;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const over = (i + j) % 4 < 2; // twill: each tow over two, under two, stepping one each row
        const x = i * px;
        const y = j * px;
        const grad = over ? g.createLinearGradient(x, y, x + px, y) : g.createLinearGradient(x, y, x, y + px);
        grad.addColorStop(0, '#0b0b0c');
        grad.addColorStop(0.5, over ? '#3a3b3e' : '#2a2b2e');
        grad.addColorStop(1, '#0b0b0c');
        g.fillStyle = grad;
        g.fillRect(x, y, px, px);
      }
    }
    weave = new THREE.CanvasTexture(c);
    weave.colorSpace = THREE.SRGBColorSpace;
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
    weave.repeat.set(6, 1);
    weave.anisotropy = 8;
  }
  return weave;
}

/** A small seeded random generator, so the textures come out the same on every build. */
function seeded(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return x / 2147483647;
  };
}

/**
 * Woven stainless wire mesh for the outlets (2 mm between the wires): each wire rounded in the light, over
 * one and under the next, open between them (alpha), with the soot and the straw-to-blue heat colour that
 * exhaust gas leaves on it in patches.
 */
let grille: THREE.Texture | null = null;
function wireMesh(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!grille) {
    const n = 16; // cells per tile side
    const px = 16;
    const wire = 6;
    const c = document.createElement('canvas');
    c.width = c.height = n * px;
    const g = c.getContext('2d')!;
    const strand = (x: number, y: number, w: number, h: number, across: boolean, dip: boolean) => {
      const grad = across ? g.createLinearGradient(x, y, x, y + h) : g.createLinearGradient(x, y, x + w, y);
      grad.addColorStop(0, '#2c2d30');
      grad.addColorStop(0.42, dip ? '#9a9b9e' : '#d8d9dc');
      grad.addColorStop(0.55, dip ? '#b4b5b8' : '#f4f5f7');
      grad.addColorStop(1, '#2c2d30');
      g.fillStyle = grad;
      g.fillRect(x, y, w, h);
    };
    const o = (px - wire) / 2;
    for (let i = 0; i < n; i++) strand(i * px + o, 0, wire, n * px, false, false);
    for (let j = 0; j < n; j++) strand(0, j * px + o, n * px, wire, true, false);
    // Where the warp goes over the weft, drawn again on top (a little darker where it dips under next).
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) if ((i + j) % 2) strand(i * px + o, j * px + o - 2, wire, wire + 4, false, false);
    // Heat colour and soot in patches, on the wires only.
    g.globalCompositeOperation = 'source-atop';
    const rnd = seeded(7);
    for (let k = 0; k < 26; k++) {
      const x = rnd() * c.width;
      const y = rnd() * c.height;
      const r = 20 + rnd() * 60;
      const hue = ['rgba(196,150,60,0.35)', 'rgba(90,70,130,0.3)', 'rgba(60,90,160,0.3)', 'rgba(10,10,10,0.45)'][k % 4];
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, hue);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    grille = new THREE.CanvasTexture(c);
    grille.colorSpace = THREE.SRGBColorSpace;
    grille.wrapS = grille.wrapT = THREE.RepeatWrapping;
    grille.anisotropy = 8;
  }
  return grille;
}

/**
 * Brushed stainless and titanium: fine streaks round the part (the polishing belt's), as a colour map (a
 * little lighter and darker streaks) and as a roughness map, so the highlights break up along the grain.
 */
let brush: { color: THREE.Texture; rough: THREE.Texture } | null = null;
function brushedMaps(): { color: THREE.Texture; rough: THREE.Texture } | null {
  if (typeof document === 'undefined') return null;
  if (!brush) {
    const w = 16;
    const h = 1024;
    const make = (lo: number, hi: number, seed: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      const rnd = seeded(seed);
      let v = 0.5;
      for (let y = 0; y < h; y++) {
        // Streaks of all widths: a slow wander plus fine scratches.
        v = 0.85 * v + 0.15 * rnd();
        const f = Math.min(1, Math.max(0, 0.65 * v + 0.35 * rnd()));
        const l = Math.round(255 * (lo + (hi - lo) * f));
        g.fillStyle = `rgb(${l},${l},${l})`;
        g.fillRect(0, y, w, 1);
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
    const color = make(0.82, 1, 11);
    color.colorSpace = THREE.SRGBColorSpace;
    brush = { color, rough: make(0.14, 0.4, 23) };
  }
  return brush;
}

/**
 * The outlet's wire mesh: a hexagon of apothem sc × FLAT across the silencer at t, slanted as the outlet is
 * (`slant`: its top further back) so that it lies parallel to the cut, a little way in. Sootier towards its
 * edge, where the gas is slowest.
 */
function outletMesh(t: number, sc: number, slant: number, side: -1 | 1): THREE.BufferGeometry {
  const sec = hexSection();
  const front = FRONT.clone().setZ(side * SIDE);
  const W = new THREE.Vector3(0, 0, 1);
  const at = (u: number, w: number, k: number) =>
    front
      .clone()
      .addScaledVector(DIR, t + slant * u * k)
      .addScaledVector(UP, u * k * sc * FLAT)
      .addScaledVector(W, w * k * sc * FLAT);
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const PITCH = 32; // mm per tile of 16 cells: wires 2 mm apart
  const RINGS = 12;
  const clean = new THREE.Color('#d6d6d6');
  const sooty = new THREE.Color('#5a5650');
  for (let r = 0; r <= RINGS; r++) {
    const k = r / RINGS;
    for (const [u, w] of sec) {
      const p = at(u, w, k);
      pos.push(p.x, p.y, p.z);
      // The weave runs along the slanted plane: its own (w, height on the plane) coordinates.
      uv.push((w * k * sc * FLAT) / PITCH, (u * k * Math.hypot(sc * FLAT, slant)) / PITCH);
      const c = clean.clone().lerp(sooty, k ** 2.2);
      col.push(c.r, c.g, c.b);
    }
  }
  const n = sec.length;
  const idx: number[] = [];
  for (let r = 0; r < RINGS; r++)
    for (let j = 0; j < n - 1; j++) {
      const a = r * n + j;
      idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A ring around a pipe of radius `r` along `curve`, from u0 to u1 (by length): `lift(s, θ)` lifts it off the
 * pipe at s (−1 … 1 from u0 to u1) and θ round it, `tint(s, θ)` colours it. It follows the pipe's bends.
 */
function ringAlong(
  curve: THREE.Curve<THREE.Vector3>,
  u0: number,
  u1: number,
  r: number,
  along: number,
  round: number,
  lift: (s: number, th: number) => number,
  tint: (s: number, th: number) => THREE.Color,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let n = new THREE.Vector3();
  for (let i = 0; i <= along; i++) {
    const u = THREE.MathUtils.clamp(u0 + ((u1 - u0) * i) / along, 0, 1);
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    if (i === 0) n = Math.abs(t.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    n.addScaledVector(t, -n.dot(t)).normalize(); // carried along the pipe, so the ring never twists
    const b = new THREE.Vector3().crossVectors(t, n);
    const s = -1 + (2 * i) / along;
    for (let j = 0; j <= round; j++) {
      const th = (2 * Math.PI * j) / round;
      const rr = r + lift(s, th);
      pos.push(p.x + (n.x * Math.cos(th) + b.x * Math.sin(th)) * rr, p.y + (n.y * Math.cos(th) + b.y * Math.sin(th)) * rr, p.z + (n.z * Math.cos(th) + b.z * Math.sin(th)) * rr);
      const c = tint(s, th);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < along; i++)
    for (let j = 0; j < round; j++) {
      const a = i * (round + 1) + j;
      const c = a + round + 1;
      idx.push(a, a + 1, c, a + 1, c + 1, c); // facing out
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Heat tint next to a TIG weld on stainless or titanium, from the bead outwards (the oxide's colours as it
 * thins with the temperature the metal reached): silver, straw, gold, brown, purple, blue, then grey-blue
 * fading into the bare metal.
 */
const TINT: [number, string][] = [
  [0, '#c9c4b6'], // silver, just off the bead
  [0.1, '#d6c487'], // light straw
  [0.22, '#b88a3c'], // dark straw, gold
  [0.34, '#8a5a3c'], // brown
  [0.46, '#6a4170'], // purple
  [0.58, '#3f5c9c'], // blue
  [0.74, '#7088ac'], // grey-blue
];
function tintAt(d: number, base: THREE.Color): THREE.Color {
  if (d >= 1) return base.clone();
  const stops: [number, THREE.Color][] = [...TINT.map(([x, h]) => [x, new THREE.Color(h)] as [number, THREE.Color]), [1, base]];
  let i = 0;
  while (d > stops[i + 1][0]) i++;
  const [x0, c0] = stops[i];
  const [x1, c1] = stops[i + 1];
  const f = (d - x0) / (x1 - x0);
  // Some of the bare metal shows through the oxide everywhere: the colours stay a little muted.
  return c0.clone().lerp(c1, f * f * (3 - 2 * f)).lerp(base, 0.18);
}

/** Smooth, seeded noise round a ring (−1 … 1), for the uneven edges of a weld's heat tint. */
function ringNoise(seed: number): (th: number) => number {
  const ph = [1, 2, 3, 4].map((i) => (Math.sin(seed * 12.9898 * i) * 43758.5453) % (2 * Math.PI));
  return (th) => 0.5 * Math.sin(2 * th + ph[0]) + 0.28 * Math.sin(3 * th + ph[1]) + 0.14 * Math.sin(7 * th + ph[2]) + 0.08 * Math.sin(13 * th + ph[3]);
}

/**
 * A TIG weld round a pipe of radius r at u along `curve`, as a welder leaves it on thin-wall tube:
 * - the bead: 5–6 mm wide and under a millimetre proud, its edges wetted into the pipe; overlapping ripples
 *   curved like a stack of dimes, silver with a faint straw film, and the crater where the weld started
 *   and the overlap where it ended;
 * - the heat tint either side – silver, straw, gold, brown, purple, blue – fading into the pipe's own colour
 *   `base`; its reach wanders round the pipe (wider on top, where the heat rose, and on the side the torch
 *   lingered), and differs a little between the two sides. With `onlyBefore`, only before the weld (a cone
 *   takes over after it).
 * Returns the bead and the tint, for their own materials.
 */
function tigWeld(curve: THREE.Curve<THREE.Vector3>, u: number, r: number, base: THREE.Color, onlyBefore = false): { bead: THREE.BufferGeometry; tint: THREE.BufferGeometry[] } {
  const L = curve.getLength();
  const BEAD = 2.9; // half width
  const RIPPLE = 1.1; // mm between ripples
  const RIPPLES = Math.round((2 * Math.PI * r) / RIPPLE);
  const width = ringNoise(u * 7.31 + r);
  const reach = ringNoise(u * 3.17 + 1);
  const START = 0.7; // where the welder started and stopped, round the pipe
  const crater = (th: number) => {
    const d = Math.atan2(Math.sin(th - START), Math.cos(th - START));
    return Math.exp(-((d / 0.09) ** 2));
  };
  const bead = ringAlong(
    curve,
    u - (BEAD * 1.15) / L,
    u + (BEAD * 1.15) / L,
    r,
    6, // across the 6 mm: its roundness and ripples are in the normals and the colours
    RIPPLES * 3,
    (s, th) => {
      const half = 1 + 0.08 * width(th); // the bead's width wanders a little
      const x = Math.min(1, Math.abs(s * 1.15) / half);
      const body = Math.cos((x * Math.PI) / 2) ** 1.6; // rounded, wetting in at the toes
      const crest = 0.5 + 0.5 * Math.cos(th * RIPPLES - 3.2 * (s * 1.15) ** 2); // ripples curved back at the edges
      return Math.max(0.02, 0.75 * body * (0.86 + 0.14 * crest) * (1 - 0.45 * crater(th)) + 0.12 * body * crater(th + 0.12));
    },
    (s, th) => {
      const x = Math.min(1, Math.abs(s * 1.15));
      const crest = 0.5 + 0.5 * Math.cos(th * RIPPLES - 3.2 * (s * 1.15) ** 2);
      const c = new THREE.Color('#d3d0c8').lerp(new THREE.Color('#8f8a7c'), 0.5 * (1 - crest));
      c.lerp(new THREE.Color('#cdb478'), 0.25 + 0.3 * x * x); // a straw film, warmer at the toes
      return c.lerp(new THREE.Color('#5a5049'), 0.5 * crater(th)); // the crater's dark oxide
    },
  );
  const haze = (from: number, to: number, sign: 1 | -1, reachMm: number) =>
    ringAlong(
      curve,
      from,
      to,
      r,
      8,
      56,
      (s) => 0.3 - 0.22 * Math.max(0, sign * s) ** 3,
      (s, th) => {
        const away = ((sign * s + 1) / 2) * (to - from) * L; // mm from the bead
        const here = reachMm * (1 + 0.22 * reach(th + (sign > 0 ? 0 : 1.7)) + 0.14 * Math.cos(th));
        return tintAt(Math.min(1, away / here), base);
      },
    );
  const before = 9.5 + 1.5 * reach(2);
  const after = 9.5 + 1.5 * reach(4);
  const tint = [haze(u - (BEAD + before * 1.45) / L, u - (BEAD - 0.6) / L, -1, before)];
  if (!onlyBefore) tint.push(haze(u + (BEAD - 0.6) / L, u + (BEAD + after * 1.45) / L, 1, after));
  return { bead, tint };
}

/** A closed band of quads from rows of points (each row round the band, the rows across it), with colours. */
function band(rows: THREE.Vector3[][], colors: THREE.Color[][]): THREE.BufferGeometry {
  const n = rows[0].length;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      pos.push(p.x, p.y, p.z);
      const c = colors[i][j];
      col.push(c.r, c.g, c.b);
    }),
  );
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      idx.push(a, b, a + n, b, b + n, a + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * The fillet weld where a branch pipe (radius rb along `branchCurve`) runs into a main pipe (radius rm along
 * `main`), as it is laid round a saddle joint: the bead follows the line where the two surfaces meet and sits
 * in the corner between them, its ripples all along it; the heat tint spreads from it over both pipes – back
 * along the branch and out over the main pipe round the saddle – fading into the metal (`base`).
 */
function filletWeld(
  branchCurve: THREE.Curve<THREE.Vector3>,
  rb: number,
  main: THREE.Curve<THREE.Vector3>,
  rm: number,
  base: THREE.Color,
): { bead: THREE.BufferGeometry; tint: THREE.BufferGeometry[] } {
  const centres = main.getSpacedPoints(600);
  const nearest = (p: THREE.Vector3) => centres.reduce((best, c) => (c.distanceToSquared(p) < best.distanceToSquared(p) ? c : best));
  const L = branchCurve.getLength();
  // The branch's surface: point at (u, θ) and its outward direction (the frame carried from "up").
  const frame = (u: number, th: number) => {
    const t = branchCurve.getTangentAt(u);
    const n = new THREE.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize();
    const b = new THREE.Vector3().crossVectors(t, n);
    const d = n.multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
    return { c: branchCurve.getPointAt(u), d, t };
  };
  const N = 120;
  const seam: { p: THREE.Vector3; u: number; d: THREE.Vector3; th: number }[] = [];
  for (let j = 0; j < N; j++) {
    const th = (2 * Math.PI * j) / N;
    // March up the branch until its surface enters the main pipe, then refine.
    let lo = 0.5;
    let hi = 1;
    for (let u = 0.5; u <= 1; u += 1 / L) {
      const f = frame(u, th);
      const p = f.c.clone().addScaledVector(f.d, rb);
      if (p.distanceTo(nearest(p)) < rm) {
        hi = u;
        break;
      }
      lo = u;
    }
    for (let k = 0; k < 12; k++) {
      const m = (lo + hi) / 2;
      const f = frame(m, th);
      const p = f.c.clone().addScaledVector(f.d, rb);
      if (p.distanceTo(nearest(p)) < rm) hi = m;
      else lo = m;
    }
    const f = frame(hi, th);
    seam.push({ p: f.c.clone().addScaledVector(f.d, rb), u: hi, d: f.d, th });
  }
  // The bead: a rippled round in the corner, along the seam.
  const ACROSS = 9;
  const RIPPLE = 1.1;
  let seamLen = 0;
  for (let j = 0; j < N; j++) seamLen += seam[j].p.distanceTo(seam[(j + 1) % N].p);
  const ripples = Math.round(seamLen / RIPPLE);
  const beadRows: THREE.Vector3[][] = [];
  const beadCols: THREE.Color[][] = [];
  const SUB = 4; // points per seam step, for the ripples
  const branchCentres = branchCurve.getSpacedPoints(400);
  const offBranch = (q: THREE.Vector3) => q.distanceTo(branchCentres.reduce((best, c) => (c.distanceToSquared(q) < best.distanceToSquared(q) ? c : best))) > rb;
  const offMain = (q: THREE.Vector3) => q.distanceTo(nearest(q)) > rm;
  // At each seam point: the directions that lead away from the seam on each pipe's surface, across the seam
  // (each tangent to its pipe, pointing to where that pipe's surface is outside the other pipe).
  const across = seam.map((sp, j) => {
    const T = seam[(j + 1) % N].p.clone().sub(seam[(j + N - 1) % N].p).normalize();
    const nm = sp.p.clone().sub(nearest(sp.p)).normalize();
    const nb = sp.d.clone();
    let onB = new THREE.Vector3().crossVectors(nb, T).normalize();
    if (!offMain(sp.p.clone().addScaledVector(onB, 1.5))) onB.negate();
    let onM = new THREE.Vector3().crossVectors(nm, T).normalize();
    if (!offBranch(sp.p.clone().addScaledVector(onM, 1.5))) onM.negate();
    return { nb, nm, onB, onM };
  });
  const pts: { p: THREE.Vector3; nb: THREE.Vector3; nm: THREE.Vector3; onB: THREE.Vector3; onM: THREE.Vector3 }[] = [];
  for (let j = 0; j < N; j++)
    for (let q = 0; q < SUB; q++) {
      const a = seam[j];
      const b = seam[(j + 1) % N];
      const A = across[j];
      const B = across[(j + 1) % N];
      const f = q / SUB;
      pts.push({
        p: a.p.clone().lerp(b.p, f),
        nb: A.nb.clone().lerp(B.nb, f).normalize(),
        nm: A.nm.clone().lerp(B.nm, f).normalize(),
        onB: A.onB.clone().lerp(B.onB, f).normalize(),
        onM: A.onM.clone().lerp(B.onM, f).normalize(),
      });
    }
  for (let i = 0; i <= ACROSS; i++) {
    const s = -1 + (2 * i) / ACROSS; // −1 on the branch, 1 on the main pipe
    const row: THREE.Vector3[] = [];
    const cols: THREE.Color[] = [];
    pts.forEach(({ p, nb, nm, onB, onM }, k) => {
      const crest = 0.5 + 0.5 * Math.cos((2 * Math.PI * ripples * k) / pts.length - 2.6 * s * s);
      // Proud of the corner in the middle, its toes sunk just into the metal either side (wetted in).
      const h = (1 - s * s) ** 0.8 * (1.05 + 0.25 * crest) - 0.18;
      const w = 2.9 * Math.abs(s);
      const n = s < 0 ? nb : nm;
      const up = nb.clone().add(nm).normalize();
      // Across the bead along the pipe it lies on; raised along the corner's bisector in the middle and along
      // the pipe's own normal at the toe.
      const lift = up.lerp(n, Math.abs(s)).normalize();
      row.push(p.clone().addScaledVector(s < 0 ? onB : onM, w).addScaledVector(lift, h));
      const c = new THREE.Color('#d3d0c8').lerp(new THREE.Color('#8f8a7c'), 0.5 * (1 - crest));
      cols.push(c.lerp(new THREE.Color('#cdb478'), 0.25 + 0.3 * s * s));
    });
    beadRows.push(row);
    beadCols.push(cols);
  }
  const bead = band(beadRows, beadCols);
  // The tint back along the branch, row by row away from the seam.
  const REACH = 11;
  const K = 10;
  const noise = ringNoise(rb * 1.7);
  const branchRows: THREE.Vector3[][] = [];
  const branchCols: THREE.Color[][] = [];
  const mainRows: THREE.Vector3[][] = [];
  const mainCols: THREE.Color[][] = [];
  for (let k = 0; k <= K; k++) {
    const d = 2.4 + (REACH * 1.45 * k) / K;
    const bRow: THREE.Vector3[] = [];
    const bCol: THREE.Color[] = [];
    const mRow: THREE.Vector3[] = [];
    const mCol: THREE.Color[] = [];
    for (const sp of seam) {
      const reach = REACH * (1 + 0.22 * noise(sp.th));
      const tint = tintAt(Math.min(1, (d - 2.4) / reach), base);
      const lift = k === K ? 0.1 : 0.3;
      const f = frame(Math.max(0, sp.u - d / L), sp.th);
      bRow.push(f.c.clone().addScaledVector(f.d, rb + lift));
      bCol.push(tint);
      // On the main pipe: out from the seam, away from the branch, kept on the pipe's surface.
      const q = sp.p.clone().addScaledVector(across[seam.indexOf(sp)].onM, d);
      const c = nearest(q);
      mRow.push(c.clone().add(q.sub(c).normalize().multiplyScalar(rm + lift)));
      mCol.push(tint);
    }
    branchRows.push(bRow);
    branchCols.push(bCol);
    mainRows.push(mRow);
    mainCols.push(mCol);
  }
  return { bead, tint: [band(branchRows, branchCols), band(mainRows, mainCols)] };
}

export function undertailExhaust(k: MaterialKit): THREE.Group {
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const titanium =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_titanium', color: '#9c978c', metalness: 1, roughness: 0.3, anisotropy: 0.6 });
  // The headers' heat-tinted gold, as the model's.
  const gold = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_header', color: '#8d7c63', metalness: 1, roughness: 0.32 });
  const maps = brushedMaps();
  const brushedLook = { metalness: 1, roughness: 1, map: maps?.color ?? null, roughnessMap: maps?.rough ?? null, bumpMap: maps?.rough ?? null, bumpScale: 0.25, anisotropy: 0.85, side: THREE.DoubleSide };
  const brushed = ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_band', color: '#c9c6be', ...brushedLook });
  // The inlet cones: brushed titanium with the heat colour from the weld at their mouth (vertex colours).
  const cone = ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_cone', color: '#ffffff', vertexColors: true, ...brushedLook });
  const CONE = new THREE.Color('#c9c6be');
  const carbon =
    ghost ??
    new THREE.MeshPhysicalMaterial({ name: 'exhaust_carbon', color: '#ffffff', map: carbonWeave(), metalness: 0.2, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  const soot = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_soot', color: '#070707', metalness: 0.2, roughness: 0.9, side: THREE.DoubleSide });
  const dark = ghost ?? k.darkSteel();
  const stainless = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_rivet', color: '#d4d5d8', metalness: 1, roughness: 0.22 });
  const mesh =
    ghost ??
    new THREE.MeshStandardMaterial({ name: 'exhaust_mesh', color: '#ffffff', map: wireMesh(), vertexColors: true, metalness: 1, roughness: 0.42, alphaTest: 0.5, side: THREE.DoubleSide });
  // The bead is rougher than the pipe; the oxide film of the tint is as smooth as the metal under it.
  const weldBead = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_weld', vertexColors: true, metalness: 1, roughness: 0.42, side: THREE.DoubleSide });
  const weldTint = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_weld_tint', vertexColors: true, metalness: 1, roughness: 0.3, side: THREE.DoubleSide });
  const beads: THREE.BufferGeometry[] = [];
  const tints: THREE.BufferGeometry[] = [];
  const weld = (w: { bead: THREE.BufferGeometry; tint: THREE.BufferGeometry[] }) => {
    beads.push(w.bead);
    tints.push(...w.tint);
  };
  const rivets: THREE.BufferGeometry[] = [];
  const GOLD = new THREE.Color('#8d7c63');
  const TITANIUM = new THREE.Color('#9c978c');

  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  // A V-band clamp round a pipe of radius r at u along `curve`.
  const clamp = (curve: THREE.Curve<THREE.Vector3>, u: number, r: number) => {
    parts.push([place(new THREE.CylinderGeometry(r + 2.2, r + 2.2, 12, 32, 1, false), curve.getPointAt(u), curve.getTangentAt(u)), brushed]);
  };
  // The front headers into their collector, the one pipe on under the engine, the reducer and the riser.
  const one = new THREE.CatmullRomCurve3(COLLECTOR_ON, false, 'centripetal');
  const oneL = one.getLength();
  const uCol = COLLECTOR_LEN / oneL;
  const uRed0 = along(one, 'x', 560);
  const uRed1 = uRed0 + REDUCER_LEN / oneL;
  for (const pts of [FRONT_A, FRONT_B]) {
    const h = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    parts.push([new THREE.TubeGeometry(h, 64, FRONT_PIPE, 28, false), gold]);
    // Where the new pipe meets the stub in the port (its tint only below: the head is just above), at the
    // bend, and round the pipe at the collector's mouth.
    const uJoint = along(h, 'y', 481);
    const up = piece(h, uJoint + 40 / h.getLength(), 0); // the pipe's top, run upwards
    weld(tigWeld(up, 1 - uJoint * (h.getLength() / up.getLength()), FRONT_PIPE, GOLD, true));
    weld(tigWeld(h, along(h, 'y', 440), FRONT_PIPE, GOLD));
    weld(tigWeld(h, 1 - 8 / h.getLength(), FRONT_PIPE, GOLD, true));
  }
  parts.push([collector(one, COLLECTOR_LEN, new THREE.Vector3(0, 0, 1), SPREAD, FRONT_PIPE + 0.6, ONE_PIPE), gold]);
  parts.push([new THREE.TubeGeometry(piece(one, uCol, uRed0), 96, ONE_PIPE, 28, false), gold]);
  // The reducer: a short cone down to the riser, in the pipe's gold (as vertex colour, with the tint).
  tints.push(ringAlong(one, uRed0, uRed1, RISER, 12, 28, (s) => (ONE_PIPE - RISER) * (1 - THREE.MathUtils.smoothstep((s + 1) / 2, 0, 1)), () => GOLD));
  const riser = piece(one, uRed1, 1);
  parts.push([new THREE.TubeGeometry(riser, 64, RISER, 24, false), gold]);
  // Welded where the collector closes, under the engine, either end of the reducer and once on the way up.
  weld(tigWeld(one, uCol, ONE_PIPE, GOLD));
  weld(tigWeld(one, along(one, 'y', 230), ONE_PIPE, GOLD));
  weld(tigWeld(one, along(one, 'x', 690), ONE_PIPE, GOLD));
  weld(tigWeld(one, uRed0, ONE_PIPE, GOLD));
  weld(tigWeld(one, uRed1, RISER, GOLD));
  weld(tigWeld(riser, along(riser, 'y', 505), RISER, GOLD));

  for (const side of [-1, 1] as const) {
    // The header: gold from the cut, a clamp over its start and one where the titanium begins.
    const h = header(side);
    const SPLIT = along(h, 'x', 335);
    parts.push([new THREE.TubeGeometry(piece(h, 0, SPLIT), 96, PIPE, 28, false), gold]);
    parts.push([new THREE.TubeGeometry(piece(h, SPLIT, 1), 64, PIPE, 28, false), titanium]);
    clamp(h, along(h, 'x', 587), PIPE);
    clamp(h, SPLIT, PIPE);
    // The welds between the bent sections, and the one onto the inlet cone.
    const hl = h.getLength();
    // (clear of the spring beside the lower header, of the riser's joint and of the clamps)
    for (const x of [468, 366]) weld(tigWeld(h, along(h, 'x', x), PIPE, GOLD));
    for (const f of [0.35, 0.7]) weld(tigWeld(h, SPLIT + (1 - SPLIT) * f, PIPE, TITANIUM));
    weld(tigWeld(h, 1 - 19 / hl, PIPE, TITANIUM, true));
    if (side === 1) weld(filletWeld(riser, RISER, h, PIPE, GOLD)); // where the riser joins the lower header
    const L = LEN;
    // Inlet cone: from the branch out to the sleeve.
    const heat = ringNoise(side * 3.3);
    // Heat colour only just behind the weld at its mouth (a few mm, as on a real cone), then bare titanium.
    const coneTint = (t: number, j: number) => tintAt(Math.min(1, ((t + 6) / 11) * (1 + 0.18 * heat((2 * Math.PI * j) / 30))), CONE);
    parts.push([
      // Round on the pipe, flaring smoothly into the hexagon of the body.
      hexTube(
        [
          [-6, (PIPE + 1.5) / FLAT, 0, 1],
          [-2, (PIPE + 1.6) / FLAT, 0, 1],
          [2, 0.53, 0, 1],
          [8, 0.6, 0, 0.92],
          [14, 0.68, 0, 0.78],
          [20, 0.76, 0, 0.6],
          [26, 0.84, 0, 0.42],
          [32, 0.91, 0, 0.25],
          [38, 0.96, 0, 0.11],
          [44, 0.99, 0, 0.03],
          [50, 1, 0, 0],
        ],
        side,
        coneTint,
      ),
      cone,
    ]);
    // The carbon sleeve, and a brushed band at each end.
    parts.push([hexTube([[49, 1], [L - 54, 1]], side), carbon]);
    // Bands with rolled edges.
    const rolled = (t0: number, t1: number): [number, number][] => [
      [t0, 1.0],
      [t0 + 0.6, 1.022],
      [t0 + 1.6, 1.033],
      [t0 + 2.6, 1.036],
      [t1 - 2.6, 1.036],
      [t1 - 1.6, 1.033],
      [t1 - 0.6, 1.022],
      [t1, 1.0],
    ];
    parts.push([hexTube(rolled(46, 64), side), brushed]);
    parts.push([hexTube(rolled(L - 72, L - 55), side), brushed]);
    // Carbon end cap, slanted at the back: a hood over the outlet on top.
    parts.push([
      hexTube(
        [
          [L - 56, 1.01, 0],
          [L - 34, 1.0, SLANT * 0.45],
          [L - 14, 0.95, SLANT * 0.8],
          [L - 2, 0.88, SLANT],
          [L, 0.84, SLANT],
        ],
        side,
      ),
      carbon,
    ]);
    // The outlet: a titanium lip in from the cap's edge, then the sooty pipe inside.
    // The outlet's end ring: rolled over the cap's edge and in to the pipe inside.
    const lip: [number, number, number][] = [
      [0, 0.84],
      [1.0, 0.838],
      [1.8, 0.826],
      [2.3, 0.81],
      [2.5, 0.79],
      [2.4, 0.7],
      [2.2, 0.645],
      [1.6, 0.617],
      [0.6, 0.604],
      [-2, 0.6],
    ].map(([d, sc]) => [L + d, sc, SLANT]);
    parts.push([hexTube(lip, side), brushed]);
    parts.push([hexTube([[L - 2, 0.6, SLANT], [L - 70, 0.6, 0]], side), soot]);
    // A woven stainless mesh across the outlet, parallel to its slanted cut, 12 mm in, in a retaining ring.
    parts.push([outletMesh(L - 12, 0.598, SLANT, side), mesh]);
    parts.push([hexTube([[L - 14, 0.599, SLANT], [L - 10, 0.599, SLANT], [L - 10, 0.565, SLANT], [L - 14, 0.565, SLANT], [L - 14, 0.599, SLANT]], side), brushed]);
    // Stainless rivets, one on each flat: through both bands and the carbon cap's front.
    for (const [t, sc] of [[55, 1.035], [L - 63.5, 1.035], [L - 46, 1.006]] as const)
      for (let f = 0; f < 6; f++) {
        const a = (f * Math.PI) / 3;
        const normal = UP.clone().multiplyScalar(Math.sin(a)).add(new THREE.Vector3(0, 0, Math.cos(a)));
        const at = FRONT.clone().setZ(side * SIDE).addScaledVector(DIR, t).addScaledVector(normal, sc * FLAT);
        rivets.push(place(new THREE.SphereGeometry(2.6, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), at, normal));
      }
  }

  // A short bridge between the silencers' inner flats ties them together; the headers carry them.
  const at = FRONT.clone().addScaledVector(DIR, 68);
  parts.push([new THREE.BoxGeometry(30, 18, 2 * (SIDE - FLAT) + 4).translate(at.x, at.y + 18, 0), dark]);

  // The welds' beads, their tint and the rivets as one mesh each.
  parts.push([mergeGeometries(beads)!, weldBead]);
  parts.push([mergeGeometries(tints)!, weldTint]);
  parts.push([mergeGeometries(rivets.map((r) => r.toNonIndexed()))!, stainless]);

  const g = new THREE.Group();
  g.name = 'undertail-exhaust';
  for (const [geo, mat] of parts) {
    const m = new THREE.Mesh(geo, mat);
    m.name = `silencer:${mat.name}`;
    g.add(m);
  }
  g.scale.setScalar(S);
  return g;
}

/**
 * Takes the model's front headers (its 'Material.030' ahead of 690 mm) out below 478 mm: only the stubs seated
 * in the front ports stay. The headers are rebuilt from there (FRONT_A, FRONT_B), into a collector in place of
 * the stock box under the engine.
 */
export function dropFrontHeaders(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const keep: number[] = [];
  const a = index.array;
  for (let i = 0; i < a.length; i += 3) {
    let x = 0;
    let y = 0;
    for (let j = 0; j < 3; j++) {
      x += p.getX(a[i + j]) / 3 / S;
      y += p.getY(a[i + j]) / 3 / S;
    }
    if (!(x > 690 && y < 478)) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Takes the back of the model's rear headers (its 'Material.030' behind the engine) out of the merged exhaust
 * geometry: behind x 580 mm, where the two pipes went on to loop back down to the stock box, with the riser
 * out of the box. The headers and the riser are built on from there to the silencers under the tail
 * (HEADER_ON, COLLECTOR_ON).
 */
export function dropRearHeaders(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const keep: number[] = [];
  const a = index.array;
  for (let i = 0; i < a.length; i += 3) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let j = 0; j < 3; j++) {
      x += p.getX(a[i + j]) / 3 / S;
      y += p.getY(a[i + j]) / 3 / S;
      z += p.getZ(a[i + j]) / 3 / S;
    }
    const back = x < 580 && x > 290 && y > 340 && z > -80 && z < 110;
    if (!back) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}
