/**
 * Pictures for the catalogue of the other engineering fields – the folders and their planned models:
 * fluid dynamics (a wing section in its streamlines, a wind turbine, flow in a pipe), electric motors
 * (an induction motor, its stator and squirrel cage rotor, a DC motor, a stepper) and steel structures
 * (a truss bridge, a jib crane and a portal frame coloured by the member forces, as after FEM).
 * Built only to render a picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../core/types';
import type { MaterialKit } from '../three/materials';
import { creased, extrudeCentered, merge, shapeFromPoints, circlePath } from '../three/geom';
import { cssColour, rainbow } from '../three/colormap';
import type { Pt } from '../core/involute';

const COPPER = '#c27a45';
const MOTOR_BLUE = '#3f6f9f';
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Box beam between two points (square section a × a). */
export function beam(p0: THREE.Vector3, p1: THREE.Vector3, a: number, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.BoxGeometry(a, p0.distanceTo(p1) + a * 0.6, a);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), p1.clone().sub(p0).normalize());
  return m;
}

/** Material coloured like a FEM result (0 = blue … 1 = red). */
export const femColour = (u: number): THREE.Material =>
  new THREE.MeshStandardMaterial({ color: cssColour(rainbow(Math.min(1, Math.max(0, u)))), metalness: 0.3, roughness: 0.45 });

/** Cylinder along x from x0 to x1. */
function xCyl(r: number, x0: number, x1: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

// ================================================================ fluid dynamics
/** NACA 4-digit airfoil (e.g. 2412) with chord c: closed outline, leading edge at x = 0. */
function naca(c: number, m = 0.02, p = 0.4, t = 0.12, n = 60): Pt[] {
  const upper: Pt[] = [];
  const lower: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const x = (1 - Math.cos((i / n) * Math.PI)) / 2; // cosine spacing
    const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = x < p ? (m / p ** 2) * (2 * p * x - x * x) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
    const dy = x < p ? ((2 * m) / p ** 2) * (p - x) : ((2 * m) / (1 - p) ** 2) * (p - x);
    const th = Math.atan(dy);
    upper.push([c * (x - yt * Math.sin(th)), c * (yc + yt * Math.cos(th))]);
    lower.push([c * (x + yt * Math.sin(th)), c * (yc - yt * Math.cos(th))]);
  }
  return [...upper.reverse(), ...lower.slice(1, -1)];
}

/** A streamline past the wing: it lifts over the profile (faster) and dips under it. */
function streamline(y0: number, z: number, down: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let x = -70; x <= 190; x += 4) {
    const s = Math.sign(y0) || 1;
    const bump = (s > 0 ? 16 : 7) * Math.exp(-(((x - 35) / 52) ** 2)) * (34 / (Math.abs(y0) + 22));
    const dw = -Math.max(0, x - 40) * down * (40 / (Math.abs(y0) + 40)); // downwash behind the wing
    pts.push(V(x, y0 + s * bump + dw, z));
  }
  return pts;
}

/** Wing section (NACA 2412, 6° angle of attack) with streamlines coloured by speed. */
function wingInFlow(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const aoa = (6 * Math.PI) / 180;
  const wing = new THREE.Mesh(creased(extrudeCentered(shapeFromPoints(naca(110)), 70, { curveSegments: 2 }), 40), kit.paint('#d9dee4', 0.4, 0.35));
  wing.rotation.z = -aoa;
  wing.position.set(-20, 10, -6);
  g.add(wing);
  for (const y0 of [-46, -32, -20, -10, 18, 28, 40, 54]) {
    const curve = new THREE.CatmullRomCurve3(streamline(y0, 31, Math.tan(aoa) * 0.35).map((p) => p.add(V(-20, 10, 0))));
    const speed = y0 > 0 ? 0.62 + 0.25 * (24 / (y0 + 6)) : 0.28 - 0.08 * (12 / -y0);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 1.3, 8, false), femColour(speed)));
  }
  return g;
}

/** Three-bladed wind turbine: tower, nacelle, hub and twisted tapered blades (rotor facing +z). */
function windTurbine(kit: MaterialKit): THREE.Group {
  const tur = new THREE.Group();
  const white = kit.paint('#eef1f4', 0.2, 0.45);
  const tower = new THREE.CylinderGeometry(3.5, 6, 150, 24);
  tower.translate(0, -75, 0);
  tur.add(new THREE.Mesh(tower, white));
  const nacelle = new THREE.CapsuleGeometry(7, 22, 6, 16);
  nacelle.rotateX(Math.PI / 2);
  tur.add(new THREE.Mesh(nacelle, white));
  const hub = new THREE.SphereGeometry(7, 24, 16);
  hub.translate(0, 0, 19);
  tur.add(new THREE.Mesh(hub, kit.paint('#c9d1d9', 0.3, 0.4)));
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Shape();
    blade.moveTo(-4, 4);
    blade.quadraticCurveTo(-8, 30, -2.5, 78);
    blade.lineTo(1.5, 78);
    blade.quadraticCurveTo(5, 30, 4, 4);
    blade.lineTo(-4, 4);
    const bg = extrudeCentered(blade, 1.6, { bevel: 0.5, curveSegments: 12 });
    bg.rotateY(0.25);
    bg.rotateZ((i * 2 * Math.PI) / 3 + 0.4);
    bg.translate(0, 0, 21);
    tur.add(new THREE.Mesh(bg, white));
  }
  return tur;
}

/** Clear pipe cut open along its length with the velocity profile of the flow inside. */
function pipeFlow(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const R = 26;
  const pipe = new THREE.CylinderGeometry(R, R, 200, 48, 1, true, Math.PI * 0.1, Math.PI * 1.3);
  pipe.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(pipe, new THREE.MeshStandardMaterial({ color: '#a9c7de', transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.1, metalness: 0 })));
  for (const x of [-100, 100]) {
    const f = new THREE.Shape();
    f.absarc(0, 0, R + 8, 0, Math.PI * 2, false);
    f.holes.push(circlePath(R));
    const fg = extrudeCentered(f, 5, { bevel: 0.5, curveSegments: 48 });
    fg.rotateY(Math.PI / 2);
    fg.translate(x, 0, 0);
    g.add(new THREE.Mesh(fg, kit.paint('#8f9aa6', 0.7, 0.35)));
  }
  // Parabolic (laminar) profile: arrows longer in the middle, coloured by speed.
  for (let i = -4; i <= 4; i++) {
    const y = (i / 4.6) * R;
    const u = 1 - (y / R) ** 2;
    const len = 12 + 60 * u;
    const mat = femColour(u);
    const shaft = new THREE.Mesh(xCyl(1.3, -40, -40 + len, 10), mat);
    const head = new THREE.ConeGeometry(3.2, 7, 12);
    head.rotateZ(-Math.PI / 2);
    head.translate(-40 + len + 3, 0, 0);
    const arrow = new THREE.Group();
    arrow.add(shaft, new THREE.Mesh(head, mat));
    arrow.position.set(0, y, 0);
    g.add(arrow);
  }
  return g;
}

export const fluidLibraryPreview: Preview3D = {
  dir: [0.2, 0.3, 1],
  build(kit) {
    const g = new THREE.Group();
    g.add(wingInFlow(kit));
    const tur = windTurbine(kit);
    tur.position.set(150, 40, -70);
    tur.rotation.y = -0.35;
    g.add(tur);
    return g;
  },
};
export const airfoilPreview: Preview3D = { dir: [0.2, 0.3, 1], build: wingInFlow };
export const windTurbinePreview: Preview3D = {
  dir: [0.55, 0.25, 1],
  build(kit) {
    const t = windTurbine(kit);
    t.rotation.y = -0.3;
    return t;
  },
};
export const pipeFlowPreview: Preview3D = { dir: [0.3, 0.35, 1], build: pipeFlow };

// ================================================================ electric motors
/** Stator lamination stack: a ring with open slots on the inside, along z. */
export function statorRing(ri: number, ro: number, slots: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  const n = slots * 8;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = (i % 8) / 8;
    const r = k > 0.25 && k < 0.75 ? ri + 6 : ri; // slot
    if (i === 0) hole.moveTo(r * Math.cos(a), r * Math.sin(a));
    else hole.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  s.holes.push(hole);
  return extrudeCentered(s, len, { bevel: 0.3, curveSegments: 64 });
}

/** Totally enclosed motor along x: ribbed frame, feet, terminal box, fan cover, shaft with key. */
function inductionMotor(kit: MaterialKit): THREE.Group {
  const motor = new THREE.Group();
  const paint = kit.paint(MOTOR_BLUE, 0.45, 0.4);
  const fins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    if (Math.sin(a) < -0.55) continue; // no fins between the feet
    const f = new THREE.BoxGeometry(80, 6, 1.6);
    f.translate(0, 31.5, 0);
    f.rotateX(a);
    fins.push(f);
  }
  const foot = (x: number): THREE.BufferGeometry => {
    const f = new THREE.BoxGeometry(18, 26, 56);
    f.translate(x, -26, 0);
    return f;
  };
  const tbox = new THREE.BoxGeometry(30, 14, 30);
  tbox.translate(4, 35, 0);
  motor.add(new THREE.Mesh(merge([xCyl(30, -43, 43, 48), ...fins, xCyl(31, 43, 51, 48), xCyl(31, -51, -43, 48), foot(28), foot(-28), tbox]), paint));
  const cover = new THREE.CylinderGeometry(29, 26, 22, 48);
  cover.rotateZ(Math.PI / 2);
  cover.translate(-62, 0, 0);
  motor.add(new THREE.Mesh(cover, kit.paint('#2f3d4a', 0.4, 0.45)));
  motor.add(new THREE.Mesh(xCyl(7, 49, 83), kit.steel()));
  const key = new THREE.BoxGeometry(18, 3, 4);
  key.translate(70, 7.5, 0);
  motor.add(new THREE.Mesh(key, kit.darkSteel()));
  return motor;
}

/** Stator stack with the copper end windings of its coils (axis z). */
function statorWound(kit: MaterialKit): THREE.Group {
  const st = new THREE.Group();
  st.add(new THREE.Mesh(statorRing(26, 40, 24, 30), kit.paint('#8e98a3', 0.75, 0.35)));
  for (let i = 0; i < 6; i++) {
    for (const z of [-17, 17]) {
      const t = new THREE.TorusGeometry(31, 3.2, 10, 24, Math.PI / 3 - 0.2);
      t.rotateZ((i / 6) * Math.PI * 2 + 0.1);
      t.translate(0, 0, z);
      st.add(new THREE.Mesh(t, kit.paint(COPPER, 0.9, 0.3)));
    }
  }
  return st;
}

/** Squirrel cage rotor: end rings, skewed bars and the shaft (axis z). */
function squirrelCage(kit: MaterialKit): THREE.Group {
  const rotor = new THREE.Group();
  const ringMat = kit.paint('#c9cdd2', 0.9, 0.25);
  for (const z of [-17, 17]) {
    const ring = new THREE.Shape();
    ring.absarc(0, 0, 20, 0, Math.PI * 2, false);
    ring.holes.push(circlePath(13));
    const rg = extrudeCentered(ring, 3, { bevel: 0.4, curveSegments: 40 });
    rg.translate(0, 0, z);
    rotor.add(new THREE.Mesh(rg, ringMat));
  }
  const bars: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const b = new THREE.CylinderGeometry(1.5, 1.5, 34, 8);
    b.rotateX(Math.PI / 2);
    b.rotateZ(0.12); // skewed bars, quieter running
    b.translate(18 * Math.cos(a), 18 * Math.sin(a), 0);
    bars.push(b);
  }
  rotor.add(new THREE.Mesh(merge(bars), ringMat));
  const rshaft = new THREE.CylinderGeometry(5, 5, 70, 24);
  rshaft.rotateX(Math.PI / 2);
  rotor.add(new THREE.Mesh(rshaft, kit.steel()));
  return rotor;
}

/** Small permanent-magnet DC motor opened up: magnets, armature with its slots, commutator and brushes. */
function dcMotor(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const can = new THREE.CylinderGeometry(34, 34, 60, 48, 1, true, Math.PI * 0.15, Math.PI * 1.2);
  can.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(can, new THREE.MeshStandardMaterial({ color: '#9aa4ae', metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide })));
  // Two magnets (red N, blue S).
  for (const [a, c] of [
    [Math.PI, '#c0392b'],
    [0, '#2e6db4'],
  ] as [number, string][]) {
    const m = new THREE.CylinderGeometry(33, 33, 50, 24, 1, true, a - 0.7 + Math.PI / 2, 1.4);
    m.rotateX(Math.PI / 2);
    g.add(new THREE.Mesh(m, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, side: THREE.DoubleSide })));
  }
  // Armature: a slotted stack with copper in the slots.
  const arm = new THREE.Shape();
  const n = 12 * 6;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = (i % 6) / 6 > 0.5 ? 16 : 22;
    if (i === 0) arm.moveTo(r * Math.cos(a), r * Math.sin(a));
    else arm.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  g.add(new THREE.Mesh(extrudeCentered(arm, 44, { curveSegments: 4 }), kit.paint('#8e98a3', 0.75, 0.35)));
  const wind = new THREE.CylinderGeometry(19, 19, 44, 24);
  wind.rotateX(Math.PI / 2);
  g.add(new THREE.Mesh(wind, kit.paint(COPPER, 0.9, 0.3)));
  // Commutator with segments and the two brushes.
  const com = new THREE.CylinderGeometry(9, 9, 12, 12);
  com.rotateX(Math.PI / 2);
  com.translate(0, 0, 32);
  g.add(new THREE.Mesh(com, kit.paint('#b87333', 0.95, 0.25)));
  for (const s of [-1, 1]) {
    const b = new THREE.BoxGeometry(8, 5, 6);
    b.translate(s * 13, 0, 32);
    g.add(new THREE.Mesh(b, kit.paint('#2b2b2b', 0.1, 0.8)));
  }
  const shaft = new THREE.CylinderGeometry(3, 3, 110, 16);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, 10);
  g.add(new THREE.Mesh(shaft, kit.steel()));
  return g;
}

/** Square (NEMA-style) stepper motor with the stator poles and the toothed rotor shown beside it. */
function stepper(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const sq = new THREE.BoxGeometry(56, 56, 40);
  body.add(new THREE.Mesh(sq, kit.paint('#2c2f33', 0.3, 0.5)));
  for (const z of [-23, 23]) {
    const cap = new THREE.BoxGeometry(56, 56, 6);
    cap.translate(0, 0, z);
    body.add(new THREE.Mesh(cap, kit.paint('#b9c0c7', 0.8, 0.35)));
  }
  const shaft = new THREE.CylinderGeometry(3, 3, 30, 16);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, 40);
  body.add(new THREE.Mesh(shaft, kit.steel()));
  body.position.set(-50, 0, 0);
  g.add(body);
  // Stator with 8 poles (coils) and a toothed rotor (50 teeth).
  const st = new THREE.Group();
  const ring = new THREE.Shape();
  ring.absarc(0, 0, 34, 0, Math.PI * 2, false);
  ring.holes.push(circlePath(28));
  st.add(new THREE.Mesh(extrudeCentered(ring, 14, { curveSegments: 48 }), kit.paint('#8e98a3', 0.75, 0.35)));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pole = new THREE.BoxGeometry(10, 12, 14);
    pole.translate(0, 22, 0);
    pole.rotateZ(a);
    st.add(new THREE.Mesh(pole, kit.paint('#8e98a3', 0.75, 0.35)));
    const coil = new THREE.BoxGeometry(14, 7, 18);
    coil.translate(0, 23, 0);
    coil.rotateZ(a);
    st.add(new THREE.Mesh(coil, kit.paint(COPPER, 0.9, 0.3)));
  }
  const teeth = new THREE.Shape();
  const n = 50 * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = (i % 4) / 4 < 0.5 ? 15.5 : 14.3;
    if (i === 0) teeth.moveTo(r * Math.cos(a), r * Math.sin(a));
    else teeth.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  st.add(new THREE.Mesh(extrudeCentered(teeth, 16, { curveSegments: 4 }), kit.paint('#c9cdd2', 0.9, 0.25)));
  st.position.set(40, 0, 10);
  g.add(st);
  return g;
}

export const motorLibraryPreview: Preview3D = {
  dir: [0.55, 0.45, 1],
  build(kit) {
    const g = new THREE.Group();
    const motor = inductionMotor(kit);
    motor.position.set(-70, 10, -30);
    motor.rotation.y = 0.2;
    const st = statorWound(kit);
    st.position.set(55, 28, 20);
    st.rotation.y = -0.65;
    const rotor = squirrelCage(kit);
    rotor.position.set(78, -18, 64);
    rotor.rotation.y = -0.65;
    g.add(motor, st, rotor);
    return g;
  },
};
export const dcMotorPreview: Preview3D = { dir: [0.6, 0.45, 1], build: dcMotor };
export const inductionMotorPreview: Preview3D = {
  dir: [0.6, 0.45, 1],
  build(kit) {
    const g = new THREE.Group();
    const st = statorWound(kit);
    const rotor = squirrelCage(kit);
    rotor.position.set(0, 0, 70); // pulled out of the stator
    g.add(st, rotor);
    return g;
  },
};
export const stepperPreview: Preview3D = { dir: [0.35, 0.45, 1], build: stepper };

// ================================================================ steel structures
/** Warren truss bridge, members coloured by |axial force| (chords ~ moment, diagonals ~ shear). */
function trussBridge(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const panels = 8;
  const L = 280;
  const H = 46;
  const B = 60;
  const dx = L / panels;
  const x = (i: number): number => -L / 2 + i * dx;
  // Simply supported under a uniform load: chords follow the bending moment, diagonals the shear.
  const moment = (xx: number): number => 1 - ((2 * xx) / L) ** 2;
  const shear = (xx: number): number => Math.abs((2 * xx) / L);
  for (const zz of [-B / 2, B / 2]) {
    const bot = (i: number): THREE.Vector3 => V(x(i), 0, zz);
    const top = (i: number): THREE.Vector3 => V(x(i) + dx / 2, H, zz);
    for (let i = 0; i < panels; i++) {
      g.add(beam(bot(i), bot(i + 1), 5, femColour(0.15 + 0.75 * moment(x(i) + dx / 2))));
      g.add(beam(bot(i), top(i), 4, femColour(0.2 + 0.7 * shear(x(i) + dx / 4))));
      g.add(beam(top(i), bot(i + 1), 4, femColour(0.2 + 0.7 * shear(x(i) + (3 * dx) / 4))));
      if (i < panels - 1) g.add(beam(top(i), top(i + 1), 5, femColour(0.2 + 0.8 * moment(x(i) + dx))));
    }
  }
  const grey = kit.paint('#7b8794', 0.5, 0.45);
  for (let i = 0; i <= panels; i++) g.add(beam(V(x(i), 0, -B / 2), V(x(i), 0, B / 2), 3.5, grey));
  for (let i = 0; i < panels - 1; i++) g.add(beam(V(x(i) + dx / 2, H, -B / 2), V(x(i) + dx / 2, H, B / 2), 3, grey));
  const deck = new THREE.BoxGeometry(L, 3, B - 6);
  deck.translate(0, 3.5, 0);
  g.add(new THREE.Mesh(deck, kit.paint('#5d6670', 0.1, 0.8)));
  const concrete = kit.paint('#b9b4aa', 0, 0.9);
  for (const sx of [-1, 1]) {
    const a = new THREE.BoxGeometry(26, 34, B + 16);
    a.translate(sx * (L / 2 + 6), -19, 0);
    g.add(new THREE.Mesh(a, concrete));
  }
  return g;
}

/** Pillar jib crane: column on a base plate, jib with a brace, trolley and hoist hook; FEM colours. */
function jibCrane(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const H = 150;
  const J = 130;
  // Column: bending grows towards the foot; jib: towards the column.
  for (let i = 0; i < 10; i++) {
    const y0 = (i / 10) * H;
    g.add(beam(V(0, y0, 0), V(0, y0 + H / 10, 0), 12, femColour(0.95 - (0.6 * i) / 10)));
  }
  for (let i = 0; i < 10; i++) {
    const x0 = (i / 10) * J;
    g.add(beam(V(x0, H - 6, 0), V(x0 + J / 10, H - 6, 0), 9, femColour(0.85 - (0.75 * i) / 10)));
  }
  g.add(beam(V(0, H - 50, 0), V(55, H - 10, 0), 5, femColour(0.6)));
  const base = new THREE.BoxGeometry(46, 6, 46);
  base.translate(0, -3, 0);
  g.add(new THREE.Mesh(base, kit.paint('#7b8794', 0.5, 0.45)));
  const trolley = new THREE.BoxGeometry(14, 10, 16);
  trolley.translate(100, H - 16, 0);
  g.add(new THREE.Mesh(trolley, kit.paint('#e0a32e', 0.3, 0.5)));
  const rope = new THREE.CylinderGeometry(0.7, 0.7, 50, 6);
  rope.translate(100, H - 46, 0);
  g.add(new THREE.Mesh(rope, kit.darkSteel()));
  const hook = new THREE.TorusGeometry(5, 1.6, 8, 16, Math.PI * 1.4);
  hook.translate(100, H - 76, 0);
  g.add(new THREE.Mesh(hook, kit.darkSteel()));
  return g;
}

/** Portal frame of a hall: three frames of columns and rafters with purlins; FEM colours (corners highest). */
function portalFrame(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const W = 160;
  const Hc = 90;
  const Hr = 125;
  const grey = kit.paint('#8f9aa6', 0.5, 0.45);
  for (const z of [-70, 0, 70]) {
    const a = V(-W / 2, 0, z);
    const b = V(-W / 2, Hc, z);
    const c = V(0, Hr, z);
    const d = V(W / 2, Hc, z);
    const e = V(W / 2, 0, z);
    // Split members into pieces so the colour can follow the moment (max at the knees).
    const split = (p: THREE.Vector3, q: THREE.Vector3, u0: number, u1: number, a2: number): void => {
      for (let i = 0; i < 6; i++) {
        const t0 = i / 6;
        const t1 = (i + 1) / 6;
        g.add(beam(p.clone().lerp(q, t0), p.clone().lerp(q, t1), a2, femColour(u0 + (u1 - u0) * ((t0 + t1) / 2))));
      }
    };
    split(a, b, 0.25, 0.95, 9);
    split(b, c, 0.95, 0.35, 8);
    split(c, d, 0.35, 0.95, 8);
    split(d, e, 0.95, 0.25, 9);
  }
  // Purlins along the hall.
  for (const t of [0.2, 0.55, 0.9]) {
    for (const s of [-1, 1]) {
      const p = V((s * W) / 2, Hc, 0).lerp(V(0, Hr, 0), t);
      g.add(beam(V(p.x, p.y + 4, -74), V(p.x, p.y + 4, 74), 3, grey));
    }
  }
  const slab = new THREE.BoxGeometry(W + 30, 4, 170);
  slab.translate(0, -2, 0);
  g.add(new THREE.Mesh(slab, kit.paint('#b9b4aa', 0, 0.9)));
  return g;
}

export const structureLibraryPreview: Preview3D = {
  dir: [0.45, 0.4, 1],
  build(kit) {
    const g = new THREE.Group();
    const bridge = trussBridge(kit);
    bridge.scale.setScalar(0.8);
    bridge.position.set(0, 0, -130);
    const frame = portalFrame(kit);
    frame.scale.setScalar(0.62);
    frame.position.set(-115, 0, 20);
    const crane = jibCrane(kit);
    crane.scale.setScalar(0.8);
    crane.position.set(70, 0, 40);
    crane.rotation.y = -0.5;
    g.add(bridge, frame, crane);
    return g;
  },
};
export const trussBridgePreview: Preview3D = { dir: [0.6, 0.5, 1], build: trussBridge };
export const jibCranePreview: Preview3D = { dir: [0.5, 0.25, 1], build: jibCrane };
export const portalFramePreview: Preview3D = { dir: [0.75, 0.45, 1], build: portalFrame };
