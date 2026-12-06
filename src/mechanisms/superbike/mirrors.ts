/**
 * Rear-view mirrors on the front fairing: a gloss black housing on a short forged stalk, silvered glass
 * facing the rider and the LED indicator built into the housing's outer edge (as on the real bike, there
 * are no separate front indicators). The right mirror is built, the left one is its mirror image.
 * Built in mm in the bike's frame and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';
import { aluminium, amberLens, glossBlack, mirrorGlass } from './look';
import { merge } from './cockpit';

/** The housing seen from behind (z out, y up) and how far it reaches forwards from the glass. */
const OUTLINE: [number, number][] = [
  [212, 1053],
  [336, 1045],
  [356, 1065],
  [352, 1107],
  [332, 1119],
  [218, 1103],
];
const GLASS_X = 1302;
const DEPTH = 46;

/** A rounded outline through the given corners (each corner rounded by r). */
function rounded(pts: [number, number][], r: number): THREE.Shape {
  const s = new THREE.Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[(i + n - 1) % n];
    const b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, la / 2);
    const rb = Math.min(r, lb / 2);
    const p0: [number, number] = [p[0] + ((a[0] - p[0]) * ra) / la, p[1] + ((a[1] - p[1]) * ra) / la];
    const p1: [number, number] = [p[0] + ((b[0] - p[0]) * rb) / lb, p[1] + ((b[1] - p[1]) * rb) / lb];
    if (i === 0) s.moveTo(...p0);
    else s.lineTo(...p0);
    s.quadraticCurveTo(p[0], p[1], ...p1);
  }
  s.closePath();
  return s;
}

/** The outline drawn smaller about its middle (the glass in its rim). */
function inset(pts: [number, number][], f: number): [number, number][] {
  const cz = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([z, y]) => [cz + (z - cz) * f, cy + (y - cy) * (f - 0.04)]);
}

/** One (right-hand) mirror, by finish. */
function mirror(): { shell: THREE.BufferGeometry[]; glass: THREE.BufferGeometry[]; lens: THREE.BufferGeometry[]; stalk: THREE.BufferGeometry[] } {
  // Housing: the outline pushed forwards, its back (the front of the bike) well rounded, the face flat-ish.
  const shell = new THREE.ExtrudeGeometry(rounded(OUTLINE, 14), {
    depth: DEPTH - 22,
    bevelEnabled: true,
    bevelThickness: 11,
    bevelSize: 9,
    bevelOffset: -9,
    bevelSegments: 5,
    curveSegments: 10,
  })
    .rotateY(-Math.PI / 2) // shape x → z, extrusion → −x
    .translate(GLASS_X + 11 + (DEPTH - 22), 0, 0);
  // Glass, a little inside the rim, facing the rider.
  const glass = new THREE.ShapeGeometry(rounded(inset(OUTLINE, 0.84), 10), 12).rotateY(-Math.PI / 2).translate(GLASS_X - 0.6, 0, 0);
  // LED indicator along the outer edge, on the front of the housing.
  const edge = new THREE.CatmullRomCurve3([
    new THREE.Vector3(GLASS_X + 30, 1116, 300),
    new THREE.Vector3(GLASS_X + 30, 1114, 336),
    new THREE.Vector3(GLASS_X + 28, 1099, 354),
    new THREE.Vector3(GLASS_X + 26, 1069, 355),
  ]);
  const lens = new THREE.TubeGeometry(edge, 20, 4.2, 8, false);
  // Stalk: a forged arm from a pad on the sloping top of the fairing up into the bottom of the housing.
  const arm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1316, 960, 190),
    new THREE.Vector3(1320, 996, 206),
    new THREE.Vector3(1322, 1030, 230),
    new THREE.Vector3(1322, 1058, 246),
  ]);
  const stalk = [
    new THREE.TubeGeometry(arm, 16, 8, 12, false),
    new THREE.SphereGeometry(8, 12, 8).translate(1322, 1058, 246),
    new THREE.SphereGeometry(8, 12, 8).translate(1316, 960, 190),
    new THREE.CylinderGeometry(18, 22, 8, 24).rotateX(0.5).translate(1316, 958, 190),
  ];
  return { shell: [shell], glass: [glass], lens: [lens], stalk };
}

/** Both mirrors. */
export function mirrors(k: MaterialKit): THREE.Group {
  const r = mirror();
  const flip = new THREE.Matrix4().makeScale(1, 1, -1);
  const both = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => merge([merge(list), merge(list, flip)]);
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(
    new THREE.Mesh(both(r.shell), glossBlack(k)),
    new THREE.Mesh(both(r.glass), mirrorGlass(k)),
    new THREE.Mesh(both(r.lens), amberLens(k)),
    new THREE.Mesh(both(r.stalk), aluminium(k)),
  );
  return g;
}
