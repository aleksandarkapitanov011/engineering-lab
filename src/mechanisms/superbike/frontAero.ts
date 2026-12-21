/**
 * The front's aero and mirrors, as on a modern racing replica.
 *
 * Winglets: on each side of the nose, below and behind the headlight, a box wing in carbon – two cambered
 * blades, one over the other, swept back towards their tips and closed there by an end plate. They are set
 * as inverted wings (leading edge lower than the trailing edge, camber downwards): they press the front wheel
 * down at speed. Built on the side fairings, their roots 2 mm inside the panel.
 *
 * Mirrors: a slim gloss black housing on a stalk out of each side of the upper nose, above the clip-ons and
 * ahead of them, with the glass facing the rider and an amber indicator lens along the housing's front.
 *
 * Built in mm in the bike's frame (left at −z) and shown at the scale S. Measured on the model: the side
 * fairing's outer face beside the headlights (|z| at 712 mm up, from x 1330 to 1450 in steps of 10; it hardly
 * changes between 696 and 736 up), and the upper nose's side 197…202 mm out at 900 mm up round x 1360–1380.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { carbon } from './look';
import { between, mergeAll } from './rearBrake';
import { S } from './params';

/** The side fairing's |z| at x = 1330 + 10 i (mm). */
const SURFACE = [237.3, 237.1, 237.0, 235.9, 234.5, 233.1, 229.8, 225.3, 219.5, 212.8, 203.4, 193.9, 184.4];
const surfaceZ = (x: number): number => {
  const f = Math.min(SURFACE.length - 1.001, Math.max(0, (x - 1330) / 10));
  const i = Math.floor(f);
  return SURFACE[i] + (SURFACE[i + 1] - SURFACE[i]) * (f - i);
};

/**
 * A blade: its middle height, its leading and trailing edges at the root and the tip (x), the tip's |z|, the
 * thickness, the camber (of the chord) and the angle (trailing edge up).
 */
const BLADES = [
  { y: 701, le: [1440, 1420], te: [1345, 1352] },
  { y: 731, le: [1436, 1417], te: [1343, 1350] },
] as const;
const WING = { tip: 291, thick: 7, camber: 0.035, angle: (8 * Math.PI) / 180, plate: { t: 3, z: 289.5 } };

/** A blade's surfaces on one side (−1 left, +1 right): a cambered, swept, inverted wing. */
function blade(b: (typeof BLADES)[number], side: number): THREE.BufferGeometry {
  const N = 10; // along the span
  const M = 24; // along the chord, closer at the edges
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const point = (s: number, u: number, top: boolean): number[] => {
    const le = b.le[0] + (b.le[1] - b.le[0]) * s;
    const te = b.te[0] + (b.te[1] - b.te[0]) * s;
    const c = le - te;
    const x = le - u * c;
    const t = (WING.thick / 2) * (2.969 * Math.sqrt(u) - 1.26 * u - 3.516 * u * u + 2.843 * u ** 3 - 1.036 * u ** 4) / 0.6;
    const mean = b.y + (u - 0.5) * c * Math.tan(WING.angle) - WING.camber * c * 4 * u * (1 - u);
    const root = surfaceZ(x) - 2;
    const z = root + (WING.tip - root) * s;
    return [x, mean + (top ? t : -t), side * z];
  };
  for (const top of [true, false]) {
    const start = pos.length / 3;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const u = (1 - Math.cos((j / M) * Math.PI)) / 2;
        pos.push(...point(i / N, u, top));
        uv.push(j / M, i / N);
      }
    // Wound so the top faces up and the bottom down (checked on the first triangle).
    const a0 = new THREE.Vector3(...pos.slice(start * 3, start * 3 + 3));
    const b0 = new THREE.Vector3(...pos.slice((start + M + 1) * 3, (start + M + 1) * 3 + 3));
    const c0 = new THREE.Vector3(...pos.slice((start + 1) * 3, (start + 1) * 3 + 3));
    const n = new THREE.Vector3().crossVectors(b0.sub(a0), c0.sub(a0));
    const flip = (n.y > 0) !== top;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = start + i * (M + 1) + j;
        const bb = a + M + 1;
        if (flip) idx.push(a, a + 1, bb, bb, a + 1, bb + 1);
        else idx.push(a, bb, a + 1, bb, bb + 1, a + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The end plate joining the blades' tips: raked at its front, rounded, in the plane |z| = 289.5…292.5. */
function endPlate(side: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(1346, 688);
  s.lineTo(1426, 686);
  s.quadraticCurveTo(1431, 686, 1429, 692);
  s.lineTo(1418, 742);
  s.quadraticCurveTo(1416, 748, 1410, 748);
  s.lineTo(1344, 750);
  s.quadraticCurveTo(1338, 750, 1338, 744);
  s.lineTo(1340, 694);
  s.quadraticCurveTo(1340, 688, 1346, 688);
  const { t, z } = WING.plate;
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 1, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 2, curveSegments: 8 });
  return g.translate(0, 0, side < 0 ? -(z + t - 0.5) : z + 0.5);
}

/** The winglets on one side fairing (−1 left, +1 right). */
export function winglets(k: MaterialKit, side: number): THREE.Mesh {
  const m = new THREE.Mesh(mergeAll([...BLADES.map((b) => blade(b, side)), endPlate(side)]), carbon(k));
  m.name = 'winglets';
  m.scale.setScalar(S);
  return m;
}

/** A mirror: where its stalk leaves the nose, and the housing (its front face's x, its ends' |z|, its middle height). */
const MIRROR = { base: new THREE.Vector3(1372, 902, 198.5), front: 1360, z: [250, 352], y: 962, depth: 34 };

/** The housing's outline in (z, y), tapering towards the bike: 34 mm tall at its inner end, 50 at its outer. */
function housing(side: number, inset = 0): THREE.Shape {
  const [z0, z1] = MIRROR.z;
  const { y } = MIRROR;
  const r = 12 - inset;
  const pts: [number, number][] = [];
  const corner = (cz: number, cy: number, a0: number, rr: number): void => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push([cz + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
  };
  const zi = z0 + inset;
  const zo = z1 - inset;
  corner(zo - r, y + 25 - inset - r, 0, r); // outer top
  corner(zi + r - 2, y + 17 - inset - r + 2, Math.PI / 2, r - 2); // inner top
  corner(zi + r - 2, y - 17 + inset + r - 2, Math.PI, r - 2); // inner bottom
  corner(zo - r, y - 25 + inset + r, 1.5 * Math.PI, r); // outer bottom
  return new THREE.Shape(pts.map(([z, yy]) => new THREE.Vector2(side * z, yy)));
}

/** (z, y) shapes pushed back along −x from x0 by `depth`: a right-handed map. */
const toward = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));

export function mirrors(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'mirrors';
  g.scale.setScalar(S);
  const ghost = k.steel() === k.steel();
  const shell = k.paint('#111216', 0.6, 0.3);
  const glass = k.chrome();
  const amber = ghost ? k.steel() : new THREE.MeshPhysicalMaterial({ color: '#ff9b2a', emissive: '#ff7a00', emissiveIntensity: 0.12, roughness: 0.12, clearcoat: 1 });
  const stalkMat = k.paint('#151619', 0.4, 0.35);
  for (const side of [-1, 1]) {
    const { front, depth } = MIRROR;
    const body = new THREE.ExtrudeGeometry(housing(side), { depth: depth - 6, bevelEnabled: true, bevelThickness: 3, bevelSize: 3, bevelOffset: -3, bevelSegments: 4, curveSegments: 6 })
      .translate(0, 0, 3)
      .applyMatrix4(toward)
      .translate(front, 0, 0);
    const face = new THREE.ShapeGeometry(housing(side, 4), 6).applyMatrix4(toward).translate(front - depth - 0.3, 0, 0);
    // (The shape's normal, +z, maps to −x: the glass faces the rider.)
    const lamp = new THREE.ExtrudeGeometry(
      new THREE.Shape([
        new THREE.Vector2(side * (MIRROR.z[0] + 40), MIRROR.y - 3),
        new THREE.Vector2(side * (MIRROR.z[1] - 10), MIRROR.y - 6),
        new THREE.Vector2(side * (MIRROR.z[1] - 10), MIRROR.y),
        new THREE.Vector2(side * (MIRROR.z[0] + 40), MIRROR.y + 1),
      ]),
      { depth: 1.2, bevelEnabled: false },
    )
      .applyMatrix4(toward)
      .translate(front + 1.0, 0, 0);
    const base = MIRROR.base.clone().setZ(side * MIRROR.base.z);
    const out = new THREE.Vector3(0, 0, side);
    const foot = between(9, base.clone().addScaledVector(out, -2), base.clone().addScaledVector(out, 4), 24);
    const top = new THREE.Vector3(front - depth / 2, MIRROR.y - 12, side * (MIRROR.z[0] + 14));
    const stalk = between(5, base.clone().addScaledVector(out, 3), top, 16);
    const ball = new THREE.SphereGeometry(6.5, 16, 12).translate(top.x, top.y, top.z);
    const add = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material): void => {
      const m = new THREE.Mesh(geo, mat);
      m.name = `mirror:${name}`;
      g.add(m);
    };
    add('housing', body, shell);
    add('glass', face, glass);
    add('indicator', lamp, amber);
    add('stalk', mergeAll([foot, stalk, ball]), stalkMat);
  }
  return g;
}
