/**
 * Side exhaust: a slip-on silencer on the right of the rear wheel in place of the stock right-hand tip under
 * the engine. A polished link pipe leaves the collector box where the tip was, sweeps out and back past the
 * footrest, and enters a round canister angled up beside the wheel: a brushed titanium inlet cone, a black
 * satin body between two riveted bands, a carbon end cap and a short outlet with a rolled lip. A strap holds
 * the canister to the footrest hanger. No maker's name on it.
 * Built in mm (the model's frame: x forward, y up, z to the right), shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { flangeHex, place } from './fasteners';

/** The canister's axis: the front (inlet) end and the rear (outlet) end. */
const FRONT = new THREE.Vector3(296, 288, 250);
const REAR = new THREE.Vector3(-40, 440, 266);
const R = 56; // canister radius
const PIPE = 25; // link pipe radius
const DIR = REAR.clone().sub(FRONT).normalize();
const LEN = REAR.distanceTo(FRONT);

/** The link pipe's line: out of the collector box (where the stock tip was) into the canister's inlet. */
const LINK = [
  new THREE.Vector3(470, 212, 68),
  new THREE.Vector3(450, 220, 104),
  new THREE.Vector3(398, 240, 182),
  FRONT.clone().addScaledVector(DIR, -40),
  FRONT.clone().addScaledVector(DIR, 6),
];

/** A lathe round the canister's axis: profile [radius, distance from the front], placed in the bike. */
function onAxis(profile: [number, number][], seg = 48): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    profile.map(([r, t]) => new THREE.Vector2(r, t)),
    seg,
  );
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), DIR));
  g.translate(FRONT.x, FRONT.y, FRONT.z);
  return g;
}

/** A plain band (cylinder) on the canister's axis from t0 to t1. */
function band(r: number, t0: number, t1: number, seg = 48): THREE.BufferGeometry {
  return onAxis(
    [
      [r - 1, t0],
      [r, t0 + 0.6],
      [r, t1 - 0.6],
      [r - 1, t1],
    ],
    seg,
  );
}

/** Small round rivet heads round a band, at distance t from the front. */
function rivets(t: number, n: number, r: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), DIR);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const local = new THREE.Vector3(Math.cos(a) * r, t, Math.sin(a) * r).applyQuaternion(q).add(FRONT);
    const out1 = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(q);
    const head = new THREE.SphereGeometry(2.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out1));
    head.translate(local.x, local.y, local.z);
    out.push(head);
  }
  return out;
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

export function sideSilencer(k: MaterialKit): THREE.Group {
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const polished =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_polished', color: '#d4d7db', metalness: 1, roughness: 0.12, clearcoat: 0.3 });
  const titanium =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_titanium', color: '#9a978f', metalness: 1, roughness: 0.32, anisotropy: 0.6 });
  const body =
    ghost ?? new THREE.MeshPhysicalMaterial({ name: 'exhaust_body', color: '#121315', metalness: 0.55, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const carbon =
    ghost ??
    new THREE.MeshPhysicalMaterial({ name: 'exhaust_carbon', color: '#ffffff', map: carbonWeave(), metalness: 0.2, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 });
  const soot = ghost ?? new THREE.MeshStandardMaterial({ name: 'exhaust_soot', color: '#070707', metalness: 0.2, roughness: 0.9, side: THREE.DoubleSide });

  const parts: [THREE.BufferGeometry, THREE.Material][] = [];
  // Link pipe, with a slip joint sleeve where it leaves the box.
  const line = new THREE.CatmullRomCurve3(LINK, false, 'centripetal');
  parts.push([new THREE.TubeGeometry(line, 64, PIPE, 32, false), polished]);
  const joint = line.getPointAt(0.1);
  const jt = line.getTangentAt(0.1);
  const sleeve = new THREE.CylinderGeometry(PIPE + 2.5, PIPE + 2.5, 26, 32, 1, true);
  sleeve.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), jt));
  sleeve.translate(joint.x, joint.y, joint.z);
  parts.push([sleeve, titanium]);

  // Inlet cone (brushed titanium) from the pipe up to the canister.
  parts.push([
    onAxis([
      [PIPE + 1.5, -8],
      [PIPE + 2.5, 0],
      [PIPE + 8, 10],
      [R - 10, 34],
      [R - 2, 48],
      [R, 54],
    ]),
    titanium,
  ]);
  // Front and rear bands (polished), each with a ring of rivets; the black body between them.
  parts.push([band(R + 1.5, 52, 66), polished]);
  parts.push([band(R + 1.5, LEN - 64, LEN - 50), polished]);
  for (const r of [...rivets(59, 8, R + 1.5), ...rivets(LEN - 57, 8, R + 1.5)]) parts.push([r, polished]);
  parts.push([band(R, 65, LEN - 63, 64), body]);
  // Carbon end cap: domed in to the outlet.
  parts.push([
    onAxis(
      [
        [R + 0.5, LEN - 51],
        [R, LEN - 38],
        [R - 4, LEN - 24],
        [R - 14, LEN - 12],
        [PIPE + 10, LEN - 4],
        [PIPE + 3, LEN - 2],
      ],
      64,
    ),
    carbon,
  ]);
  // Outlet: a short polished tube with a rolled lip, sooty inside.
  parts.push([
    onAxis([
      [PIPE + 1, LEN - 6],
      [PIPE + 1, LEN + 12],
      [PIPE + 2.6, LEN + 13.4],
      [PIPE + 1.6, LEN + 15],
      [PIPE - 1, LEN + 14],
    ]),
    polished,
  ]);
  parts.push([onAxis([[PIPE - 1, LEN + 14], [PIPE - 1, LEN - 20], [0, LEN - 20]], 32), soot]);

  // Hanger strap: from the front band up to the footrest hanger.
  const strapFrom = FRONT.clone().addScaledVector(DIR, 59).add(new THREE.Vector3(0, R - 4, -10));
  const strapTo = new THREE.Vector3(322, 402, 190);
  const strap = new THREE.BoxGeometry(6, strapFrom.distanceTo(strapTo), 22);
  strap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), strapTo.clone().sub(strapFrom).normalize()));
  const mid = strapFrom.clone().add(strapTo).multiplyScalar(0.5);
  strap.translate(mid.x, mid.y, mid.z);
  parts.push([strap, titanium]);
  const boltAt = strapTo;
  parts.push([place(flangeHex(12, 8), boltAt.clone().add(new THREE.Vector3(0, 0, 2)), new THREE.Vector3(0, 0, 1)), ghost ?? k.darkSteel()]);

  const g = new THREE.Group();
  g.name = 'side-silencer';
  for (const [geo, mat] of parts) {
    const m = new THREE.Mesh(geo, mat);
    m.name = `silencer:${mat.name}`;
    g.add(m);
  }
  g.scale.setScalar(S);
  return g;
}

/**
 * Takes the stock right-hand tip (the model's 'Material.031' outlet on the right side of the collector box) out
 * of the merged exhaust geometry: the silencer's link pipe starts there instead.
 */
export function dropRightTip(geo: THREE.BufferGeometry): void {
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
    const tip = z > 60 * S && x < 490 * S && y < 310 * S;
    if (!tip) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}
