/**
 * Cockpit: the clip-on bars on the fork tubes with their grips, switch blocks, the radial brake and clutch
 * master cylinders with their fluid pots and levers, and the colour TFT dash behind the screen, which shows
 * the engine speed, road speed and gear of the running drive.
 *
 * The right bar is built in its own frame (x forward, y up, z out along the bar, as the bike's frame), the
 * left one is its mirror image. Everything in mm, shown at the scale S.
 */
import * as THREE from 'three';
import type { MaterialKit } from '../../three/materials';
import { extrudeCentered } from '../../three/geom';
import { RW, S, shift } from './params';
import { reading, riding } from './riding';
import { playback } from '../../three/playback';
import { aluminium, anodised, plastic, rubber, smoke } from './look';
import { type Finish, LEVER_PIVOT, barFrame, brakeLine, clipOnBar, clipOnRing } from './clipOn';
import { braidedHose } from './brakes';
import { buttonScrew, place } from './fasteners';
import { steeringDamper } from './damper';

const xCyl = (r: number, x0: number, x1: number, y = 0, z = 0, seg = 24): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Merges into one plain geometry (position + normal), moved by `m`; mirrored ones get their faces turned back. */
function merge(list: THREE.BufferGeometry[], m?: THREE.Matrix4): THREE.BufferGeometry {
  const flat = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(n.attributes)) if (name !== 'position' && name !== 'normal') n.deleteAttribute(name);
    if (m) n.applyMatrix4(m);
    return n;
  });
  let count = 0;
  for (const g of flat) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of flat) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  if (m && m.determinant() < 0) {
    for (let t = 0; t < count; t += 3) {
      for (const a of [pos, nor]) {
        for (let c = 0; c < 3; c++) {
          const i = (t + 1) * 3 + c;
          const j = (t + 2) * 3 + c;
          [a[i], a[j]] = [a[j], a[i]];
        }
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.userData.smooth = true;
  return out;
}

/* ------------------------------------------------------------------ the dash */

/**
 * Centre of the dash (bike frame, mm), how far its face leans back, and its size. Far enough forward that the
 * top clamp's corners pass behind its face at full lock.
 */
const DASH = { x: 1295.5, y: 945.7, tilt: THREE.MathUtils.degToRad(38), w: 168, h: 100, d: 38 };
const SCREEN = { w: 136, h: 78 };
const RED_LINE = 13000;
const MAX_RPM = 15000;

/** Draws the TFT: rev bar across the top, the speed in the middle, the gear on the right. */
function drawDash(c: HTMLCanvasElement, rpm: number, speed: number, gear: string, qs = false, shiftLight = false): void {
  const g = c.getContext('2d');
  if (!g) return;
  const W = c.width;
  const H = c.height;
  g.fillStyle = '#050608';
  g.fillRect(0, 0, W, H);
  // Rev bar: segments rising to the right, the red line at the end.
  const n = 30;
  const x0 = 24;
  const x1 = W - 24;
  const sw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const r = ((i + 1) / n) * MAX_RPM;
    const lit = rpm >= r - MAX_RPM / n / 2;
    const h = 18 + (i / n) * 34;
    const red = r > RED_LINE;
    g.fillStyle = lit ? (red ? '#ff2a1a' : r > RED_LINE - 2500 ? '#ff9a1a' : '#f2f4f6') : red ? '#3a0d0a' : '#1d2126';
    // The shift light: time to change up – the whole bar flashes blue.
    if (shiftLight) g.fillStyle = '#3fc4ff';
    g.fillRect(x0 + i * sw + 1.5, 70 - h, sw - 3, h);
  }
  g.fillStyle = '#8a9099';
  g.font = '600 15px system-ui, sans-serif';
  g.textAlign = 'center';
  for (let k = 0; k <= 15; k += 3) g.fillText(String(k), x0 + (k / 15) * (x1 - x0), 92);
  // Speed, big, in the middle.
  g.fillStyle = '#ffffff';
  g.font = '700 118px system-ui, sans-serif';
  g.textAlign = 'right';
  g.fillText(String(Math.round(speed)), W * 0.66, 222);
  g.fillStyle = '#9aa1aa';
  g.font = '600 22px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillText('km/h', W * 0.66 + 8, 222);
  // Gear in a box on the right.
  g.strokeStyle = '#ff7a1a';
  g.lineWidth = 4;
  g.strokeRect(W - 112, 112, 86, 112);
  g.fillStyle = gear === 'N' ? '#3ddc6a' : '#ffffff';
  g.font = '700 92px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(gear, W - 69, 204);
  // Engine speed in figures, temperature and riding mode along the bottom.
  g.font = '600 22px system-ui, sans-serif';
  g.textAlign = 'left';
  g.fillStyle = '#d7dbe0';
  g.fillText(`${Math.round(rpm / 10) * 10} rpm`, 24, 268);
  g.fillStyle = '#ff7a1a';
  g.fillText('RACE', 24, 136);
  g.fillStyle = '#9aa1aa';
  g.fillText('88 °C', 24, 166);
  // The quickshifter's lamp: lit while it cuts the ignition for a gear change.
  g.fillStyle = qs ? '#3ddc6a' : '#1d2126';
  g.fillRect(24, 182, 46, 26);
  g.fillStyle = qs ? '#050608' : '#4a5058';
  g.font = '700 18px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('QS', 47, 202);
}

/**
 * The stay that carries the dash, in the dash's frame (x forward out of its back, y up along it): a plate
 * `STAY.x` mm in front of the dash's middle, bolted at its foot to a boss on top of the frame's steering head.
 * The dash sits on it on four rubber mounts, and two arms go on forward to hold the rear rim of the air duct,
 * which lies `STAY.duct` mm out, parallel to the dash.
 */
const STAY = { x: 37, t: 5, duct: 68, foot: -80 };
const DASH_MOUNTS: [number, number][] = [[-52, 8], [52, 8], [-30, -34], [30, -34]];
const DUCT_ARMS: [number, number][] = [[-52, -10], [52, -10]];

function dashStay(k: MaterialKit): THREE.Mesh[] {
  // The plate, drawn from the front as (z, y): two ears at the top, a waist down to the foot, a lightening window.
  const half: [number, number][] = [[20, STAY.foot + 8], [20, -56], [41, -38], [62, -16], [62, 14], [56, 20], [42, 20], [30, 4]];
  const plate = new THREE.Shape([...half, ...half.map(([z, y]): [number, number] => [-z, y]).reverse()].map(([z, y]) => new THREE.Vector2(z, y)));
  plate.holes.push(new THREE.Path([[-24, -8], [24, -8], [18, -28], [10, -48], [-10, -48], [-18, -28]].map(([z, y]) => new THREE.Vector2(z, y))));
  const front = STAY.x + STAY.t / 2;
  const back = STAY.x - STAY.t / 2;
  const dashBack = DASH.d / 2;
  const ahead = new THREE.Vector3(1, 0, 0);
  // The boss it is bolted to, let 3…8 mm into the casting so that it stands on its curved top all along.
  const boss = box(12, 28, 44, back - 6, STAY.foot + 14, 0);
  const metal = [extrudeCentered(plate, STAY.t, { bevel: 0.8 }).rotateY(Math.PI / 2).translate(STAY.x, 0, 0), boss];
  const mounts: THREE.BufferGeometry[] = [];
  const screws: THREE.BufferGeometry[] = [];
  const screw = (d: number, x: number, y: number, z: number): void => {
    screws.push(...buttonScrew(d).map((b) => place(b, new THREE.Vector3(x, y, z), ahead)));
  };
  for (const [z, y] of DASH_MOUNTS) {
    mounts.push(xCyl(7.5, dashBack - 0.5, back, y, z, 20));
    screw(5, front, y, z);
  }
  for (const [z, y] of DUCT_ARMS) {
    metal.push(xCyl(5, front - 0.5, STAY.duct - 7, y, z, 16));
    mounts.push(xCyl(8, STAY.duct - 7, STAY.duct + 1, y, z, 20)); // a rubber foot on the duct's rim
  }
  for (const z of [-11, 11]) screw(6, front, STAY.foot + 21, z);
  const out = [new THREE.Mesh(merge(metal), aluminium(k)), new THREE.Mesh(merge(mounts), rubber(k)), new THREE.Mesh(merge(screws), k.darkSteel())];
  out.forEach((m, i) => (m.name = ['dash-stay', 'dash-mounts', 'dash-screws'][i]));
  return out;
}

/** The dash: housing, screen and the stay that holds it on the frame. */
function dash(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.name = 'dash';
  g.position.set(DASH.x, DASH.y, 0);
  g.rotation.z = -DASH.tilt;
  // Housing: a rounded case whose face is towards the rider (−x), a hood over the top of the screen.
  const shape = new THREE.Shape();
  const r = 14;
  const a = DASH.w / 2;
  const b = DASH.h / 2;
  shape.moveTo(-a + r, -b);
  shape.lineTo(a - r, -b);
  shape.quadraticCurveTo(a, -b, a, -b + r);
  shape.lineTo(a, b - r);
  shape.quadraticCurveTo(a, b, a - r, b);
  shape.lineTo(-a + r, b);
  shape.quadraticCurveTo(-a, b, -a, b - r);
  shape.lineTo(-a, -b + r);
  shape.quadraticCurveTo(-a, -b, -a + r, -b);
  const caseGeo = extrudeCentered(shape, DASH.d, { bevel: 5, curveSegments: 8 }).rotateY(Math.PI / 2);
  const hood = box(18, 6, DASH.w - 8, -DASH.d / 2 - 8, DASH.h / 2 - 2, 0);
  const bezel = box(3, SCREEN.h + 10, SCREEN.w + 10, -DASH.d / 2 - 1, -2, 0);
  g.add(new THREE.Mesh(merge([caseGeo, hood, bezel]), plastic(k)), ...dashStay(k));
  // Screen: lit, so not shaded; in the assembly game's ghost kit it is a ghost like the rest.
  const ghost = k.steel() === k.steel() ? k.steel() : null;
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let material: THREE.Material;
  if (ghost) material = ghost;
  else if (canvas) {
    canvas.width = 512;
    canvas.height = 294;
    drawDash(canvas, 0, 0, 'N');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  } else material = new THREE.MeshBasicMaterial({ color: '#08090b' });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h).rotateY(-Math.PI / 2).translate(-DASH.d / 2 - 2.8, -2, 0), material);
  screen.name = 'dash-screen';
  screen.userData.canvas = canvas;
  g.add(screen);
  return g;
}

/** Everything of the cockpit (bike frame, at the scale S). */
export function cockpit(k: MaterialKit): THREE.Group {
  const R = barFrame();
  const L = new THREE.Matrix4().makeScale(1, 1, -1).multiply(R);
  const right = clipOnBar(true);
  const left = clipOnBar(false);
  const rr = clipOnRing();
  const line = brakeLine();
  right.steel.push(...line.ends);
  const mirror = new THREE.Matrix4().makeScale(1, 1, -1);
  // The left bar is the right one mirrored (its clutch and switches built in place of the brake ones).
  const both = (key: Finish, extra: THREE.BufferGeometry[] = []): THREE.BufferGeometry => {
    const parts = [merge(right[key], R), merge(left[key], L)];
    if (extra.length) parts.push(merge(extra), merge(extra, mirror));
    return merge(parts);
  };
  const looks: Record<Finish, THREE.Material> = {
    bar: anodised(k, '#1e1f22'),
    alu: aluminium(k),
    black: plastic(k),
    grey: anodised(k, '#3b3e44'),
    rubber: rubber(k),
    smoke: smoke(k),
    fluid: brakeFluid(k),
    steel: k.darkSteel(),
    red: anodised(k, '#c4141a'),
  };
  const g = new THREE.Group();
  g.scale.setScalar(S);
  for (const key of Object.keys(looks) as Finish[]) {
    const extra = key === 'bar' ? rr.bar : key === 'steel' ? rr.steel : [];
    const mesh = new THREE.Mesh(both(key, extra), looks[key]);
    mesh.name = `clip-on:${key}`;
    g.add(mesh);
  }
  // The clutch lever, about its pivot pin (left bar's frame): it pulls in (setClutch).
  const clutch = new THREE.Group();
  clutch.name = 'clutch-lever';
  clutch.matrixAutoUpdate = false;
  clutch.userData.frame = L.clone().multiply(new THREE.Matrix4().makeTranslation(LEVER_PIVOT));
  clutch.matrix.copy(clutch.userData.frame);
  const lever = left.lever;
  if (lever)
    for (const key of ['alu', 'red', 'steel'] as Finish[]) {
      const mesh = new THREE.Mesh(merge(lever[key]).translate(-LEVER_PIVOT.x, -LEVER_PIVOT.y, -LEVER_PIVOT.z), looks[key]);
      mesh.name = `clutch-lever:${key}`;
      clutch.add(mesh);
    }
  g.add(braidedHose(k, line.hose.applyMatrix4(R)), steeringDamper(k), dash(k), clutch);
  return g;
}

/** How far the clutch lever is pulled in (rad, about its pin): to the grip at 1. */
export const CLUTCH_PULL = 0.2;

/** Pulls the clutch lever in by `u` (0 … 1) of its travel. */
export function setClutch(part: THREE.Object3D | undefined, u: number): void {
  const lever = part?.getObjectByName('clutch-lever');
  if (!lever) return;
  lever.matrix.copy(lever.userData.frame as THREE.Matrix4).multiply(new THREE.Matrix4().makeRotationY(-CLUTCH_PULL * u));
  lever.matrixWorldNeedsUpdate = true;
}

/** Brake fluid seen through the smoked pots: amber, clear. */
function brakeFluid(k: MaterialKit): THREE.Material {
  const a = k.steel();
  if (a === k.steel()) return a; // the ghost kit
  return new THREE.MeshPhysicalMaterial({ color: '#b7862f', metalness: 0, roughness: 0.1, transparent: true, opacity: 0.8 });
}


/**
 * The bars as a part on the rear wheel's body (for its angle, which the dash turns into speeds); built in
 * the bike's frame and moved back by the axle's position.
 */
export function cockpitPart(k: MaterialKit): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-RW.x * S, -RW.y * S, 0);
  g.add(cockpit(k));
  return g;
}

/** Per frame: the rear wheel's angle → its speed → engine rpm, road speed and gear on the dash (10 times a second). */
export function driveDash(obj: THREE.Object3D, angle: number): void {
  const screen = obj.getObjectByName('dash-screen') as THREE.Mesh | undefined;
  const canvas = screen?.userData.canvas as HTMLCanvasElement | null | undefined;
  if (!screen || !canvas) return;
  // Time is counted as the viewer counts it (each frame at most 0.05 s), so that slow frames don't read low.
  const st = screen.userData as { last?: number; acc?: number; a?: number; w?: number; shown?: string };
  const now = performance.now();
  if (st.last === undefined || st.a === undefined) {
    st.last = now;
    st.acc = 0;
    st.a = angle;
    st.w = 0;
    return;
  }
  st.acc = (st.acc ?? 0) + Math.min(0.05, (now - st.last) / 1000);
  st.last = now;
  if (st.acc < 0.1) return;
  const w = (angle - st.a) / st.acc;
  st.acc = 0;
  st.a = angle;
  if (Math.abs(w) > 1e3) return; // the angle was reset
  st.w = (st.w ?? 0) + (w - (st.w ?? 0)) * 0.5;
  // The Model tab may run the drive slowed down: the dash reads true speeds.
  const wheelRpm = ((Math.abs(st.w) * 60) / (2 * Math.PI)) * playback.slowed;
  // The gear a quick rider is in at this speed and the engine speed in it (riding.ts; the gear-change motion
  // sets the gear itself).
  const r = riding(wheelRpm);
  const gear = r.rpm < 300 ? 'N' : r.gear;
  reading.rpm = r.rpm < 300 ? 0 : r.rpm;
  // The shift light flashes (5 times a second) while it is on.
  const flash = r.shiftLight && Math.floor(now / 100) % 2 === 0;
  const shown = `${Math.round(r.rpm / 50)}|${Math.round(r.kmh)}|${gear}|${shift.cut}|${flash}`;
  if (shown === st.shown) return;
  st.shown = shown;
  drawDash(canvas, r.rpm < 300 ? 0 : r.rpm, r.rpm < 300 ? 0 : r.kmh, gear, shift.cut, flash);
  const map = (screen.material as THREE.MeshBasicMaterial).map;
  if (map) map.needsUpdate = true;
}
