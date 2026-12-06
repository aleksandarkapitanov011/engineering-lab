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

/** Black moulded plastic with a little sheen (covers, guards). */
export const plastic = (k: MaterialKit): THREE.Material =>
  make(k, { color: '#17181b', metalness: 0, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.35 }, FINISHES.plastic);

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

/** Gloss black paint under a clear coat (mirror housings). */
export const glossBlack = (k: MaterialKit): THREE.Material =>
  make(k, { color: '#0d0e10', metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }, FINISHES.plastic);

/** Mirror glass: silvered, it shows the studio around it. */
export function mirrorGlass(k: MaterialKit): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a;
  return new THREE.MeshPhysicalMaterial({ color: '#e6eaee', metalness: 1, roughness: 0.02, envMapIntensity: 1.4 });
}

/** Amber indicator lens, unlit (a faint glow from inside). */
export function amberLens(k: MaterialKit): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a;
  return new THREE.MeshPhysicalMaterial({ color: '#ffb02e', metalness: 0, roughness: 0.12, clearcoat: 1, emissive: '#b35f00', emissiveIntensity: 0.35, transparent: true, opacity: 0.9 });
}
