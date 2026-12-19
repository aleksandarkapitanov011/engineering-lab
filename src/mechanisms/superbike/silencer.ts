/**
 * Under-tail exhaust: in place of the stock silencer, the rear cylinders' headers run straight back to two
 * hexagonal silencers side by side under the tail, as on a race system – nothing along the side of the bike.
 * The two rear headers keep the model's sweep back from the rear heads; behind the engine they go on, side by
 * side, up in front of the rear tyre, the upper one to the left silencer and the lower one to the right, gold
 * up to a V-band clamp and titanium from there into each silencer's inlet cone. The riser from the front
 * cylinders' collector box under the engine joins the lower one from below. Each header feeds its own
 * silencer. The silencers rise towards the back, above the tyre (clear of it at full bump): a hexagonal
 * gunmetal titanium sleeve between two brushed titanium bands, a carbon end cap cut at a slant – longer on
 * top, a hood over the outlet – and a hexagonal outlet with a titanium lip, sooty inside. A short bridge
 * between them ties them together. No maker's name or badge on them.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { place } from './fasteners';

/** Each silencer's axis: front (inlet) and rear (outlet) at the middle of the outlet's slant, on z = ±SIDE. */
const FRONT = new THREE.Vector3(175, 770, 0);
const REAR = new THREE.Vector3(-115, 836, 0);
const SIDE = 56;
const DIR = REAR.clone().sub(FRONT).normalize();
const LEN = REAR.distanceTo(FRONT);
/** Up across the axis (in the bike's middle plane). */
const UP = new THREE.Vector3(-DIR.y, DIR.x, 0).multiplyScalar(-1);
/** Half the sleeve's width across its flats, and the rounding of its corners. */
const FLAT = 45;
const ROUND = 8;
/** The end cap's slant: the top reaches this much further back than the middle, the bottom as much less. */
const SLANT = 24;
const PIPE = 21; // the rear headers' radius on their way to the silencers
const RISER = 19; // the riser's radius

/**
 * The rear headers on from where the model's are cut (x 500 mm, behind the rear heads – see dropRearHeaders):
 * the upper one, crossing over to the left, feeds the left silencer and the lower one the right. Each starts a
 * little inside the model's pipe, so the cut never shows. Gold (the model's heat-tinted steel) up to a V-band
 * clamp, titanium from there into the silencer's inlet cone.
 */
const HEADER_ON: Record<-1 | 1, THREE.Vector3[]> = {
  [-1]: [new THREE.Vector3(518, 591, 32), new THREE.Vector3(500, 602, 18), new THREE.Vector3(470, 616, -5), new THREE.Vector3(440, 634, -13), new THREE.Vector3(390, 652, -24), new THREE.Vector3(330, 672, -36), new THREE.Vector3(272, 700, -46)],
  [1]: [new THREE.Vector3(518, 549, 16), new THREE.Vector3(500, 548, 19), new THREE.Vector3(470, 552, 21), new THREE.Vector3(440, 568, 27), new THREE.Vector3(390, 600, 35), new THREE.Vector3(330, 645, 43), new THREE.Vector3(272, 700, 50)],
};
/**
 * The riser from the front cylinders' collector box (the model's, cut at 470 mm) on into the lower header,
 * joining it from below at a shallow angle.
 */
const RISER_ON = [new THREE.Vector3(437, 440, 15), new THREE.Vector3(435, 458, 25), new THREE.Vector3(433, 490, 44), new THREE.Vector3(424, 530, 50), new THREE.Vector3(410, 568, 44), new THREE.Vector3(393, 598, 36)];

/** A rear header from the cut into the silencer on side `side` (−1 left, 1 right), ending along its axis. */
function header(side: -1 | 1): THREE.CatmullRomCurve3 {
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
 * (for the end cap's slanted cut). Placed on side `side`. Its faces look outwards along stations of growing
 * t, inwards along stations that step back (the outlet's lip and the pipe inside it).
 */
function hexTube(stations: [number, number, number?][], side: -1 | 1): THREE.BufferGeometry {
  const sec = hexSection();
  const n = sec.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const front = FRONT.clone().setZ(side * SIDE);
  const W = new THREE.Vector3(0, 0, 1);
  for (const [t, sc, slant = 0] of stations) {
    for (let j = 0; j < n; j++) {
      const [u, w] = sec[j];
      uv.push((2 * j) / (n - 1), (t + slant * u) / 30); // round, and along (the carbon weave's tiles)
      const p = front
        .clone()
        .addScaledVector(DIR, t + slant * u)
        .addScaledVector(UP, u * sc * FLAT)
        .addScaledVector(W, w * sc * FLAT);
      pos.push(p.x, p.y, p.z);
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

/** Woven stainless wire mesh for the outlets: wires over and under, open between them (alpha). */
let grille: THREE.Texture | null = null;
function wireMesh(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!grille) {
    const n = 8; // cells per tile side
    const px = 16;
    const wire = 5;
    const c = document.createElement('canvas');
    c.width = c.height = n * px;
    const g = c.getContext('2d')!;
    const strand = (x: number, y: number, w: number, h: number, across: boolean) => {
      const grad = across ? g.createLinearGradient(x, y, x, y + h) : g.createLinearGradient(x, y, x + w, y);
      grad.addColorStop(0, '#5d6066');
      grad.addColorStop(0.5, '#f2f3f5');
      grad.addColorStop(1, '#5d6066');
      g.fillStyle = grad;
      g.fillRect(x, y, w, h);
    };
    // Warp first, then the weft over it where it goes over (and under where it goes under: warp drawn again).
    for (let i = 0; i < n; i++) strand(i * px + (px - wire) / 2, 0, wire, n * px, false);
    for (let j = 0; j < n; j++) strand(0, j * px + (px - wire) / 2, n * px, wire, true);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if ((i + j) % 2) strand(i * px + (px - wire) / 2, j * px + (px - wire) / 2 - 1, wire, wire + 2, false);
    grille = new THREE.CanvasTexture(c);
    grille.colorSpace = THREE.SRGBColorSpace;
    grille.wrapS = grille.wrapT = THREE.RepeatWrapping;
    grille.anisotropy = 8;
  }
  return grille;
}

/** The outlet's wire mesh: a flat hexagon across the silencer's axis at t, of apothem sc × FLAT. */
function outletMesh(t: number, sc: number, side: -1 | 1): THREE.BufferGeometry {
  const sec = hexSection();
  const front = FRONT.clone().setZ(side * SIDE);
  const W = new THREE.Vector3(0, 0, 1);
  const centre = front.clone().addScaledVector(DIR, t);
  const pos = [centre.x, centre.y, centre.z];
  const uv = [0, 0];
  const PITCH = 24; // mm per tile of 8 cells: wires 3 mm apart
  for (const [u, w] of sec) {
    const p = centre.clone().addScaledVector(UP, u * sc * FLAT).addScaledVector(W, w * sc * FLAT);
    pos.push(p.x, p.y, p.z);
    uv.push((w * sc * FLAT) / PITCH, (u * sc * FLAT) / PITCH);
  }
  const idx: number[] = [];
  for (let j = 1; j < sec.length; j++) idx.push(0, j, j + 1); // a fan from the centre (sec closes on itself)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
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
    12,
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
      14,
      72,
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

/**
 * The fillet weld where a branch pipe (radius rb along `branchCurve`) runs into a main pipe (radius rm along
 * `main`): a bead round the line where the two surfaces meet, set into the corner between them, and the
 * heat tint back along the branch.
 */
function filletWeld(
  branchCurve: THREE.Curve<THREE.Vector3>,
  rb: number,
  main: THREE.Curve<THREE.Vector3>,
  rm: number,
  base: THREE.Color,
): { bead: THREE.BufferGeometry; tint: THREE.BufferGeometry[] } {
  const along = main.getSpacedPoints(400);
  const inside = (p: THREE.Vector3) => along.some((q) => q.distanceToSquared(p) < rm * rm);
  const L = branchCurve.getLength();
  const N = 64;
  const ring: THREE.Vector3[] = [];
  let first = 1;
  for (let j = 0; j < N; j++) {
    const th = (2 * Math.PI * j) / N;
    for (let u = 0.5; u <= 1; u += 0.5 / L) {
      const t = branchCurve.getTangentAt(u);
      const n = new THREE.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize();
      const b = new THREE.Vector3().crossVectors(t, n);
      const dir = n.multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th));
      const p = branchCurve.getPointAt(u).addScaledVector(dir, rb);
      if (inside(p)) {
        first = Math.min(first, u);
        ring.push(p.addScaledVector(dir, 1.1).addScaledVector(t, -1.1)); // into the corner
        break;
      }
    }
  }
  const seam = new THREE.CatmullRomCurve3(ring, true, 'centripetal');
  const bead = new THREE.TubeGeometry(seam, 160, 2.4, 10, true);
  bead.deleteAttribute('uv');
  const col: number[] = [];
  const pos = bead.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const c = new THREE.Color('#cbc6b8').lerp(new THREE.Color('#9a8f74'), 0.5 + 0.5 * Math.sin(i * 0.9));
    col.push(c.r, c.g, c.b);
  }
  bead.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  bead.setIndex(Array.from(bead.index!.array)); // same index type as the other welds
  const reachMm = 11;
  const tint = ringAlong(branchCurve, first - (reachMm * 1.4) / L, first, rb, 14, 72, (s) => 0.3 - 0.22 * Math.max(0, -s) ** 3, (s) => {
    const away = ((1 - s) / 2) * reachMm * 1.4;
    return tintAt(Math.min(1, away / reachMm), base);
  });
  return { bead, tint: [tint] };
}

export function undertailExhaust(k: MaterialKit): THREE.Group {
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const titanium =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_titanium', color: '#9c978c', metalness: 1, roughness: 0.3, anisotropy: 0.6 });
  // The headers' heat-tinted gold, as the model's.
  const gold = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_header', color: '#8d7c63', metalness: 1, roughness: 0.32 });
  const brushed =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_band', color: '#c4c1b9', metalness: 1, roughness: 0.22, anisotropy: 0.8, side: THREE.DoubleSide });
  const sleeve =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_sleeve', color: '#55575c', metalness: 1, roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const carbon =
    ghost ??
    new THREE.MeshPhysicalMaterial({ name: 'exhaust_carbon', color: '#ffffff', map: carbonWeave(), metalness: 0.2, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  const soot = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_soot', color: '#070707', metalness: 0.2, roughness: 0.9, side: THREE.DoubleSide });
  const dark = ghost ?? k.darkSteel();
  const stainless = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_rivet', color: '#d4d5d8', metalness: 1, roughness: 0.22 });
  const mesh =
    ghost ??
    new THREE.MeshStandardMaterial({ name: 'exhaust_mesh', color: '#ffffff', map: wireMesh(), metalness: 1, roughness: 0.35, alphaTest: 0.5, side: THREE.DoubleSide });
  // The bead is rougher than the pipe; the oxide film of the tint is as smooth as the metal under it.
  const weldBead = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_weld', vertexColors: true, metalness: 1, roughness: 0.42 });
  const weldTint = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_weld_tint', vertexColors: true, metalness: 1, roughness: 0.3 });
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
  // The riser from the collector box into the lower header.
  const riser = new THREE.CatmullRomCurve3(RISER_ON, false, 'centripetal');
  parts.push([new THREE.TubeGeometry(riser, 48, RISER, 24, false), gold]);
  // The clamp over the cut at 470 mm.
  let cut = 0;
  while (riser.getPointAt(cut).y < 470) cut += 0.005;
  clamp(riser, cut, RISER);
  for (const u of [0.36, 0.56]) weld(tigWeld(riser, u, RISER, GOLD));

  for (const side of [-1, 1] as const) {
    // The header: gold from the cut, a clamp at the cut and one where the titanium begins.
    const h = header(side);
    const SPLIT = 0.5;
    parts.push([new THREE.TubeGeometry(piece(h, 0, SPLIT), 64, PIPE, 28, false), gold]);
    parts.push([new THREE.TubeGeometry(piece(h, SPLIT, 1), 64, PIPE, 28, false), titanium]);
    clamp(h, 0.035, PIPE);
    clamp(h, SPLIT, PIPE);
    // The welds between the bent sections, and the one onto the inlet cone.
    const hl = h.getLength();
    for (const u of [0.2, 0.36]) weld(tigWeld(h, u, PIPE, GOLD));
    for (const u of [0.68, 0.84]) weld(tigWeld(h, u, PIPE, TITANIUM));
    weld(tigWeld(h, 1 - 19 / hl, PIPE, TITANIUM, true));
    if (side === 1) weld(filletWeld(riser, RISER, h, PIPE, GOLD)); // where the riser joins the lower header
    const L = LEN;
    // Inlet cone: from the branch out to the sleeve.
    parts.push([hexTube([[-6, (PIPE + 1.5) / FLAT], [8, 0.66], [26, 0.86], [40, 0.97], [50, 1]], side), brushed]);
    // The sleeve, and a brushed band at each end.
    parts.push([hexTube([[49, 1], [L - 54, 1]], side), sleeve]);
    parts.push([hexTube([[46, 1.0], [48, 1.035], [62, 1.035], [64, 1.0]], side), brushed]);
    parts.push([hexTube([[L - 72, 1.0], [L - 70, 1.035], [L - 57, 1.035], [L - 55, 1.0]], side), brushed]);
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
    parts.push([hexTube([[L, 0.84, SLANT], [L + 1.5, 0.78, SLANT], [L + 1, 0.62, SLANT], [L - 2, 0.6, SLANT]], side), brushed]);
    parts.push([hexTube([[L - 2, 0.6, SLANT], [L - 70, 0.6, 0]], side), soot]);
    // A woven stainless mesh across the outlet, a little way in.
    parts.push([outletMesh(L - 16, 0.598, side), mesh]);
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
 * Takes the stock tips (the model's 'Material.031' outlets on both sides of the collector box) out of the
 * merged exhaust geometry: the gases leave through the silencers under the tail instead.
 */
export function dropStockTips(geo: THREE.BufferGeometry): void {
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
      x += p.getX(a[i + j]) / 3;
      y += p.getY(a[i + j]) / 3;
      z += p.getZ(a[i + j]) / 3;
    }
    const tip = Math.abs(z) > 60 * S && x < 490 * S && y < 310 * S;
    if (!tip) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Takes the back of the model's rear headers (its 'Material.030' behind the engine) out of the merged exhaust
 * geometry: behind x 500 mm, where the two pipes loop back down to the collector box, all but the box's riser
 * below 470 mm. The headers and the riser go on from the cuts to the silencers under the tail (HEADER_ON,
 * RISER_ON).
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
    const back = x < 500 && x > 290 && y > 340;
    const riser = y < 470 && x > 395 && x < 482 && z > -45 && z < 65;
    if (!back || riser) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}
