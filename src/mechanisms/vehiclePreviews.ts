/**
 * Pictures of the planned vehicle models: a car differential, an inline-four engine and a manual gearbox
 * (folder "Mechanisms"), a turbofan engine, an airliner and a Formula 1 car (folder "Fluid dynamics").
 * Built only to render a picture once.
 */
import * as THREE from 'three';
import type { Preview3D } from '../core/types';
import type { MaterialKit } from '../three/materials';
import { gearOutline, matingPhase } from '../core/involute';
import { circlePath, creased, extrudeCentered, merge } from '../three/geom';
import { cssColour, rainbow } from '../three/colormap';
import { bevelGear, helicalGear } from './helical-bevel/geometry';
import { bevelCone, bevelHeel } from './bevel-gear/parts';

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Cylinder along x from x0 to x1. */
function xCyl(r: number, x0: number, x1: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** Box between two points (section a × b). */
function bar(p0: THREE.Vector3, p1: THREE.Vector3, a: number, b: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(a, p0.distanceTo(p1), b), mat);
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), p1.clone().sub(p0).normalize());
  return m;
}

/** Straight bevel gear (apex at the origin, axis +z), module m, z teeth, cone angle delta, face width b. */
function bevel(m: number, z: number, delta: number, b: number, phase: number, bore = 0): THREE.BufferGeometry {
  const re = (m * z) / (2 * Math.sin(delta));
  return bevelGear(bevelHeel(z, delta, phase, m), re * Math.cos(delta), (re - b) / re, bevelCone(z, delta, m), bore ? [circlePath(bore)] : []);
}

/** Streamline tube through points, coloured by speed u (0…1). */
function stream(pts: THREE.Vector3[], u: number): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color: cssColour(rainbow(u)), roughness: 0.35, metalness: 0.1 });
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 1.1, 8, false), mat);
}

// ================================================================ mechanisms
/** Car differential: crown wheel and drive pinion, open carrier with two spider gears and two side gears, axles. */
function differential(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const m = 2.5;
  const zp = 11;
  const zr = 41;
  const dp = Math.atan(zp / zr);
  // Crown wheel on the axle axis (z), drive pinion along −x; both apexes at the origin.
  const crown = new THREE.Mesh(bevel(m, zr, Math.PI / 2 - dp, 14, Math.PI + Math.PI / zr, 30), kit.paint('#c4913f', 0.6, 0.38));
  const pinion = new THREE.Mesh(bevel(m, zp, dp, 14, 0), kit.paint('#4d82b3', 0.55, 0.35));
  pinion.quaternion.setFromUnitVectors(V(0, 0, 1), V(-1, 0, 0));
  g.add(crown, pinion);
  const prop = new THREE.Mesh(xCyl(7, -130, -40), kit.steel());
  const yoke = new THREE.Mesh(xCyl(13, -140, -128), kit.darkSteel());
  g.add(prop, yoke);
  // Carrier behind the crown wheel: two flanges and two bars, the spider cross inside.
  const zc = 40;
  const steel = kit.paint('#9aa4ae', 0.75, 0.35);
  for (const dz of [-24, 24]) {
    const f = new THREE.Shape();
    f.absarc(0, 0, 30, 0, Math.PI * 2, false);
    f.holes.push(circlePath(8));
    const fg = extrudeCentered(f, 4, { bevel: 0.5, curveSegments: 40 });
    fg.translate(0, 0, zc + dz);
    g.add(new THREE.Mesh(fg, steel));
  }
  for (const sx of [-1, 1]) g.add(bar(V(sx * 27, 0, zc - 24), V(sx * 27, 0, zc + 24), 6, 10, steel));
  const sm = 2;
  const zs = 12;
  const q = Math.PI / 4;
  const gearMat = kit.paint('#d6b46a', 0.7, 0.3);
  // Side gears on the axle axis (±z) and spider gears on the cross pin (±y), apexes at the carrier centre.
  const dirs: [THREE.Vector3, number][] = [
    [V(0, 0, 1), 0],
    [V(0, 0, -1), 0],
    [V(0, 1, 0), Math.PI / zs],
    [V(0, -1, 0), Math.PI / zs],
  ];
  for (const [d, ph] of dirs) {
    const s = new THREE.Mesh(bevel(sm, zs, q, 6, ph), gearMat);
    s.quaternion.setFromUnitVectors(V(0, 0, 1), d);
    s.position.set(0, 0, zc);
    g.add(s);
  }
  const pin = new THREE.CylinderGeometry(3, 3, 52, 16);
  pin.translate(0, 0, zc);
  g.add(new THREE.Mesh(pin, kit.steel()));
  for (const s of [-1, 1]) {
    const ax = new THREE.CylinderGeometry(5, 5, 110, 24);
    ax.rotateX(Math.PI / 2);
    ax.translate(0, 0, zc + s * 70);
    g.add(new THREE.Mesh(ax, kit.steel()));
  }
  return g;
}

/** Inline-four engine: crankshaft, connecting rods, pistons in a clear block, head, timing belt, flywheel. */
function inlineFour(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const xs = [-45, -15, 15, 45];
  const angles = [30, 210, 210, 30].map((d) => (d * Math.PI) / 180);
  const throw_ = 12;
  const rod = 46;
  const steel = kit.steel();
  const forged = kit.paint('#8e98a3', 0.85, 0.35);
  // Crankshaft: main journals, webs and pins.
  g.add(new THREE.Mesh(xCyl(6, -80, 78), steel));
  xs.forEach((x, i) => {
    const a = angles[i];
    const pin = V(x, throw_ * Math.cos(a), throw_ * Math.sin(a));
    const pg = xCyl(5, x - 5, x + 5, 20);
    pg.translate(0, pin.y, pin.z);
    g.add(new THREE.Mesh(pg, steel));
    for (const dx of [-7, 7]) {
      g.add(bar(V(x + dx, -10 * Math.cos(a), -10 * Math.sin(a)), V(x + dx, pin.y, pin.z), 4, 16, forged));
    }
    // Rod and piston.
    const yp = pin.y + Math.sqrt(rod * rod - pin.z * pin.z);
    g.add(bar(pin, V(x, yp, 0), 6, 4, forged));
    const piston = new THREE.CylinderGeometry(12.5, 12.5, 18, 32);
    piston.translate(x, yp + 5, 0);
    g.add(new THREE.Mesh(piston, kit.paint('#c9cdd2', 0.85, 0.3)));
  });
  // Block (clear), head, valve cover, spark plugs, oil pan.
  const block = new THREE.BoxGeometry(124, 72, 34);
  block.translate(0, 58, 0);
  g.add(new THREE.Mesh(block, kit.translucent('#9fb6c9', 0.22)));
  const head = new THREE.BoxGeometry(124, 16, 38);
  head.translate(0, 102, 0);
  g.add(new THREE.Mesh(head, kit.paint('#a7b0b9', 0.7, 0.4)));
  const cover = new THREE.BoxGeometry(118, 10, 30);
  cover.translate(0, 115, 0);
  g.add(new THREE.Mesh(creased(cover, 30), kit.paint('#b52a2a', 0.4, 0.4)));
  for (const x of xs) {
    const plug = new THREE.CylinderGeometry(2.5, 2.5, 10, 12);
    plug.translate(x, 124, 0);
    g.add(new THREE.Mesh(plug, kit.paint('#2b2b2b', 0.2, 0.6)));
  }
  const pan = new THREE.BoxGeometry(110, 22, 34);
  pan.translate(0, -22, 0);
  g.add(new THREE.Mesh(pan, kit.paint('#3a4048', 0.4, 0.5)));
  // Timing belt between the crank and cam pulleys at the front, flywheel at the back.
  const crankP = new THREE.Mesh(xCyl(10, -88, -80, 32), kit.darkSteel());
  const camP = new THREE.Mesh(xCyl(18, -88, -80, 40), kit.darkSteel());
  camP.position.set(0, 102, 0);
  const belt: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI;
    belt.push(V(-84, 102 + 19 * Math.sin(a), 19 * Math.cos(a)));
  }
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI + (i / 40) * Math.PI;
    belt.push(V(-84, 11 * Math.sin(a), -11 * Math.cos(a) * -1));
  }
  const beltMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(belt, true), 160, 1.6, 6, true), kit.paint('#1f2328', 0, 0.9));
  const fly = new THREE.Mesh(xCyl(34, 78, 86, 48), kit.paint('#6f757c', 0.85, 0.4));
  g.add(crankP, camP, beltMesh, fly);
  return g;
}

/** Five-speed manual gearbox: input/main shaft and countershaft with helical pairs, synchro sleeves, forks, clear case. */
function manualGearbox(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const m = 2;
  const a = 60;
  const beta = (20 * Math.PI) / 180;
  const pairs: [number, number][] = [
    [13, 47],
    [19, 41],
    [25, 35],
    [31, 29],
    [37, 23],
  ];
  const xs = [-72, -42, -12, 18, 48];
  const colors = ['#4d82b3', '#5b8bb8', '#6a95c0', '#7aa0c8', '#89abd0'];
  pairs.forEach(([z1, z2], i) => {
    const w = 12;
    const g1 = helicalGear(gearOutline({ m, z: z1, backlash: 0.1, phase: 0 }), w, Math.tan(beta) / ((m * z1) / 2), [circlePath(7)]);
    const g2 = helicalGear(gearOutline({ m, z: z2, backlash: 0.1, phase: matingPhase(z2) }), w, -Math.tan(beta) / ((m * z2) / 2), [circlePath(7)]);
    for (const geo of [g1, g2]) geo.rotateY(Math.PI / 2); // axis along x
    const m1 = new THREE.Mesh(g1, kit.paint(colors[i], 0.55, 0.35));
    const m2 = new THREE.Mesh(g2, kit.paint('#c4913f', 0.6, 0.38));
    m1.position.set(xs[i], 0, 0);
    m2.position.set(xs[i], -a, 0);
    g.add(m1, m2);
  });
  g.add(new THREE.Mesh(xCyl(7, -110, 95), kit.steel()));
  const cs = new THREE.Mesh(xCyl(7, -95, 75), kit.steel());
  cs.position.y = -a;
  g.add(cs);
  // Synchro sleeves between the pairs and their forks on the shift rails above.
  const fork = kit.paint('#b0883a', 0.7, 0.35);
  for (const x of [-57, 3, 63]) {
    const sleeve = new THREE.Mesh(xCyl(17, x - 6, x + 6, 40), kit.paint('#d2d6da', 0.9, 0.25));
    const groove = new THREE.Mesh(xCyl(14.5, x - 1.5, x + 1.5, 40), kit.darkSteel());
    g.add(sleeve, groove);
    g.add(bar(V(x, 46, 0), V(x, 15, 0), 3, 26, fork));
    g.add(new THREE.Mesh(xCyl(2.5, -100, 85, 12).translate(0, 48, x / 6), kit.steel()));
  }
  const lever = new THREE.CylinderGeometry(2.5, 2.5, 50, 12);
  lever.translate(0, 80, 0);
  const knob = new THREE.SphereGeometry(7, 20, 14);
  knob.translate(0, 108, 0);
  g.add(new THREE.Mesh(lever, kit.steel()), new THREE.Mesh(knob, kit.paint('#1f2328', 0.1, 0.6)));
  const caseGeo = new THREE.BoxGeometry(200, 140, 90);
  caseGeo.translate(-8, -25, 0);
  g.add(new THREE.Mesh(caseGeo, kit.translucent('#9fb6c9', 0.16)));
  return g;
}

// ================================================================ fluid dynamics: vehicles
/** Revolved shell around x from a profile [x, r], cut open by `open` rad so the inside shows. */
function lathe(profile: [number, number][], open = 0, seg = 64): THREE.BufferGeometry {
  const pts = profile.map(([x, r]) => new THREE.Vector2(r, x));
  const g = new THREE.LatheGeometry(pts, seg, open / 2, Math.PI * 2 - open);
  g.rotateZ(-Math.PI / 2); // lathe axis y → x
  return g;
}

/** Turbofan cut open: nacelle, fan with twisted blades and spinner, compressor, combustor, turbine, exhaust cone. */
function turbofan(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const white = kit.paint('#e9edf1', 0.25, 0.4);
  const nacelle = lathe(
    [
      [-2, 47],
      [8, 46],
      [70, 46],
      [150, 40],
      [152, 44],
      [60, 55],
      [12, 54],
      [0, 51],
      [-2, 47],
    ],
    Math.PI / 2,
  );
  g.add(new THREE.Mesh(nacelle, new THREE.MeshStandardMaterial({ color: '#e9edf1', metalness: 0.25, roughness: 0.4, side: THREE.DoubleSide })));
  // Fan: 18 twisted blades and the spinner.
  for (let i = 0; i < 18; i++) {
    const s = new THREE.Shape();
    s.moveTo(-6, 10);
    s.lineTo(6, 10);
    s.lineTo(4, 44);
    s.lineTo(-7, 44);
    s.lineTo(-6, 10);
    const bl = extrudeCentered(s, 1.2, { curveSegments: 2 });
    bl.rotateY(0.6);
    bl.rotateX((i / 18) * Math.PI * 2);
    bl.rotateZ(Math.PI / 2);
    bl.translate(18, 0, 0);
    g.add(new THREE.Mesh(bl, kit.paint('#7c8794', 0.85, 0.3)));
  }
  const spinner = new THREE.ConeGeometry(12, 26, 32);
  spinner.rotateZ(Math.PI / 2);
  spinner.translate(6, 0, 0);
  g.add(new THREE.Mesh(spinner, kit.paint('#2b2f34', 0.6, 0.3)));
  // Core: compressor stages, combustor (hot), turbine stages, exhaust cone.
  const core = lathe(
    [
      [28, 22],
      [120, 26],
      [150, 22],
    ],
    Math.PI / 2,
  );
  g.add(new THREE.Mesh(core, new THREE.MeshStandardMaterial({ color: '#b9c0c7', metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })));
  for (let i = 0; i < 8; i++) g.add(new THREE.Mesh(xCyl(20 - i * 1.2, 32 + i * 6, 35 + i * 6, 32), kit.paint('#a3adb7', 0.85, 0.3)));
  g.add(new THREE.Mesh(xCyl(17, 82, 100, 32), new THREE.MeshStandardMaterial({ color: '#ff7a1a', emissive: '#b33a00', roughness: 0.4 })));
  for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(xCyl(18 + i * 1.5, 104 + i * 7, 108 + i * 7, 32), kit.paint('#c07b4a', 0.8, 0.35)));
  const cone = new THREE.ConeGeometry(12, 40, 32);
  cone.rotateZ(-Math.PI / 2);
  cone.translate(150, 0, 0);
  g.add(new THREE.Mesh(cone, white));
  g.add(new THREE.Mesh(xCyl(4, 0, 140, 16), kit.steel()));
  return g;
}

/** Twin-engine airliner: fuselage, swept wings, tail, engines under the wings. */
function airliner(kit: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  const white = kit.paint('#f1f3f5', 0.2, 0.4);
  const blue = kit.paint('#2f5f9a', 0.3, 0.45);
  const body = lathe([
    [0, 0],
    [4, 6],
    [14, 10.5],
    [30, 12],
    [150, 12],
    [185, 7],
    [205, 2.5],
    [206, 0],
  ]);
  g.add(new THREE.Mesh(body, white));
  // Wings (swept, in the x–z plane) and the horizontal tail.
  const wing = (rootX: number, root: number, tipX: number, tip: number, span: number, t: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(rootX, 0);
    s.lineTo(rootX + root, 0);
    s.lineTo(tipX + tip, span);
    s.lineTo(tipX, span);
    s.lineTo(rootX, 0);
    const w = extrudeCentered(s, t, { bevel: 0.6, curveSegments: 2 });
    w.rotateX(Math.PI / 2);
    return w;
  };
  for (const sz of [1, -1]) {
    const w = wing(70, 46, 112, 14, 118, 2.6);
    w.scale(1, 1, sz);
    w.translate(0, -5, 0);
    g.add(new THREE.Mesh(w, kit.paint('#c9d1d9', 0.4, 0.4)));
    const ht = wing(178, 18, 196, 8, 38, 1.6);
    ht.scale(1, 1, sz);
    ht.translate(0, 4, 0);
    g.add(new THREE.Mesh(ht, white));
    // Engine under the wing.
    const eng = new THREE.Mesh(merge([xCyl(6.5, 62, 88, 32), xCyl(4, 88, 94, 24)]), white);
    eng.position.set(0, -13, sz * 36);
    g.add(eng);
  }
  // Vertical fin with the blue livery.
  const fin = new THREE.Shape();
  fin.moveTo(168, 0);
  fin.lineTo(196, 0);
  fin.lineTo(206, 42);
  fin.lineTo(194, 42);
  fin.lineTo(168, 0);
  const fg = extrudeCentered(fin, 2, { bevel: 0.5, curveSegments: 2 });
  fg.translate(0, 8, 0);
  g.add(new THREE.Mesh(fg, blue));
  const stripe = lathe([
    [20, 12.15],
    [150, 12.15],
  ]);
  stripe.scale(1, 0.2, 1);
  g.add(new THREE.Mesh(stripe, blue));
  return g;
}

/** Formula 1 car with front and rear wings, halo and wheels, plus the air flowing over it. */
function f1Car(kit: MaterialKit, withFlow: boolean): THREE.Group {
  const g = new THREE.Group();
  const red = kit.paint('#c8102e', 0.35, 0.35);
  const black = kit.paint('#1c1f23', 0.2, 0.55);
  const carbon = kit.paint('#2b2f34', 0.4, 0.45);
  // Nose cone (tapered), monocoque, sidepods, engine cover with the airbox.
  const nose = new THREE.CylinderGeometry(4, 11, 80, 24);
  nose.rotateZ(-Math.PI / 2);
  nose.scale(1, 0.55, 1);
  nose.translate(95, 10, 0);
  g.add(new THREE.Mesh(nose, red));
  const tub = new THREE.BoxGeometry(70, 20, 30);
  tub.translate(25, 12, 0);
  g.add(new THREE.Mesh(creased(tub, 30), red));
  for (const sz of [-1, 1]) {
    const pod = new THREE.BoxGeometry(60, 16, 18);
    pod.translate(-15, 10, sz * 24);
    g.add(new THREE.Mesh(pod, red));
  }
  const cover = new THREE.Shape();
  cover.moveTo(15, 0);
  cover.lineTo(-90, 0);
  cover.lineTo(-90, 6);
  cover.lineTo(0, 30);
  cover.lineTo(14, 30);
  cover.lineTo(15, 0);
  const cg = extrudeCentered(cover, 16, { bevel: 1, curveSegments: 4 });
  cg.translate(0, 12, 0);
  g.add(new THREE.Mesh(cg, red));
  // Halo over the cockpit.
  const halo = new THREE.TorusGeometry(11, 1.4, 10, 32, Math.PI);
  halo.rotateY(Math.PI / 2);
  halo.rotateZ(Math.PI / 2);
  halo.translate(30, 24, 0);
  g.add(new THREE.Mesh(halo, carbon));
  // Front wing (two elements + endplates) and rear wing.
  for (const [y, x, c] of [
    [2, 130, 18],
    [6, 124, 12],
  ] as [number, number, number][]) {
    const w = new THREE.BoxGeometry(c, 1.6, 108);
    w.translate(x, y, 0);
    g.add(new THREE.Mesh(w, carbon));
  }
  for (const sz of [-1, 1]) {
    const ep = new THREE.BoxGeometry(24, 12, 1.6);
    ep.translate(128, 6, sz * 54);
    g.add(new THREE.Mesh(ep, red));
  }
  for (const [y, c] of [
    [40, 18],
    [47, 12],
  ] as [number, number][]) {
    const w = new THREE.BoxGeometry(c, 1.6, 74);
    w.translate(-100, y, 0);
    g.add(new THREE.Mesh(w, carbon));
  }
  for (const sz of [-1, 1]) {
    const ep = new THREE.BoxGeometry(30, 34, 1.6);
    ep.translate(-100, 34, sz * 37);
    g.add(new THREE.Mesh(ep, red));
  }
  const pylon = new THREE.BoxGeometry(6, 26, 3);
  pylon.translate(-96, 28, 0);
  g.add(new THREE.Mesh(pylon, carbon));
  // Wheels: tyre and rim.
  for (const [x, w] of [
    [70, 18],
    [-68, 24],
  ] as [number, number][]) {
    for (const sz of [-1, 1]) {
      const tyre = new THREE.CylinderGeometry(19, 19, w, 40);
      tyre.rotateX(Math.PI / 2);
      tyre.translate(x, 19 - 4, sz * 50);
      g.add(new THREE.Mesh(tyre, black));
      const rim = new THREE.CylinderGeometry(12, 12, w + 0.6, 32);
      rim.rotateX(Math.PI / 2);
      rim.translate(x, 15, sz * 50);
      g.add(new THREE.Mesh(rim, kit.paint('#9aa4ae', 0.8, 0.3)));
    }
  }
  if (withFlow) {
    // Air over the car: it speeds up over the cockpit and is thrown up by the rear wing.
    for (const [z, h] of [
      [0, 0],
      [-14, 4],
      [14, 4],
    ] as [number, number][]) {
      const pts: THREE.Vector3[] = [];
      for (let x = 150; x >= -140; x -= 6) {
        const top = 50 + 12 * Math.exp(-(((x - 10) / 40) ** 2)) + h;
        const lift = x < -80 ? (-80 - x) * 0.45 : 0;
        pts.push(V(x, top + lift, z));
      }
      g.add(stream(pts, z === 0 ? 0.85 : 0.65));
    }
    for (const z of [-30, 30]) {
      const pts: THREE.Vector3[] = [];
      for (let x = 150; x >= -140; x -= 6) pts.push(V(x, 26 + 6 * Math.exp(-(((x + 10) / 50) ** 2)), z));
      g.add(stream(pts, 0.4));
    }
  }
  return g;
}

export const differentialPreview: Preview3D = { dir: [-0.55, 0.65, -0.8], build: differential };
export const carEnginePreview: Preview3D = { dir: [-0.65, 0.45, 1], build: inlineFour };
export const manualGearboxPreview: Preview3D = { dir: [0.35, 0.45, 1], build: manualGearbox };
export const jetEnginePreview: Preview3D = { dir: [-0.6, 0.35, 1], build: turbofan };
export const airplanePreview: Preview3D = { dir: [-0.55, 0.55, 1], build: airliner };
export const f1Preview: Preview3D = { dir: [0.75, 0.45, 1], build: (kit) => f1Car(kit, false) };
