import * as THREE from 'three';

/**
 * Material factory handed to part builders. Every call returns a new material instance,
 * so highlighting/dimming one part never affects another.
 */
export interface MaterialKit {
  /** Turned / ground steel (shafts). */
  steel(): THREE.Material;
  /** Darker, less polished steel (keys). */
  darkSteel(): THREE.Material;
  /** Polished bearing steel (rings). */
  bearingSteel(): THREE.Material;
  /** Mirror-like chrome (balls). */
  chrome(): THREE.Material;
  /** Painted or coated part. */
  paint(color: string, metalness?: number, roughness?: number): THREE.Material;
  /** Semi-transparent housing / base plate. */
  translucent(color: string, opacity: number): THREE.Material;
}

/**
 * Clean, glossy, physically based materials in true colours: polished steel, zinc-plated bolts and keys,
 * chrome bearings, metallic gears (paint with metalness ≥ 0.5) and enamel with a thin clear coat on
 * cast parts (bases, housings, caps).
 */
export function createMaterialKit(): MaterialKit {
  const std = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(p);
  const phys = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => new THREE.MeshPhysicalMaterial(p);
  return {
    steel: () => std({ color: '#c9cdd1', metalness: 1, roughness: 0.24 }),
    darkSteel: () => std({ color: '#bfc5cb', metalness: 1, roughness: 0.32 }),
    bearingSteel: () => std({ color: '#dfe3e7', metalness: 1, roughness: 0.14 }),
    chrome: () => std({ color: '#eef1f4', metalness: 1, roughness: 0.08 }),
    paint: (color, metalness = 0.35, roughness = 0.42) =>
      metalness >= 0.5
        ? std({ color, metalness: 0.85, roughness: Math.min(roughness, 0.3) })
        : phys({ color, metalness: 0, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.22 }),
    translucent: (color, opacity) =>
      phys({ color, metalness: 0, roughness: 0.1, transparent: true, opacity: Math.min(1, opacity * 0.9), depthWrite: false, clearcoat: 0.6, clearcoatRoughness: 0.08 }),
  };
}

/** A kit that returns one shared material: used for ghost previews in the assembly game. */
export function createGhostKit(material: THREE.Material): MaterialKit {
  const m = (): THREE.Material => material;
  return { steel: m, darkSteel: m, bearingSteel: m, chrome: m, paint: m, translucent: m };
}
