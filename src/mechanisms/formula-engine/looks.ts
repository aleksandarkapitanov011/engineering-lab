/** Metals and paints of the engine. */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import { S } from './params';

const LOOKS = {
  // Cast aluminium: the block, the heads a little lighter; magnesium covers under a dark conversion coating.
  block: [{ color: '#6f7478', metalness: 0.8, roughness: 0.46 }, FINISHES.cast],
  head: [{ color: '#8a8f92', metalness: 0.82, roughness: 0.42 }, FINISHES.cast],
  magnesium: [{ color: '#3a3d41', metalness: 0.5, roughness: 0.5 }, FINISHES.cast],
  cover: [{ color: '#26282c', metalness: 0.35, roughness: 0.52 }, FINISHES.cast],
  alu: [{ color: '#a3a8ab', metalness: 0.86, roughness: 0.34 }, FINISHES.cast],
  piston: [{ color: '#b9bcbd', metalness: 0.86, roughness: 0.32 }, FINISHES.ground],
  steel: [{ color: '#7b8187', metalness: 0.92, roughness: 0.3 }, FINISHES.ground],
  bright: [{ color: '#b7bbbf', metalness: 0.95, roughness: 0.18 }, FINISHES.polished],
  titanium: [{ color: '#8d8a84', metalness: 0.88, roughness: 0.34 }, FINISHES.ground],
  gears: [{ color: '#a08a5a', metalness: 0.88, roughness: 0.32 }, FINISHES.gear],
  cams: [{ color: '#5c6167', metalness: 0.92, roughness: 0.26 }, FINISHES.ground],
  heavy: [{ color: '#494d55', metalness: 0.9, roughness: 0.38 }, FINISHES.ground],
  bronze: [{ color: '#a9783f', metalness: 0.88, roughness: 0.34 }, FINISHES.gear],
  bolt: [{ color: '#a9a290', metalness: 0.85, roughness: 0.36 }, null],
  gasket: [{ color: '#5d5147', metalness: 0.5, roughness: 0.6 }, null],
  // Nickel alloy coloured by heat, darkest at the turbine.
  exhaust: [{ color: '#8a6f55', metalness: 0.85, roughness: 0.36 }, FINISHES.gear],
  hot: [{ color: '#5c4a40', metalness: 0.75, roughness: 0.5 }, FINISHES.cast],
  carbon: [{ color: '#17181a', metalness: 0.1, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.18 }, FINISHES.carbon],
  rubber: [{ color: '#1c1d20', metalness: 0, roughness: 0.78 }, null],
  plastic: [{ color: '#222529', metalness: 0, roughness: 0.55 }, null],
  ceramic: [{ color: '#e4e2da', metalness: 0, roughness: 0.3 }, null],
  copper: [{ color: '#b0642f', metalness: 0.9, roughness: 0.34 }, null],
  iron: [{ color: '#565b62', metalness: 0.8, roughness: 0.48 }, null],
  magnet: [{ color: '#33363c', metalness: 0.7, roughness: 0.42 }, null],
  // By what runs inside: oil, water, fuel, and 1000 volts in orange.
  oil: [{ color: '#9b8250', metalness: 0.7, roughness: 0.38 }, null],
  water: [{ color: '#51799a', metalness: 0.55, roughness: 0.4 }, null],
  fuel: [{ color: '#a8463a', metalness: 0.45, roughness: 0.42 }, null],
  voltage: [{ color: '#d9691a', metalness: 0, roughness: 0.55 }, null],
  wire: [{ color: '#25282d', metalness: 0, roughness: 0.68 }, null],
  paper: [{ color: '#c9b78a', metalness: 0, roughness: 0.9 }, null],
} satisfies Record<string, [THREE.MeshPhysicalMaterialParameters, Finish | null]>;
export type Look = keyof typeof LOOKS;

/** The material of a look, for a model with `unit` scene units to the millimetre; the plain steel of a kit that draws ghosts. */
export function look(ctx: PartBuildContext, name: Look, unit = S): THREE.Material {
  const steel = ctx.materials.steel();
  if (steel === ctx.materials.steel()) return steel;
  const [values, finish] = LOOKS[name];
  const m = new THREE.MeshPhysicalMaterial(values);
  return finish ? withFinish(m, finish, 1 / unit) : m;
}
