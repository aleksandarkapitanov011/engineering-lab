/**
 * The engine's oil: a spin-on filter screwed onto the front of the crankcase, under the front cylinders
 * and clear of the header pipes, and the filler plug on top of the clutch cover. Built in mm in the bike's
 * frame (the engine part's) and shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { aluminium, anodised } from './look';
import { S } from './params';
import { knurled, xLathe, yLathe } from './clipOn';
import { mergeAll } from './rearBrake';

/**
 * The filter's axis (along +x, out of the crankcase's front face) and where along it its pieces end. The face
 * there lies 905–921 mm forward (measured); the lower radiator's fitting starts at x 997, so the filter ends
 * 11 mm short of it.
 */
const FILTER = { y: 338, z: -50, r: 30 };
const X = { boss: 903, seat: 921, can: 978, end: 986 };

/** The filler plug: upright on the clutch cover's top edge (497 mm high there, measured). */
const FILLER = new THREE.Vector3(716, 497, 127);

export function oilParts(k: MaterialKit): THREE.Group {
  const { y, z, r } = FILTER;
  const boss = xLathe([[0, X.boss], [r + 3, X.boss], [r + 3, X.seat - 1.5], [r + 1.5, X.seat], [0, X.seat]], 48);
  const can = xLathe(
    [
      [0, X.seat - 0.5],
      [r - 1, X.seat - 0.5],
      [r, X.seat + 1],
      [r, X.can - 3],
      [r - 1, X.can],
      [r - 2, X.can + 0.5],
      [0, X.can + 0.5],
    ],
    48,
  );
  // The end the filter wrench grips: fourteen flutes, then a flat face.
  const flutes = new THREE.Shape();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rr = i % 2 ? r - 3.2 : r - 1.6;
    if (i === 0) flutes.moveTo(rr * Math.cos(a), rr * Math.sin(a));
    else flutes.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  flutes.closePath();
  // (extruded along z, then turned so it runs along +x)
  const end = new THREE.ExtrudeGeometry(flutes, { depth: X.end - X.can, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 2, curveSegments: 1 })
    .rotateY(Math.PI / 2)
    .translate(X.can, 0, 0);
  const band = xLathe([[0, 946], [r + 0.25, 946], [r + 0.25, 954], [0, 954]], 48);
  const filter = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.translate(0, y, z);
  // The filler plug: a boss in the cover and the knurled cap.
  const plugBoss = yLathe([[0, -6], [13, -6], [13, 2], [12, 3], [0, 3]], 40);
  const cap = knurled(11, 9, 24, 0.6).translate(0, 7.5, 0);
  const top = yLathe([[0, 12], [10.4, 12], [9.6, 13.4], [0, 13.8]], 40);
  const at = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.translate(FILLER.x, FILLER.y, FILLER.z);
  const mesh = (name: string, list: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh => {
    const m = new THREE.Mesh(mergeAll(list), mat);
    m.name = name;
    return m;
  };
  const g = new THREE.Group();
  g.name = 'oil';
  g.scale.setScalar(S);
  g.add(
    mesh('oil-filter:boss', [filter(boss), at(plugBoss)], aluminium(k)),
    mesh('oil-filter:can', [filter(can), filter(end)], anodised(k, '#141518')),
    mesh('oil-filter:band', [filter(band)], anodised(k, '#c4141a')),
    mesh('oil-filler:cap', [at(cap), at(top)], anodised(k, '#c4141a')),
  );
  return g;
}
