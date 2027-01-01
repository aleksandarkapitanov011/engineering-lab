/** The surfaces of the suspension's parts, by the names in the file. */
import * as THREE from 'three';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import type { MaterialKit } from '../../three/materials';

function make(k: MaterialKit, color: string, metalness: number, roughness: number, f: Finish): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // the ghost kit
  return withFinish(new THREE.MeshStandardMaterial({ color, metalness, roughness }), f);
}

/** [colour, metalness, roughness, finish] of every surface; `caliper-forged` and the like win over the plain name. */
const LOOK: Record<string, [string, number, number, Finish]> = {
  forged: ['#868b91', 0.9, 0.46, FINISHES.cast],
  cut: ['#c9cdd1', 1, 0.22, FINISHES.ground],
  steel: ['#a9aeb4', 0.95, 0.3, FINISHES.ground],
  dark: ['#26292d', 0.75, 0.42, FINISHES.zinc],
  zinc: ['#b7b6ad', 0.9, 0.34, FINISHES.zinc],
  chrome: ['#eceef0', 1, 0.07, FINISHES.polished],
  stainless: ['#c4c5c3', 0.95, 0.3, FINISHES.ground],
  ball: ['#e6e8ea', 1, 0.08, FINISHES.polished],
  rubber: ['#17181a', 0, 0.8, FINISHES.rubber],
  foam: ['#c9b27a', 0, 0.9, FINISHES.rubber],
  pad: ['#3a3836', 0.15, 0.9, FINISHES.cast],
  paint: ['#2b2f35', 0.3, 0.42, FINISHES.enamel],
  'subframe-forged': ['#26292d', 0.35, 0.42, FINISHES.enamel],
  'subframe-cut': ['#31353a', 0.45, 0.4, FINISHES.enamel],
  'rail-paint': ['#6d7681', 0.25, 0.5, FINISHES.enamel],
  'rail-spot': ['#5f6873', 0.25, 0.5, FINISHES.enamel],
  'tower-forged': ['#9a9ea2', 0.85, 0.52, FINISHES.cast],
  bracket: ['#23262b', 0.35, 0.4, FINISHES.enamel],
  cast: ['#80858a', 0.9, 0.48, FINISHES.cast],
  anodised: ['#2f6fb5', 0.9, 0.3, FINISHES.ground],
  spring: ['#ee7a12', 0.25, 0.32, FINISHES.enamel],
  'caliper-forged': ['#33373c', 0.8, 0.36, FINISHES.cast],
  'disc-forged': ['#75726d', 0.6, 0.6, FINISHES.cast],
  'disc-cut': ['#c3c5c7', 1, 0.24, FINISHES.ground],
};
export const surface = (k: MaterialKit, part: string, name: string): THREE.Material => {
  const l = LOOK[`${part}-${name}`] ?? LOOK[name];
  if (!l) throw new Error(`no look for ${part}-${name}`);
  return make(k, ...l);
};
