/** Load the local studio reflection and floor maps only for the cinematic viewer. */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import lighting from './studio-small-08.hdr?url';
import roughness from './concrete-roughness.ktx2?url';

export async function reflections(): Promise<THREE.Texture> {
  const map = await new HDRLoader().loadAsync(lighting);
  // Three filters this equirectangular image for the roughness of each material.
  map.mapping = THREE.EquirectangularReflectionMapping;
  map.name = 'studio-reflections';
  return map;
}

export async function floorFinish(renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
  const loader = new KTX2Loader().setWorkerLimit(1).detectSupport(renderer);
  try {
    const map = await loader.loadAsync(roughness);
    map.name = 'studio-roughness';
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 3);
    return map;
  } finally {
    loader.dispose();
  }
}
