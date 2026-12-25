/**
 * Fewer draw calls: small still pieces of one part that look the same (bolts, brackets, clips of one material)
 * become one mesh. Nothing moves and nothing changes its look: only pieces of the same group, in the same frame
 * and with the same material settings are joined, so even a finish laid out in the piece's own coordinates stays.
 *
 * What moves by itself is left alone. Only pieces whose name is just a label, with a colon ("radiator-pack:steel"),
 * are joined. A piece that code finds later carries a plain name ("valve0in1"), no name (taken by its place in the
 * group) or `userData.solo`.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SKIP = new Set(['uuid', 'id', 'version', 'userData', 'defines', 'clippingPlanes', '_listeners']);

/** Everything that decides how a material looks, as text; null when that cannot be told (a shader of its own). */
export function lookOf(mat: THREE.Material, seen = new Map<object, number>()): string | null {
  const custom = mat.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
  const key = custom ? mat.customProgramCacheKey() : '';
  if (custom && !key.startsWith('finish:')) return null; // (withFinish keeps its settings in the tags, compared below)
  const out = [mat.type, key];
  for (const [name, v] of Object.entries(mat)) {
    if (SKIP.has(name) || typeof v === 'function') continue;
    let text: string;
    if (v && typeof v === 'object') {
      if ((v as THREE.Texture).isTexture) {
        if (!seen.has(v)) seen.set(v, seen.size);
        text = `#${seen.get(v)}`;
      } else text = JSON.stringify(v);
    } else text = String(v);
    out.push(`${name}=${text}`);
  }
  const { liteOf: _, ...tags } = mat.userData; // (the studio material a light one was made from)
  out.push(JSON.stringify(tags));
  return out.join('|');
}

/** Whether the material reads the uv: any texture, or highlights stretched along them. */
export function usesUv(mat: THREE.Material): boolean {
  return ((mat as THREE.MeshPhysicalMaterial).anisotropy ?? 0) > 0 || Object.values(mat).some((v) => (v as THREE.Texture | null)?.isTexture && v !== (mat as THREE.MeshStandardMaterial).envMap);
}

function joinable(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return false;
  if (m.children.length || Object.keys(m.userData).length || !m.name.includes(':')) return false;
  if (Array.isArray(m.material) || m.material.transparent || m.geometry.userData.keep) return false; // (keep: shared by every scene)
  return m.geometry.index !== null && Object.values(m.geometry.attributes).every((a) => (a as THREE.BufferAttribute).isBufferAttribute && a.array instanceof Float32Array && !a.normalized);
}

/** Joins the pieces under `root` in place; returns how many meshes fewer there are. Geometries must be indexed. */
export function bundle(root: THREE.Object3D): number {
  const textures = new Map<object, number>();
  const groups: THREE.Object3D[] = [];
  root.traverse((o) => groups.push(o));
  let saved = 0;
  for (const parent of groups) {
    const alike = new Map<string, THREE.Mesh[]>();
    for (const m of parent.children) {
      if (!joinable(m)) continue;
      const mat = m.material as THREE.Material;
      const look = lookOf(mat, textures);
      if (look === null) continue;
      if (m.matrixAutoUpdate) m.updateMatrix();
      const uv = usesUv(mat);
      const attributes = Object.keys(m.geometry.attributes)
        .filter((n) => (n.startsWith('uv') ? uv : n !== 'color' || mat.vertexColors))
        .sort();
      const key = [look, attributes.join(), m.matrix.elements.join(), m.visible, m.renderOrder, m.layers.mask, m.frustumCulled].join('|');
      alike.set(key, [...(alike.get(key) ?? []), m]);
    }
    for (const list of alike.values()) {
      if (list.length < 2) continue;
      const [first, ...rest] = list;
      const names = Object.keys(first.geometry.attributes).filter((n) => list.every((m) => m.geometry.attributes[n]));
      const pieces = list.map((m) => {
        const g = new THREE.BufferGeometry();
        for (const n of names) g.setAttribute(n, m.geometry.attributes[n]);
        return g.setIndex(m.geometry.index);
      });
      const joined = mergeGeometries(pieces);
      if (!joined) continue;
      joined.userData = { ...first.geometry.userData };
      for (const m of list) m.geometry.dispose();
      first.geometry = joined;
      for (const m of rest) {
        m.removeFromParent();
        if (m.material !== first.material) (m.material as THREE.Material).dispose();
      }
      saved += rest.length;
    }
  }
  return saved;
}
