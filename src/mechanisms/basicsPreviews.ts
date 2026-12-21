/**
 * Pictures of more planned models for the basics, so every folder there keeps six after the whole machines
 * moved to the complex models: a centrifugal pump, a Venturi meter and a ship's propeller (fluid dynamics), a
 * slider-crank (mechanisms) and a servo motor with its gearhead (electric motors). Built in mm, only to render
 * a picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../core/types';
import type { MaterialKit } from '../three/materials';
import { revolve } from '../three/geom';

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

/** Cylinder along y from y0 to y1. */
function yCyl(r: number, y0: number, y1: number, seg = 40): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0);
}

// ================================================================ fluid dynamics
/**
 * Centrifugal pump: a spiral casing (volute) round the impeller, cut open at the front so its backward-curved
 * vanes show, the suction pipe on the axis and the delivery pipe tangent to the volute at the top.
 */
function centrifugalPump(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const casing = kit.paint('#3f6fa0', 0.45, 0.4);
  // The volute: its outer wall grows with the angle (a spiral), extruded 40 mm deep, open in front.
  const s = new THREE.Shape();
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 52 + 22 * (i / n);
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.lineTo(74, 30);
  s.lineTo(52, 30);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 47, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const vol = new THREE.ExtrudeGeometry(s, { depth: 40, bevelEnabled: true, bevelSize: 2, bevelThickness: 2, curveSegments: 48 });
  vol.translate(0, 0, -20);
  g.add(new THREE.Mesh(vol, casing));
  // The back plate behind the impeller.
  g.add(new THREE.Mesh(zCyl(56, -24, -20, 64), casing));
  // Delivery pipe up from the volute's end, with its flange.
  const out = new THREE.Mesh(yCyl(14, 20, 92), casing);
  out.position.set(63, 0, 0);
  const flange = new THREE.Mesh(yCyl(22, 86, 92), kit.darkSteel());
  flange.position.set(63, 0, 0);
  g.add(out, flange);
  // Impeller: hub and six backward-curved vanes on a back shroud.
  const imp = kit.paint('#c4913f', 0.7, 0.3);
  g.add(new THREE.Mesh(zCyl(44, -18, -15, 64), imp));
  g.add(new THREE.Mesh(zCyl(12, -18, 6), imp));
  for (let k = 0; k < 6; k++) {
    const vane = new THREE.Shape();
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const r = 12 + 31 * (i / 10);
      const a = (k / 6) * Math.PI * 2 - 0.9 * (i / 10);
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    pts.forEach(([x, y], i) => (i ? vane.lineTo(x, y) : vane.moveTo(x, y)));
    for (let i = pts.length - 1; i >= 0; i--) {
      const [x, y] = pts[i];
      const l = Math.hypot(x, y);
      vane.lineTo(x + (-y / l) * 2.5, y + (x / l) * 2.5);
    }
    vane.closePath();
    g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(vane, { depth: 16, bevelEnabled: false }).translate(0, 0, -15), imp));
  }
  // Suction pipe on the axis, behind, and the shaft through the back.
  g.add(new THREE.Mesh(zCyl(4, -60, -24), kit.steel()));
  const suction = new THREE.Mesh(zCyl(20, 20, 58), casing);
  const ring = new THREE.Mesh(zCyl(27, 52, 58), kit.darkSteel());
  g.add(suction, ring);
  return g;
}

/**
 * Venturi meter: a pipe that narrows in a short cone to the throat and widens again in a long one, with the two
 * pressure taps and the U-tube between them showing the pressure drop.
 */
function venturi(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const prof: [number, number][] = [
    [0, -130],
    [26, -130],
    [26, -60],
    [12, -30],
    [12, -12],
    [26, 80],
    [26, 130],
    [0, 130],
  ];
  const body = new THREE.Mesh(revolve(prof, 56), kit.translucent('#8fc4e8', 0.45));
  body.rotation.y = Math.PI / 2;
  g.add(body);
  for (const x of [-130, 130]) {
    const f = new THREE.Mesh(xCyl(36, x - 4, x + 4, 48), kit.steel());
    g.add(f);
  }
  // The flow inside: a blue core that narrows with the pipe.
  const core = new THREE.Mesh(revolve(prof.map(([r, z]) => [r * 0.8, z] as [number, number]), 40), kit.paint('#2f7fd0', 0.1, 0.5));
  core.rotation.y = Math.PI / 2;
  g.add(core);
  // Pressure taps and the U-tube: the liquid stands higher over the wide pipe.
  const glass = kit.translucent('#dfeaf2', 0.5);
  const liquid = kit.paint('#d04a3a', 0.1, 0.4);
  for (const [x, top] of [
    [-95, 120],
    [-21, 120],
  ]) {
    g.add(new THREE.Mesh(yCyl(4, 12, top), glass).translateX(x));
  }
  g.add(new THREE.Mesh(xCyl(4, -95, -21), glass).translateY(120));
  g.add(new THREE.Mesh(yCyl(3, 26, 98), liquid).translateX(-95));
  g.add(new THREE.Mesh(yCyl(3, 12, 62), liquid).translateX(-21));
  return g;
}

/** Ship's propeller: four skewed blades on a hub, on its shaft with the rope guard. */
function propeller(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const bronze = kit.paint('#c9953f', 0.85, 0.28);
  g.add(new THREE.Mesh(xCyl(18, -30, 30, 48), bronze));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(18, 34, 48).rotateZ(-Math.PI / 2).translate(47, 0, 0), bronze);
  g.add(cone);
  g.add(new THREE.Mesh(xCyl(8, -150, -30), kit.steel()));
  g.add(new THREE.Mesh(xCyl(22, -60, -44, 48), kit.darkSteel()));
  for (let k = 0; k < 4; k++) {
    // A blade outline in its own plane (span along y), skewed back towards the tip and twisted with the pitch.
    const s = new THREE.Shape();
    s.moveTo(-14, 0);
    s.bezierCurveTo(-30, 40, -26, 80, -6, 96);
    s.bezierCurveTo(10, 104, 24, 84, 20, 50);
    s.bezierCurveTo(18, 24, 14, 8, 12, 0);
    s.closePath();
    const blade = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelSize: 1.5, bevelThickness: 1.2, curveSegments: 16 });
    blade.translate(0, 14, -1.5);
    // Twist: the pitch angle falls from the root to the tip.
    const p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const a = 0.9 - 0.45 * Math.min(1, y / 110);
      const z = p.getZ(i);
      const x = p.getX(i);
      p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    }
    blade.computeVertexNormals();
    const m = new THREE.Mesh(blade, bronze);
    m.rotation.y = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(m);
    holder.rotation.x = (k / 4) * Math.PI * 2;
    g.add(holder);
  }
  return g;
}

// ================================================================ mechanisms
/**
 * Slider-crank: a crank disc on its shaft, the connecting rod, and the piston (slider) in its guide – the
 * mechanism of every piston engine and compressor.
 */
function sliderCrank(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const r = 34;
  const l = 110;
  const phi = 0.9;
  const pin = new THREE.Vector3(r * Math.cos(phi), r * Math.sin(phi), 0);
  const px = pin.x + Math.sqrt(l * l - pin.y * pin.y);
  g.add(new THREE.Mesh(zCyl(46, -8, 0, 64), kit.paint('#5b8bb8', 0.55, 0.35)));
  g.add(new THREE.Mesh(zCyl(8, -30, 4), kit.steel()));
  const crankPin = new THREE.Mesh(zCyl(7, 0, 16), kit.steel());
  crankPin.position.copy(pin);
  g.add(crankPin);
  // Connecting rod from the crank pin to the piston pin.
  const rodLen = Math.hypot(px - pin.x, pin.y);
  const rod = new THREE.Mesh(new THREE.BoxGeometry(rodLen, 12, 8), kit.paint('#c4913f', 0.6, 0.38));
  rod.position.set((pin.x + px) / 2, pin.y / 2, 9);
  rod.rotation.z = Math.atan2(-pin.y, px - pin.x);
  g.add(rod);
  for (const [x, y, rr] of [
    [pin.x, pin.y, 13],
    [px, 0, 10],
  ]) {
    const eye = new THREE.Mesh(zCyl(rr, 5, 13), kit.paint('#c4913f', 0.6, 0.38));
    eye.position.set(x, y, 0);
    g.add(eye);
  }
  // Piston and its guide (a cut-open cylinder).
  const piston = new THREE.Mesh(xCyl(22, px - 18, px + 22, 48), kit.steel());
  g.add(piston);
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 120, 48, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(px + 30, 0, 0), kit.translucent('#9aa6b2', 0.35));
  g.add(guide);
  return g;
}

// ================================================================ electric motors
/** Servo motor: square flange, finned body, the encoder cap at the back and a planetary gearhead in front. */
function servoMotor(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const black = kit.paint('#24272c', 0.4, 0.5);
  const body = new THREE.Mesh(new THREE.BoxGeometry(110, 70, 70), black);
  body.position.x = -20;
  g.add(body);
  for (let i = 0; i < 9; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(4, 76, 76), black);
    fin.position.x = -70 + i * 12;
    g.add(fin);
  }
  const cap = new THREE.Mesh(xCyl(30, -100, -75, 48), kit.paint('#c63a2f', 0.3, 0.45));
  g.add(cap);
  const flange = new THREE.Mesh(new THREE.BoxGeometry(10, 80, 80), kit.paint('#9aa1a9', 0.8, 0.35));
  flange.position.x = 40;
  g.add(flange);
  g.add(new THREE.Mesh(xCyl(34, 45, 95, 48), kit.paint('#9aa1a9', 0.8, 0.35)));
  g.add(new THREE.Mesh(xCyl(10, 95, 125), kit.steel()));
  // The cable connector on top.
  const plug = new THREE.Mesh(new THREE.BoxGeometry(20, 16, 20), kit.paint('#d0a43a', 0.5, 0.4));
  plug.position.set(-40, 43, 0);
  g.add(plug);
  return g;
}

export const centrifugalPumpPreview: Preview3D = { dir: [0.45, 0.4, 1], build: centrifugalPump };
export const venturiPreview: Preview3D = { dir: [0.35, 0.45, 1], build: venturi };
export const propellerPreview: Preview3D = { dir: [0.7, 0.3, 1], build: propeller };
export const sliderCrankPreview: Preview3D = { dir: [0.2, 0.35, 1], build: sliderCrank };
export const servoPreview: Preview3D = { dir: [0.6, 0.45, 1], build: servoMotor };
