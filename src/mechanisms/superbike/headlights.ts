/**
 * LED headlights in the nose's two "eyes", lit as on a bike that is switched on.
 *
 * Each eye is a slanted slot under a clear cover. Along its upper edge, laid on the chrome lip behind the
 * cover, runs the daytime running light: a light guide that glows white over its whole length. Deeper in,
 * the projector: behind the model's lens the bright LED emitter with the low beam's sharp cut-off and the
 * faint blue fringe a projector's lens throws at its edge, a chrome sleeve round its barrel and an LED ring
 * round that. Lower down, on the slot's back wall, three small LED low-beam modules. The model's own
 * reflector bowls and the slot's black housing get their finish in glb.ts (PART_LOOKS.nose).
 *
 * Built in mm (bike frame, left eye at −z) and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture } from '../../three/decals';
import { S } from './params';

/**
 * The daytime running light: a light guide laid along the chrome lip under the top of the eye, just in front
 * of it (0.45 mm out along its surface), behind the cover glass. Sampled on the model's lip (left eye, mm):
 * at each station across the eye, three points from the top of the band down.
 */
const DRL_BAND: [number, number, number][][] = [
  [[1440.7, 772.1, -138.2], [1437.3, 770.1, -138.2], [1434, 768.1, -138.2]],
  [[1446.5, 773.5, -135.2], [1443, 771.5, -135.2], [1439.6, 769.5, -135.2]],
  [[1449.7, 773.5, -132.2], [1446.2, 771.5, -132.2], [1442.8, 769.5, -132.2]],
  [[1453.3, 773.6, -129.2], [1449.6, 771.6, -129.2], [1445.7, 769.6, -129.2]],
  [[1455.8, 773.5, -126.2], [1451.9, 771.5, -126.2], [1447.9, 769.5, -126.2]],
  [[1457.6, 773, -123.2], [1453.7, 771, -123.2], [1449.8, 769, -123.2]],
  [[1458.9, 771.8, -120.2], [1455.1, 769.8, -120.2], [1451.2, 767.8, -120.2]],
  [[1460.8, 770.7, -117.2], [1456.4, 768.7, -117.2], [1451.9, 766.7, -117.2]],
  [[1461.4, 769.6, -114.2], [1456.8, 767.6, -114.2], [1452.2, 765.6, -114.2]],
  [[1461.7, 768.2, -111.3], [1457.4, 766.2, -111.3], [1453.2, 764.2, -111.3]],
  [[1464.2, 767, -108.3], [1459.6, 764.9, -108.2], [1454.4, 762.9, -108.2]],
  [[1465.5, 765.5, -105.2], [1460.3, 763.5, -105.2], [1455.1, 761.5, -105.2]],
  [[1466.3, 764.1, -102.2], [1461.8, 762.1, -102.3], [1457, 760.1, -102.3]],
  [[1470.5, 762.8, -99.3], [1465.7, 760.8, -99.3], [1459.8, 758.8, -99.3]],
  [[1474.4, 761.5, -96.3], [1468.6, 759.5, -96.3], [1462.7, 757.5, -96.3]],
  [[1477, 760.1, -93.3], [1471.6, 758.1, -93.3], [1466.3, 756.1, -93.3]],
  [[1481.3, 758.8, -90.3], [1475.9, 756.8, -90.3], [1469.2, 754.7, -90.2]],
  [[1485.6, 757.4, -87.3], [1479.5, 755.4, -87.2], [1471.9, 753.4, -87.2]],
  [[1489, 755.9, -84.2], [1481.4, 753.9, -84.2], [1473.7, 751.9, -84.2]],
  [[1490.7, 754.3, -81.2], [1483, 752.3, -81.2], [1473.8, 750.3, -81.2]],
  [[1492.2, 752.7, -78.2], [1484.6, 750.7, -78.2], [1471.3, 748.7, -78.2]],
];

/**
 * The LED low-beam modules in the dark lower part of each eye (mm): where each stands on the slot's back
 * wall, the wall's normal there, and how far its back stands off that point to clear the wall's bumps. The
 * model's two eyes are not quite mirror images (the right one sits 4.4 mm further in), so each has its own.
 */
type LowBeam = { at: [number, number, number]; n: [number, number, number]; back: number };
const LOW_BEAMS: Record<'left' | 'right', LowBeam[]> = {
  left: [
    { at: [1379.7, 721, -104], n: [0.881, -0.22, -0.418], back: 1.15 },
    { at: [1390.6, 715, -84], n: [0.811, -0.254, -0.527], back: 0.45 },
    { at: [1401.6, 713, -66], n: [0.799, -0.273, -0.537], back: 0.45 },
  ],
  right: [
    { at: [1380.2, 720, 101], n: [0.845, -0.212, 0.491], back: 1.05 },
    { at: [1389.8, 715, 84], n: [0.798, -0.253, 0.547], back: 0.75 },
    { at: [1401.6, 713, 66], n: [0.806, -0.285, 0.519], back: 0.35 },
  ],
};

/** The model's projector lens (left): centre, radius, and the front of its rim; the right one is at zRight. */
export const PROJECTOR = { x: 1418, y: 747, z: -122.2, zRight: 117.8, r: 17 };

/** A material that glows by itself: it keeps its glow through the scene's fades and highlights. */
function glow(k: MaterialKit, color: string, intensity: number, map: THREE.Texture | null = null): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // the assembly game's ghost kit
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, emissiveMap: map, metalness: 0, roughness: 0.35 });
  m.userData.glow = new THREE.Color(color);
  m.userData.noCap = true;
  return m;
}

/**
 * The soft light round a lamp, as the eye (and a camera) sees it: added on top of what is behind, strongest
 * at the lamp. It works without the studio's bloom (which the lighter quality levels leave out).
 */
function halo(k: MaterialKit, color: string, opacity: number, map: THREE.Texture | null = null): THREE.Material | null {
  const a = k.steel();
  if (a === k.steel()) return null;
  const m = new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  m.userData.noCap = true;
  return m;
}

/** Radial fall-off, `stops` from the middle out: the LED's hot centre, the projector's glow. */
const radial = (stops: [number, string][]): THREE.Texture | null =>
  canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [t, c] of stops) g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

/**
 * The light guide: a bar DRL_DEPTH thick standing on the lip (its back on the band sampled there), seen by
 * its front and its top; or (`glow`) a band over its front, further out, for its glow. Its material is
 * two-sided, so the winding of the mirrored right eye does not matter.
 */
const DRL_DEPTH = 2.6;
function drlBar(side: number, glow = false): THREE.BufferGeometry {
  const rows = DRL_BAND[0].length;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  // A sheet through the band's rows `rowList`, each moved forward by its `outs`, with v across it as given.
  const sheet = (outs: number[], rowList: number[], vs: number[]): void => {
    const start = pos.length / 3;
    DRL_BAND.forEach((station, i) =>
      rowList.forEach((j, k) => {
        const [x, y, z] = station[j];
        pos.push(x + outs[k], y, side * -z);
        uv.push(i / (DRL_BAND.length - 1), vs[k]);
      }),
    );
    const n = rowList.length;
    for (let i = 0; i + 1 < DRL_BAND.length; i++)
      for (let j = 0; j + 1 < n; j++) {
        const a = start + i * n + j;
        const b = a + n;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
  };
  const all = Array.from({ length: rows }, (_, j) => j);
  const across = all.map((j) => j / (rows - 1));
  if (glow) sheet(all.map(() => DRL_DEPTH + 1), all, across);
  else {
    sheet(all.map(() => DRL_DEPTH), all, across); // its front
    sheet([0, DRL_DEPTH], [0, 0], [0.5, 0.5]); // its top
    sheet([0, DRL_DEPTH], [rows - 1, rows - 1], [0.5, 0.5]); // its underside
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Across the light guide: brightest along its middle, dimmer at its edges. */
const acrossGuide = (): THREE.Texture | null =>
  canvasTexture(4, 64, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5d6670');
    g.addColorStop(0.3, '#ffffff');
    g.addColorStop(0.7, '#ffffff');
    g.addColorStop(1, '#5d6670');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

/**
 * The projector's emitter as seen through its lens: white-hot, with the sharp horizontal cut-off of the
 * low beam's shield a little above the middle (dimmer below it), and a cold blue rim.
 */
const emitterMap = (): THREE.Texture | null =>
  canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#f1f6ff');
    g.addColorStop(0.84, '#a9c8ff');
    g.addColorStop(1, '#2f4670');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(40, 52, 76, 0.42)';
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.fillStyle = 'rgba(190, 215, 255, 0.9)';
    ctx.fillRect(0, h * 0.555, w, h * 0.012);
  });

/** Facing forward (+x): a shape drawn in its xy plane, turned so its normal points along +x. */
const forward = (g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry => g.rotateY(Math.PI / 2).translate(x, y, z);

/** A turned part along +y from (r, y) points: a profile that runs up faces out, one that runs down faces in. */
const turned = (pts: [number, number][], seg = 40): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Stands a part built along +y on `at`, its axis along `n`. */
function stand(g: THREE.BufferGeometry, at: THREE.Vector3, n: THREE.Vector3): THREE.BufferGeometry {
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
  return g.translate(at.x, at.y, at.z);
}

export function headlights(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'headlights';
  g.scale.setScalar(S);
  const ghost = k.steel() === k.steel();
  const guide = glow(k, '#f3f8ff', 12, acrossGuide());
  if (!ghost) guide.side = THREE.DoubleSide;
  const emitter = glow(k, '#ffffff', 3.6, emitterMap());
  const fringe = glow(k, '#6ea6ff', 3.2);
  const angel = glow(k, '#e9f2ff', 6);
  const chip = glow(k, '#ffffff', 9);
  const glass = ghost
    ? k.steel()
    : new THREE.MeshPhysicalMaterial({ name: 'lens', color: '#f4f8ff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0 });
  if (!ghost) glass.userData.noCap = true;
  const housing = k.paint('#111216', 0.6, 0.32);
  const drlGlow = halo(k, '#dfeaff', 0.3);
  if (drlGlow) drlGlow.side = THREE.DoubleSide; // the right eye's bands are mirrored
  const soft = radial([[0, '#ffffff'], [0.25, '#c9dcff'], [0.6, '#3a4a66'], [1, '#000000']]);
  const spot = halo(k, '#e6efff', 0.5, soft);
  const small = halo(k, '#eef4ff', 0.45, soft);
  for (const side of [-1, 1]) {
    // The daytime running light along the lip.
    const strip = new THREE.Mesh(drlBar(side), guide);
    strip.name = 'drl';
    // The projector: its emitter and blue fringe behind the model's lens, and an LED ring on the barrel's
    // front shoulder round the lens.
    const { x, y, r } = PROJECTOR;
    const z = side < 0 ? PROJECTOR.z : PROJECTOR.zRight;
    const core = new THREE.Mesh(forward(new THREE.CircleGeometry(r - 3, 40), x - 4, y, z), emitter);
    core.name = 'projector-led';
    const edge = new THREE.Mesh(forward(new THREE.TorusGeometry(r - 2.5, 0.7, 8, 48), x - 3.2, y, z), fringe);
    edge.name = 'projector-fringe';
    const ring = new THREE.Mesh(forward(new THREE.TorusGeometry(19.4, 0.5, 10, 72), x + 0.6, y, z), angel);
    ring.name = 'projector-ring';
    g.add(strip, core, edge, ring);
    // The low-beam LEDs: in a black housing each, a chrome reflector bowl round the chip, a small lens.
    const cups: THREE.BufferGeometry[] = [];
    const bowls: THREE.BufferGeometry[] = [];
    const chips: THREE.BufferGeometry[] = [];
    const lenses: THREE.BufferGeometry[] = [];
    const glows: THREE.BufferGeometry[] = [];
    for (const m of LOW_BEAMS[side < 0 ? 'left' : 'right']) {
      const n = new THREE.Vector3(...m.n).normalize();
      const at = new THREE.Vector3(...m.at).addScaledVector(n, m.back);
      cups.push(stand(turned([[0, 0], [8.5, 0], [8.5, 5.8], [8, 6.5], [7.2, 6.5], [7.2, 5.5]]), at, n));
      bowls.push(stand(turned([[7.2, 5.5], [5, 3.4], [3, 2.1], [2.2, 1.7], [0, 1.7]]), at, n));
      chips.push(stand(new THREE.CircleGeometry(1.6, 20).rotateX(-Math.PI / 2).translate(0, 1.75, 0), at, n));
      const R = 10;
      const a = Math.asin(7.2 / R);
      lenses.push(stand(new THREE.SphereGeometry(R, 32, 6, 0, Math.PI * 2, 0, a).translate(0, 6.5 - R * Math.cos(a), 0), at, n));
      glows.push(stand(new THREE.CircleGeometry(8.5, 32).rotateX(-Math.PI / 2).translate(0, 9.8, 0), at, n));
    }
    const lows = [
      new THREE.Mesh(mergeAll(cups), housing),
      new THREE.Mesh(mergeAll(bowls), k.chrome()),
      new THREE.Mesh(mergeAll(chips), chip),
      new THREE.Mesh(mergeAll(lenses), glass),
    ];
    ['low-beam', 'low-beam-reflector', 'low-beam-led', 'low-beam-lens'].forEach((name, i) => (lows[i].name = name));
    lows[3].renderOrder = 4;
    g.add(...lows);
    if (drlGlow && spot && small) {
      const haze = new THREE.Mesh(drlBar(side, true), drlGlow);
      const shine = new THREE.Mesh(forward(new THREE.CircleGeometry(20, 40), x + 11.2, y, z), spot);
      const beams = new THREE.Mesh(mergeAll(glows), small);
      haze.name = shine.name = beams.name = 'headlight-glow';
      haze.renderOrder = shine.renderOrder = beams.renderOrder = 5;
      g.add(haze, shine, beams);
    }
  }
  return g;
}

/** Merges geometries (position, normal, uv). */
function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(list.map((l) => (l.index ? l.toNonIndexed() : l)));
}
