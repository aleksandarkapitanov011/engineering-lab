/**
 * Realistic mode: a soft studio environment for reflections, a key and a rim light with soft shadows,
 * and a dark floor that fades out. The materials are the normal ones. No post-processing (phones).
 */
import * as THREE from 'three';
import { createMaterialKit } from './materials';

const std = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial(p);

/** The realistic mode uses the normal (glossy, true-colour) materials; only the light changes. */
export const createCinematicKit = createMaterialKit;

/** Soft studio environment for reflections: a big top softbox, two dimmer strips and a dark room. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#4a5058');
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: '#555c65', side: THREE.BackSide }));
  room.position.y = 6;
  scene.add(room);
  const panel = (w: number, h: number, intensity: number, pos: THREE.Vector3): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(16, 12, 2.4, new THREE.Vector3(0, 15, 2)); // soft top light
  panel(3, 12, 1.6, new THREE.Vector3(-16, 6, -6)); // strip, back left
  panel(3, 12, 1.4, new THREE.Vector3(16, 6, -4)); // strip, right
  panel(12, 5, 0.9, new THREE.Vector3(4, 3, 16)); // fill from the front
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
    std({ color: '#2a2e33', metalness: 0, roughness: 0.75, alphaMap: alpha, transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'cinema-floor';
  return floor;
}

/** A phone or small tablet: smaller shadow map and pixel ratio. */
export const isMobileDevice = (): boolean => (navigator.maxTouchPoints ?? 0) > 0 && Math.min(screen.width, screen.height) < 900;
