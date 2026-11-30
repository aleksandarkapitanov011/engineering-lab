/**
 * Pictures of the catalogue folders: not one of the models inside, but a small "library" of the kind –
 * several gear drives side by side, and the classic machine mechanisms (belt drive, crank and slider,
 * cam and follower). Built only to render a picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../core/types';
import type { MaterialKit } from '../three/materials';
import { gearOutline } from '../core/involute';
import { circlePath, creased, extrudeCentered, shapeFromPoints } from '../three/geom';
import { bevelPreview, wormPreview } from './previews';
import { helicalGear } from './helical-bevel/geometry';

const BLUE = '#5b8bb8';
const GOLD = '#c9963f';
const COPPER = '#c27a45';
const RUBBER = '#2a2e33';

function cylinder(kit: MaterialKit, r: number, z0: number, z1: number, mat?: THREE.Material, seg = 40): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return new THREE.Mesh(g, mat ?? kit.steel());
}

/** Convex hull (monotone chain) of 2D points, counter-clockwise. */
function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: [number, number][] = [];
  for (const q of [...p].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Points of a circle (for hulls). */
const ring = (cx: number, cy: number, r: number, n = 72): [number, number][] =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);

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

// ---------------------------------------------------------------- machine mechanisms
/** Belt drive: two pulleys with flanges and a flat belt around them (in the x–y plane). */
export function beltDrive(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const R1 = 30;
  const R2 = 17;
  const a = 92;
  for (const [x, r, color] of [
    [0, R1, '#8f9aa6'],
    [a, R2, BLUE],
  ] as [number, number, string][]) {
    const pulley = new THREE.Group();
    pulley.add(cylinder(kit, r, -7, 7, kit.paint(color, 0.6, 0.35), 64));
    pulley.add(cylinder(kit, r + 3, -9, -7, kit.paint(color, 0.6, 0.35), 64), cylinder(kit, r + 3, 7, 9, kit.paint(color, 0.6, 0.35), 64));
    pulley.add(cylinder(kit, r * 0.35, -9.5, 9.5, kit.steel()), cylinder(kit, 5, -22, 22, kit.steel()));
    pulley.position.x = x;
    g.add(pulley);
  }
  // Belt: the band between the hull around both pulleys and the hull just outside it.
  const outer = hull([...ring(0, 0, R1 + 2.6), ...ring(a, 0, R2 + 2.6)]);
  const inner = hull([...ring(0, 0, R1 + 0.1), ...ring(a, 0, R2 + 0.1)]);
  const shape = shapeFromPoints(outer);
  shape.holes.push(new THREE.Path(inner.map(([x, y]) => new THREE.Vector2(x, y)).reverse()));
  g.add(new THREE.Mesh(extrudeCentered(shape, 13, { curveSegments: 2 }), kit.paint(RUBBER, 0.05, 0.75)));
  return g;
}

/** Crank and slider: crank disc with its pin, connecting rod, piston in a cut-open cylinder. */
function crankSlider(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const r = 16; // crank radius
  const l = 62; // rod length
  const th = 2.2; // crank angle
  const pin = new THREE.Vector2(r * Math.cos(th), r * Math.sin(th));
  const px = pin.x + Math.sqrt(l * l - pin.y * pin.y); // piston pin on the x axis
  g.add(cylinder(kit, 26, -5, 5, kit.paint(COPPER, 0.6, 0.35), 64), cylinder(kit, 6, -20, 20));
  const cp = cylinder(kit, 4.5, -5, 13);
  cp.position.set(pin.x, pin.y, 0);
  g.add(cp);
  // Connecting rod: a slotted bar between the two pins.
  const rod = new THREE.Shape();
  const ang = Math.atan2(-pin.y, px - pin.x);
  const len = Math.hypot(px - pin.x, pin.y);
  rod.absarc(0, 0, 8, Math.PI / 2, (3 * Math.PI) / 2, false);
  rod.lineTo(len, -6);
  rod.absarc(len, 0, 6, -Math.PI / 2, Math.PI / 2, false);
  rod.lineTo(0, 8);
  rod.holes.push(circlePath(4.6), circlePath(3.4, len, 0));
  const rg = extrudeCentered(rod, 5, { bevel: 0.5, curveSegments: 24 });
  rg.rotateZ(ang);
  rg.translate(pin.x, pin.y, 9);
  g.add(new THREE.Mesh(rg, kit.paint(GOLD, 0.6, 0.35)));
  // Piston and the cylinder (a sleeve cut open on the camera side).
  const piston = new THREE.CylinderGeometry(13, 13, 26, 48);
  piston.rotateZ(Math.PI / 2);
  piston.translate(px + 8, 0, 9);
  g.add(new THREE.Mesh(piston, kit.steel()));
  const sleeve = new THREE.CylinderGeometry(16, 16, 54, 48, 1, true, Math.PI * 0.15, Math.PI * 1.25);
  sleeve.rotateZ(Math.PI / 2);
  sleeve.translate(px + 22, 0, 9);
  g.add(new THREE.Mesh(sleeve, kit.paint('#8f9aa6', 0.6, 0.35)));
  return g;
}

/** Cam and follower: a pear-shaped cam on its shaft, a roller follower in its guide above. */
export function camFollower(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const base = 18;
  const lift = 14;
  const camR = (a: number): number => base + lift * Math.pow(Math.max(0, Math.cos((a - Math.PI / 2) / 1.3)), 2);
  const pts: [number, number][] = Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2;
    return [camR(a) * Math.cos(a), camR(a) * Math.sin(a)];
  });
  const shape = shapeFromPoints(pts);
  shape.holes.push(circlePath(6));
  g.add(new THREE.Mesh(creased(extrudeCentered(shape, 12, { bevel: 0.8, curveSegments: 4 }), 30), kit.paint(BLUE, 0.55, 0.35)));
  g.add(cylinder(kit, 6, -22, 22));
  // Roller on the top of the cam, the stem and its guide.
  const top = camR(Math.PI / 2);
  const roller = cylinder(kit, 7, -5, 5, kit.chrome());
  roller.position.y = top + 7;
  const stem = new THREE.CylinderGeometry(4, 4, 40, 24);
  stem.translate(0, top + 7 + 20, 0);
  const fork = new THREE.BoxGeometry(14, 10, 14);
  fork.translate(0, top + 12, 0);
  const guide = new THREE.BoxGeometry(26, 14, 20);
  guide.translate(0, top + 36, 0);
  g.add(roller, new THREE.Mesh(stem, kit.steel()), new THREE.Mesh(fork, kit.steel()), new THREE.Mesh(guide, kit.paint('#4f6878', 0.3, 0.55)));
  return g;
}

export const mechanismLibraryPreview: Preview3D = {
  dir: [0.3, 0.5, 1],
  build(kit) {
    const g = new THREE.Group();
    const belt = beltDrive(kit);
    belt.position.set(-160, 10, -30);
    const crank = crankSlider(kit);
    crank.position.set(-40, -22, 20);
    const cam = camFollower(kit);
    cam.position.set(92, -6, -10);
    g.add(belt, crank, cam);
    return g;
  },
};
