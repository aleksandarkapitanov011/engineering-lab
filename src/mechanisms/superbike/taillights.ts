/**
 * LED tail lights: the two C-shaped strips round the air outlets at the back of the tail (the model's
 * 'Material.034', a dark plastic there) are lit as light guides – deep red, glowing – with a soft red halo
 * round them, as the eye sees a tail light (also without the studio's bloom).
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { S } from './params';

const RED = '#ff0a00';
/** The halo stands this far (mm) off the strips, along their normals. */
const HALO_MM = 2.6;

/** Lights the strips of the built tail `tail`: call once on the part's object. */
export function tailLights(tail: THREE.Object3D, k: MaterialKit): THREE.Object3D {
  const ghost = k.steel() === k.steel(); // the assembly game's ghost kit: no light
  if (ghost) return tail;
  const strips: THREE.Mesh[] = [];
  tail.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name.endsWith(':Material.034')) strips.push(o as THREE.Mesh);
  });
  const lit = new THREE.MeshStandardMaterial({ name: 'tail_light', color: '#3a0000', emissive: RED, emissiveIntensity: 1.1, metalness: 0, roughness: 0.3 });
  lit.userData.glow = new THREE.Color(RED);
  lit.userData.noCap = true;
  const halo = new THREE.MeshBasicMaterial({ name: 'tail_light_halo', color: '#ff1a08', transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  halo.userData.noCap = true;
  for (const m of strips) {
    m.material = lit;
    // The halo: the strips puffed out along their normals, added on top of what is behind.
    const g = m.geometry.clone();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    if (n) {
      const d = HALO_MM * S; // the model's positions are in mm × S
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
    }
    g.userData.keep = false; // its own copy: disposed with the part (the model's shared one is kept)
    const h = new THREE.Mesh(g, halo);
    h.name = 'tail-light-halo';
    h.renderOrder = 2;
    m.parent?.add(h);
    h.position.copy(m.position);
    h.quaternion.copy(m.quaternion);
    h.scale.copy(m.scale);
  }
  return tail;
}
