/**
 * The superbike model: a detailed GLB (CC-BY 4.0, see CREDIT) loaded once and cut into our parts.
 *
 * The file's frame is −z forward, y up, x across, in its own units. `TO_SCENE` turns it into ours (mm × S:
 * x forward, y up, z to the rider's right) with the rear axle at x = 0 and the ground at y = 0. Every mesh is
 * given to one part by the name of the node it hangs under (`NODES`); anything not listed belongs to the frame.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PartBuildContext } from '../../core/types';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import { CRANK, CS, FORK_OFFSET, FW, RAKE_DEG, S } from './params';
import { dropModelArms } from './frameArms';
import { dropFrontHeaders, dropRearHeaders, inFrontPipe } from './silencer';
import { BORE_Z, THROAT_FLOORS } from './throttle';
import { onTyreAxis } from './wheelAxle';
import { CARBON_LOOK } from './look';
import { clearSteeringSweep } from './fork';
import { clearFinalDrive } from './guards';
import { PIVOT, REAR_DISC_Z, clearArmTop } from './swingarm';
import { DRUM, IDLER, MAIN, R_DRUM } from './gearbox';
import { topEndRooms } from './engine';
import { GENERATOR, STARTER, STARTER_WHEEL } from './electrics';

export const CREDIT = {
  author: 'ROY',
  source: 'https://sketchfab.com/3d-models/ducati-panigale-v4-47f87e3d70f644289e34cbff91255d0c',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
};

const URL = `${import.meta.env.BASE_URL}models/superbike.glb?v=${__MODELS_VERSION__}`;

/** mm per model unit (the wheelbase comes out at 1445 mm), the model's rear axle (z) and ground (y). */
const K = 921.5;
const Z_REAR = 0.716;
const GROUND = -0.684;
const k = K * S;
const TO_SCENE = new THREE.Matrix4().set(0, 0, -k, Z_REAR * k, 0, k, 0, -GROUND * k, k, 0, 0, 0, 0, 0, 0, 1);

/** Node names (without non-ASCII characters) → part. The side fairings are one mesh, split at the middle. */
const NODES: Record<string, string[]> = {
  wheelR: ['Empty028_96'],
  wheelF: ['Empty029_87'],
  // The model's front sprocket is too big for its chain, and the chain cannot move: both are rebuilt (chain.ts).
  // Its rear wheel also carries a second sprocket on the right, opposite the chain: gone too.
  // The front calipers are open outlines on brackets, far from the discs: rebuilt as well (brakes.ts).
  _removed: ['Cilindro031_62', 'Crculo002_65', 'CAUCHO_DE_ATRAS_005_91', 'Plano028_52', 'Plano029_53', 'Plano030_54',
    // The rear wheel's right-hand sprocket and its carrier (the chain runs on the left).
    'Object_196', 'Object_198',
    'CHASIS012_43', 'Crculo001_50', 'Plano032_55', 'Plano033_56',
    // Bars, levers, switches, cables and the fork caps on them: rebuilt (cockpit.ts, fork.ts).
    'Cilindro018_44', 'Cubo012_46', 'Cubo023_47', 'Cubo024_48', 'Cubo025_49', 'Plano007_58', 'Plano023_60',
    // The mirrors: left off (a track bike).
    'Cubo021_36', 'PARA_BRISAS001_69'],
  swingarm: ['Plano021_66', 'Cubo009_64', 'Cubo001_63', 'Cilindro009_24'],
  shock: ['Torus001_77', 'Cilindro023_27', 'Cilindro029_28', 'caucho002_11', 'Plano011_73'],
  rearsets: ['Cilindro010_25', 'CHASIS018_21', 'CHASI004_13', 'Plano010_72'],
  exhaust: ['Cubo002_31', 'Cubo005_33', 'Cubo027_39', 'Cubo029_40', 'CHASIS_TUBERIA001_16', 'Plano006_70', 'CHASI005_14'],
  engine: ['Cilindro046_29'],
  radiator: ['carroseria009_9', 'CHASIS_TUBERIAS001_17'],
  // The fork's plain tubes, clamps and feet are rebuilt (fork.ts).
  fork: ['Plano017_59'],
  fender: ['_CAUCHO_DE_ADELANTE006_51'],
  // The bars keep the steering head nut and the plate under the top clamp; the rest is in cockpit.ts.
  bars: ['Cilindro032_45', 'Cilindro012_26'],
  tank: ['carroseria003_3'],
  // The seat: its base and, on it, the cushion (the model files that with the tail).
  seat: ['carroseria001_1', 'carroseria002_2'],
  tail: ['CARROSERIA_0', 'carroseria006_6', 'carroseria018_10', 'Cubo026_38', 'carroseria007_7'],
  nose: ['Cubo013_34', 'Cilindro002_23', 'Cubo003_32', 'Cubo017_35', 'Plano022_75', 'Plano025_76', 'Cubo030_41', 'Cubo_30'],
  screen: ['PARA_BRISAS_68'],
  sideL: ['Cubo022_37'],
  sideR: ['Cubo022_37'],
  belly: ['Cubo031_42', 'carroseria005_5', 'carroseria008_8'],
};
const FALLBACK = 'frame';

/**
 * Pieces of a part left out, by material. The swingarm keeps only its pivot spindle: the single-sided arm and
 * the hugger on it give way to the double-sided arm of swingarm.ts.
 */
const DROP: Record<string, string[]> = {
  swingarm: ['hard_plastic_black', 'body_black_paint'],
  // The radiators' two plain blocks: rebuilt with cores, tanks and fans (radiator.ts).
  radiator: ['heavy_mattle'],
  // The discs, their carriers and bolts and the hub's flanges: rebuilt as floating discs (brakes.ts, frontHub).
  wheelF: ['polish_matle.001', 'hard_plastic_black', 'heavy_mattle'],
  // The filler cap with its emblem: rebuilt as a bolted racing cap with a hinged lid (tank.ts).
  tank: ['polish_matle.001'],
  // The stock catalyst box under the engine, its seam and outlets: a two-into-one collector instead (silencer.ts).
  exhaust: ['heavy_mattle', 'Material.031'],
  // The top clamp: machined anew with pockets, pinch bolts and the stem nut (fork.ts).
  fork: ['Material.038'],
  // The loose cables on the right behind the clutch cover, two ending in mid-air: rewired neatly (wiring.ts).
  frame: ['Material_black_plastic'],
};

/**
 * The front discs' middle planes, 70 mm either side of the middle, just inside the fork legs as on the real
 * bike (the model's discs sat 30 mm out, inside the tyre's width, where no caliper on the legs could reach
 * them). The model's discs, carriers and hub flanges are left out of the wheel: the floating discs of brakes.ts
 * take their place.
 */
export const DISC_Z = 70;

/**
 * The footrest hangers move out by 45 mm each side (pieces nearer the middle by less, down to nothing), so
 * that the chain and the swingarm arms run inside them, as on the real bike, instead of through them.
 */
function widenRearsets(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  const z0 = 60 * S;
  const z1 = 110 * S;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const a = Math.abs(z);
    if (a <= z0) continue;
    const f = a >= z1 ? 1 : (a - z0) / (z1 - z0);
    pos.setZ(i, z + Math.sign(z) * 45 * S * f);
  }
  pos.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The model's footrest hangers have a spacer sleeve at their top mount, on the frame arms' bolt (722…749 mm
 * back, 651…678 mm up). Pushed out with the hangers (see above) to 166…202 mm from the middle, they stood
 * alone beside the side panels with nothing under them: the hangers' plates do not reach up there. They go;
 * the arms' bolts end on their bosses (frameArms.ts).
 */
function dropHangerSleeves(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const a = index.array;
  const keep: number[] = [];
  for (let i = 0; i < a.length; i += 3) {
    let out = true;
    for (let j = 0; j < 3 && out; j++) {
      const v = a[i + j];
      const x = p.getX(v) / S;
      const y = p.getY(v) / S;
      const z = Math.abs(p.getZ(v) / S);
      out = x > 718 && x < 753 && y > 647 && y < 682 && z > 160 && z < 206;
    }
    if (!out) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The front mudguard's side stays run down 100…130 mm out, where the fork feet and the caliper mounts now
 * are. They come in to just outside the discs (≈ 80 mm), where the real ones bolt to the inside of the feet.
 */
function narrowFender(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  const z0 = 77 * S;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const a = Math.abs(z);
    if (a > z0) pos.setZ(i, Math.sign(z) * (z0 + (a - z0) * 0.08));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

const key = (name: string): string => name.replace(/[^\x21-\x7e]/g, '');
const OWNERS = new Map<string, string[]>();
for (const [part, names] of Object.entries(NODES)) for (const n of names) OWNERS.set(n, [...(OWNERS.get(n) ?? []), part]);

let meshes: { mesh: THREE.Mesh; parts: string[] }[] | null = null;
let loading: Promise<void> | null = null;

/** Who wants to hear how the download goes (several screens may wait for the same one). */
const progressListeners = new Set<(loaded: number, total: number) => void>();

/** Loads the model (once); `onProgress` hears the bytes so far and in all (0 when unknown). */
export function loadBike(onProgress?: (loaded: number, total: number) => void): Promise<void> {
  if (meshes) return Promise.resolve();
  if (onProgress) progressListeners.add(onProgress);
  loading ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(URL, (e) => progressListeners.forEach((f) => f(e.loaded, e.lengthComputable ? e.total : 0)))
    .then((gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const list: { mesh: THREE.Mesh; parts: string[] }[] = [];
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        let parts: string[] | undefined;
        for (let p: THREE.Object3D | null = m; p && !parts; p = p.parent) parts = OWNERS.get(key(p.name));
        m.geometry.userData.smooth = true; // keep the model's own normals
        m.material = finish(m.material as THREE.MeshStandardMaterial);
        list.push({ mesh: m, parts: parts ?? [FALLBACK] });
      });
      meshes = list;
    })
    .catch((e) => {
      loading = null;
      throw e;
    })
    .finally(() => progressListeners.clear());
  return loading;
}

export const bikeLoaded = (): boolean => meshes !== null;

type Look = THREE.MeshPhysicalMaterialParameters & { glow?: string };
/**
 * The factory paint: red metallic. A base full of fine aluminium flake (metal, a little rough: the flake
 * scatters the light into a soft glow round each highlight) under a deep, mirror-smooth clear coat that
 * draws the studio lights as long sharp streaks. The colour panel repaints it.
 */
export const FACTORY_RED = '#9a0911';
const paint = (color: string): Look => ({ color, metalness: 0.72, roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 });
const lens = (color: string, glow: string): Look => ({ color, metalness: 0, roughness: 0.12, emissive: glow, emissiveIntensity: 1, glow });

/**
 * The finish of every material of the model, by name: the file only has rough colours (tyres as shiny as
 * metal, white "metals"). The bodywork is red metallic (the colour panel repaints it). Paint gets a clear coat, metals their own colour and gloss, lights glow.
 */
const LOOKS: Record<string, Look> = {
  body_red_paint: paint(FACTORY_RED),
  'body_red_paint.005': paint(FACTORY_RED),
  'body_red_paint.002': paint(FACTORY_RED),
  'body_red_paint.004': paint(FACTORY_RED),
  'body_red_paint.001': { color: '#0b1a3a', metalness: 0.3, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 },
  body_black_paint: { color: '#0e0f11', metalness: 0.3, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06 },
  Material_black_plastic: { color: '#121314', metalness: 0, roughness: 0.62 },
  hard_plastic_black: { color: '#1a1b1d', metalness: 0.05, roughness: 0.55 },
  rubber_tyre: { color: '#161617', metalness: 0, roughness: 0.88 },
  heavy_mattle: { color: '#a3a8ae', metalness: 1, roughness: 0.34 },
  polish_matle: { color: '#c9ccd0', metalness: 1, roughness: 0.2 },
  'polish_matle.001': { color: '#d9dcdf', metalness: 1, roughness: 0.12 },
  'Material.038': { color: '#7d8187', metalness: 0.95, roughness: 0.3 },
  'Material.035': { color: '#2e2f33', metalness: 0.65, roughness: 0.48 },
  'Material.030': { color: '#8d7c63', metalness: 1, roughness: 0.32 },
  'Material.031': { color: '#8e8478', metalness: 1, roughness: 0.26 },
  'Material.029': { color: '#e0b400', metalness: 0.2, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 },
  'Material.026': { color: '#cf9a1c', metalness: 1, roughness: 0.2 },
  'Material.028': { color: '#d8c27a', metalness: 1, roughness: 0.28 },
  'Material.027': { color: '#eceef0', metalness: 1, roughness: 0.12 },
  'Material.037': lens('#ffffff', '#e8f2ff'),
  'glass.004': lens('#ff3030', '#d0100c'),
  'Material.034': { color: '#1a1b1d', metalness: 0.2, roughness: 0.4 },
  mirror: { color: '#dfe3e7', metalness: 1, roughness: 0.03 },
  'mirror.001': { color: '#dfe3e7', metalness: 1, roughness: 0.03 },
};

/**
 * Paints that carry the maker's logos as a texture (the tank's wordmark, the shields on the side fairings): shown
 * as plain paint of the same red, so the bike has no brand on it.
 */
const LOGO_PAINTS: Record<string, string> = { 'body_red_paint.004': '#d9241c', 'body_red_paint.002': '#e0121f' };

/** Replaces a material of the file by its finished version (glass by plain see-through: no extra render pass). */
function finish(src: THREE.MeshStandardMaterial): THREE.Material {
  const phys = src as THREE.MeshPhysicalMaterial;
  if (phys.transmission > 0) {
    const glass = new THREE.MeshPhysicalMaterial({ name: src.name, color: '#e9eef2', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false, clearcoat: 1 });
    glass.userData.noCap = true;
    return glass;
  }
  const { glow, ...look } = LOOKS[src.name] ?? {};
  const m = new THREE.MeshPhysicalMaterial({
    name: src.name,
    color: LOGO_PAINTS[src.name] ? new THREE.Color(LOGO_PAINTS[src.name]) : src.color,
    map: LOGO_PAINTS[src.name] ? null : src.map,
    normalMap: src.normalMap,
    roughnessMap: src.roughnessMap,
    metalnessMap: src.metalnessMap,
    aoMap: src.aoMap,
    alphaMap: src.alphaMap,
    transparent: src.transparent,
    opacity: src.opacity,
    alphaTest: src.alphaTest,
    side: src.side,
    metalness: src.metalness,
    roughness: src.roughness,
    ...look,
  });
  // Paint and bright metal reflect the studio a little more than the rest (the gloss of the gear models).
  if (look.envMapIntensity === undefined) m.envMapIntensity = m.clearcoat >= 0.9 ? 1.3 : m.metalness >= 0.9 ? 1.2 : 1;
  if (glow) m.userData.glow = new THREE.Color(glow);
  m.userData.noCap = true; // thin shells: a section shows what is inside, not a cut face
  return m;
}

/**
 * The surface finish of a material, as on the gear models: nothing is perfectly smooth. Paint gets a faint
 * orange peel under the clear coat, metals their grain, plastic and rubber their texture; glass, lights and
 * mirrors stay clean.
 */
function surface(m: THREE.MeshPhysicalMaterial): Finish | null {
  if (m.transparent || m.userData.glow || (m.metalness > 0.9 && m.roughness < 0.06)) return null;
  if (m.clearcoat >= 0.9) return FINISHES.carPaint;
  if (m.name === 'rubber_tyre' || m.roughness > 0.85) return FINISHES.rubber;
  if (m.metalness >= 0.9) return m.roughness <= 0.15 ? FINISHES.polished : m.roughness <= 0.28 ? FINISHES.ground : FINISHES.cast;
  if (m.metalness >= 0.5) return FINISHES.cast;
  return FINISHES.plastic;
}

/** Part-specific finishes (same material in the file, other surface on the bike). */
const PART_LOOKS: Record<string, Record<string, Look>> = {
  seat: { body_black_paint: { color: '#151516', metalness: 0, roughness: 0.92, clearcoat: 0 } },
  // The front frame casting: satin cast aluminium like its rear arms (frameArms.ts), not mirror chrome.
  frame: { 'Material.038': { color: '#8d939b', metalness: 1, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.5 } },
  swingarm: { hard_plastic_black: { color: '#26272a', metalness: 0.7, roughness: 0.42 } },
  screen: { 'glass.005': { color: '#4a545e', opacity: 0.42 } },
  // Headlights (headlights.ts): clear covers and lenses, dark smoked-chrome reflectors (the eyes read as dark
  // slits, as on a modern sportbike) and a gloss black housing.
  nose: {
    'glass.005': { color: '#eef4ff', opacity: 0.14 },
    'Material.027': { color: '#3b4048', metalness: 1, roughness: 0.14 },
    hard_plastic_black: { color: '#08090b', metalness: 0.4, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 },
    // The ram-air duct seen through the screen: matt black moulding (bare gold metal in the file).
    'Material.028': { color: '#141518', metalness: 0, roughness: 0.58, clearcoat: 0 },
  },
};

/** The triangles of a geometry on one side of the bike (centroid left of the middle or right of it). */
const halves = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry[]>();
function half(mesh: THREE.Mesh, left: boolean): THREE.BufferGeometry {
  const geo = mesh.geometry;
  let pair = halves.get(geo);
  if (!pair) {
    const pos = geo.attributes.position;
    const index = geo.index ?? new THREE.BufferAttribute(Uint32Array.from({ length: pos.count }, (_, i) => i), 1);
    const toScene = TO_SCENE.clone().multiply(mesh.matrixWorld);
    const v = new THREE.Vector3();
    const l: number[] = [];
    const r: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      let z = 0;
      for (let j = 0; j < 3; j++) z += v.fromBufferAttribute(pos, index.getX(i + j)).applyMatrix4(toScene).z;
      (z < 0 ? l : r).push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    }
    pair = [l, r].map((ids) => {
      const g = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(geo.attributes)) g.setAttribute(name, attr);
      g.setIndex(ids);
      g.userData.smooth = true;
      return g;
    });
    halves.set(geo, pair);
  }
  return pair[left ? 0 : 1];
}

/** Parts in carbon fibre: their file colour gives way to a 2×2 twill under a clear coat (look.ts, FINISHES.carbon). */
const CARBON_PARTS = new Set(['fender']);

/** A geometry with plain float position / normal / uv (the file's are quantised), moved by `mtx`. */
function baked(geo: THREE.BufferGeometry, mtx: THREE.Matrix4, withUv: boolean): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const float = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number): THREE.BufferAttribute => {
    const arr = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) arr[i * size + c] = a.getComponent(i, c);
    return new THREE.BufferAttribute(arr, size);
  };
  const pos = geo.attributes.position;
  out.setAttribute('position', float(pos, 3));
  if (geo.attributes.normal) out.setAttribute('normal', float(geo.attributes.normal, 3));
  if (withUv) out.setAttribute('uv', geo.attributes.uv ? float(geo.attributes.uv, 2) : new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  out.setIndex(geo.index ? Array.from(geo.index.array as ArrayLike<number>) : Array.from({ length: pos.count }, (_, i) => i));
  out.applyMatrix4(mtx);
  if (!geo.attributes.normal) out.computeVertexNormals();
  return out;
}

/**
 * The meshes of a part, merged into one geometry per material and already in scene units (a few draw calls
 * instead of dozens, one shader per material). Made once, shared by every scene that shows the part.
 */
const merged = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material }[]>();
function mergedPart(id: string): { geometry: THREE.BufferGeometry; material: THREE.Material }[] {
  let list = merged.get(id);
  if (list) return list;
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const { mesh, parts } of meshes!) {
    if (!parts.includes(id)) continue;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (DROP[id]?.includes(src.name)) continue;
    const geo = id === 'sideL' || id === 'sideR' ? half(mesh, id === 'sideL') : mesh.geometry;
    const withUv = !!(src.map || src.normalMap || src.roughnessMap || src.metalnessMap || src.aoMap || src.alphaMap);
    const g = baked(geo, new THREE.Matrix4().multiplyMatrices(TO_SCENE, mesh.matrixWorld), withUv);
    groups.set(src, [...(groups.get(src) ?? []), g]);
  }
  if (id === 'wheelR' || id === 'wheelF') {
    // Every piece of a wheel onto its tyre's axis, so it turns true (wheelAxle.ts).
    const tyre = [...groups].find(([m]) => m.name === 'rubber_tyre')?.[1][0];
    if (tyre) onTyreAxis([...groups.values()].flat(), tyre);
  }
  // The model's rear disc lies in the middle of the wheel, between the spokes, where no caliper can reach it:
  // it goes out onto its carrier on the right of the hub, into the caliper (swingarm.ts, rearCaliper). Across
  // the bike from the tyre's middle: the wheel is centred on its tyre later (bikePart).
  const tyreZ = (): number => {
    const t = [...groups].find(([m]) => m.name === 'rubber_tyre')?.[1][0];
    t?.computeBoundingBox();
    return t ? (t.boundingBox!.min.z + t.boundingBox!.max.z) / 2 : 0;
  };
  if (id === 'wheelR')
    for (const [m, geos] of groups)
      if (m.name === 'polish_matle.001')
        for (const g of geos) {
          g.computeBoundingBox();
          const b = g.boundingBox!;
          g.translate(0, 0, tyreZ() + REAR_DISC_Z * S - (b.min.z + b.max.z) / 2);
        }
  // The black heat shield the model wraps round the header pipes under the seat runs through the pipes and the
  // shock: it is left out (it is the one of the frame's black plastics that lies wholly below the seat tray).
  if (id === 'frame')
    for (const [m, geos] of groups)
      if (m.name === 'hard_plastic_black')
        groups.set(
          m,
          geos.filter((g) => {
            g.computeBoundingBox();
            return g.boundingBox!.max.y > 700 * S;
          }),
        );
  // The rear brake's master cylinder lay across behind the engine, out of the pedal's reach: rebuilt upright
  // over the pedal (brakes.ts, rearMaster). Its body is a piece of its own among the exhaust's.
  if (id === 'exhaust')
    for (const [m, geos] of groups)
      if (m.name === 'Material.030')
        groups.set(
          m,
          geos.filter((g) => {
            g.computeBoundingBox();
            const b = g.boundingBox!;
            return !(b.min.x > 480 * S && b.max.x < 600 * S && b.max.y < 540 * S);
          }),
        );
  // The nose's inner duct walls beside the steering head (a black piece of their own, 1108…1268 mm forward):
  // the frame's head runs through them on both sides and through their roof. They are left out; the frame's
  // head shows behind the fork legs in their place.
  if (id === 'nose')
    for (const [m, geos] of groups)
      if (m.name === 'hard_plastic_black')
        groups.set(
          m,
          geos.filter((g) => {
            g.computeBoundingBox();
            const b = g.boundingBox!;
            return !(b.min.x > 1100 * S && b.max.x < 1275 * S && b.min.y > 680 * S && b.max.y < 885 * S);
          }),
        );
  for (const [m, geos] of groups) if (!geos.length) groups.delete(m);
  const placed = new Set<Nudge>();
  list = [...groups].map(([material, geos]) => {
    const geometry = geos.length === 1 ? geos[0] : mergeGeometries(geos)!;
    if (id === 'rearsets') widenRearsets(geometry);
    if (id === 'fender') narrowFender(geometry);
    if (id === 'frame' && material.name === 'heavy_mattle') dropModelArms(geometry); // see frameArms.ts
    if (id === 'frame' && material.name === 'Material_black_plastic') dropOldMasterBoot(geometry);
    // Out of the legs' way as the bars turn (fork.ts): the air duct between them, and the edges beside them.
    if (id === 'frame' && material.name === 'Material.038') {
      squashFairingStay(geometry); // first: its new end is then taken in out of the legs' sweep too
      clearSteeringSweep(geometry, 'in');
      tuckUnderPanels(geometry);
    }
    if (id === 'sideL' || id === 'sideR') clearSteeringSweep(geometry, 'out');
    if ((id === 'frame' || id === 'nose') && material.name === 'Material_black_plastic') clearSteeringSweep(geometry, 'back');
    if (id === 'nose' && material.name === 'Material_black_plastic') clearRadiatorSeam(geometry);
    if (id === 'frame' && material.name === 'Material_black_plastic') breakEdgeStrip(geometry);
    if ((id === 'sideL' || id === 'sideR') && material.name === 'body_red_paint') clearEdgeStrip(geometry);
    if (id === 'frame' && material.name === 'body_black_paint') shortenTrayFront(geometry);
    if (id === 'frame' && material.name === 'body_black_paint') underSeat(geometry, 4);
    if (id === 'frame' && material.name === 'hard_plastic_black') {
      underSeat(geometry, 4.4); // just under the tray's side plates, which rest on it there
      dropWhere(geometry, (c) => c.x > 480); // see underTail
    }
    if (id === 'frame' && material.name === 'Material_black_plastic') clearCrankcase(geometry);
    if ((id === 'sideL' || id === 'sideR') && (material.name === 'body_red_paint' || material.name === 'livery'))
      openPanelFloor(geometry);
    if (id === 'tank' && material.name === 'body_red_paint.005') liftTankEdge(geometry);
    // Out of the way of the front sprocket's cover and the chain (guards.ts).
    if (id === 'belly') clearFinalDrive(geometry, 'belly');
    if (id === 'belly') dropWhere(geometry, inFrontPipe); // where the front pipe runs under the engine
    if (id === 'radiator' && material.name === 'hard_plastic_black') easeHoseOffBlock(geometry);
    if (id === 'sideL') clearFinalDrive(geometry, 'side');
    if (id === 'rearsets' && material.name === 'heavy_mattle') {
      dropHangerSleeves(geometry);
      clearFinalDrive(geometry, 'under');
      clearArmTop(geometry, 5);
    }
    if (id === 'swingarm' && material.name === 'heavy_mattle') slimPivotNut(geometry);
    if (id === 'bars' && material.name === 'hard_plastic_black') seatUnderTopClamp(geometry);
    if (id === 'exhaust' && material.name === 'Material.030') {
      dropRearHeaders(geometry); // see silencer.ts
      dropFrontHeaders(geometry);
    }
    if (id === 'engine' && material.name === 'Material.030') dropCoverBacks(geometry);
    // The floors across the throttle bodies' throats: the butterflies swing through there (throttle.ts).
    if (id === 'engine' && material.name === 'Material_black_plastic')
      dropWhere(geometry, (c) => THROAT_FLOORS.some((f) => Math.abs(c.y - f.y) < 1.2 && BORE_Z.some((z) => Math.hypot(c.x - f.x, c.z - z) < 31)));
    if (id === 'tail' && material.name !== 'body_red_paint' && material.name !== 'Material.034') dropPlateHanger(geometry);
    if (id === 'tail' && material.name === 'body_black_paint') underTail(geometry);
    if (id === 'tail' && material.name === 'hard_plastic_black') insideSeatRim(geometry);
    if (id === 'tail' && material.name === 'body_red_paint') clearSeatTabs(geometry);
    if (id === 'seat' && material.name === 'body_black_paint') fitSeatBase(geometry);
    for (const n of NUDGES) if (n.part === id && n.material === material.name && nudge(geometry, n)) placed.add(n);
    // Last, once the pieces are in place: what still runs into the engine (see dropIntoEngine).
    if (id === 'belly' || id === 'exhaust') dropIntoEngine(geometry, id === 'exhaust' ? 'below-ports' : 'all');
    // The belly's edge by the rear headers runs into them: what passes through them is left out, in their
    // shadow as in the engine's.
    if (id === 'belly') dropIntoEngine(geometry, 'all', 'exhaust');
    geometry.userData.smooth = true; // keep the model's own normals
    geometry.userData.keep = true; // shared: no scene disposes it
    return { geometry, material };
  });
  // The engine's shell out of the room its moving parts take, all its meshes at once (clearMovingRoom).
  // The gold covers (Material.030, dropCoverBacks) keep their own shape, but what stands on them is held.
  if (id === 'engine') for (const l of list) if (l.material.name === 'Material.035') carveElectricRoom(l.geometry);
  if (id === 'engine') clearMovingRoom(list.map((l) => l.geometry), list.map((l) => l.material.name !== 'Material.030'));
  list = list.filter((l) => !l.geometry.index || l.geometry.index.count > 0); // a material whose pieces all went
  // Several of the model's materials share a name: a piece is in one of them.
  for (const n of NUDGES) if (n.part === id && !placed.has(n)) console.warn(`nudge: no piece of ${n.part}/${n.material} at ${n.at}`);
  merged.set(id, list);
  return list;
}

/**
 * The opening in each side panel behind the tank, through which the frame casting's rear arm shows on its way
 * down to the engine's rear mount: its upper and lower edges (x, y, |z| in mm, front to back). The panel
 * leans out towards the bottom: the lower edge stands 20…30 mm further out than the upper one.
 */
const OPENING_TOP: [number, number, number][] = [
  [778, 727, 121],
  [798, 724, 127],
  [813, 728, 132],
  [828, 737, 136],
  [852, 750, 138],
  [886, 764, 140],
  [925, 776, 142],
  [956, 782, 144],
  [970, 782, 145],
  [980, 773, 153],
  [992, 764, 160],
  [1011, 747, 167],
];
const OPENING_LOW: [number, number, number][] = [
  [778, 660, 132],
  [812, 671, 138],
  [846, 684, 144],
  [915, 710, 167],
  [948, 719, 169],
  [979, 725, 167],
  [1011, 727, 169],
];

/** y and |z| of an edge at x (linear between its points), or null off its ends. */
function along(edge: [number, number, number][], x: number): [number, number] | null {
  if (x < edge[0][0] || x > edge[edge.length - 1][0]) return null;
  let i = 1;
  while (edge[i][0] < x) i++;
  const [x0, y0, z0] = edge[i - 1];
  const [x1, y1, z1] = edge[i];
  const f = (x - x0) / (x1 - x0 || 1);
  return [y0 + (y1 - y0) * f, z0 + (z1 - z0) * f];
}

/**
 * The arm stood 15…20 mm out of the opening, over the panel round its upper edge and the stickers there: it
 * looked laid on the panel. It is drawn in to `GAP` under the face the opening's edges span (and under the
 * panel above the upper edge, which only rises further out from there), on both sides: now it shows through
 * the opening, set into it.
 */
function tuckUnderPanels(geo: THREE.BufferGeometry): void {
  const GAP = 3;
  // The arm's triangles are large: one spanning a corner of the opening (its upper edge turns down sharply at
  // the back) bulged through the panel between its tucked corners. Each corner goes under the lowest face
  // within WINDOW mm either way, and those up to MARGIN mm past the opening's ends are taken in as at its ends.
  const WINDOW = 20;
  const MARGIN = 12;
  const first = OPENING_TOP[0][0];
  const last = OPENING_TOP[OPENING_TOP.length - 1][0];
  const clamp = (x: number): number => Math.min(last, Math.max(first, x));
  // The opening's face at (x, y): from the lower edge up to the upper one, then the panel's own level above it.
  const faceAt = (x: number, y: number): number | null => {
    const top = along(OPENING_TOP, clamp(x))!;
    const low = along(OPENING_LOW, clamp(x))!;
    if (y < low[0]) return null;
    const f = Math.min(1, (y - low[0]) / (top[0] - low[0]));
    return low[1] + (top[1] - low[1]) * f;
  };
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    if (x < first - MARGIN || x > last + MARGIN) continue;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (y > along(OPENING_TOP, clamp(x))![0] + 60) continue;
    const faces = [x - WINDOW, x, x + WINDOW].map((xx) => faceAt(xx, y));
    if (faces.some((f) => f === null)) continue;
    const face = Math.min(...(faces as number[]));
    if (Math.abs(z) <= face - GAP || Math.abs(z) > face + 40) continue;
    p.setZ(i, Math.sign(z) * (face - GAP) * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The frame casting reaches forward past the steering head into the nose (to 1423 mm), a stay under the
 * nose's inner panels that it ran through. Everything ahead of 1300 mm is brought back to there: the stay ends
 * flat under the panels, ahead of the steering head and clear of the fork legs' sweep.
 */
const STAY_END = 1300;
function squashFairingStay(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getX(i) > STAY_END * S) p.setX(i, STAY_END * S);
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Low on each side of the nose, where its black inner panel meets the frame's black panel round the radiator
 * (1183…1195 mm forward, 640…660 mm up, 118…140 mm out), a fold of the nose's panel lay on the frame panel's
 * edge strip and crossed it. The fold comes 4 mm forward, square to that strip, onto its face.
 */
function clearRadiatorSeam(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  const move = new THREE.Vector3(0.91, 0.42, 0).normalize().multiplyScalar(4 * S);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = Math.abs(p.getZ(i) / S);
    if (x > 1183 && x < 1195 && y > 640 && y < 660 && z > 118 && z < 140) p.setXY(i, p.getX(i) + move.x, p.getY(i) + move.y);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/** A triangle's corners, in the scene's units. */
type Tri = [THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** The triangles of `geo` (indexed or not). */
function trianglesOf(geo: THREE.BufferGeometry): Tri[] {
  const p = geo.attributes.position;
  const index = geo.index?.array;
  const n = index ? index.length / 3 : p.count / 3;
  const out: Tri[] = [];
  for (let t = 0; t < n; t++) {
    const at = (j: number) => new THREE.Vector3().fromBufferAttribute(p, index ? index[t * 3 + j] : t * 3 + j);
    out.push([at(0), at(1), at(2)]);
  }
  return out;
}

const segRay = new THREE.Ray();
const segHit = new THREE.Vector3();
/** Whether the segment a…b passes through the triangle t. */
function segmentCrosses(a: THREE.Vector3, b: THREE.Vector3, t: Tri): boolean {
  const length = a.distanceTo(b);
  if (length < 1e-9) return false;
  segRay.origin.copy(a);
  segRay.direction.subVectors(b, a).divideScalar(length);
  const hit = segRay.intersectTriangle(t[0], t[1], t[2], false, segHit);
  return !!hit && a.distanceTo(hit) <= length;
}

/** Whether two triangles pass through each other (an edge of one goes through the other). */
function trianglesCross(p: Tri, q: Tri): boolean {
  for (let i = 0; i < 3; i++) {
    if (segmentCrosses(p[i], p[(i + 1) % 3], q)) return true;
    if (segmentCrosses(q[i], q[(i + 1) % 3], p)) return true;
  }
  return false;
}

/** A part's triangles in 20 mm cells, to find what runs into it (the engine, the exhaust); built once. */
const partCells = new Map<string, Map<string, { tri: Tri; box: THREE.Box3 }[]>>();
function cellsOfPart(id: string): Map<string, { tri: Tri; box: THREE.Box3 }[]> {
  let cells = partCells.get(id);
  if (cells) return cells;
  cells = new Map();
  for (const { geometry } of mergedPart(id))
    for (const tri of trianglesOf(geometry)) {
      const entry = { tri, box: new THREE.Box3().setFromPoints(tri) };
      cellsOf(entry.box, (key) => {
        const list = cells!.get(key);
        if (list) list.push(entry);
        else cells!.set(key, [entry]);
      });
    }
  partCells.set(id, cells);
  return cells;
}
const CELL = 20 * S;
function cellsOf(box: THREE.Box3, visit: (key: string) => void): void {
  for (let x = Math.floor(box.min.x / CELL); x <= Math.floor(box.max.x / CELL); x++)
    for (let y = Math.floor(box.min.y / CELL); y <= Math.floor(box.max.y / CELL); y++)
      for (let z = Math.floor(box.min.z / CELL); z <= Math.floor(box.max.z / CELL); z++) visit(`${x},${y},${z}`);
}

/**
 * The belly pan and the exhaust came with the model wrapped close round its engine, and in places they run
 * into it (or into the room the engine's moving parts take): the belly's upper edge through the clutch cover and the back of the crankcase on the right and the
 * generator cover on the left, its floor's edge up into the sump, the pipes under the engine
 * into the sump and the bottom of the crankcase. Each triangle of theirs that passes through one of the
 * engine's is left out: they all lie in the engine's shadow (behind its covers, inside the sump or the box),
 * and no other triangle meets the engine, so nothing passes through it any more. The header pipes stay seated
 * in their ports (`below-ports`), the way they are bolted on: cut there, they would stand off the head.
 */
function dropIntoEngine(geo: THREE.BufferGeometry, where: 'all' | 'below-ports', into = 'engine'): void {
  const cells = cellsOfPart(into);
  const keep: number[] = [];
  const index = geo.index?.array;
  trianglesOf(geo).forEach((tri, t) => {
    const box = new THREE.Box3().setFromPoints(tri);
    const seated = where === 'below-ports' && inPort(box); // kept: a header in its port
    // Also what reaches into the room of the engine's moving parts: the belly's upper edge lay in the inner
    // walls of the crankcase, now left out (clearMovingRoom), by the primary drive and the gear drum.
    let crosses = !seated && into === 'engine' && reachesMovingRoom(tri);
    cellsOf(box, (key) => {
      if (crosses || seated) return;
      for (const e of cells.get(key) ?? [])
        if (e.box.intersectsBox(box) && trianglesCross(tri, e.tri)) {
          crosses = true;
          return;
        }
    });
    if (!crosses) for (let j = 0; j < 3; j++) keep.push(index ? index[t * 3 + j] : t * 3 + j);
  });
  const before = pieceSizes(geo, geo.index ? [...geo.index.array] : [...Array(geo.attributes.position.count).keys()]);
  const after = pieceSizes(geo, keep);
  // Crumbs: the odd triangle cut off from its piece, inside the engine with nothing to hold it.
  const crumb = (t: number) => after.size[t] <= 2 && before.sizeOf(keep, t) > 2;
  const kept: number[] = [];
  for (let t = 0; t < keep.length / 3; t++) if (!crumb(t)) kept.push(keep[t * 3], keep[t * 3 + 1], keep[t * 3 + 2]);
  geo.setIndex(kept);
}

/**
 * The size of each triangle's piece (the triangles joined to it through shared corners) for the triangles
 * `tris` (corner indices, three a triangle) of `geo`; `sizeOf` gives the piece size, in this set, of a
 * triangle of another set over the same corners.
 */
function pieceSizes(geo: THREE.BufferGeometry, tris: number[]): { size: number[]; sizeOf: (other: number[], t: number) => number } {
  const p = geo.attributes.position;
  const ids = new Map<string, number>();
  const parent: number[] = [];
  const corner = (i: number) => {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = parent.length;
      ids.set(key, id);
      parent.push(id);
    }
    return id;
  };
  const root = (x: number): number => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  };
  for (let t = 0; t < tris.length / 3; t++) {
    const a = root(corner(tris[t * 3]));
    parent[root(corner(tris[t * 3 + 1]))] = a;
    parent[root(corner(tris[t * 3 + 2]))] = a;
  }
  const count = new Map<number, number>();
  for (let t = 0; t < tris.length / 3; t++) {
    const r = root(corner(tris[t * 3]));
    count.set(r, (count.get(r) ?? 0) + 1);
  }
  const size: number[] = [];
  for (let t = 0; t < tris.length / 3; t++) size.push(count.get(root(corner(tris[t * 3])))!);
  return { size, sizeOf: (other, t) => count.get(root(corner(other[t * 3]))) ?? 0 };
}

/** The exhaust ports, front (ahead of 900 mm) and rear (above 520 mm), where the headers are seated in the head. */
function inPort(box: THREE.Box3): boolean {
  const x = (box.min.x + box.max.x) / 2 / S;
  const y = (box.min.y + box.max.y) / 2 / S;
  return (x > 900 && y > 480) || (y > 520 && x < 900);
}

/** Drops the triangles of `geo` whose middle (mm) passes `test`. */
function dropWhere(geo: THREE.BufferGeometry, test: (c: THREE.Vector3) => boolean): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const a = index.array;
  const keep: number[] = [];
  const c = new THREE.Vector3();
  for (let i = 0; i < a.length; i += 3) {
    c.set(0, 0, 0);
    for (let j = 0; j < 3; j++) c.add(new THREE.Vector3(p.getX(a[i + j]), p.getY(a[i + j]), p.getZ(a[i + j])));
    if (!test(c.divideScalar(3 * S))) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(keep);
}

/**
 * The coolant pipe along the left end of the front cylinder bank (about 820…940 mm forward, 490…590 up) ran
 * 3 mm into the end of the cylinder block that now closes the bank (cylinderBlock.ts): it is bent out to the
 * left by up to 7 mm there, easing back to where it was 80 mm away, so it stays whole and joined.
 */
function easeHoseOffBlock(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (z < -125 || z > -90) continue;
    const d = Math.hypot(x - 888, y - 532) / 80;
    if (d >= 1) continue;
    const w = (1 - d * d) ** 2;
    p.setZ(i, (z - 7 * w) * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The black strip along the fairing's front edge (a piece of the frame's black plastic) runs down from the side
 * panel past the seam with the belly, through the two panels' inward lips there (1075…1140 mm forward, 340…378
 * mm up). It is broken at the lips: the panels' seam covers the gap.
 */
function breakEdgeStrip(geo: THREE.BufferGeometry): void {
  dropWhere(geo, (c) => c.x > 1075 && c.x < 1140 && c.y > 340 && c.y < 378 && Math.abs(c.z) > 80);
}

/**
 * Behind that strip, the inner corner of each side panel's lip at the seam (1127…1141 mm forward, 79 mm out)
 * reached through the cross panel behind the radiator: it is taken out to 94…95 mm, beside it.
 */
function clearEdgeStrip(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  const corners: [THREE.Vector3, number][] = [
    [new THREE.Vector3(1141.3, 372.5, 78.6), 95],
    [new THREE.Vector3(1127, 369.2, 79.6), 94],
  ];
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), Math.abs(p.getZ(i))).divideScalar(S);
    for (const [at, z] of corners) if (v.distanceTo(at) < 1.5) p.setZ(i, Math.sign(p.getZ(i)) * z * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The side plates of the tray under the seat (the frame's black paint) ran forward into the side panels beside
 * the tank (to 762 mm): they now end at 716 mm, just behind the panels' edge.
 */
function shortenTrayFront(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (p.getX(i) > 716 * S && p.getY(i) > 700 * S && Math.abs(p.getZ(i)) > 95 * S) p.setX(i, 716 * S);
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The seat's base sits 2…8 mm down into the tray's upper edges (400…540 mm forward). Its lower edge falls from
 * 754 mm up at 410 mm forward to 734 mm at 510 mm; the tray's edges are brought down to `gap` mm under that line.
 */
function underSeat(geo: THREE.BufferGeometry, gap: number): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    if (x < 400 || x > 540 || Math.abs(p.getZ(i)) < 60 * S) continue;
    const limit = 734.4 + (510 - x) * 0.2 - gap;
    if (p.getY(i) > limit * S) p.setY(i, limit * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The tail's black inner tray and the frame's black plastic cover under the seat lie in one another from 480 mm
 * forward, and both run on down into the engine's black box behind the cylinders. The cover is left out there
 * (wholly inside the tray: see mergedPart); the tray keeps 90 mm out from the middle beside the seat's side
 * plates (415…600 mm forward), stops at 555 mm forward below 720 mm up (the box hides the rest), and its top
 * edge under the seat's back stays 3 mm under the seat (250…430 mm forward).
 */
function underTail(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (x > 415 && x < 600 && y > 685 && y < 755 && Math.abs(z) > 90) p.setZ(i, Math.sign(z) * 90 * S);
    if (x > 250 && x < 430 && Math.abs(z) > 95) p.setY(i, Math.min(y, 792 - (x - 267) * 0.27 - 3) * S);
  }
  p.needsUpdate = true;
  dropWhere(geo, (c) => c.x > 555 && c.y < 720);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/** Moves every vertex of `geo` by `fn`, which changes the point it is given (mm). */
function reshape(geo: THREE.BufferGeometry, fn: (q: THREE.Vector3) => void): void {
  const p = geo.attributes.position;
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    fn(q.fromBufferAttribute(p, i).divideScalar(S));
    p.setXYZ(i, q.x * S, q.y * S, q.z * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/** Takes a point in to at most `limit` mm from the bike's middle plane. */
const within = (q: THREE.Vector3, limit: number): void => {
  if (Math.abs(q.z) > limit) q.z = Math.sign(q.z) * limit;
};

/**
 * The seat's base is a rim standing on the tail (its inner side 98 mm out at the back, 107 mm by 300 mm forward).
 * The tail's inner tray came up inside it but 3…8 mm too wide, through the rim, and its front end ran through the
 * seat's catch on the left: the tray is narrowed to lie inside the rim and clear of the catch.
 */
function insideSeatRim(geo: THREE.BufferGeometry): void {
  reshape(geo, (q) => {
    if (q.x > 200 && q.x < 350) {
      within(q, q.x < 270 ? 97 : 103);
      q.y += q.z > 0 ? 1.8 : 0.8; // up onto the seat, which it carries
    }
    if (q.x > 480 && q.x < 545) within(q, 50);
  });
}

/**
 * The seat's base between the tail's parts: the top of its two back tabs is brought down under the tail's inner tray
 * (160…200 mm forward), and its rim, which stood through the red panels' inner edges 255…310 mm forward, is taken in
 * below the cushion there, back to its own width by 315 mm. (The tabs' sides: see clearSeatTabs.)
 */
function fitSeatBase(geo: THREE.BufferGeometry): void {
  reshape(geo, (q) => {
    if (q.x > 160 && q.x < 200) q.y = Math.min(q.y, Math.max(1024 - q.x, 852));
    if (q.x > 180 && q.x < 250 && Math.abs(q.z) < 101) q.z = Math.sign(q.z) * 101;
    if (q.x > 245 && q.x < 315 && q.y < 838) within(q, 106 + Math.max(0, q.x - 285) * 0.5);
  });
}

/**
 * The red panels' floor reached in over the seat's back tabs (145…168 mm forward) and through their sides: its inner
 * edge now ends beside them (the seat sits 2.5 mm to the right in the model, so further out there). One corner of
 * each panel (275 mm forward, 843 mm up) stood 1 mm up into the seat's cushion: it is brought 3 mm down.
 */
function clearSeatTabs(geo: THREE.BufferGeometry): void {
  reshape(geo, (q) => {
    const edge = q.z > 0 ? 114 : 109;
    if (q.x > 145 && q.x < 168 && q.y > 858 && q.y < 883 && Math.abs(q.z) < edge) q.z = Math.sign(q.z) * edge;
    if (Math.abs(q.x - 275) < 2.5 && q.y > 841 && q.y < 846 && Math.abs(q.z) < 129) q.y -= 3;
  });
}

/**
 * The hose the frame's black plastics run along the right of the crankcase (684…775 mm forward, 522…542 mm up)
 * lay 93…99 mm out, through the case's bosses at 99 mm: it is taken 8 mm out. Its upper end, which met the
 * underside of the box above at 560 mm up, stops just under it.
 */
function clearCrankcase(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = p.getZ(i) / S;
    if (x > 684 && x < 775 && y > 522 && y < 542 && z > 86 && z < 104) p.setZ(i, (z + 8) * S);
    if (x > 688 && x < 700 && z > 100 && y > 559.6) p.setY(i, 559.6 * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Each side panel's floor, the inward flange along its lower edge beside the crankcase (893…970 mm forward,
 * 385…405 mm up), reached 70…95 mm in from the middle, over the case's bolt heads: its inner edge goes out to
 * the panel's skin at 104 mm, out of sight below the belly.
 */
function openPanelFloor(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = Math.abs(p.getZ(i) / S);
    if (x > 893 && x < 970 && y > 385 && y < 405 && z > 70 && z < 95) p.setZ(i, Math.sign(p.getZ(i)) * 104 * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The tank's lower edge at the back (490…690 mm forward, below 776 mm, 50…105 mm out) sat into the frame's
 * black tray under it: it is lifted 6 mm, onto the tray. The side panels still cover it.
 */
function liftTankEdge(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / S;
    const y = p.getY(i) / S;
    const z = Math.abs(p.getZ(i) / S);
    if (x > 490 && x < 690 && y < 776 && z > 50 && z < 105) p.setY(i, p.getY(i) + 6 * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The model's swingarm spindle ends in a flange nut on the left (r 24 mm, 141 to 151 mm out) that reached
 * 0.7 mm into the front sprocket's teeth beside it: it is taken in to r 22.3 round the spindle.
 */
/**
 * The round cover on the steering head (a piece of the bars' black plastic, all within 70 mm of the steering
 * axis) was drawn 7 mm up into the top clamp: its top is brought down along the axis to just under the clamp's
 * underside (636 mm up the axis from the front axle). The ignition lock (the piece well behind the axis) is
 * lifted out of the clamp's back edge.
 */
const IGNITION_UP = 4.2;
function seatUnderTopClamp(geo: THREE.BufferGeometry): void {
  const rake = THREE.MathUtils.degToRad(RAKE_DEG);
  const ux = Math.cos(rake);
  const uy = Math.sin(rake);
  const p = geo.attributes.position;
  const along = (i: number) => -(p.getX(i) / S - FW.x) * uy + (p.getY(i) / S - FW.y) * ux;
  const off = (i: number) => (p.getX(i) / S - FW.x) * ux + (p.getY(i) / S - FW.y) * uy; // across, fore and aft
  const AXIS_OFF = -FORK_OFFSET; // the steering axis runs behind the axle
  let far = false;
  let sum = 0;
  for (let i = 0; i < p.count; i++) {
    if (Math.hypot(off(i) - AXIS_OFF, p.getZ(i) / S) > 70) far = true;
    sum += off(i);
  }
  if (far) {
    // The ignition lock behind the clamp: its nose was drawn 6 mm down into the clamp's back edge; it is
    // lifted along the axis to sit on it.
    if (sum / p.count > AXIS_OFF - 20) return;
    for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) - uy * IGNITION_UP * S, p.getY(i) + ux * IGNITION_UP * S);
    p.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return;
  }
  const TOP = 635.95;
  for (let i = 0; i < p.count; i++) {
    const d = along(i) - TOP;
    if (d > 0) p.setXY(i, p.getX(i) + uy * d * S, p.getY(i) - ux * d * S);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

function slimPivotNut(geo: THREE.BufferGeometry): void {
  const p = geo.attributes.position;
  const k = 0.93;
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) > -135 * S) continue;
    const dx = p.getX(i) - PIVOT.x * S;
    const dy = p.getY(i) - PIVOT.y * S;
    p.setXY(i, PIVOT.x * S + dx * k, PIVOT.y * S + dy * k);
  }
  p.needsUpdate = true;
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Small pieces of the model that hang in the air, a few millimetres off what holds them (found by
 * scripts/collision-audit.ts, `floating`): each is found by its centre and size and moved by the gap onto its
 * support. Centres and moves in mm in the bike frame; `tris` is the piece's triangle count, to be sure.
 */
interface Nudge {
  part: string;
  material: string;
  at: [number, number, number];
  tris: number;
  move: [number, number, number];
}
const NUDGES: Nudge[] = [
  // Engine: bolt heads and bosses on the left case and the cam covers.
  { part: 'engine', material: 'Material.035', at: [792, 335, -83], tris: 38, move: [-4.6, -3.9, 0] },
  { part: 'engine', material: 'Material.035', at: [692, 512, 98], tris: 90, move: [0.3, -3.3, -0.2] },
  { part: 'engine', material: 'Material.035', at: [837, 333, -83], tris: 40, move: [1.5, -1.7, 0] },
  { part: 'engine', material: 'Material.035', at: [816, 322, -83], tris: 64, move: [0.2, -1.6, 0.7] },
  { part: 'engine', material: 'Material.035', at: [623, 675, -27], tris: 112, move: [0.7, -0.8, 0] },
  { part: 'engine', material: 'Material_black_plastic', at: [821, 762, -4], tris: 98, move: [-1.3, -0.2, 2.4] },
  // Rearsets: the left heel plate and a boss on the left hanger, left behind when the hangers moved out.
  { part: 'rearsets', material: 'heavy_mattle', at: [395, 451, -194], tris: 571, move: [1.9, -5, 1.2] },
  { part: 'rearsets', material: 'heavy_mattle', at: [477, 381, -143], tris: 136, move: [0.8, 1.7, -2.3] },
  // Tail: the cap on top of the hump.
  { part: 'tail', material: 'body_black_paint', at: [169, 976, 0], tris: 348, move: [-1.3, 2.3, -1.1] },
];

/** Moves the connected piece of `geo` described by `n` (vertices welded by position); false if it is not there. */
function nudge(geo: THREE.BufferGeometry, n: Nudge): boolean {
  const pos = geo.attributes.position;
  const index = geo.index;
  const count = index ? index.count : pos.count;
  const vi = (i: number): number => (index ? index.getX(i) : i);
  // Weld by position, then join the vertices of each triangle.
  const weld = new Map<string, number>();
  const parent: number[] = [];
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const node = new Int32Array(pos.count);
  for (let v = 0; v < pos.count; v++) {
    const key = `${Math.round(pos.getX(v) / S / 0.01)},${Math.round(pos.getY(v) / S / 0.01)},${Math.round(pos.getZ(v) / S / 0.01)}`;
    let id = weld.get(key);
    if (id === undefined) {
      id = parent.length;
      parent.push(id);
      weld.set(key, id);
    }
    node[v] = id;
  }
  for (let t = 0; t < count; t += 3) {
    const a = find(node[vi(t)]);
    parent[find(node[vi(t + 1)])] = a;
    parent[find(node[vi(t + 2)])] = a;
  }
  const pieces = new Map<number, { tris: number; box: THREE.Box3; verts: Set<number> }>();
  const v = new THREE.Vector3();
  for (let t = 0; t < count; t += 3) {
    const r = find(node[vi(t)]);
    let p = pieces.get(r);
    if (!p) pieces.set(r, (p = { tris: 0, box: new THREE.Box3(), verts: new Set() }));
    p.tris++;
    for (let j = 0; j < 3; j++) {
      p.verts.add(vi(t + j));
      p.box.expandByPoint(v.fromBufferAttribute(pos, vi(t + j)));
    }
  }
  const at = new THREE.Vector3(...n.at).multiplyScalar(S);
  for (const p of pieces.values()) {
    if (p.tris !== n.tris || p.box.getCenter(v).distanceTo(at) > 2 * S) continue;
    for (const i of p.verts) pos.setXYZ(i, pos.getX(i) + n.move[0] * S, pos.getY(i) + n.move[1] * S, pos.getZ(i) + n.move[2] * S);
    pos.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return true;
  }
  return false;
}

/**
 * The rubber boot of the model's rear master cylinder and the first bit of the brake line from its outlet go
 * with the cylinder (see above): the new cylinder's own hose joins the line where it rises past them.
 */
function dropOldMasterBoot(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const a = index.array;
  const inBox = (x: number, y: number, z: number, b: number[]): boolean =>
    x > b[0] * S && x < b[1] * S && y > b[2] * S && y < b[3] * S && z > b[4] * S && z < b[5] * S;
  const boot = [385, 506, 425, 497, 55, 92];
  const outlet = [503, 520, 503, 537, 66, 100];
  const keep: number[] = [];
  for (let i = 0; i < a.length; i += 3) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let j = 0; j < 3; j++) {
      x += p.getX(a[i + j]) / 3;
      y += p.getY(a[i + j]) / 3;
      z += p.getZ(a[i + j]) / 3;
    }
    if (!inBox(x, y, z, boot) && !inBox(x, y, z, outlet)) keep.push(a[i], a[i + 1], a[i + 2]);
  }
  geo.setIndex(dropSlivers(geo, keep, [495, 525, 500, 545, 60, 105]));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * The cut leaves a few loose triangles of the line's wall at its edge: drop every piece of fewer than a dozen
 * triangles (pieces joined by shared corners) lying wholly in box `b` (mm).
 */
function dropSlivers(geo: THREE.BufferGeometry, tris: number[], b: number[]): number[] {
  const p = geo.attributes.position;
  const ids = new Map<string, number>();
  const id = (v: number): number => {
    const k = `${Math.round(p.getX(v) * 1e4)},${Math.round(p.getY(v) * 1e4)},${Math.round(p.getZ(v) * 1e4)}`;
    let n = ids.get(k);
    if (n === undefined) ids.set(k, (n = ids.size));
    return n;
  };
  const vid = tris.map(id);
  const up = Array.from({ length: ids.size }, (_, i) => i);
  const root = (i: number): number => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (let i = 0; i < vid.length; i += 3) {
    up[root(vid[i + 1])] = root(vid[i]);
    up[root(vid[i + 2])] = root(vid[i]);
  }
  const count = new Map<number, number>();
  const inside = new Map<number, boolean>();
  for (let i = 0; i < vid.length; i++) {
    const r = root(vid[i]);
    if (i % 3 === 0) count.set(r, (count.get(r) ?? 0) + 1);
    const v = tris[i];
    const ok = p.getX(v) > b[0] * S && p.getX(v) < b[1] * S && p.getY(v) > b[2] * S && p.getY(v) < b[3] * S && p.getZ(v) > b[4] * S && p.getZ(v) < b[5] * S;
    inside.set(r, (inside.get(r) ?? true) && ok);
  }
  const out: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    const r = root(vid[i]);
    if (!(inside.get(r) && count.get(r)! < 12)) out.push(tris[i], tris[i + 1], tris[i + 2]);
  }
  return out;
}

/** Paint of the bodywork (fairings, tank, tail): what the Model tab's colour panel repaints. */
export const PAINT = ['body_red_paint', 'body_red_paint.002', 'body_red_paint.004', 'body_red_paint.005'];

/**
 * The tail's number-plate hanger: the arm from under the tail, the plate holder, the bar with the indicators
 * and the reflector. Race-style, the tail ends bare (the under-tail silencers sit there, silencer.ts). Every
 * piece (joined by shared corners) reaching more than 100 mm behind the rear axle goes; the tail's shell ends
 * 54 mm behind it.
 */
function dropPlateHanger(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const n = p.count;
  const root = new Int32Array(n).map((_, i) => i);
  const find = (i: number): number => {
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  };
  const join = (a: number, b: number): void => {
    root[find(a)] = find(b);
  };
  const at = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(p.getX(i) / S * 10)},${Math.round(p.getY(i) / S * 10)},${Math.round(p.getZ(i) / S * 10)}`;
    const j = at.get(key);
    if (j === undefined) at.set(key, i);
    else join(i, j);
  }
  const a = index.array;
  for (let i = 0; i < a.length; i += 3) {
    join(a[i], a[i + 1]);
    join(a[i], a[i + 2]);
  }
  const back = new Map<number, number>();
  for (let i = 0; i < n; i++) back.set(find(i), Math.min(back.get(find(i)) ?? Infinity, p.getX(i) / S));
  const keep: number[] = [];
  for (let i = 0; i < a.length; i += 3) if ((back.get(find(a[i])) ?? 0) >= -100) keep.push(a[i], a[i + 1], a[i + 2]);
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Where the gear train turns inside the crankcase (mm, bike frame): round each shaft, the cylinder its gears,
 * dog rings and webs sweep, over the length of the shaft they take. The output shaft's gears (up to 44 mm
 * round, the 1st…5th; the 6th and its dog ring less), the input shaft's, the clutch basket on its right end,
 * the primary drive's idler and the crank's webs and counterweights, and its left journal.
 */
const GEAR_TRAIN: { c: { x: number; y: number }; r: number; z0: number; z1: number }[] = [
  { c: CS, r: 46, z0: -25, z1: 78 },
  { c: CS, r: 30, z0: -70, z1: 82 },
  { c: CS, r: 15, z0: -78, z1: 82 },
  { c: MAIN, r: 31, z0: -25, z1: 78 },
  { c: MAIN, r: 24, z0: -36, z1: 82 },
  { c: MAIN, r: 70, z0: 81, z1: 134 },
  { c: IDLER, r: 47, z0: 81, z1: 96 },
  { c: CRANK, r: 64, z0: -84, z1: 92 },
  { c: CRANK, r: 23, z0: -121, z1: -84 },
  // The gear drum, as it turns with its grooves, and the star of its detent (gearbox.ts, shifter).
  { c: DRUM, r: R_DRUM + 1, z0: -46, z1: 73 },
  { c: DRUM, r: 25, z0: 71, z1: 78 },
];

/**
 * The room the engine's moving parts take (mm, bike frame): the gear train's (GEAR_TRAIN), round the shafts,
 * and the top end's (engine.ts), the bores, valves and camshafts, moved out from the crank axis.
 */
const MOVING_ROOM = (() => {
  const z = new THREE.Vector3(0, 0, 1);
  const train = GEAR_TRAIN.map((g) => ({ at: new THREE.Vector3(g.c.x, g.c.y, g.z0), dir: z, t0: 0, t1: g.z1 - g.z0, r: g.r }));
  const top = topEndRooms().map((r) => ({ ...r, at: r.at.clone().add(new THREE.Vector3(CRANK.x, CRANK.y, 0)) }));
  return [...train, ...top];
})();

/**
 * The room of the generator and of the starter, its gears and their cover (electrics.ts, gearCase.ts): a cylinder
 * round each, along the crank (mm, bike frame).
 */
const ELECTRIC_ROOM: { c: { x: number; y: number }; r: number; z0: number; z1: number }[] = [
  { c: CRANK, r: GENERATOR.r + 1.5, z0: -117.5, z1: -83 },
  { c: STARTER, r: STARTER.r + 1.5, z0: -62, z1: 60 },
  // Up to inside their cover's wall, which hides the cut's edge.
  { c: STARTER, r: 15.8, z0: 60, z1: 93.6 },
  { c: STARTER_WHEEL, r: 31.8, z0: 75, z1: 93.6 },
];

/**
 * Makes that room in the engine's shell `geo`. Its walls there are wide faces that reach far past the room and
 * close the case, so they are not left out whole, as clearMovingRoom does: each face that reaches in is split in
 * four, and again, down to `fine` mm, and only what lies inside goes. A small piece (a bolt, a boss, the cap over
 * the gearbox: up to `small` mm from corner to corner) that reaches in goes whole.
 */
function carveElectricRoom(geo: THREE.BufferGeometry, fine = 1.6, small = 95): void {
  const index = geo.index;
  if (!index) return;
  type Vert = number[]; // every attribute of a corner, the position first
  const names = ['position', ...Object.keys(geo.attributes).filter((n) => n !== 'position')];
  const attrs = names.map((n) => geo.attributes[n]);
  const read = (i: number): Vert => attrs.flatMap((a) => Array.from({ length: a.itemSize }, (_, j) => a.getComponent(i, j)));
  const mid = (a: Vert, b: Vert): Vert => a.map((v, i) => (v + b[i]) / 2);
  const length = (a: Vert, b: Vert): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / S;
  const inside = (x: number, y: number, z: number): boolean => ELECTRIC_ROOM.some((r) => z > r.z0 && z < r.z1 && Math.hypot(x - r.c.x, y - r.c.y) < r.r);
  // How much of a face lies inside, over points at most 3 mm apart: none, all, or some.
  const reach = (t: Vert[]): 'none' | 'all' | 'some' => {
    const n = Math.max(2, Math.ceil(Math.max(length(t[0], t[1]), length(t[1], t[2]), length(t[2], t[0])) / 3));
    let hits = 0;
    let count = 0;
    for (let u = 0; u <= n; u++)
      for (let v = 0; u + v <= n; v++) {
        const at = (k: number): number => (t[0][k] * u + t[1][k] * v + t[2][k] * (n - u - v)) / n / S;
        count++;
        if (inside(at(0), at(1), at(2))) hits++;
      }
    return hits === 0 ? 'none' : hits === count ? 'all' : 'some';
  };
  const src = [...index.array];
  const pieces = pieceIds(geo, src);
  const boxes = new Map<number, THREE.Box3>();
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  src.forEach((i, j) => {
    const id = pieces[Math.floor(j / 3)];
    (boxes.get(id) ?? boxes.set(id, new THREE.Box3()).get(id)!).expandByPoint(v.fromBufferAttribute(p, i));
  });
  const state = pieces.map((_, t) => reach([read(src[t * 3]), read(src[t * 3 + 1]), read(src[t * 3 + 2])]));
  const gone = new Set(pieces.filter((id, t) => state[t] !== 'none' && boxes.get(id)!.getSize(v).length() / S < small));
  const keep: number[] = [];
  const added: Vert[] = [];
  const split = (t: Vert[], how: 'none' | 'all' | 'some'): void => {
    if (how === 'all') return;
    if (how === 'none') {
      for (const c of t) keep.push(p.count + added.push(c) - 1);
      return;
    }
    if (Math.max(length(t[0], t[1]), length(t[1], t[2]), length(t[2], t[0])) < fine) return;
    const [a, b, c] = t;
    const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
    for (const q of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) split(q, reach(q));
  };
  pieces.forEach((id, t) => {
    if (gone.has(id)) return;
    const c = [src[t * 3], src[t * 3 + 1], src[t * 3 + 2]];
    if (state[t] === 'none') keep.push(...c);
    else split(c.map(read), state[t]);
  });
  let from = 0;
  names.forEach((n, k) => {
    const a = attrs[k];
    const size = a.itemSize;
    const out = new Float32Array((a.count + added.length) * size);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < size; j++) out[i * size + j] = a.getComponent(i, j);
    added.forEach((q, i) => q.slice(from, from + size).forEach((x, j) => (out[(a.count + i) * size + j] = x)));
    geo.setAttribute(n, new THREE.BufferAttribute(out, size));
    from += size;
  });
  geo.setIndex(keep);
}

const roomD = new THREE.Vector3();
/** Whether a point (mm) lies in the room the engine's moving parts take (MOVING_ROOM). */
function inMovingRoom(x: number, y: number, z: number): boolean {
  return MOVING_ROOM.some((r) => {
    roomD.set(x, y, z).sub(r.at);
    const t = roomD.dot(r.dir);
    return t > r.t0 && t < r.t1 && roomD.addScaledVector(r.dir, -t).length() < r.r;
  });
}
/** Whether a triangle (scene units) reaches into that room: any of its corners or of 12 points over it. */
function reachesMovingRoom(tri: Tri): boolean {
  const n = 4;
  for (let u = 0; u <= n; u++)
    for (let v = 0; u + v <= n; v++) {
      const w = n - u - v;
      const q = (k: 'x' | 'y' | 'z') => (tri[0][k] * u + tri[1][k] * v + tri[2][k] * w) / n / S;
      if (inMovingRoom(q('x'), q('y'), q('z'))) return true;
    }
  return false;
}

/**
 * The model's crankcase and heads have walls and ribs inside, made for its own engine: in a section they ran
 * through the gears of this one (the output shaft's largest straight through a wall behind it), through its
 * cylinder liners, pistons, valves and camshafts. Their faces that reach into the room the moving parts take
 * (MOVING_ROOM: any of the points spread over the face, at most 4 mm apart) are left out of the engine's meshes
 * `geos`; the outer shell, all of it outside that room, is kept. (Where this engine's bores are wider than the
 * model's block, the block is open round them and their skins show.) So are what was left of a rib cut off its
 * wall, and the bolts, bits and slivers that stood on a face now gone and are left standing on nothing
 * (orphans): no corner of theirs within 0.6 mm of a face of another piece, in any of the meshes. All of them at once: a piece of one
 * mesh may stand on a piece of another. Only the meshes marked in `cut` are cut; the rest hold.
 */
function clearMovingRoom(geos: THREE.BufferGeometry[], cut: boolean[]): void {
  const inside = inMovingRoom;
  const cell = 2 * S;
  const key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const near = new Set<string>(); // round the corners of the faces dropped
  const markNear = (p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => {
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1])
      near.add(key(p.getX(i) + dx * cell, p.getY(i) + dy * cell, p.getZ(i) + dz * cell));
  };
  const kept = geos.map((geo, g) => {
    const index = geo.index;
    if (!index) return [];
    if (!cut[g]) return [...index.array];
    const p = geo.attributes.position;
    const a = index.array;
    const keep: number[] = [];
    const edge = (i: number, j: number) => Math.hypot(p.getX(i) - p.getX(j), p.getY(i) - p.getY(j), p.getZ(i) - p.getZ(j)) / S;
    for (let t = 0; t < a.length; t += 3) {
      // Points spread over the face, at most 4 mm apart (15 on a small face).
      const n = Math.min(40, Math.max(4, Math.ceil(Math.max(edge(a[t], a[t + 1]), edge(a[t + 1], a[t + 2]), edge(a[t + 2], a[t])) / 4)));
      const reaches = (): boolean => {
        for (let u = 0; u <= n; u++)
          for (let v = 0; u + v <= n; v++) {
            const w = n - u - v;
            const q = (get: (i: number) => number): number => (get(a[t]) * u + get(a[t + 1]) * v + get(a[t + 2]) * w) / n / S;
            if (inside(q((i) => p.getX(i)), q((i) => p.getY(i)), q((i) => p.getZ(i)))) return true;
          }
        return false;
      };
      const hit = reaches();
      if (!hit) keep.push(a[t], a[t + 1], a[t + 2]);
      else for (let j = 0; j < 3; j++) markNear(p, a[t + j]);
    }
    // What is left of a rib cut off from its wall hangs in the case on its own.
    const before = pieceSizes(geo, [...a]);
    const after = pieceSizes(geo, keep);
    const out: number[] = [];
    for (let t = 0; t < keep.length / 3; t++) {
      if (after.size[t] > 60 || after.size[t] >= before.sizeOf(keep, t)) out.push(keep[t * 3], keep[t * 3 + 1], keep[t * 3 + 2]);
      else for (let j = 0; j < 3; j++) markNear(p, keep[t * 3 + j]);
    }
    return out;
  });
  // Orphans, a few rounds: a piece held only by an orphan is one too.
  const tri = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const corner = new THREE.Vector3();
  for (let round = 0; round < 5; round++) {
    // The faces kept, on a 10 mm grid, for the "held" test.
    const grid = new Map<string, [number, number][]>();
    const big = 10 * S;
    const gkey = (x: number, y: number, z: number) => `${Math.floor(x / big)},${Math.floor(y / big)},${Math.floor(z / big)}`;
    const box = new THREE.Box3();
    geos.forEach((geo, g) => {
      const p = geo.attributes.position;
      const k = kept[g];
      for (let t = 0; t < k.length / 3; t++) {
        box.makeEmpty();
        for (let j = 0; j < 3; j++) box.expandByPoint(corner.fromBufferAttribute(p, k[t * 3 + j]));
        box.expandByScalar(0.6 * S);
        for (let x = Math.floor(box.min.x / big); x <= Math.floor(box.max.x / big); x++)
          for (let y = Math.floor(box.min.y / big); y <= Math.floor(box.max.y / big); y++)
            for (let z = Math.floor(box.min.z / big); z <= Math.floor(box.max.z / big); z++) {
              const c = `${x},${y},${z}`;
              (grid.get(c) ?? grid.set(c, []).get(c)!).push([g, t]);
            }
      }
    });
    let changed = false;
    geos.forEach((geo, g) => {
      if (!cut[g]) return;
      const p = geo.attributes.position;
      const k = kept[g];
      const sizes = pieceSizes(geo, k);
      const ids = pieceIds(geo, k);
      const byPiece = new Map<number, number[]>();
      for (let t = 0; t < k.length / 3; t++) if (sizes.size[t] <= 400) (byPiece.get(ids[t]) ?? byPiece.set(ids[t], []).get(ids[t])!).push(t);
      const gone = new Set<number>();
      for (const [id, tris] of byPiece) {
        const corners = tris.flatMap((t) => [k[t * 3], k[t * 3 + 1], k[t * 3 + 2]]);
        const area = tris.reduce((sum, t) => sum + tri.set(corner.fromBufferAttribute(p, k[t * 3]).clone(), corner.fromBufferAttribute(p, k[t * 3 + 1]).clone(), corner.fromBufferAttribute(p, k[t * 3 + 2]).clone()).getArea(), 0) / (S * S);
        const sliver = tris.length <= 3 && area < 1;
        if (!sliver && !corners.some((i) => near.has(key(p.getX(i), p.getY(i), p.getZ(i))))) continue;
        const held = corners.some((i) => {
          const at = new THREE.Vector3().fromBufferAttribute(p, i);
          for (const [h, t] of grid.get(gkey(at.x, at.y, at.z)) ?? []) {
            if (h === g && ids[t] === id) continue;
            const q = geos[h].attributes.position;
            const kk = kept[h];
            tri.set(new THREE.Vector3().fromBufferAttribute(q, kk[t * 3]), new THREE.Vector3().fromBufferAttribute(q, kk[t * 3 + 1]), new THREE.Vector3().fromBufferAttribute(q, kk[t * 3 + 2]));
            if (tri.closestPointToPoint(at, closest).distanceTo(at) < 0.6 * S) return true;
          }
          return false;
        });
        if (held) continue;
        for (const t of tris) gone.add(t);
        for (const i of corners) markNear(p, i);
      }
      if (!gone.size) return;
      changed = true;
      const out: number[] = [];
      for (let t = 0; t < k.length / 3; t++) if (!gone.has(t)) out.push(k[t * 3], k[t * 3 + 1], k[t * 3 + 2]);
      kept[g] = out;
    });
    if (!changed) break;
  }
  geos.forEach((geo, g) => {
    if (geo.index && kept[g].length < geo.index.count) geo.setIndex(kept[g]);
  });
}

/** Which piece each triangle of `tris` (corner indices of `geo`) belongs to (see pieceSizes). */
function pieceIds(geo: THREE.BufferGeometry, tris: number[]): number[] {
  const p = geo.attributes.position;
  const ids = new Map<string, number>();
  const parent: number[] = [];
  const corner = (i: number) => {
    const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let id = ids.get(k);
    if (id === undefined) {
      id = parent.length;
      ids.set(k, id);
      parent.push(id);
    }
    return id;
  };
  const root = (x: number): number => {
    while (parent[x] !== x) x = parent[x] = parent[parent[x]];
    return x;
  };
  for (let t = 0; t < tris.length / 3; t++) {
    const a = root(corner(tris[t * 3]));
    parent[root(corner(tris[t * 3 + 1]))] = a;
    parent[root(corner(tris[t * 3 + 2]))] = a;
  }
  return Array.from({ length: tris.length / 3 }, (_, t) => root(corner(tris[t * 3])));
}

/**
 * The engine's two gold side covers are closed cups: their flat backs, well inside the crankcase, would stand in
 * front of the clutch and the gearbox in a section. Their outer shells and side walls are kept.
 */
function dropCoverBacks(geo: THREE.BufferGeometry): void {
  const index = geo.index;
  if (!index) return;
  const p = geo.attributes.position;
  const a = index.array;
  const keep: number[] = [];
  // Only the flat back goes (every corner in). The side wall runs from the rim in to z = 72 mm in long
  // triangles: chosen by their middle, half of them went and the rest stood out as a fan of gold spikes, with
  // the clutch basket showing between them. It is kept whole, but ends at |z| = 100 mm, just under the
  // crankcase face it is bolted to (102…114 mm): no gap to see in through, and clear of the gears inside.
  const out = (v: number): boolean => Math.abs(p.getZ(v)) > 110 * S;
  const seated = new Set<number>();
  for (let i = 0; i < a.length; i += 3) {
    if (!(out(a[i]) || out(a[i + 1]) || out(a[i + 2]))) continue;
    keep.push(a[i], a[i + 1], a[i + 2]);
    for (let j = 0; j < 3; j++) if (!out(a[i + j])) seated.add(a[i + j]);
  }
  // The left one's wall crosses the generator, which sits higher than the cover: there it ends inside the
  // crankcase's wall (cylinderBlock.ts, caseSides).
  const byGenerator = (v: number): boolean => p.getZ(v) < 0 && Math.hypot(p.getX(v) / S - CRANK.x, p.getY(v) / S - CRANK.y) < GENERATOR.r + 8;
  for (const v of seated) p.setZ(v, byGenerator(v) ? -121 * S : Math.sign(p.getZ(v)) * 100 * S);
  p.needsUpdate = true;
  geo.setIndex(keep);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/**
 * Builds one part from the model. Parts on a turning body (`centre` given, scene units) are moved so the
 * middle of their bounding box sits on the body axis: they then turn about their own centre.
 */
export function bikePart(id: string, ctx: PartBuildContext, centre?: THREE.Vector2): THREE.Group {
  if (!meshes) throw new Error('Superbike model is not loaded (call loadBike first)');
  const g = new THREE.Group();
  // The assembly game's ghost kit hands out one shared material: show the ghost in it.
  const ghost = ctx.materials.steel() === ctx.materials.steel() ? ctx.materials.steel() : null;
  for (const { geometry, material: src } of mergedPart(id)) {
    let material: THREE.Material;
    if (ghost) material = ghost;
    else {
      material = src.clone();
      const look = PART_LOOKS[id]?.[src.name];
      if (look) material.setValues(look);
      const isCarbon = CARBON_PARTS.has(id);
      if (isCarbon) material.setValues(CARBON_LOOK);
      // The surface finish is laid out in mm: the geometry is in scene units.
      const f = isCarbon ? FINISHES.carbon : surface(material as THREE.MeshPhysicalMaterial);
      if (f) withFinish(material as THREE.MeshPhysicalMaterial, f, 1 / S);
    }
    const m = new THREE.Mesh(geometry, material);
    m.name = `${id}:${src.name}`;
    if (src.name === 'glass.004') m.userData.solo = true; // the brake light, found by its name (motion.ts)
    m.matrixAutoUpdate = false;
    g.add(m);
  }
  if (centre) {
    // A wheel is centred on its tyre, across the bike too: the model's rear wheel sits 87 mm to the left
    // of the middle (into the swingarm and the chain), while its hugger and the rest are centred.
    const tyres = g.children.filter((m) => ((m as THREE.Mesh).material as THREE.Material).name === 'rubber_tyre');
    const box = new THREE.Box3();
    for (const m of tyres.length ? tyres : g.children) box.expandByObject(m);
    const c = box.getCenter(new THREE.Vector3());
    const shift = new THREE.Matrix4().makeTranslation(-c.x, -c.y, tyres.length ? -c.z : 0);
    for (const m of g.children) m.matrix.copy(shift);
    centre.set(c.x, c.y);
  }
  return g;
}
