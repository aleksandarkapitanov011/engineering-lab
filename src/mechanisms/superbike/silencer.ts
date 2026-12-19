/**
 * Under-tail exhaust: in place of the stock silencer, the rear cylinders' headers run straight back to two
 * hexagonal silencers side by side under the tail, as on a race system – nothing along the side of the bike.
 * The two rear headers leave the heads backwards and meet the riser from the front cylinders' collector box
 * (the model's pipe rising behind the engine) in a 3-into-1 collector behind the engine; one pipe climbs from
 * there in front of the rear tyre to a Y under the seat, and each branch enters the inlet cone of its
 * silencer. The silencers rise towards the back, above the tyre (clear of it at full bump): a hexagonal
 * gunmetal titanium sleeve between two brushed titanium bands, a carbon end cap cut at a slant – longer on
 * top, a hood over the outlet – and a hexagonal outlet with a titanium lip, sooty inside. A bridge between
 * them and a hanger plate hold them under the tail's subframe. No maker's name or badge on them.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { flangeHex, place } from './fasteners';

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
const PIPE = 26; // collector-to-Y pipe radius
const BRANCH = 22; // branch radius
const HEADER = 18; // rear header radius

/** The 3-into-1 collector behind the engine, on top of the model's riser from the collector box below. */
const MERGE = new THREE.Vector3(436, 562, 36);
/**
 * The rear headers: from the rear heads' exhaust ports (the model's headers start there; they leave the heads
 * low, under the heads' overhang) back to MERGE.
 */
const HEADERS = [
  [new THREE.Vector3(649, 556, 3), new THREE.Vector3(626, 546, 6), new THREE.Vector3(600, 539, 9), new THREE.Vector3(565, 541, 14), new THREE.Vector3(522, 551, 22), new THREE.Vector3(482, 560, 32), MERGE.clone().add(new THREE.Vector3(18, 0, -2))],
  [new THREE.Vector3(649, 556, 70), new THREE.Vector3(626, 548, 68), new THREE.Vector3(600, 541, 62), new THREE.Vector3(565, 543, 56), new THREE.Vector3(522, 552, 49), new THREE.Vector3(482, 561, 42), MERGE.clone().add(new THREE.Vector3(18, 0, 4))],
];
/** From the collector up in front of the tyre to the Y under the seat. */
const LINK = [MERGE.clone(), new THREE.Vector3(396, 588, 32), new THREE.Vector3(346, 621, 26), new THREE.Vector3(298, 650, 20), new THREE.Vector3(262, 668, 18)];
const Y_AT = LINK[LINK.length - 1];

/** A branch from the Y into the silencer on side `side` (−1 left, 1 right), ending along its axis. */
function branch(side: -1 | 1): THREE.Vector3[] {
  const front = FRONT.clone().setZ(side * SIDE);
  return [
    Y_AT.clone().add(new THREE.Vector3(0, 0, side * 6)),
    new THREE.Vector3(244, 708, side * 36),
    front.clone().addScaledVector(DIR, -42),
    front.clone().addScaledVector(DIR, 8),
  ];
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

  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  // The rear headers, the collector (a long bulb over the riser's end) and the pipe on to the Y.
  for (const h of HEADERS) parts.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(h, false, 'centripetal'), 48, HEADER, 24, false), gold]);
  const line = new THREE.CatmullRomCurve3(LINK, false, 'centripetal');
  const out = line.getTangentAt(0);
  const bulb = new THREE.SphereGeometry(34, 32, 20).scale(1, 1.35, 1);
  parts.push([place(bulb, MERGE.clone().addScaledVector(out, 6), out), gold]);
  parts.push([new THREE.TubeGeometry(line, 64, PIPE, 32, false), titanium]);
  parts.push([new THREE.SphereGeometry(PIPE + 1, 32, 16).translate(Y_AT.x, Y_AT.y, Y_AT.z), titanium]);
  // A slip joint on the way up.
  const joint = line.getPointAt(0.45);
  const ring = new THREE.CylinderGeometry(PIPE + 0.4, PIPE + 0.4, 24, 32, 1, true);
  parts.push([place(ring, joint, line.getTangentAt(0.45)), brushed]);

  for (const side of [-1, 1] as const) {
    const b = new THREE.CatmullRomCurve3(branch(side), false, 'centripetal');
    parts.push([new THREE.TubeGeometry(b, 48, BRANCH, 28, false), titanium]);
    const L = LEN;
    // Inlet cone: from the branch out to the sleeve.
    parts.push([hexTube([[-6, (BRANCH + 1.5) / FLAT], [8, 0.66], [26, 0.86], [40, 0.97], [50, 1]], side), brushed]);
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
  }

  // The bridge between the silencers' inner flats and the hanger plate up to the subframe.
  const at = FRONT.clone().addScaledVector(DIR, 68);
  parts.push([new THREE.BoxGeometry(30, 18, 2 * (SIDE - FLAT) + 4).translate(at.x, at.y + 18, 0), dark]);
  const plateTop = 866; // just under the tail's middle bracket
  const plate = new THREE.BoxGeometry(34, plateTop - (at.y + 10), 5).translate(at.x, (plateTop + at.y + 10) / 2, 0);
  parts.push([plate, dark]);
  for (const z of [-1, 1]) parts.push([place(flangeHex(8, 6), new THREE.Vector3(at.x, at.y + 18, z * (SIDE - FLAT + 2)), new THREE.Vector3(0, 0, z)), dark]);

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
 * merged exhaust geometry: the link pipe to the under-tail silencers starts at the right one instead.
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
 * Takes the model's rear headers (its 'Material.030' behind the engine) out of the merged exhaust geometry, all
 * but the riser from the collector box below (the pipe rising behind the engine, up to 548 mm): the new rear
 * headers and the collector on top of the riser take their place.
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
    const rear = x < 690 && y > 340;
    const riser = y < 548 && x > 395 && x < 482 && z > -45 && z < 65;
    if (!rear || riser) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}
