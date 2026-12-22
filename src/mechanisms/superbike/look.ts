/**
 * Studio materials for the parts built here (swingarm, covers, caliper) that the material kit has no word
 * for: satin cast aluminium, moulded plastic, anodised metal. In the assembly game's ghost kit every call
 * returns the one shared ghost material, and so does this.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { FINISHES, withFinish, type Finish } from '../../three/finish';

function make(k: MaterialKit, p: THREE.MeshPhysicalMaterialParameters, f: Finish): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // the ghost kit
  return withFinish(new THREE.MeshPhysicalMaterial(p), f);
}

/** Satin cast / machined aluminium (the swingarm). */
export const aluminium = (k: MaterialKit): THREE.Material =>
  make(k, { color: '#cfd4da', metalness: 1, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.2 }, FINISHES.cast);

/** The crankcase's cast finish (as the model's case: dark, satin), for the pieces added to it. */
export const castCase = (k: MaterialKit): THREE.Material =>
  make(k, { color: '#2e2f33', metalness: 0.65, roughness: 0.48 }, FINISHES.cast);

/**
 * Petrol, seen in a section: an amber liquid, smooth (a bumpy finish sparkles on the far side's back faces).
 * Both sides drawn and no cut face, so a section shows the fuel's own colour through its depth.
 */
export const fuel = (k: MaterialKit): THREE.Material => {
  const m = make(k, { color: '#d08a1e', metalness: 0, roughness: 0.25, side: THREE.DoubleSide }, FINISHES.carPaint);
  if (m !== k.steel()) m.userData.noCap = true; // not on the ghost kit's shared material
  return m;
};

/** Oiled cotton gauze (the air filter), in a colour: matt, soft. */
export const fabric = (k: MaterialKit, color: string): THREE.Material => make(k, { color, metalness: 0, roughness: 0.9 }, FINISHES.rubber);

/** Black moulded plastic with a little sheen (covers, guards). */
export const plastic = (k: MaterialKit): THREE.Material =>
  make(k, { color: '#17181b', metalness: 0, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.35 }, FINISHES.plastic);

/**
 * Carbon fibre: a 2×2 twill of black fibre tows in epoxy under a thick, mirror-smooth clear coat. The weave is
 * drawn by the finish (FINISHES.carbon); the fibre itself is a dark dielectric with a slight graphite sheen.
 */
export const CARBON_LOOK: THREE.MeshPhysicalMaterialParameters = {
  color: '#1c1e22',
  metalness: 0.25,
  roughness: 0.3,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
};
export const carbon = (k: MaterialKit): THREE.Material => make(k, CARBON_LOOK, FINISHES.carbon);

/** Anodised metal in a colour (the brake caliper). */
export const anodised = (k: MaterialKit, color: string): THREE.Material =>
  make(k, { color, metalness: 0.75, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.15 }, FINISHES.cast);

/** Grip rubber: dull, soft. */
export const rubber = (k: MaterialKit): THREE.Material =>
  make(k, { color: '#141416', metalness: 0, roughness: 0.86 }, FINISHES.rubber);

/** Smoked see-through plastic (brake and clutch fluid pots). */
export function smoke(k: MaterialKit): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a;
  return new THREE.MeshPhysicalMaterial({ color: '#2a2622', metalness: 0, roughness: 0.15, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.05 });
}
