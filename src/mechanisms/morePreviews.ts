/**
 * Pictures of more planned models, so every folder has six: helical pair, rack and pinion, chain drive
 * (gear drives); cam mechanism (mechanisms); permanent-magnet synchronous motor, electric car drive,
 * alternator (motors); transmission tower, overhead crane, pressure vessel (steel structures).
 * Built only to render a picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../core/types';
import type { MaterialKit } from '../three/materials';
import { gearOutline, matingPhase } from '../core/involute';
import { circlePath, extrudeCentered, merge, shapeFromPoints } from '../three/geom';
import { cssColour, rainbow } from '../three/colormap';
import { helicalGear } from './helical-bevel/geometry';
import { camFollower, rackAndPinion } from './libraryPreviews';
import { beam, femColour, statorRing } from './domainPreviews';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Cylinder along z from z0 to z1. */
function zCyl(r: number, z0: number, z1: number, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** Cylinder along x from x0 to x1. */
function xCyl(r: number, x0: number, x1: number, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

// ================================================================ gear drives
/** Helical gear pair (β = 20°, opposite hands) on their shafts. */
function helicalPair(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const m = 3;
  const z1 = 17;
  const z2 = 34;
  const beta = (20 * Math.PI) / 180;
  const mt = m / Math.cos(beta);
  const r1 = (mt * z1) / 2;
  const r2 = (mt * z2) / 2;
  const g1 = helicalGear(gearOutline({ m: mt, z: z1, backlash: 0.12, phase: 0 }), 30, Math.tan(beta) / r1, [circlePath(8)]);
  const g2 = helicalGear(gearOutline({ m: mt, z: z2, backlash: 0.12, phase: matingPhase(z2) }), 28, -Math.tan(beta) / r2, [circlePath(10)]);
  const p = new THREE.Mesh(g1, kit.paint('#5b8bb8', 0.55, 0.35));
  const w = new THREE.Mesh(g2, kit.paint('#c4913f', 0.6, 0.38));
  w.position.x = r1 + r2;
  const s1 = new THREE.Mesh(zCyl(8, -40, 40), kit.steel());
  const s2 = new THREE.Mesh(zCyl(10, -36, 36), kit.steel());
  s2.position.x = r1 + r2;
  g.add(p, w, s1, s2);
  return g;
}

/** Chain drive: two sprockets and a roller chain around them. */
function chainDrive(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const pitch = 9.525;
  const zA = 17;
  const zB = 34;
  const rA = pitch / (2 * Math.sin(Math.PI / zA));
  const rB = pitch / (2 * Math.sin(Math.PI / zB));
  const a = 130;
  // Sprockets: gear-like outlines with round tooth gaps for the rollers.
  const sprocket = (z: number, r: number): THREE.BufferGeometry => {
    const pts: [number, number][] = [];
    const n = z * 12;
    for (let i = 0; i < n; i++) {
      const t = (i % 12) / 12; // 0…1 within one pitch, gap centred at 0
      const ang = (i / n) * Math.PI * 2;
      const gap = Math.max(0, 1 - Math.abs(t - 0.5) * 2 * 1.6); // tooth tip in the middle of the pitch
      const rr = r - 3.2 + 5.2 * Math.min(1, gap * 1.4);
      pts.push([rr * Math.cos(ang), rr * Math.sin(ang)]);
    }
    const s = shapeFromPoints(pts);
    s.holes.push(circlePath(r * 0.35));
    return extrudeCentered(s, 5, { bevel: 0.4, curveSegments: 4 });
  };
  const sa = new THREE.Mesh(sprocket(zA, rA), kit.paint('#8f9aa6', 0.8, 0.3));
  const sb = new THREE.Mesh(sprocket(zB, rB), kit.paint('#8f9aa6', 0.8, 0.3));
  sb.position.x = a;
  g.add(sa, sb, new THREE.Mesh(zCyl(6, -20, 20), kit.steel()));
  const sh = new THREE.Mesh(zCyl(8, -20, 20), kit.steel());
  sh.position.x = a;
  g.add(sh);
  // Chain path: around the hull of the two pitch circles; rollers and link plates every pitch.
  const ring = (cx: number, r: number): THREE.Vector2[] => Array.from({ length: 180 }, (_, i) => new THREE.Vector2(cx + r * Math.cos((i / 180) * Math.PI * 2), r * Math.sin((i / 180) * Math.PI * 2)));
  const all = [...ring(0, rA), ...ring(a, rB)].sort((p, q) => p.x - q.x || p.y - q.y);
  const cross = (o: THREE.Vector2, p: THREE.Vector2, q: THREE.Vector2): number => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const lower: THREE.Vector2[] = [];
  for (const p of all) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: THREE.Vector2[] = [];
  for (const p of [...all].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  const curve = new THREE.CatmullRomCurve3(hull.map((p) => V(p.x, p.y, 0)), true);
  const len = curve.getLength();
  const n = Math.round(len / pitch);
  const rollers: THREE.BufferGeometry[] = [];
  const plates: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = curve.getPointAt(i / n);
    const p1 = curve.getPointAt((i + 1) / n);
    const r = zCyl(3, -3.5, 3.5, 12);
    r.translate(p0.x, p0.y, p0.z);
    rollers.push(r);
    for (const z of [-4.5, 4.5]) {
      const pl = new THREE.BoxGeometry(pitch + 4, 6, 1.2);
      pl.rotateZ(Math.atan2(p1.y - p0.y, p1.x - p0.x));
      pl.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, z * (i % 2 ? 1.25 : 1));
      plates.push(pl);
    }
  }
  g.add(new THREE.Mesh(merge(rollers), kit.paint('#c9cdd2', 0.9, 0.25)), new THREE.Mesh(merge(plates), kit.paint('#5d646c', 0.85, 0.35)));
  return g;
}

// ================================================================ motors
/** Permanent-magnet synchronous motor: wound stator and a rotor with alternating surface magnets, pulled out. */
function pmsm(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(statorRing(26, 40, 24, 30), kit.paint('#8e98a3', 0.75, 0.35)));
  for (let i = 0; i < 6; i++) {
    for (const z of [-17, 17]) {
      const t = new THREE.TorusGeometry(31, 3.2, 10, 24, Math.PI / 3 - 0.2);
      t.rotateZ((i / 6) * Math.PI * 2 + 0.1);
      t.translate(0, 0, z);
      g.add(new THREE.Mesh(t, kit.paint('#c27a45', 0.9, 0.3)));
    }
  }
  const rotor = new THREE.Group();
  rotor.add(new THREE.Mesh(zCyl(19, -15, 15, 48), kit.paint('#8e98a3', 0.75, 0.35)));
  for (let i = 0; i < 8; i++) {
    const mag = new THREE.CylinderGeometry(22, 22, 28, 12, 1, false, (i / 8) * Math.PI * 2 + 0.05, Math.PI / 4 - 0.1);
    mag.rotateX(Math.PI / 2);
    rotor.add(new THREE.Mesh(mag, new THREE.MeshStandardMaterial({ color: i % 2 ? '#2e6db4' : '#c0392b', roughness: 0.45, metalness: 0.2 })));
  }
  rotor.add(new THREE.Mesh(zCyl(5, -45, 45, 24), kit.steel()));
  rotor.position.set(0, 0, 72);
  g.add(rotor);
  return g;
}

/** Electric car drive unit: motor, single-speed reduction gearbox, inverter with orange HV cables, half shafts. */
function evDrive(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const alu = kit.paint('#b9c0c7', 0.7, 0.35);
  const motor = new THREE.Mesh(xCyl(34, -110, 0, 48), alu);
  const ribs: THREE.BufferGeometry[] = [];
  for (let x = -100; x <= -10; x += 12) ribs.push(xCyl(35.5, x, x + 3, 48));
  g.add(motor, new THREE.Mesh(merge(ribs), kit.paint('#a3abb4', 0.7, 0.35)));
  const box = new THREE.BoxGeometry(46, 96, 80);
  box.translate(22, -14, 0);
  g.add(new THREE.Mesh(box, alu));
  const inv = new THREE.BoxGeometry(90, 22, 66);
  inv.translate(-56, 44, 0);
  g.add(new THREE.Mesh(inv, kit.paint('#3a4048', 0.4, 0.5)));
  const orange = kit.paint('#ff7a1a', 0.1, 0.5);
  for (const z of [-16, 0, 16]) {
    const c = new THREE.CatmullRomCurve3([V(-100, 50, z), V(-125, 46, z), V(-135, 20, z * 1.4), V(-150, 0, z * 1.8)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, 3.2, 10, false), orange));
  }
  for (const s of [-1, 1]) {
    const hs = zCyl(5, 0, 90, 20);
    hs.scale(1, 1, s);
    hs.translate(22, -40, s * 40);
    g.add(new THREE.Mesh(hs, kit.steel()));
    const joint = new THREE.SphereGeometry(10, 20, 14);
    joint.translate(22, -40, s * 132);
    g.add(new THREE.Mesh(joint, kit.paint('#1f2328', 0.1, 0.8)));
  }
  return g;
}

/** Car alternator: vented housing, cooling fan and grooved belt pulley, terminal at the back. */
function alternator(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const alu = kit.paint('#c3c9cf', 0.75, 0.35);
  g.add(new THREE.Mesh(zCyl(34, -30, 30, 48), alu));
  // Vent slots: dark boxes around the housing.
  const slots: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const s = new THREE.BoxGeometry(3, 6, 30);
    s.translate(0, 33, 0);
    s.rotateZ(a);
    slots.push(s);
  }
  g.add(new THREE.Mesh(merge(slots), kit.paint('#2b2f34', 0.2, 0.7)));
  // Fan and pulley in front.
  for (let i = 0; i < 10; i++) {
    const b = new THREE.BoxGeometry(3, 20, 8);
    b.translate(0, 18, 37);
    b.rotateZ((i / 10) * Math.PI * 2);
    g.add(new THREE.Mesh(b, kit.darkSteel()));
  }
  const pulley = merge([zCyl(16, 44, 62, 40), ...[47, 51, 55, 59].map((z) => zCyl(18, z, z + 1.5, 40))]);
  g.add(new THREE.Mesh(pulley, kit.paint('#6f757c', 0.85, 0.35)));
  g.add(new THREE.Mesh(zCyl(4, 30, 70, 16), kit.steel()));
  // Mounting ears and the B+ terminal.
  for (const [x, y] of [
    [-40, -10],
    [40, 10],
  ]) {
    const ear = new THREE.Shape();
    ear.absarc(0, 0, 9, 0, Math.PI * 2, false);
    ear.holes.push(circlePath(4));
    const eg = extrudeCentered(ear, 10, { curveSegments: 24 });
    eg.translate(x, y, -20);
    g.add(new THREE.Mesh(eg, alu));
  }
  const term = zCyl(4, -42, -30, 16);
  term.translate(14, 14, 0);
  g.add(new THREE.Mesh(term, kit.paint('#c27a45', 0.9, 0.3)));
  return g;
}

// ================================================================ steel structures
/** Lattice transmission tower with cross arms, insulator strings and conductors; FEM colours (legs highest at the foot). */
function transmissionTower(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const H = 220;
  const half = (y: number): number => 34 - (26 * y) / H; // legs taper towards the top
  const levels = 9;
  const corner = (y: number, i: number): THREE.Vector3 => {
    const h = half(y);
    return V(i < 2 ? -h : h, y, i % 3 === 0 ? -h : h);
  };
  for (let k = 0; k < levels; k++) {
    const y0 = (k / levels) * H;
    const y1 = ((k + 1) / levels) * H;
    const u = 0.9 - (0.7 * k) / levels;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      g.add(beam(corner(y0, i), corner(y1, i), 2.6, femColour(u)));
      g.add(beam(corner(y0, i), corner(y1, j), 1.2, femColour(u * 0.6)));
      g.add(beam(corner(y0, j), corner(y1, i), 1.2, femColour(u * 0.6)));
      g.add(beam(corner(y1, i), corner(y1, j), 1.2, femColour(0.25)));
    }
  }
  // Cross arms with insulator strings and conductors.
  const grey = kit.paint('#8f9aa6', 0.6, 0.4);
  for (const [y, w] of [
    [150, 70],
    [190, 56],
  ] as [number, number][]) {
    for (const s of [-1, 1]) {
      g.add(beam(V(0, y, -half(y)), V(s * w, y, 0), 2, grey));
      g.add(beam(V(0, y, half(y)), V(s * w, y, 0), 2, grey));
      const ins: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) {
        const d = new THREE.CylinderGeometry(3.2, 3.2, 1.6, 16);
        d.translate(s * w, y - 4 - k * 3, 0);
        ins.push(d);
      }
      g.add(new THREE.Mesh(merge(ins), kit.paint('#d9e4ec', 0.1, 0.25)));
      const wire = new THREE.CatmullRomCurve3([V(s * w, y - 22, -160), V(s * w, y - 34, -80), V(s * w, y - 22, 0), V(s * w, y - 34, 80), V(s * w, y - 22, 160)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 60, 0.7, 6, false), kit.darkSteel()));
    }
  }
  const footing = new THREE.BoxGeometry(84, 6, 84);
  footing.translate(0, -3, 0);
  g.add(new THREE.Mesh(footing, kit.paint('#b9b4aa', 0, 0.9)));
  return g;
}

/** Overhead (bridge) crane on runway beams and columns; the main girder coloured by bending stress. */
function overheadCrane(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const span = 180;
  const runway = 220;
  const H = 110;
  const yellow = kit.paint('#e0a32e', 0.3, 0.5);
  const grey = kit.paint('#7b8794', 0.5, 0.45);
  for (const x of [-span / 2, span / 2]) {
    for (const z of [-runway / 2, 0, runway / 2]) g.add(beam(V(x, 0, z), V(x, H, z), 8, grey));
    g.add(beam(V(x, H + 4, -runway / 2 - 6), V(x, H + 4, runway / 2 + 6), 8, grey));
  }
  // Main girder: bending stress is highest mid-span (where the trolley is).
  for (let i = 0; i < 12; i++) {
    const x0 = -span / 2 + (i * span) / 12;
    const x1 = x0 + span / 12;
    const xm = (x0 + x1) / 2;
    g.add(beam(V(x0, H + 16, 10), V(x1, H + 16, 10), 14, femColour(0.2 + 0.75 * (1 - ((2 * xm) / span) ** 2))));
  }
  for (const x of [-span / 2, span / 2]) {
    const end = new THREE.BoxGeometry(12, 10, 46);
    end.translate(x, H + 12, 10);
    g.add(new THREE.Mesh(end, yellow));
  }
  const trolley = new THREE.BoxGeometry(26, 12, 26);
  trolley.translate(10, H + 29, 10);
  g.add(new THREE.Mesh(trolley, yellow));
  const rope = new THREE.CylinderGeometry(0.8, 0.8, 60, 6);
  rope.translate(10, H - 22, 10);
  g.add(new THREE.Mesh(rope, kit.darkSteel()));
  const block = new THREE.BoxGeometry(12, 14, 8);
  block.translate(10, H - 56, 10);
  g.add(new THREE.Mesh(block, yellow));
  const hook = new THREE.TorusGeometry(6, 1.8, 8, 16, Math.PI * 1.4);
  hook.translate(10, H - 70, 10);
  g.add(new THREE.Mesh(hook, kit.darkSteel()));
  const floor = new THREE.BoxGeometry(span + 40, 3, runway + 40);
  floor.translate(0, -1.5, 0);
  g.add(new THREE.Mesh(floor, kit.paint('#b9b4aa', 0, 0.9)));
  return g;
}

/** Horizontal pressure vessel on two saddles with a nozzle; shell coloured by stress (peaks at saddles and nozzle). */
function pressureVessel(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const R = 40;
  const L = 200;
  const shell = new THREE.CylinderGeometry(R, R, L, 64, 40, true);
  shell.rotateZ(Math.PI / 2);
  const heads = [-1, 1].map((s) => {
    const h = new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    h.scale(0.55, 1, 1);
    h.rotateZ((-s * Math.PI) / 2);
    h.translate((s * L) / 2, 0, 0);
    return h;
  });
  const geo = merge([shell, ...heads]);
  // Vertex colours: hoop stress everywhere, peaks over the saddles (x = ±60, bottom) and round the nozzle (top, x = 30).
  const pos = geo.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let u = 0.35;
    if (Math.abs(x) > L / 2) u = 0.22; // heads carry half the hoop stress
    for (const xs of [-60, 60]) u += 0.45 * Math.exp(-(((x - xs) / 14) ** 2)) * Math.max(0, -y / R) ** 2;
    u += 0.6 * Math.exp(-(((x - 30) ** 2 + z * z) / 200)) * Math.max(0, y / R) ** 4;
    const [r, gg, b] = rainbow(Math.min(1, u));
    col[3 * i] = r;
    col[3 * i + 1] = gg;
    col[3 * i + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 })));
  const nozzle = new THREE.CylinderGeometry(9, 9, 22, 32);
  nozzle.translate(30, R + 8, 0);
  const flange = new THREE.CylinderGeometry(15, 15, 4, 32);
  flange.translate(30, R + 20, 0);
  g.add(new THREE.Mesh(nozzle, new THREE.MeshStandardMaterial({ color: cssColour(rainbow(0.9)), roughness: 0.45 })), new THREE.Mesh(flange, kit.paint('#8f9aa6', 0.7, 0.35)));
  for (const xs of [-60, 60]) {
    const saddle = new THREE.Shape();
    saddle.moveTo(-34, -R - 22);
    saddle.lineTo(34, -R - 22);
    saddle.lineTo(34, -18);
    saddle.absarc(0, 0, R + 0.5, -Math.PI / 6.5, -Math.PI + Math.PI / 6.5, true);
    saddle.lineTo(-34, -R - 22);
    const sg = extrudeCentered(saddle, 12, { curveSegments: 32 });
    sg.rotateY(Math.PI / 2);
    sg.translate(xs, 0, 0);
    g.add(new THREE.Mesh(sg, kit.paint('#4f6878', 0.3, 0.55)));
  }
  return g;
}

export const helicalPairPreview: Preview3D = { dir: [0.3, 0.55, 1], build: helicalPair };
export const rackPinionPreview: Preview3D = { dir: [0.35, 0.5, 1], build: rackAndPinion };
export const chainDrivePreview: Preview3D = { dir: [0.25, 0.4, 1], build: chainDrive };
export const camPreview: Preview3D = { dir: [0.35, 0.35, 1], build: camFollower };
export const pmsmPreview: Preview3D = { dir: [0.6, 0.45, 1], build: pmsm };
export const evDrivePreview: Preview3D = { dir: [-0.5, 0.5, 1], build: evDrive };
export const alternatorPreview: Preview3D = { dir: [0.55, 0.45, 1], build: alternator };
export const towerPreview: Preview3D = { dir: [0.6, 0.25, 1], build: transmissionTower };
export const overheadCranePreview: Preview3D = { dir: [0.55, 0.45, 1], build: overheadCrane };
export const pressureVesselPreview: Preview3D = { dir: [0.45, 0.4, 1], build: pressureVessel };
