/**
 * Picture of the bolts and threads folder: a small set of threaded fasteners laid out side by side – a hexagon
 * head bolt, a socket head cap screw, a stud, nuts and washers. Built only to render the folder's picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../../core/types';
import { buildNut, buildWasher } from '../../components3d';
import { hexBolt, threadedRod } from '../../three/geom';
import type { MaterialKit } from '../../three/materials';

/** A bolt standing on its head along +Y: head, plain shank and thread (axis Y, head at y = 0…k). */
function bolt(kit: MaterialKit, d: number, s: number, k: number, length: number, thread: number, pitch: number, mat?: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const m = mat ?? kit.steel();
  const head = new THREE.Mesh(hexBolt(s / Math.sqrt(3), k, { washer: false }), m);
  head.position.y = -k / 2;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, length - thread, 40), m);
  shank.position.y = -k - (length - thread) / 2;
  const th = new THREE.Mesh(threadedRod(d / 2, thread, pitch), m);
  th.position.y = -k - length + thread / 2;
  g.add(head, shank, th);
  return g;
}

function socketScrew(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const m = kit.darkSteel();
  // Cylindrical head with a hexagon socket (ISO 4762 M8: dk 13, k 8, s 6).
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 6.5, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3;
    const r = 6 / Math.sqrt(3);
    if (i === 0) hole.moveTo(r * Math.cos(a), r * Math.sin(a));
    else hole.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  shape.holes.push(hole);
  const rim = new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 2, curveSegments: 40 });
  rim.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(rim, m);
  ring.position.y = -4;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 4, 40), m);
  base.position.y = -6;
  const th = new THREE.Mesh(threadedRod(4, 30, 1.25), m);
  th.position.y = -8 - 15;
  g.add(ring, base, th);
  return g;
}

export const fastenersPreview: Preview3D = {
  dir: [0.35, 0.75, 1],
  build(kit) {
    const g = new THREE.Group();
    // Hexagon bolt M12 lying on the table, a socket screw M8 and an M10 bolt standing, a stud, nuts and washers.
    const lying = bolt(kit, 12, 18, 7.5, 70, 30, 1.75, kit.paint('#7a8693', 0.7, 0.32));
    lying.rotation.z = Math.PI / 2;
    lying.position.set(-20, 6, 22);
    const standing = bolt(kit, 10, 16, 6.4, 50, 26, 1.5);
    standing.rotation.x = Math.PI;
    standing.position.set(-34, 0, -14);
    const screw = socketScrew(kit);
    screw.rotation.x = Math.PI;
    screw.position.set(-6, 0, -20);
    const stud = new THREE.Mesh(threadedRod(5, 60, 1.5), kit.steel());
    stud.rotation.z = Math.PI / 2;
    stud.rotation.y = 0.5;
    stud.position.set(34, 5, -8);
    const nut1 = buildNut({ d: 10, s: 16, height: 8.4 }, kit);
    nut1.rotation.x = Math.PI / 2;
    nut1.position.set(18, 4.2, 22);
    const nut2 = buildNut({ d: 12, s: 18, height: 10.8 }, kit);
    nut2.rotation.x = Math.PI / 2;
    nut2.position.set(44, 5.4, 26);
    const w1 = buildWasher({ d: 10.5, D: 20, length: 2 }, kit);
    w1.rotation.x = Math.PI / 2;
    w1.position.set(16, 1, 0);
    const w2 = buildWasher({ d: 13, D: 24, length: 2.5 }, kit);
    w2.rotation.x = Math.PI / 2;
    w2.position.set(52, 1.25, 6);
    g.add(lying, standing, screw, stud, nut1, nut2, w1, w2);
    return g;
  },
};
