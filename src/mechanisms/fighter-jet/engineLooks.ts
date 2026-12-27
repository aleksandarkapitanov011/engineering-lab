/** Metals of the jet's engine, and how its shapes become meshes: once each, shared by every scene. */
import * as THREE from 'three';
import type { PartBuildContext } from '../../core/types';
import { FINISHES, withFinish, type Finish } from '../../three/finish';
import { creased, merge, weld } from '../../three/geom';

export const LOOKS = {
  titanium: [{ color: '#80878d', metalness: 0.9, roughness: 0.32 }, FINISHES.ground],
  steel: [{ color: '#696f75', metalness: 0.9, roughness: 0.36 }, FINISHES.ground],
  casing: [{ color: '#74766f', metalness: 0.8, roughness: 0.42 }, FINISHES.cast],
  hot: [{ color: '#7a5f47', metalness: 0.85, roughness: 0.4 }, FINISHES.gear],
  liner: [{ color: '#96693c', metalness: 0.75, roughness: 0.46 }, FINISHES.gear],
  burnt: [{ color: '#4a4440', metalness: 0.75, roughness: 0.5 }, FINISHES.cast],
  hole: [{ color: '#141416', metalness: 0.1, roughness: 0.9 }, null],
  magnesium: [{ color: '#4b5946', metalness: 0.45, roughness: 0.5 }, FINISHES.cast],
  unit: [{ color: '#33373c', metalness: 0.5, roughness: 0.48 }, FINISHES.cast],
  gears: [{ color: '#a98442', metalness: 0.9, roughness: 0.3 }, FINISHES.gear],
  bearing: [{ color: '#b4b9bd', metalness: 0.95, roughness: 0.18 }, FINISHES.polished],
  duct: [{ color: '#7b8186', metalness: 0.15, roughness: 0.5 }, null],
  bolt: [{ color: '#a7a08c', metalness: 0.85, roughness: 0.36 }, null],
  petal: [{ color: '#585a63', metalness: 0.85, roughness: 0.4 }, FINISHES.gear],
  // Bare cast aluminium, heat-resistant enamel, and steel blued by heat.
  alu: [{ color: '#74797c', metalness: 0.82, roughness: 0.42 }, FINISHES.cast],
  enamel: [{ color: '#3d5a3f', metalness: 0.35, roughness: 0.42 }, null],
  tint: [{ color: '#3d4350', metalness: 0.85, roughness: 0.42 }, FINISHES.gear],
  white: [{ color: '#d9dcdc', metalness: 0, roughness: 0.55 }, null],
  cable: [{ color: '#1d1f22', metalness: 0, roughness: 0.7 }, null],
  // Sleeves of the wiring: fire-resistant, and of signal wires.
  sleeve: [{ color: '#b1502a', metalness: 0, roughness: 0.68 }, null],
  wire: [{ color: '#3a6a94', metalness: 0, roughness: 0.6 }, null],
  // Primer on the frames under the skin.
  primer: [{ color: '#565f40', metalness: 0.15, roughness: 0.66 }, null],
  // Enamel on the legs of the landing gear, and the paint of its bays.
  gear: [{ color: '#949aa1', metalness: 0.15, roughness: 0.5 }, null],
  bay: [{ color: '#70767b', metalness: 0.1, roughness: 0.65 }, null],
  // Glass of the navigation lights: red on the left, green on the right, white at the tail.
  red: [{ color: '#c0231c', metalness: 0, roughness: 0.12, clearcoat: 1 }, null],
  green: [{ color: '#1f8f4a', metalness: 0, roughness: 0.12, clearcoat: 1 }, null],
  // The jet's systems: fuel, oil under pressure, cooled air, oxygen.
  fuel: [{ color: '#8a6b2b', metalness: 0.1, roughness: 0.55 }, null],
  pressure: [{ color: '#a01f38', metalness: 0.25, roughness: 0.4 }, null],
  cold: [{ color: '#8fbccb', metalness: 0.05, roughness: 0.5 }, null],
  oxygen: [{ color: '#2a7f76', metalness: 0.25, roughness: 0.4 }, null],
  // Paint inside the cockpit; the pilot's seat: cushions, straps.
  cabin: [{ color: '#6d7980', metalness: 0.08, roughness: 0.6 }, null],
  cloth: [{ color: '#363c2b', metalness: 0, roughness: 0.95 }, null],
  webbing: [{ color: '#6b654c', metalness: 0, roughness: 0.9 }, null],
  brass: [{ color: '#b08d4a', metalness: 0.9, roughness: 0.3 }, null],
} satisfies Record<string, [THREE.MeshPhysicalMaterialParameters, Finish | null]>;
export type Look = keyof typeof LOOKS;
export type Piece = Partial<Record<Look, THREE.BufferGeometry[]>>;

/** One finished shape: smooth across shallow angles, every vertex once, in scene units. */
export function finished(geos: THREE.BufferGeometry[], S: number): THREE.BufferGeometry {
  const all = merge(geos);
  all.deleteAttribute('uv');
  const geometry = weld(creased(all, 34).scale(S, S, S));
  return Object.assign(geometry, { userData: { ...geometry.userData, smooth: true, keep: true } });
}

/** The material of a look; the plain steel of a kit that draws ghosts. */
export function lookMaterial(ctx: PartBuildContext, look: Look, S: number, sheet = false): THREE.Material {
  const steel = ctx.materials.steel();
  if (steel === ctx.materials.steel()) return steel;
  const [values, finish] = LOOKS[look];
  const m = new THREE.MeshPhysicalMaterial(values);
  if (sheet) {
    m.side = THREE.DoubleSide;
    m.userData.noCap = true;
  }
  return finish ? withFinish(m, finish, 1 / S) : m;
}

/** Makes the meshes of named pieces at the scale S. `sheets`: names (up to the colon) of single sheets. */
export function mesher(S: number, sheets = new Set<string>()): (ctx: PartBuildContext, name: string, make: () => Piece) => THREE.Mesh[] {
  const made = new Map<string, { look: Look; geometry: THREE.BufferGeometry }[]>();
  return (ctx, name, make) => {
    let list = made.get(name);
    if (!list) made.set(name, (list = Object.entries(make()).map(([look, geos]) => ({ look: look as Look, geometry: finished(geos, S) }))));
    return list.map(({ look, geometry }) => {
      const mesh = new THREE.Mesh(geometry, lookMaterial(ctx, look, S, sheets.has(name.split(':')[0])));
      mesh.name = `${name}:${look}`;
      return mesh;
    });
  };
}
