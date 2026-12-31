/** Metals and paints of the engine. */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import { S } from './params';

/** Surfaces of this engine: sand-cast skin, wrinkle paint, fine cloth, braid round a hose. */
const OWN = {
  sand: { grain: 2.4, bump: 0.1, blotch: 15, rough: 0.17, tint: 0.16 },
  rough: { grain: 3, bump: 0.17, blotch: 11, rough: 0.16, tint: 0.26 },
  wrinkle: { grain: 1.7, bump: 0.24, blotch: 30, rough: 0.12, tint: 0.1 },
  machined: { grain: 0.5, bump: 0.02, blotch: 14, rough: 0.09, tint: 0.05 },
  sheet: { grain: 0.8, bump: 0.02, blotch: 24, rough: 0.12, tint: 0.09 },
  cloth: { ...FINISHES.carbon, weave: 3.4 },
  braid: { grain: 0.4, bump: 0.05, blotch: 30, rough: 0.06, tint: 0.05, weave: 1.3 },
} satisfies Record<string, Finish>;

const LOOKS = {
  // Cast aluminium: the block, the heads a little lighter; magnesium cases under a dark conversion coating, covers in wrinkle paint.
  block: [{ color: '#6d7072', metalness: 0.78, roughness: 0.5 }, OWN.sand],
  head: [{ color: '#83878a', metalness: 0.8, roughness: 0.46 }, OWN.sand],
  magnesium: [{ color: '#57544b', metalness: 0.7, roughness: 0.48 }, OWN.sand],
  cover: [{ color: '#1b1b1c', metalness: 0.45, roughness: 0.42 }, OWN.wrinkle],
  alu: [{ color: '#a5a9ab', metalness: 0.88, roughness: 0.36 }, OWN.machined],
  cast: [{ color: '#969a9b', metalness: 0.82, roughness: 0.43 }, OWN.sand],
  piston: [{ color: '#b9bcbd', metalness: 0.86, roughness: 0.32 }, FINISHES.ground],
  steel: [{ color: '#7b8187', metalness: 0.92, roughness: 0.3 }, FINISHES.ground],
  bright: [{ color: '#b7bbbf', metalness: 0.95, roughness: 0.2 }, FINISHES.polished],
  titanium: [{ color: '#8d8a84', metalness: 0.88, roughness: 0.34 }, FINISHES.ground],
  gears: [{ color: '#a08a5a', metalness: 0.88, roughness: 0.32 }, FINISHES.gear],
  cams: [{ color: '#5c6167', metalness: 0.92, roughness: 0.26 }, FINISHES.ground],
  heavy: [{ color: '#494d55', metalness: 0.9, roughness: 0.38 }, FINISHES.ground],
  bronze: [{ color: '#a9783f', metalness: 0.88, roughness: 0.34 }, FINISHES.gear],
  bolt: [{ color: '#98958d', metalness: 0.92, roughness: 0.3 }, OWN.machined],
  gasket: [{ color: '#5d5147', metalness: 0.5, roughness: 0.6 }, null],
  // Nickel alloy; the colours the heat leaves on it come with the casting (scripts/formula-engine/heat.mjs).
  exhaust: [{ color: '#94908a', metalness: 0.92, roughness: 0.36 }, OWN.sheet],
  hot: [{ color: '#6e6761', metalness: 0.6, roughness: 0.58 }, OWN.rough],
  carbon: [{ color: '#121315', metalness: 0, roughness: 0.62, specularIntensity: 0.22, clearcoat: 0.45, clearcoatRoughness: 0.3 }, OWN.cloth],
  rubber: [{ color: '#1c1d20', metalness: 0, roughness: 0.78 }, null],
  plastic: [{ color: '#1f2124', metalness: 0, roughness: 0.5 }, FINISHES.plastic],
  ceramic: [{ color: '#e4e2da', metalness: 0, roughness: 0.3 }, null],
  copper: [{ color: '#b0642f', metalness: 0.9, roughness: 0.34 }, null],
  iron: [{ color: '#565b62', metalness: 0.8, roughness: 0.48 }, null],
  magnet: [{ color: '#33363c', metalness: 0.7, roughness: 0.42 }, null],
  // Hoses: black fibre or steel wire over rubber, silicone for the water; the ends say what runs inside – oil, water, fuel.
  braid: [{ color: '#2c2d30', metalness: 0.05, roughness: 0.62 }, OWN.braid],
  wireBraid: [{ color: '#a2a5a8', metalness: 0.85, roughness: 0.4 }, OWN.braid],
  silicone: [{ color: '#1d3f69', metalness: 0, roughness: 0.46 }, FINISHES.rubber],
  oil: [{ color: '#b08433', metalness: 0.86, roughness: 0.3 }, OWN.machined],
  water: [{ color: '#2b5f9e', metalness: 0.86, roughness: 0.3 }, OWN.machined],
  fuel: [{ color: '#a5262a', metalness: 0.84, roughness: 0.3 }, OWN.machined],
  // 1000 volts in orange.
  voltage: [{ color: '#d9691a', metalness: 0, roughness: 0.5 }, FINISHES.plastic],
  wire: [{ color: '#202226', metalness: 0, roughness: 0.7 }, { ...OWN.braid, weave: 0.9 }],
  /** Bare wires of a loom: their colours come with the casting (scripts/formula-engine/wiring.mjs). */
  strand: [{ color: '#ffffff', metalness: 0, roughness: 0.48 }, null],
  label: [{ color: '#d3b53a', metalness: 0, roughness: 0.6 }, null],
  paper: [{ color: '#c9b78a', metalness: 0, roughness: 0.9 }, null],
} satisfies Record<string, [THREE.MeshPhysicalMaterialParameters, Finish | null]>;
export type Look = keyof typeof LOOKS;

/** The material of a look, for a model with `unit` scene units to the millimetre; the plain steel of a kit that draws ghosts. `tinted`: the casting brings colours of its own. */
export function look(ctx: PartBuildContext, name: Look, unit = S, tinted = false): THREE.Material {
  const steel = ctx.materials.steel();
  if (steel === ctx.materials.steel()) return steel;
  const [values, finish] = LOOKS[name];
  const m = new THREE.MeshPhysicalMaterial({ ...values, vertexColors: tinted });
  return finish ? withFinish(m, finish, 1 / unit) : m;
}
