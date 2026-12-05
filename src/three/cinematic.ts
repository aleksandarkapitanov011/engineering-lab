/**
 * Realistic mode: deep-gloss materials, a studio environment with narrow bright strips (long highlights on
 * shafts and gears), a spotlight that throws a pool of light with soft shadows onto a dark floor and a cool
 * rim light. Cheap on purpose: no post-processing, so it stays smooth on phones.
 */
import * as THREE from 'three';
import type { MaterialKit } from './materials';
import { FINISHES, withFinish } from './finish';

const std = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(p);
const phys = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => new THREE.MeshPhysicalMaterial(p);

/**
 * Materials of the realistic mode: polished steel, zinc-plated bolts, chrome bearings, oiled metallic gears
 * (paint with metalness ≥ 0.5) and deep-gloss enamel on cast parts.
 */
export function createCinematicKit(): MaterialKit {
  return {
    steel: () => withFinish(std({ color: '#d9dde1', metalness: 1, roughness: 0.27 }), FINISHES.ground),
    darkSteel: () => withFinish(std({ color: '#c3c8cd', metalness: 1, roughness: 0.32 }), FINISHES.zinc),
    bearingSteel: () => withFinish(std({ color: '#e2e5e8', metalness: 1, roughness: 0.13 }), FINISHES.polished),
    chrome: () => withFinish(std({ color: '#eff1f3', metalness: 1, roughness: 0.07 }), FINISHES.polished),
    paint: (color, metalness = 0.35, roughness = 0.42) =>
      metalness >= 0.5
        ? // Oiled metallic part: hobbed metal under a thin oil film.
          withFinish(phys({ color, metalness: 0.9, roughness: Math.min(Math.max(roughness, 0.26), 0.3), clearcoat: 0.5, clearcoatRoughness: 0.1 }), FINISHES.gear)
        : // Enamel on a casting: coloured base under a clear coat with a slight orange peel.
          withFinish(phys({ color, metalness: 0, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 }), FINISHES.enamel),
    translucent: (color, opacity) =>
      phys({ color, metalness: 0, roughness: 0.05, transparent: true, opacity: Math.min(1, opacity * 0.9), depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03 }),
  };
}

/** Soft studio environment for reflections: a big top softbox, two dimmer strips and a dark room. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1d2126');
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: '#272b31', side: THREE.BackSide }));
  room.position.y = 6;
  scene.add(room);
  const panel = (w: number, h: number, intensity: number, pos: THREE.Vector3): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(14, 9, 1.4, new THREE.Vector3(0, 15, 2)); // softbox above
  panel(1.2, 14, 5, new THREE.Vector3(-16, 6, -6)); // narrow strip, back left: long highlights
  panel(1.2, 14, 4.5, new THREE.Vector3(16, 6, -4)); // narrow strip, right
  panel(1, 12, 3.5, new THREE.Vector3(-7, 6, 17)); // thin strip behind the camera: highlights along the shafts
  panel(30, 0.5, 3, new THREE.Vector3(0, 1.5, -19)); // horizon line
  panel(10, 4, 0.6, new THREE.Vector3(5, 3, 16)); // faint fill from the front
  panel(9, 12, 1.3, new THREE.Vector3(-15, 5, 9)); // big soft panel front left: metals read silver, not black
  panel(9, 12, 1.1, new THREE.Vector3(15, 5, 9)); // big soft panel front right
  // A light grey sweep under the model: what polished round parts reflect on their lower half.
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(0.55), side: THREE.DoubleSide }));
  sweep.rotation.x = -Math.PI / 2;
  sweep.position.y = -3.5;
  scene.add(sweep);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.04).texture;
  pmrem.dispose();
  scene.traverse((x) => {
    const mesh = x as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
  return tex;
}

/** Floor of the studio: dark satin surface that fades out at the edges. */
export function studioFloor(size: number): THREE.Mesh {
  const N = 128;
  const a = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const r = Math.hypot(x / (N - 1) - 0.5, y / (N - 1) - 0.5) * 2;
      const v = Math.round(255 * Math.max(0, Math.min(1, (1 - r) / 0.55)));
      const i = 4 * (y * N + x);
      a[i] = a[i + 1] = a[i + 2] = v;
      a[i + 3] = 255;
    }
  }
  const alpha = new THREE.DataTexture(a, N, N, THREE.RGBAFormat);
  alpha.needsUpdate = true;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size, 1, 1),
    std({ color: '#16191c', metalness: 0, roughness: 0.7, alphaMap: alpha, transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'cinema-floor';
  return floor;
}

/** A phone or small tablet: smaller shadow map and pixel ratio. */
export const isMobileDevice = (): boolean => (navigator.maxTouchPoints ?? 0) > 0 && Math.min(screen.width, screen.height) < 900;
