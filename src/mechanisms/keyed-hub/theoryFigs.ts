/**
 * Animated figures of the keyed joint notebook, drawn with the joint itself (the parts of the Model tab, cut open):
 * the turning cross-section with the shaft and the hub pushing on the two sides of the key; the key along its length
 * with the uneven bearing pressure beside the pressure–length graph; and the kinds of shaft–hub joints as short
 * turning pieces in the same metal (a key, a Woodruff key, a spline and a press fit), with the torque each carries.
 * Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle } from '../../core/types';
import { keyBearingPressure, splineBearingPressure } from '../../core/engineering';
import { figure3d, type Fig3DContext } from '../../ui/illus3d';
import { svg } from '../../ui/illus';
import { extrudeCentered, keyedBorePath } from '../../three/geom';
import { Arrow3D, BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, hand, inkPlot, line, modelFigure, pathOf, ramp, text, type ModelFig } from '../common/notebook3d';
import { keyedHub } from './index';
import { D, KEY, KEY_LW, KEY_PRESSURE, P_ALLOW, POWER_KW, RPM, SPLINE, TORQUE, Z } from './params';
import { KEY_Y } from './parts';
import { keyLoadDensity } from './stress';

const joint = () => keyedHub;
const TAU = Math.PI * 2;
const r = D / 2;
const MID = (Z.keyway0 + Z.keyway1) / 2;

/** The model's stress field at a share `k` of the power, with the bodies where they are. */
function paint(f: ModelFig, k: number, parts?: string[]): void {
  const fields = keyedHub.stress!.evaluate({ power: Math.max(0.01, POWER_KW * k), KA: 1 }, RPM, f.s.bodyAngles()).fields;
  f.fields(parts ? fields.filter((q) => parts.includes(q.partId)) : fields);
}

/** A point of the key in its own frame (x across, y radial from the shaft axis, z along from its middle) → world. */
function onKey(f: ModelFig, x: number, y: number, z: number): THREE.Vector3 {
  const m = f.part('key');
  m.updateWorldMatrix(true, false);
  return m.localToWorld(V(x, y, z));
}

/** The figures' slow turning (min⁻¹). */
const SHOW_RPM = 4;

// ------------------------------------------------------------------ 1. How the key passes the torque

export function transferFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, joint, (f) => {
    f.keep(['shaft', 'key', 'pulley']);
    // Cut across the joint in the middle of the key, looking at the cut from the free end.
    f.section(true, { normal: new THREE.Vector3(-1, 0, 0), constant: MID });
    const shaftPush = f.arrow(BLUE, 1.2);
    const hubPush = f.arrow(GREEN, 1.2);
    const torque = f.c.overlay;
    const F = (2 * TORQUE) / D; // kN with T in N·m and d in mm
    card(torque, 250, 194, 144, 96);
    const big = text(torque, 322, 216, '', { size: 14 });
    text(torque, 322, 236, `F = 2·T / d`, { size: 12, color: PENCIL });
    const pRow = text(torque, 322, 256, '', { size: 12 });
    const sRow = text(torque, 322, 276, '', { size: 12, color: GREEN });
    const tRow = hand(torque, 392, 44, '', { size: 16, anchor: 'end' });
    text(torque, 392, 62, `P = ${fmt(POWER_KW, 0)} kW · n = ${fmt(RPM, 0)} min⁻¹`, { size: 11, anchor: 'end', color: PENCIL });
    f.pin(() => onKey(f, 0, r - 12, 0), T('вал', 'shaft'), { size: 14, color: INK });
    f.pin(() => onKey(f, 10, r + 9, 0), T('главина', 'hub'), { size: 14, color: INK, anchor: 'start' });
    f.pin(() => onKey(f, KEY.b / 2 + 8, r - KEY.t1 / 2, 0), T('от вала', 'from the shaft'), { size: 12, color: BLUE, anchor: 'start', dx: 4 });
    f.pin(() => onKey(f, -KEY.b / 2 - 8, r + (KEY.h - KEY.t1) / 2, 0), T('от главината', 'from the hub'), { size: 12, color: GREEN, anchor: 'end', dx: -4 });
    f.leader(() => onKey(f, -KEY.b / 4, KEY_Y + KEY.h / 2, 0), T('шпонка', 'key'), -40, -26, { size: 14 });
    let tick = 0;
    return (t, dt) => {
      // Starts at the full load, so the still picture shows it.
      const u = (t + 4) % 12;
      const k = u < 3 ? ramp(0, 3, u) : u < 9 ? 1 : 1 - ramp(9, 12, u);
      // A slow swing to and fro (the real 960 min⁻¹ would only blur), the key staying near the top.
      f.turn(dt, SHOW_RPM * Math.cos(t * 0.6));
      if (tick++ % 3 === 0) paint(f, k, ['shaft', 'key', 'pulley']);
      // The shaft drives the key on its trailing side (lower half), the hub holds it back on the leading side (upper half).
      const len = 2 + 9 * k;
      const hb = KEY.b / 2;
      const yShaft = r - KEY.t1 / 2;
      const yHub = r + (KEY.h - KEY.t1) / 2;
      shaftPush.set(onKey(f, hb + len, yShaft, 0), onKey(f, hb + 0.2, yShaft, 0));
      hubPush.set(onKey(f, -hb - len, yHub, 0), onKey(f, -hb - 0.2, yHub, 0));
      big.textContent = `F = ${fmt(F * k, 2)} kN`;
      pRow.textContent = `p = ${fmt(KEY_PRESSURE * k, 0)} MPa`;
      sRow.textContent = `${T('доп.', 'allowed')} ${fmt(P_ALLOW.steel, 0)} MPa`;
      tRow.textContent = `T = ${fmt(TORQUE * k, 0)} N·m`;
      f.stage.textContent = T('вал → шпонка → главина', 'shaft → key → hub');
      frame(f, V(MID, 6, 0), new THREE.Vector3(1, 0.12 + 0.04 * Math.sin(t * 0.3), 0.22), 25, 0.12, 0.1);
    };
  });
}

// ------------------------------------------------------------------ 2. Pressure and key length

export function pressureFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, joint, (f) => {
    f.keep(['shaft', 'key', 'pulley', 'endWasher', 'endBolt']);
    f.section(true);
    // The bearing pressure along the key: highest at the end towards the shoulder, where the torque passes into the shaft.
    const n = 9;
    const loads = Array.from({ length: n }, () => f.arrow(RED, 0.55));
    const dens = keyLoadDensity(KEY_LW);
    const ov = f.c.overlay;
    card(ov, 214, 30, 180, 150);
    const pl = inkPlot(ov, { x0: 244, x1: 384, y0: 156, y1: 46, xMin: 10, xMax: 70, yMax: 300, xTicks: [10, 40, 70], yTicks: [0, 100, 200, 300], xLabel: 'lw, mm', yLabel: 'p, MPa', size: 9 });
    const pts: [number, number][] = [];
    for (let lw = 10; lw <= 70; lw += 1) pts.push([pl.x(lw), pl.y(Math.min(300, keyBearingPressure(TORQUE, D, KEY.h, KEY.t1, lw)))]);
    svg('path', { d: pathOf(pts), fill: 'none', stroke: INK, 'stroke-width': 2 }, ov);
    for (const [p, color, name] of [
      [P_ALLOW.steel, GREEN, T('стомана', 'steel')],
      [P_ALLOW.castIron, ORANGE, T('чугун', 'cast iron')],
    ] as const) {
      line(ov, pl.x(10), pl.y(p), pl.x(70), pl.y(p), { stroke: color, 'stroke-width': 1.4, 'stroke-dasharray': '5 3' });
      text(ov, pl.x(70) - 2, pl.y(p) - 3, name, { size: 9, anchor: 'end', color });
    }
    const dot = svg('circle', { r: 4.5, fill: RED, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const pRow = text(ov, 14, 252, '', { size: 14, anchor: 'start' });
    const sRow = text(ov, 14, 272, '', { size: 12, anchor: 'start', color: GREEN });
    text(ov, 14, 290, T(`краят към раменото носи ${fmt(100 * dens(0), 0)} % от средното`, `the end at the shoulder carries ${fmt(100 * dens(0), 0)} % of the mean`), { size: 11, anchor: 'start', color: RED });
    const half = KEY.L / 2;
    f.leader(() => onKey(f, 0, KEY_Y + KEY.h / 2, -half), T('рамо', 'shoulder'), 18, -40, { color: PENCIL, anchor: 'start' });
    let tick = 0;
    return (t, dt) => {
      const u = (t + 4) % 10;
      const k = u < 3 ? ramp(0, 3, u) : u < 7 ? 1 : 1 - ramp(7, 10, u);
      f.turn(dt, 0);
      if (tick++ % 3 === 0) paint(f, k, ['shaft', 'key', 'pulley']);
      // Arrows onto the top of the key, the long ones at the shoulder end (local z = −L/2 is towards the shoulder).
      for (const [i, a] of loads.entries()) {
        const z = -half + 2 + ((KEY.L - 4) * i) / (n - 1);
        const len = 1 + 8 * k * dens((z + half) / KEY.L);
        const top = KEY_Y + KEY.h / 2 + 0.6;
        a.set(onKey(f, 0, top + len, z), onKey(f, 0, top, z));
      }
      const p = KEY_PRESSURE * k;
      dot.setAttribute('cx', pl.x(KEY_LW).toFixed(1));
      dot.setAttribute('cy', pl.y(p).toFixed(1));
      pRow.textContent = `p = ${fmt(p, 0)} MPa  (lw = ${fmt(KEY_LW, 0)} mm)`;
      sRow.textContent = `S = ${fmt(P_ALLOW.steel / Math.max(1e-6, p), 2)}`;
      f.stage.textContent = T('шпонката не носи равномерно', 'the key does not bear evenly');
      frame(f, V(MID, 14, 0), new THREE.Vector3(0.1 + 0.05 * Math.sin(t * 0.3), 0.3, 1), 34, 0.36, 0.12);
    };
  });
}

// ------------------------------------------------------------------ 3./4. Kinds of joints: short pieces in the same metal

type Kind = 'key' | 'woodruff' | 'spline' | 'press' | 'twoKeys';

const PIECE = 36; // length of each piece of shaft (mm)
const HUB_R = 26;
const HUB_L = 12;
/** The hub sits on the back half of the piece, so the joint shows in front of it. */
const HUB_Z = -9;

/** The cross-section of a splined shaft: z teeth of width b on the minor diameter d up to the major D. */
function splineShape(): THREE.Shape {
  const s = new THREE.Shape();
  const ri = SPLINE.d / 2;
  const ro = SPLINE.D / 2;
  const half = SPLINE.b / 2;
  for (let i = 0; i < SPLINE.z; i++) {
    const a = (i * TAU) / SPLINE.z;
    const ai = Math.asin(half / ri);
    const ao = Math.asin(half / ro);
    const next = ((i + 1) * TAU) / SPLINE.z;
    const p = (rad: number, ang: number): [number, number] => [rad * Math.cos(ang), rad * Math.sin(ang)];
    const [x0, y0] = p(ri, a - ai);
    if (i === 0) s.moveTo(x0, y0);
    else s.lineTo(x0, y0);
    s.lineTo(...p(ro, a - ao));
    s.absarc(0, 0, ro, a - ao, a + ao, false);
    s.lineTo(...p(ri, a + ai));
    s.absarc(0, 0, ri, a + ai, next - ai, false);
  }
  return s;
}

/** A splined bore for the hub ring. */
function splineBore(): THREE.Path {
  const p = new THREE.Path();
  const pts = splineShape().getPoints(12);
  p.setFromPoints(pts.map((q) => new THREE.Vector2(q.x * 1.03, q.y * 1.03)));
  return p;
}

/** One piece: a short shaft, the hub on its back half and the key(s) running out in front of it. Axis along z. */
function piece(c: Fig3DContext, kind: Kind): { group: THREE.Group; turning: THREE.Group; press?: Arrow3D[] } {
  const group = new THREE.Group();
  const turning = new THREE.Group();
  group.add(turning);
  const steel = c.kit.steel();
  const hubMat = c.kit.paint('#c9a27a', 0.25, 0.55) as THREE.MeshStandardMaterial;
  hubMat.side = THREE.DoubleSide;
  const keyMat = c.kit.paint('#3d4652', 0.6, 0.4);
  // The shaft.
  const shaftGeo = kind === 'spline' ? extrudeCentered(splineShape(), PIECE, { bevel: 0.3, curveSegments: 16 }) : new THREE.CylinderGeometry(r, r, PIECE, 48).rotateX(Math.PI / 2);
  turning.add(new THREE.Mesh(shaftGeo, steel));
  // The hub: a ring with the right bore.
  const ring = new THREE.Shape();
  ring.absarc(0, 0, HUB_R, 0, TAU, false);
  if (kind === 'key' || kind === 'woodruff') ring.holes.push(keyedBorePath(r + 0.1, KEY.b + 0.2, KEY.t2 + 0.2));
  else if (kind === 'twoKeys') {
    const b = new THREE.Path();
    const a0 = Math.asin((KEY.b + 0.2) / 2 / (r + 0.1));
    const R = r + 0.1;
    const yk = KEY.b / 2 + 0.1;
    const xo = R + KEY.t2 + 0.2;
    b.moveTo(R * Math.cos(a0), -yk);
    b.lineTo(xo, -yk);
    b.lineTo(xo, yk);
    b.lineTo(R * Math.cos(a0), yk);
    b.absarc(0, 0, R, a0, Math.PI - a0, false);
    b.lineTo(-xo, yk);
    b.lineTo(-xo, -yk);
    b.lineTo(-R * Math.cos(a0), -yk);
    b.absarc(0, 0, R, Math.PI + a0, TAU - a0, false);
    ring.holes.push(b);
  } else if (kind === 'spline') ring.holes.push(splineBore());
  else {
    const h = new THREE.Path();
    h.absarc(0, 0, r, 0, TAU, true);
    ring.holes.push(h);
  }
  const hub = new THREE.Mesh(extrudeCentered(ring, HUB_L, { bevel: 0.6, curveSegments: 48 }), hubMat);
  // The keyway of the ring is on +x: turn it to the top.
  hub.rotation.z = Math.PI / 2;
  hub.position.z = HUB_Z;
  turning.add(hub);
  const keyAt = (sign: number): void => {
    const k = new THREE.Mesh(new THREE.BoxGeometry(KEY.b - 0.1, KEY.h - 0.05, 26).translate(0, KEY_Y, -2), keyMat);
    k.rotation.z = sign > 0 ? 0 : Math.PI;
    turning.add(k);
  };
  if (kind === 'key') keyAt(1);
  if (kind === 'twoKeys') {
    keyAt(1);
    keyAt(-1);
  }
  if (kind === 'woodruff') {
    // A half-moon key: a segment of a 22 mm circle, 9 mm high, its flat top 3 mm above the shaft; drawn lifted out
    // of its pocket (it would sit `lift` lower), so its shape shows.
    const R = 11;
    const lift = 13;
    const top = r + 3;
    const yc = top + 2;
    const seg = new THREE.Shape();
    const a = Math.acos(Math.min(1, (top - yc) / R));
    seg.moveTo(-R * Math.sin(a), top);
    seg.absarc(0, yc, R, Math.PI / 2 + a, Math.PI * 2.5 - a, false);
    seg.lineTo(-R * Math.sin(a), top);
    const g = extrudeCentered(seg, 5.9, { bevel: 0.2, curveSegments: 24 }).rotateY(Math.PI / 2).translate(0, lift, 4);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 2 * R * Math.sin(a)).translate(0, r + 0.05, 4), c.kit.paint('#222831', 0.2, 0.8));
    turning.add(pocket);
    turning.add(new THREE.Mesh(g, keyMat));
  }
  let press: Arrow3D[] | undefined;
  if (kind === 'press') {
    // The fit pressure: arrows from the hub onto the shaft on the open face.
    press = Array.from({ length: 8 }, () => {
      const a = new Arrow3D(RED, 0.5);
      turning.add(a.group);
      return a;
    });
  }
  return { group, turning, press };
}

const NAMES: Record<Kind, [string, string]> = {
  key: ['Призматична шпонка', 'Parallel key'],
  woodruff: ['Сегментна шпонка', 'Woodruff key'],
  spline: ['Шлицово съединение', 'Spline'],
  press: ['Пресова сглобка', 'Press fit'],
  twoKeys: ['2 шпонки на 180°', '2 keys at 180°'],
};

/** Pieces in a row or a grid, turning slowly, with a name under each. */
function pieces(c: Fig3DContext, kinds: Kind[], at: [number, number][]): { turn: (t: number) => void; items: ReturnType<typeof piece>[] } {
  const items = kinds.map((k, i) => {
    const p = piece(c, k);
    p.group.position.set(at[i][0], at[i][1], 0);
    // The axis turned across the view, so the keys show from the side.
    p.group.rotation.y = -0.55;
    c.scene.add(p.group);
    c.pin(V(at[i][0], at[i][1] - HUB_R - 12, 0), T(...NAMES[k]), { size: 13, color: INK });
    return p;
  });
  return {
    items,
    turn(t) {
      for (const p of items) p.turning.rotation.z = 0.35 * Math.sin(t * 0.6);
    },
  };
}

export function kindsFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const at: [number, number][] = [
      [-36, 34],
      [36, 34],
      [-36, -40],
      [36, -40],
    ];
    const set = pieces(c, ['key', 'woodruff', 'spline', 'press'], at);
    const press = set.items[3].press!;
    const stage = hand(c.overlay, 10, 22, T('форма или триене', 'shape or friction'), { size: 15, anchor: 'start', color: RED });
    void stage;
    text(c.overlay, 392, 290, T('канал = концентратор на напрежения', 'a keyway = a stress raiser'), { size: 11, anchor: 'end', color: PENCIL });
    return (t) => {
      set.turn(t);
      const k = 0.5 + 0.5 * Math.sin(t * 2.4);
      for (const [i, a] of press.entries()) {
        const ang = (i * TAU) / press.length;
        const dir = V(Math.cos(ang), Math.sin(ang), 0);
        a.set(dir.clone().multiplyScalar(r + 3 + 6 * k).setZ(HUB_Z + HUB_L / 2 + 1), dir.clone().multiplyScalar(r + 0.4).setZ(HUB_Z + HUB_L / 2 + 1));
      }
      c.view(V(0, -3, 0), new THREE.Vector3(0.5 + 0.08 * Math.sin(t * 0.25), 1, 1), 80);
    };
  });
}

// ------------------------------------------------------------------ 4. Key or spline: the torque on the same length

export function splineFig(host: HTMLElement): IllustrationHandle {
  return figure3d(host, (c) => {
    const tKey = P_ALLOW.steel / keyBearingPressure(1, D, KEY.h, KEY.t1, KEY.L);
    const tTwo = P_ALLOW.steel / keyBearingPressure(1, D, KEY.h, KEY.t1, KEY.L, 2);
    const tSpline = P_ALLOW.steel / splineBearingPressure(1, SPLINE.d, SPLINE.D, KEY.L, SPLINE.z, SPLINE.c);
    const at: [number, number][] = [
      [-72, 28],
      [0, 28],
      [72, 28],
    ];
    const set = pieces(c, ['key', 'twoKeys', 'spline'], at);
    const ov = c.overlay;
    const rows: [number, string][] = [
      [tKey, BLUE],
      [tTwo, GREEN],
      [tSpline, ORANGE],
    ];
    const max = 400;
    card(ov, 14, 186, 380, 104);
    text(ov, 204, 204, T('момент при p = 100 MPa и L = 40 mm', 'torque at p = 100 MPa and L = 40 mm'), { size: 12 });
    const bars = rows.map(([, color], i) => {
      const x = 28 + i * 124;
      svg('rect', { x, y: 214, width: 104, height: 48, fill: '#eef1f5', rx: 3 }, ov);
      const bar = svg('rect', { x, y: 262, width: 104, height: 0, fill: color, opacity: 0.85, rx: 3 }, ov);
      const val = text(ov, x + 52, 279, '', { size: 13, color });
      return { bar, val };
    });
    const model = hand(ov, 392, 44, '', { size: 14, anchor: 'end' });
    // What the model needs, across the bars.
    const yModel = 262 - (48 * TORQUE) / max;
    line(ov, 22, yModel, 386, yModel, { stroke: RED, 'stroke-width': 1.4, 'stroke-dasharray': '5 3' });
    const stage = hand(ov, 10, 22, T('шлицове = много шпонки наведнъж', 'a spline = many keys at once'), { size: 15, anchor: 'start', color: RED });
    void stage;
    return (t) => {
      set.turn(t);
      const g = ramp(0, 2.5, (t + 4) % 8);
      rows.forEach(([T0], i) => {
        const h = 48 * Math.min(1, (T0 * g) / max);
        bars[i].bar.setAttribute('y', (262 - h).toFixed(1));
        bars[i].bar.setAttribute('height', h.toFixed(1));
        bars[i].val.textContent = `${fmt(T0 * g, 0)} N·m`;
      });
      model.textContent = T(`моделът предава ${fmt(TORQUE, 0)} N·m`, `the model carries ${fmt(TORQUE, 0)} N·m`);
      frame(c, V(0, 28, 0), new THREE.Vector3(0.5 + 0.08 * Math.sin(t * 0.25), 1, 1), 92, 0, 0.32);
    };
  });
}
