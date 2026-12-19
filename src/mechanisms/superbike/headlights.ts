/**
 * LED headlights in the nose's two "eyes", lit as on a bike that is switched on.
 *
 * Each eye is a slanted slot under a clear cover. Along its upper edge, just behind the cover, runs the
 * daytime running light: a light guide that glows white over its whole length. Deeper in, the projector:
 * a chrome bezel round the model's lens and, behind the lens, the bright LED emitter with the faint blue
 * fringe a projector's lens throws at its edge. The model's own reflector bowls and the slot's black
 * housing get their finish in glb.ts (PART_LOOKS.nose).
 *
 * Built in mm (bike frame, left eye at −z) and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { canvasTexture } from '../../three/decals';
import { S } from './params';

/** Upper edge of the left eye's cover glass, from the outer corner to the inner end (mm, bike frame). */
const EYE_TOP: [number, number, number][] = [
  [1432, 780, -158],
  [1439, 781, -153],
  [1454, 781, -139],
  [1469, 779, -123],
  [1479, 776, -110],
  [1484, 770, -100],
  [1489, 763, -91],
  [1495, 757, -82],
  [1502, 751, -70],
  [1510, 745, -57],
  [1516, 739, -45],
  [1520, 733, -35],
  [1523, 727, -26],
];
/** The light guide runs this far behind and below that edge: inside the cover, under the chrome lip. */
const DRL_IN = 4.5;
const DRL_DOWN = 5.5;
const DRL_R = 3.4;

/** The model's projector lens (left): centre, radius, and the front of its rim. */
export const PROJECTOR = { x: 1418, y: 747, z: -122, r: 17 };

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

function drl(side: number, r: number): THREE.BufferGeometry {
  const pts = EYE_TOP.map(([x, y, z]) => new THREE.Vector3(x - DRL_IN, y - DRL_DOWN, side * -z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return new THREE.TubeGeometry(curve, 64, r, 10, false);
}

/** Facing forward (+x): a shape drawn in its xy plane, turned so its normal points along +x. */
const forward = (g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry => g.rotateY(Math.PI / 2).translate(x, y, z);

/** The projector's outer lens: a shallow glass dome of radius `R` over a rim of radius `r`, its rim at `x`. */
function dome(R: number, r: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const a = Math.asin(r / R);
  // A cap round +y, turned to face +x, its rim moved onto x.
  return new THREE.SphereGeometry(R, 40, 10, 0, Math.PI * 2, 0, a)
    .rotateZ(-Math.PI / 2)
    .translate(x - R * Math.cos(a), y, z);
}

export function headlights(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'headlights';
  g.scale.setScalar(S);
  const led = glow(k, '#f3f8ff', 12);
  const emitter = glow(k, '#ffffff', 7, radial([[0, '#ffffff'], [0.55, '#eef4ff'], [0.82, '#a9c8ff'], [1, '#3b5585']]));
  const fringe = glow(k, '#6ea6ff', 3.2);
  const ghost = k.steel() === k.steel();
  const glass = ghost
    ? k.steel()
    : new THREE.MeshPhysicalMaterial({ name: 'lens', color: '#f4f8ff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.18, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0 });
  if (!ghost) glass.userData.noCap = true;
  const drlGlow = halo(k, '#dfeaff', 0.28);
  const spot = halo(k, '#e6efff', 0.55, radial([[0, '#ffffff'], [0.25, '#c9dcff'], [0.6, '#3a4a66'], [1, '#000000']]));
  for (const side of [-1, 1]) {
    const { x, y, r } = PROJECTOR;
    const z = side * -PROJECTOR.z;
    const strip = new THREE.Mesh(drl(side, DRL_R), led);
    strip.name = 'drl';
    const core = new THREE.Mesh(forward(new THREE.CircleGeometry(r - 3, 40), x - 4, y, z), emitter);
    core.name = 'projector-led';
    const edge = new THREE.Mesh(forward(new THREE.TorusGeometry(r - 2.5, 0.7, 8, 48), x - 3.5, y, z), fringe);
    edge.name = 'projector-fringe';
    const bezel = new THREE.Mesh(forward(new THREE.TorusGeometry(r + 1.5, 1.6, 16, 64), x, y, z), k.chrome());
    bezel.name = 'projector-bezel';
    const lens = new THREE.Mesh(dome(26, r + 1, x + 1, y, z), glass);
    lens.name = 'projector-lens';
    lens.renderOrder = 4;
    g.add(strip, core, edge, bezel, lens);
    if (drlGlow && spot) {
      const soft = new THREE.Mesh(drl(side, DRL_R * 2.6), drlGlow);
      const shine = new THREE.Mesh(forward(new THREE.PlaneGeometry(4 * r, 4 * r), x + 9, y, z), spot);
      soft.name = shine.name = 'headlight-glow';
      soft.renderOrder = shine.renderOrder = 5;
      g.add(soft, shine);
    }
  }
  return g;
}
