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
