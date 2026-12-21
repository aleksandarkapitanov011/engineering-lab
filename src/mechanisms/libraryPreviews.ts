/**
 * Picture of the gear drives folder: not one of the models inside, but a small "library" of the kind –
 * several gear drives side by side. Built only to render a picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../core/types';
import type { MaterialKit } from '../three/materials';
import { gearOutline } from '../core/involute';
import { circlePath, creased, extrudeCentered, shapeFromPoints } from '../three/geom';
import { bevelPreview, wormPreview } from './previews';
import { helicalGear } from './helical-bevel/geometry';

const BLUE = '#5b8bb8';

function cylinder(kit: MaterialKit, r: number, z0: number, z1: number, mat?: THREE.Material, seg = 40): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return new THREE.Mesh(g, mat ?? kit.steel());
}

// ---------------------------------------------------------------- gear drives
/** Rack (pitch line on y = 0, teeth up) and a pinion meshing with it. */
export function rackAndPinion(kit: MaterialKit): THREE.Group {
  const m = 3;
  const z = 16;
  const p = Math.PI * m;
  const t = Math.tan((20 * Math.PI) / 180);
  const n = 7;
  const L = n * p;
  const pts: [number, number][] = [[-L / 2, -16]];
  for (let k = 0; k < n; k++) {
    const xc = -L / 2 + (k + 0.5) * p;
    pts.push([xc - p / 4 - 1.25 * m * t, -1.25 * m], [xc - p / 4 + m * t, m], [xc + p / 4 - m * t, m], [xc + p / 4 + 1.25 * m * t, -1.25 * m]);
  }
  pts.push([L / 2, -16]);
  const rack = new THREE.Mesh(creased(extrudeCentered(shapeFromPoints(pts), 18, { bevel: 0.6, curveSegments: 2 }), 30), kit.steel());
  const g = new THREE.Group();
  g.add(rack);
  // Pinion: a gap at the bottom faces the rack tooth under it.
  const r = (m * z) / 2;
  const xc = -L / 2 + 3.5 * p;
  const shape = shapeFromPoints(gearOutline({ m, z, phase: -Math.PI / 2 + Math.PI / z, backlash: 0.15 }));
  shape.holes.push(circlePath(6));
  const pinion = new THREE.Mesh(creased(extrudeCentered(shape, 18, { bevel: 0.7, curveSegments: 32 }), 30), kit.paint(BLUE, 0.55, 0.35));
  pinion.position.set(xc, r, 0);
  const shaft = cylinder(kit, 6, -14, 34);
  shaft.position.set(xc, r, 0);
  g.add(pinion, shaft);
  return g;
}

export const gearLibraryPreview: Preview3D = {
  dir: [0.28, 0.55, 1],
  build(kit) {
    const g = new THREE.Group();
    // A large helical gear standing behind the others ties the group together.
    const m = 3;
    const z = 40;
    const helix = new THREE.Mesh(
      helicalGear(gearOutline({ m, z, phase: 0, backlash: 0.1 }), 22, Math.tan(0.3) / ((m * z) / 2), [circlePath(16)]),
      kit.paint('#8f9aa6', 0.7, 0.3),
    );
    helix.position.set(-6, 20, -70);
    const hub = cylinder(kit, 16, -86, -54);
    hub.position.set(-6, 20, 0);
    g.add(helix, hub);
    const worm = wormPreview.build(kit);
    worm.scale.setScalar(0.82);
    worm.position.set(-122, -4, 6);
    worm.rotation.y = 0.4;
    const rp = rackAndPinion(kit);
    rp.position.set(2, -40, 34);
    const bevel = bevelPreview.build(kit);
    bevel.scale.setScalar(1.05);
    bevel.rotation.set(0.1, Math.PI + 0.6, 0);
    bevel.position.set(120, -4, 8);
    g.add(worm, rp, bevel);
    return g;
  },
};
