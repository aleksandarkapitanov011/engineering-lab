/**
 * The surfaces of real machine castings and fittings that the material kit has no word for: aluminium as it comes
 * from the mould, machined and polished, black screws, anodising, gasket. In the ghost kit of the assembly game every
 * call returns the one shared ghost material, and so do these.
 */
import * as THREE from 'three';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import type { MaterialKit } from '../../three/materials';

function make(k: MaterialKit, color: string, metalness: number, roughness: number, f: Finish): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // the ghost kit
  return withFinish(new THREE.MeshStandardMaterial({ color, metalness, roughness }), f);
}

/** Aluminium as cast and blasted: grey, satin, fine grain. */
export const castAluminium = (k: MaterialKit): THREE.Material => make(k, '#7d8287', 0.9, 0.5, FINISHES.cast);
/** Turned or milled aluminium. */
export const machinedAluminium = (k: MaterialKit): THREE.Material => make(k, '#b4b8bd', 1, 0.27, FINISHES.ground);
/** Hand-polished aluminium: nearly a mirror. */
export const polishedAluminium = (k: MaterialKit): THREE.Material => make(k, '#cfd3d7', 1, 0.07, FINISHES.polished);
/** Black-oxide steel (socket head screws). */
export const blackSteel = (k: MaterialKit): THREE.Material => make(k, '#1f2124', 0.85, 0.4, FINISHES.zinc);
/** Anodised aluminium in a colour. */
export const anodisedAluminium = (k: MaterialKit, color: string): THREE.Material => make(k, color, 0.9, 0.3, FINISHES.ground);
/** Gasket paper and rubber. */
export const gasket = (k: MaterialKit): THREE.Material => make(k, '#17181a', 0, 0.85, FINISHES.rubber);
/** Grey or ductile iron as cast, browned by the heat of the exhaust. */
export const castIron = (k: MaterialKit): THREE.Material => make(k, '#6d635b', 0.55, 0.68, FINISHES.cast);
/** Nickel alloy of turbine wheels, cast to shape. */
export const nickelAlloy = (k: MaterialKit): THREE.Material => make(k, '#8d857c', 0.85, 0.46, FINISHES.cast);
/** Bearing bronze. */
export const bronze = (k: MaterialKit): THREE.Material => make(k, '#b8894a', 0.95, 0.3, FINISHES.gear);
/** Thin stainless sheet. */
export const stainless = (k: MaterialKit): THREE.Material => make(k, '#c4c5c3', 0.95, 0.3, FINISHES.ground);
