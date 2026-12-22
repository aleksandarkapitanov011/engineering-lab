/**
 * The light look of the Model tab (everything but the Cinematic mode): the studio's physical materials
 * (clear coat, sheen, transmission, procedural surface grain injected into the shader) become plain standard
 * materials with the same colour, maps, roughness and metalness. Far cheaper to shade on a phone and far
 * fewer shader programs to compile when a model opens; it still reads as the same parts.
 */
import * as THREE from 'three';
import { withFinish, type Finish } from './finish';

/** The light counterpart of a material (the same object when it is light already). Shared via `cache`. */
export function liteMaterial(src: THREE.Material, cache: Map<THREE.Material, THREE.Material>): THREE.Material {
  const hit = cache.get(src);
  if (hit) return hit;
  const s = src as THREE.MeshStandardMaterial;
  const physical = (src as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial === true;
  // Materials with an injected shader (surface grain) or a physical model are redone; others stay.
  const injected = s.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
  if (!s.isMeshStandardMaterial || (!physical && !injected)) {
    cache.set(src, src);
    return src;
  }
  const p = src as THREE.MeshPhysicalMaterial;
  const m = new THREE.MeshStandardMaterial({
    name: s.name,
    color: s.color,
    map: s.map,
    roughness: s.roughness,
    metalness: s.metalness,
    roughnessMap: s.roughnessMap,
    metalnessMap: s.metalnessMap,
    normalMap: s.normalMap,
    normalScale: s.normalScale,
    bumpMap: s.bumpMap,
    bumpScale: s.bumpScale,
    emissive: s.emissive,
    emissiveIntensity: s.emissiveIntensity,
    emissiveMap: s.emissiveMap,
    aoMap: s.aoMap,
    alphaMap: s.alphaMap,
    envMap: s.envMap,
    envMapIntensity: s.envMapIntensity,
    transparent: s.transparent,
    opacity: s.opacity,
    depthWrite: s.depthWrite,
    depthTest: s.depthTest,
    side: s.side,
    alphaTest: s.alphaTest,
    vertexColors: s.vertexColors,
    flatShading: s.flatShading,
    polygonOffset: s.polygonOffset,
    polygonOffsetFactor: s.polygonOffsetFactor,
    polygonOffsetUnits: s.polygonOffsetUnits,
    toneMapped: s.toneMapped,
  });
  if (physical) {
    // A clear coat makes the surface read glossier than its base: meet it half way.
    if (p.clearcoat > 0) m.roughness = THREE.MathUtils.lerp(p.roughness, p.clearcoatRoughness, 0.5 * p.clearcoat);
    // Glass that let the light through: see-through instead.
    if (p.transmission > 0) {
      m.transparent = true;
      m.opacity = Math.min(p.opacity, 1 - 0.7 * p.transmission);
      m.depthWrite = false;
    }
  }
  m.userData = { ...s.userData };
  m.userData.liteOf = src;
  // Woven carbon keeps its weave (not just its colour): without it the part would read as plain black plastic.
  const kept = s.userData.finish as { finish: Finish; scale: number } | undefined;
  delete m.userData.finish;
  if (kept?.finish.weave) withFinish(m, kept.finish, kept.scale);
  cache.set(src, m);
  return m;
}

/** Swaps every material under `root` for its light counterpart. */
export function liten(root: THREE.Object3D, cache: Map<THREE.Material, THREE.Material>): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map((x) => liteMaterial(x, cache))
      : liteMaterial(mesh.material, cache);
  });
}
