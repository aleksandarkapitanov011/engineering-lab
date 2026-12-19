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
import { RW, S } from './params';
import { riding } from './riding';
import { playback } from '../../three/playback';
import { aluminium, anodised, plastic, rubber, smoke } from './look';
import { LEG, LEG_X, LEG_Z, R_OUTER, legPoint } from './fork';
import { washer } from './fasteners';

/** Along the leg: the clip-on's clamp ring (just under the top clamp) and where the bar leaves it. */
const RING = [594, 632];
const BAR_AT = 612;
const R_RING = 34.5;
/** The bar: down 6° and back 8.5° from straight across. */
const DIR = new THREE.Vector3(-0.15, -0.1, 1).normalize();
const GRIP = [96, 200];

const zCyl = (r: number, z0: number, z1: number, x = 0, y = 0, seg = 28): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
const yCyl = (r: number, y0: number, y1: number, x = 0, z = 0, seg = 24): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(y1 - y0), seg).translate(x, (y0 + y1) / 2, z);
const xCyl = (r: number, x0: number, x1: number, y = 0, z = 0, seg = 24): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** A rounded block: outline w (x) × h (y) with corner radius r, d deep along z. */
function block(w: number, h: number, d: number, r: number, x: number, y: number, z: number, bevel = 2): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const a = w / 2 - r;
  const b = h / 2 - r;
  s.moveTo(-a, -h / 2);
  s.lineTo(a, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -b);
  s.lineTo(w / 2, b);
  s.quadraticCurveTo(w / 2, h / 2, a, h / 2);
  s.lineTo(-a, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, b);
  s.lineTo(-w / 2, -b);
  s.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
  return extrudeCentered(s, d, { bevel, curveSegments: 6 }).translate(x, y, z);
}

/** Lists of geometry by finish, merged at the end. */
type Kit = Record<'bar' | 'alu' | 'black' | 'rubber' | 'smoke' | 'chrome' | 'red', THREE.BufferGeometry[]>;
const kit = (): Kit => ({ bar: [], alu: [], black: [], rubber: [], smoke: [], chrome: [], red: [] });

/** One bar in its own frame; `brake` = the right one (front brake master, kill switch), else the clutch. */
function bar(brake: boolean): Kit {
  const o = kit();
  // Forged boss out of the clamp ring, the bar, and the weight on its end.
  // (the boss stops in the ring's wall: it used to reach 17 mm on, into the fork tube)
  o.bar.push(zCyl(15, -4, 8), zCyl(11, 0, GRIP[1] + 2));
  o.alu.push(zCyl(14, GRIP[1] + 1, GRIP[1] + 20, 0, 0, 32));
  o.black.push(zCyl(9.5, GRIP[1] + 20, GRIP[1] + 23));
  // Grip: ribbed rubber with a flange at the inner end (on the right it is the throttle twist grip).
  const prof: THREE.Vector2[] = [new THREE.Vector2(11.5, GRIP[0]), new THREE.Vector2(21, GRIP[0]), new THREE.Vector2(21, GRIP[0] + 4), new THREE.Vector2(16, GRIP[0] + 6)];
  for (let z = GRIP[0] + 8; z < GRIP[1] - 4; z += 5) prof.push(new THREE.Vector2(16.8, z), new THREE.Vector2(15.6, z + 2.5));
  prof.push(new THREE.Vector2(16.5, GRIP[1] - 2), new THREE.Vector2(14, GRIP[1]), new THREE.Vector2(11.5, GRIP[1]));
  o.rubber.push(new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p.x, p.y)), 32).rotateX(Math.PI / 2));
  // Master cylinder: clamped on the bar, its bore pointing forwards (radial), the lever pivot at the front.
  const m = 24; // where on the bar
  o.bar.push(zCyl(16.5, m - 10, m + 10, 0, 0, 24));
  o.black.push(box(14, 12, 22, 0, 18, m)); // clamp cap
  o.chrome.push(yCyl(3.5, 10, 26, -5, m - 6, 8), yCyl(3.5, 10, 26, -5, m + 6, 8));
  o.bar.push(xCyl(brake ? 12 : 10.5, 0, 66, 0, m + 6), block(22, 30, 26, 8, 72, -1, m + 8));
  // Lever adjuster (span dial) on top of the pivot and the pivot bolt.
  o.alu.push(yCyl(10, 14, 22, 70, m + 4, 14));
  o.chrome.push(yCyl(4, -18, 16, 76, m + 14, 10));
  // The lever: forged, in front of the grip, slightly down and back, with a ball end.
  const lever = new THREE.CatmullRomCurve3([
    new THREE.Vector3(76, -2, m + 14),
    new THREE.Vector3(74, -4, m + 40),
    new THREE.Vector3(64, -6, m + 100),
    new THREE.Vector3(54, -9, GRIP[1] - 22),
  ]);
  o.alu.push(new THREE.TubeGeometry(lever, 24, 5, 10, false).scale(1, 1.5, 1));
  o.alu.push(new THREE.SphereGeometry(7.5, 14, 10).scale(1, 1.3, 1).translate(54, -9, GRIP[1] - 22));
  // Fluid pot on a stalk above the master cylinder, smoked, with a black cap; the banjo below.
  const pr = brake ? 15 : 12;
  o.bar.push(yCyl(4.5, 12, 44, 30, m + 4, 10));
  o.smoke.push(yCyl(pr, 44, brake ? 84 : 76, 30, m + 4, 28));
  o.black.push(yCyl(pr + 1, brake ? 84 : 76, brake ? 91 : 83, 30, m + 4, 28));
  o.chrome.push(yCyl(6.5, -24, -12, 26, m + 6, 6));
  // Switch block between the master and the grip: a shell round the bar, the buttons on its face.
  const w = [64, 92];
  o.black.push(zCyl(22, w[0], w[1], 0, 0, 24), block(30, 30, 30, 9, 14, -14, (w[0] + w[1]) / 2));
  if (brake) {
    o.red.push(box(12, 16, 14, 18, 18, 77)); // engine kill
    o.black.push(box(16, 12, 14, 30, -14, 76)); // starter
  } else {
    o.alu.push(box(10, 10, 14, 30, -6, 74), box(10, 10, 10, 26, 14, 82)); // indicator, lights
    o.black.push(box(10, 7, 12, 30, -22, 72), box(8, 8, 8, 22, 22, 72)); // horn, menu
  }
  return o;
}

/** The bar's frame: x forward, y up, z out along the bar, at the bar's start on the clamp ring (right side). */
function barFrame(): THREE.Matrix4 {
  const z = DIR.clone();
  const x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z).normalize(); // forward
  const y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(legPoint(LEG_X - 2, BAR_AT, LEG_Z + R_RING - 2));
}

/** The clip-on clamp ring round the right fork tube, with its slot and two pinch bolts (bike frame). */
function ring(): { black: THREE.BufferGeometry[]; chrome: THREE.BufferGeometry[] } {
  const black = [
    // A ring, not a solid: its bore is the fork tube's (the tube used to run through its top and bottom).
    // (0.4 mm over the tube, so the facets of the bore clear the facets of the tube).
    washer(2 * (R_OUTER + 0.4), 2 * R_RING, RING[1] - RING[0]).translate(LEG_X, RING[0], LEG_Z),
    box(14, RING[1] - RING[0] - 4, 22, LEG_X - R_RING - 4, (RING[0] + RING[1]) / 2, LEG_Z),
  ];
  const chrome = [RING[0] + 9, RING[1] - 9].map((y) => zCyl(4.5, LEG_Z - 14, LEG_Z + 14, LEG_X - R_RING - 5, y, 6));
  for (const g of [...black, ...chrome]) g.applyMatrix4(LEG);
  return { black, chrome };
}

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
function drawDash(c: HTMLCanvasElement, rpm: number, speed: number, gear: string): void {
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
}

/** The dash: housing, screen and the bracket to the fairing stay. */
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
  const bracket = [zCyl(6, -60, 60, DASH.d / 2 + 6, -DASH.h / 2 + 18, 12), xCyl(5, DASH.d / 2, DASH.d / 2 + 30, -DASH.h / 2 + 18, -46, 10), xCyl(5, DASH.d / 2, DASH.d / 2 + 30, -DASH.h / 2 + 18, 46, 10)];
  g.add(new THREE.Mesh(merge([caseGeo, hood, bezel]), plastic(k)), new THREE.Mesh(merge(bracket), aluminium(k)));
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
  const right = bar(true);
  const left = bar(false);
  const rr = ring();
  const mirror = new THREE.Matrix4().makeScale(1, 1, -1);
  // The left bar is the right one mirrored (its clutch and switches built in place of the brake ones).
  const both = (key: keyof Kit, extra: THREE.BufferGeometry[] = []): THREE.BufferGeometry => {
    const parts = [merge(right[key], R), merge(left[key], L)];
    if (extra.length) parts.push(merge(extra), merge(extra, mirror));
    return merge(parts);
  };
  const g = new THREE.Group();
  g.scale.setScalar(S);
  g.add(
    new THREE.Mesh(both('bar'), anodised(k, '#1e1f22')),
    new THREE.Mesh(both('alu'), aluminium(k)),
    new THREE.Mesh(both('black', rr.black), plastic(k)),
    new THREE.Mesh(both('rubber'), rubber(k)),
    new THREE.Mesh(both('smoke'), smoke(k)),
    new THREE.Mesh(both('chrome', rr.chrome), k.chrome()),
    new THREE.Mesh(both('red'), anodised(k, '#c4141a')),
    dash(k),
  );
  return g;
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
  const shown = `${Math.round(r.rpm / 50)}|${Math.round(r.kmh)}|${gear}`;
  if (shown === st.shown) return;
  st.shown = shown;
  drawDash(canvas, r.rpm < 300 ? 0 : r.rpm, r.rpm < 300 ? 0 : r.kmh, gear);
  const map = (screen.material as THREE.MeshBasicMaterial).map;
  if (map) map.needsUpdate = true;
}
