/**
 * Animated figures of the superbike notebook, pages 7–11: the wet multi-plate clutch engaging and slipping,
 * the valve train with the piston and the lift diagram, the chain's polygon effect, the rear suspension riding
 * over a bump (with and without damping), and the lean angle in a turn with the tyre profile. All SVG; every
 * number comes from physics.ts, params.ts or sprocketData.ts.
 */
import type { IllustrationHandle } from '../../core/types';
import { fmt } from '../../i18n';
import { animated, arcPath, arrowDefs, makeRoot, svg } from '../../ui/illus';
import { CRANK_R } from './engine';
import { I_PRIMARY, Z_F } from './params';
import {
  CHAIN_P,
  CLUTCH,
  CLUTCH_F,
  CLUTCH_T,
  F_NAT,
  G,
  H_CG,
  MU_TYRE,
  SAG,
  SUSP,
  TYRE_RT,
  VALVES,
  chainSpeed,
  clutchTorque,
  leanBike,
  leanIdeal,
  polygonEffect,
  valveLift,
  vCorner,
  wheelRate,
} from './physics';
import { sprocketOutline } from './sprocketData';
import { BLUE, INK, ORANGE, PENCIL, RED, T, deg, line, pathOf, setLine, smooth, text } from './theoryFigs';

const STEEL = '#9aa5b1';
const FRICTION = '#c9773a';
const BG = '#fffdf6';

/** A zig-zag spring between two points (screen coordinates). */
function springPath(x1: number, y1: number, x2: number, y2: number, turns = 7, w = 8): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const pts: [number, number][] = [[x1, y1]];
  const lead = len * 0.08;
  pts.push([x1 + ux * lead, y1 + uy * lead]);
  const n = turns * 2;
  for (let i = 1; i < n; i++) {
    const s = lead + ((len - 2 * lead) * i) / n;
    const side = i % 2 ? w : -w;
    pts.push([x1 + ux * s - uy * side, y1 + uy * s + ux * side]);
  }
  pts.push([x2 - ux * lead, y2 - uy * lead], [x2, y2]);
  return pathOf(pts);
}

// ------------------------------------------------------------------ Fig. 7 – the clutch

export function clutchFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  // Half section above the axis of the input shaft.
  const AY = 284;
  const r = (mm: number): number => AY - mm * 1.55;
  const X0 = 112;
  const FW = 6;
  const SW = 4;
  const N = CLUTCH.plates;
  line(root, 30, AY, 330, AY, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '10 3 2 3' });
  // Input shaft.
  svg('rect', { x: 40, y: r(12), width: 280, height: AY - r(12), fill: '#d5dbe2', stroke: INK, 'stroke-width': 1.2 }, root);
  // Basket: the primary driven gear on the left and the drum with its slots.
  const xEnd = X0 + N * (FW + SW) + SW + 20;
  svg('path', { d: `M${X0 - 14} ${r(18)}V${r(108)}H${X0 - 6}V${r(80)}L${X0 - 4} ${r(80)}V${r(76)}H${xEnd}V${r(80)}H${X0 - 4}`, fill: '#cfd6de', stroke: INK, 'stroke-width': 1.4 }, root);
  svg('rect', { x: X0 - 22, y: r(116), width: 14, height: r(96) - r(116), fill: '#b8c4d0', stroke: INK, 'stroke-width': 1.2 }, root);
  text(root, X0 - 15, r(116) - 6, `z ${56}`, { size: 10.5, color: PENCIL, weight: 600 });
  // Hub (on the shaft, splined) carrying the steel plates.
  svg('rect', { x: X0, y: r(46), width: xEnd - X0 - 16, height: r(12) - r(46), fill: '#e3e8ee', stroke: INK, 'stroke-width': 1.2 }, root);
  const plates: { el: SVGRectElement; x: number; friction: boolean }[] = [];
  for (let i = 0; i < 2 * N + 1; i++) {
    const friction = i % 2 === 1;
    const x = X0 + 4 + Math.floor(i / 2) * (FW + SW) + (friction ? SW : 0);
    const el = svg(
      'rect',
      friction
        ? { x, y: r(76), width: FW, height: r(CLUTCH.rIn * 1000 - 4) - r(76), fill: FRICTION, stroke: INK, 'stroke-width': 0.8 }
        : { x, y: r(66), width: SW, height: r(46) - r(66), fill: STEEL, stroke: INK, 'stroke-width': 0.8 },
      root,
    );
    plates.push({ el, x, friction });
  }
  // Pressure plate, springs, spring posts, push rod.
  const xP = X0 + 4 + N * (FW + SW) + SW;
  const pp = svg('path', { d: '', fill: '#bcc6d1', stroke: INK, 'stroke-width': 1.3 }, root);
  const springs = [0, 1].map(() => svg('path', { d: '', fill: 'none', stroke: RED, 'stroke-width': 1.8 }, root));
  svg('rect', { x: xP + 40, y: r(40), width: 6, height: r(20) - r(40), fill: '#d5dbe2', stroke: INK, 'stroke-width': 1 }, root);
  const rod = svg('rect', { x: 0, y: r(4), width: 60, height: r(0) - r(4), fill: '#8c96a3', stroke: INK, 'stroke-width': 0.8 }, root);
  arrowDefs(root, 'clr', RED);
  arrowDefs(root, 'clb', BLUE);
  const force = line(root, 0, r(56), 0, r(56), { stroke: RED, 'stroke-width': 2.4, 'marker-end': 'url(#ah-clr)' });
  const pushArrow = line(root, 0, r(2) + 10, 0, r(2) + 10, { stroke: BLUE, 'stroke-width': 2.2, 'marker-end': 'url(#ah-clb)' });
  text(root, X0 + 52, r(80) - 6, T('кош (от двигателя)', 'basket (from the engine)'), { size: 11, color: PENCIL, weight: 600 });
  text(root, X0 + 46, r(29) + 4, T('главина (към кутията)', 'hub (to the gearbox)'), { size: 10.5, color: PENCIL, weight: 600 });
  const fLabel = text(root, 0, r(64), '', { size: 12, color: RED });

  // Two end views: basket and hub speeds.
  const dial = (cx: number, cy: number, name: string, color: string): { hand: SVGLineElement; val: SVGTextElement; cx: number; cy: number } => {
    svg('circle', { cx, cy, r: 20, fill: BG, stroke: INK, 'stroke-width': 1.4 }, root);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      line(root, cx + 16 * Math.cos(a), cy + 16 * Math.sin(a), cx + 20 * Math.cos(a), cy + 20 * Math.sin(a), { stroke: PENCIL, 'stroke-width': 1 });
    }
    const hand = line(root, cx, cy, cx, cy - 18, { stroke: color, 'stroke-width': 3 });
    text(root, cx, cy + 34, name, { size: 10.5, color: PENCIL, weight: 600 });
    const val = text(root, cx, cy + 47, '', { size: 11, color });
    return { hand, val, cx, cy };
  };
  const dB = dial(268, 40, T('кош', 'basket'), ORANGE);
  const dH = dial(338, 40, T('главина', 'hub'), BLUE);
  const state = text(root, 14, 24, '', { size: 14, anchor: 'start', color: RED });
  const tq = text(root, 14, 44, '', { size: 12.5, anchor: 'start' });
  const tq2 = text(root, 14, 61, '', { size: 11, anchor: 'start', color: PENCIL, weight: 600 });
  const heat = svg('rect', { x: X0 + 2, y: r(76), width: xP - X0, height: r(CLUTCH.rIn * 1000 - 4) - r(76), fill: '#ff5a1f', opacity: 0, 'pointer-events': 'none' }, root);

  const nB = 4000 / I_PRIMARY;
  let aB = 0;
  let aH = 0;
  let nH = nB;
  const CYCLE = 9;
  return animated(root, (t, dt) => {
    const u = t % CYCLE;
    // 0–2.5 engaged, 2.5–3.3 lever pulled, 3.3–5 free (hub slows), 5–7.5 engaging (slip), 7.5–9 engaged.
    const open = u < 2.5 ? 0 : u < 3.3 ? smooth((u - 2.5) / 0.8) : u < 5 ? 1 : u < 7.5 ? 1 - smooth((u - 5) / 2.5) : 0;
    const clamp = Math.max(0, 1 - open * 1.6);
    const gap = open * 2.6;
    plates.forEach((p, i) => p.el.setAttribute('x', (p.x + gap * i * 0.5).toFixed(1)));
    const xp = xP + gap * plates.length * 0.5;
    pp.setAttribute('d', `M${xp} ${r(70)}h10V${r(22)}h-6v${-4}h-4Z`);
    for (const [k, el] of springs.entries()) {
      const y = r(k ? 32 : 26);
      el.setAttribute('d', springPath(xp + 10, y, xP + 40, y, 5, 4));
    }
    rod.setAttribute('x', (xp + 4 - 60 + 6).toFixed(1));
    setLine(force, [xp + 26, r(56)], [xp + 2, r(56)]);
    force.setAttribute('opacity', `${0.25 + 0.75 * clamp}`);
    fLabel.setAttribute('x', `${xp + 30}`);
    fLabel.setAttribute('text-anchor', 'start');
    fLabel.textContent = `F ≈ ${fmt(Math.round((CLUTCH_F * clamp) / 10) * 10)} N`;
    setLine(pushArrow, [xp - 40, r(2) + 12], [xp - 40 + 26 * open, r(2) + 12]);
    pushArrow.setAttribute('opacity', `${open > 0.02 ? 1 : 0}`);
    // Speeds: the hub follows the basket while the clutch carries the torque; free, it slows down.
    const free = open > 0.6;
    const target = free ? nB * 0.35 : nB;
    const rate = free ? 0.6 : 0.25 + 2.5 * clamp;
    nH += (target - nH) * Math.min(1, rate * dt);
    if (!free && clamp > 0.95) nH = nB;
    aB += ((nB / 60) * 2 * Math.PI * dt) / 60;
    aH += ((nH / 60) * 2 * Math.PI * dt) / 60;
    for (const [d, a, n] of [
      [dB, aB, nB],
      [dH, aH, nH],
    ] as const) {
      setLine(d.hand, [d.cx, d.cy], [d.cx + 18 * Math.sin(a), d.cy - 18 * Math.cos(a)]);
      d.val.textContent = `${fmt(Math.round(n / 10) * 10)} min⁻¹`;
    }
    const slip = !free && Math.abs(nB - nH) > 15;
    heat.setAttribute('opacity', slip ? `${Math.min(0.45, (Math.abs(nB - nH) / nB) * 1.2)}` : '0');
    state.textContent = free ? T('изключен – лостът е стиснат', 'disengaged – lever pulled') : slip ? T('приплъзва – дисковете се загряват', 'slipping – the plates heat up') : open > 0.02 ? T('изключва се…', 'disengaging…') : T('включен – дисковете са притиснати', 'engaged – the plates are clamped');
    tq.textContent = `M = μ·F·z·rₘ ≈ ${fmt(Math.round(clutchTorque(CLUTCH_F * clamp)))} N·m`;
    tq2.textContent = T(`нужни ${fmt(Math.round(CLUTCH_T))} N·m (макс. момент × ${fmt(I_PRIMARY, 2)})`, `needed ${fmt(Math.round(CLUTCH_T))} N·m (peak torque × ${fmt(I_PRIMARY, 2)})`);
  });
}

// ------------------------------------------------------------------ Fig. 8 – the valve train

export function valveFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  // Cylinder (1 px = 1 mm vertically for the piston; valves and cams at the same scale).
  const CX = 150;
  const HALF = 46;
  const DECK = 132;
  const L_ROD = 95;
  const pistonY = (a: number): number => {
    const t = a * deg;
    const s = CRANK_R * (1 - Math.cos(t)) + L_ROD - Math.sqrt(L_ROD * L_ROD - (CRANK_R * Math.sin(t)) ** 2);
    return DECK + 6 + s;
  };
  const gas = svg('rect', { x: CX - HALF, y: DECK, width: 2 * HALF, height: 10, opacity: 0.5 }, root);
  // Walls and the pent-roof head.
  svg('path', { d: `M${CX - HALF - 8} ${DECK + 80}V${DECK}L${CX} ${DECK - 14}L${CX + HALF + 8} ${DECK}V${DECK + 80}`, fill: 'none', stroke: INK, 'stroke-width': 3 }, root);
  const piston = svg('rect', { x: CX - HALF + 1, y: 0, width: 2 * HALF - 2, height: 30, rx: 3, fill: '#c9d0d8', stroke: INK, 'stroke-width': 1.4 }, root);
  const pinEl = svg('circle', { r: 4, fill: BG, stroke: INK, 'stroke-width': 1.2 }, root);
  // Valves: intake on the left, exhaust on the right, tilted ±12°, with a bucket tappet and a cam above each.
  const TILT = 12 * deg;
  const BASE = 12;
  const SC = 1.3; // valve lift drawn a little larger
  type V = { sx: number; sy: number; ux: number; uy: number; g: SVGGElement; cam: SVGPathElement; camC: [number, number]; spring: SVGPathElement; v: typeof VALVES.intake; color: string };
  const mk = (side: -1 | 1, v: typeof VALVES.intake, color: string, name: string): V => {
    const sx = CX + side * 22;
    const sy = DECK - 6;
    const ux = side * Math.sin(TILT);
    const uy = -Math.cos(TILT);
    const g = svg('g', {}, root);
    const L = 54;
    svg('path', { d: `M${-13} 0Q0 -6 13 0L2 -8V${-L}H-2V-8Z`, fill: color, stroke: INK, 'stroke-width': 1.2 }, g);
    svg('rect', { x: -9, y: -L - 12, width: 18, height: 14, rx: 2, fill: '#d8dee5', stroke: INK, 'stroke-width': 1.1 }, g);
    const camC: [number, number] = [sx + ux * (L + 12 + BASE), sy + uy * (L + 12 + BASE)];
    const cam = svg('path', { d: '', fill: '#d6b25e', stroke: INK, 'stroke-width': 1.2 }, root);
    svg('circle', { cx: camC[0], cy: camC[1], r: 4, fill: INK }, root);
    const spring = svg('path', { d: '', fill: 'none', stroke: PENCIL, 'stroke-width': 1.4 }, root);
    text(root, camC[0] + side * 18, camC[1] - 14, name, { size: 12, color, anchor: side < 0 ? 'end' : 'start' });
    return { sx, sy, ux, uy, g, cam, camC, spring, v, color };
  };
  const vs = [mk(-1, VALVES.intake, BLUE, T('всмукване', 'intake')), mk(1, VALVES.exhaust, RED, T('изпускане', 'exhaust'))];
  const camPath = (v: V, a: number): string => {
    // Cam angle = crank angle / 2; the lobe points at the tappet when the lift is at its peak.
    const pts: [number, number][] = [];
    const towards = Math.atan2(v.sy - v.camC[1], v.sx - v.camC[0]);
    for (let i = 0; i <= 90; i++) {
      const phi = (i / 90) * 2 * Math.PI;
      const crank = a + (phi * 2) / deg;
      const rr = BASE + SC * valveLift(v.v, crank);
      const ang = towards + phi;
      pts.push([v.camC[0] + rr * Math.cos(ang), v.camC[1] + rr * Math.sin(ang)]);
    }
    return `${pathOf(pts)}Z`;
  };

  // Lift diagram over 720°.
  const X0 = 222;
  const X1 = 392;
  const Y0 = 170;
  const H = 80;
  const xa = (a: number): number => X0 + ((X1 - X0) * a) / 720;
  const ya = (l: number): number => Y0 - (H * l) / 11;
  line(root, X0, Y0, X1 + 4, Y0, { stroke: INK, 'stroke-width': 1.2 });
  line(root, X0, Y0, X0, Y0 - H - 8, { stroke: INK, 'stroke-width': 1.2 });
  for (const v of vs) {
    const pts: [number, number][] = [];
    for (let a = 0; a <= 720; a += 4) pts.push([xa(a), ya(valveLift(v.v, a))]);
    svg('path', { d: pathOf(pts), fill: 'none', stroke: v.color, 'stroke-width': 2 }, root);
  }
  const ov0 = VALVES.intake.open;
  const ov1 = VALVES.exhaust.open + VALVES.exhaust.dur;
  svg('rect', { x: xa(ov0), y: Y0 - H, width: xa(ov1) - xa(ov0), height: H, fill: ORANGE, opacity: 0.15 }, root);
  text(root, (xa(ov0) + xa(ov1)) / 2, Y0 - H - 4, T('застъпване', 'overlap'), { size: 10, color: ORANGE, weight: 600 });
  for (const [a, s] of [
    [0, 'ГМТ'],
    [180, 'ДМТ'],
    [360, 'ГМТ'],
    [540, 'ДМТ'],
    [720, 'ГМТ'],
  ] as [number, string][]) {
    line(root, xa(a), Y0, xa(a), Y0 + 4, { stroke: INK, 'stroke-width': 1 });
    text(root, xa(a), Y0 + 15, T(s, s === 'ГМТ' ? 'TDC' : 'BDC'), { size: 9, weight: 600, color: PENCIL });
  }
  text(root, X0 + 4, Y0 - H - 12, T('ход на клапана, mm', 'valve lift, mm'), { size: 10.5, anchor: 'start', weight: 600, color: PENCIL });
  const cursor = line(root, X0, Y0, X0, Y0 - H, { stroke: INK, 'stroke-width': 1.6 });
  const strokeTxt = text(root, 222, 214, '', { size: 14, anchor: 'start', color: RED });
  const liftTxt = text(root, 222, 232, '', { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });
  const STROKES: [string, string, string][] = [
    ['работен ход', 'power', '#ff7a2a'],
    ['изпускане', 'exhaust', '#9aa3ad'],
    ['всмукване', 'intake', '#6ea8e6'],
    ['сгъстяване', 'compression', '#b48cd8'],
  ];

  return animated(root, (t) => {
    const a = (t * 60) % 720;
    const py = pistonY(a);
    piston.setAttribute('y', py.toFixed(1));
    pinEl.setAttribute('cx', `${CX}`);
    pinEl.setAttribute('cy', (py + 18).toFixed(1));
    const st = STROKES[Math.floor(a / 180)];
    gas.setAttribute('y', `${DECK - 10}`);
    gas.setAttribute('height', (py - DECK + 10).toFixed(1));
    gas.setAttribute('fill', st[2]);
    for (const v of vs) {
      const l = SC * valveLift(v.v, a);
      const x = v.sx - v.ux * l;
      const y = v.sy - v.uy * l;
      v.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((Math.atan2(v.uy, v.ux) / deg) + 90).toFixed(1)})`);
      v.cam.setAttribute('d', camPath(v, a));
      const top = [x + v.ux * 44, y + v.uy * 44] as const;
      const bot = [v.sx + v.ux * 18, v.sy + v.uy * 18] as const;
      v.spring.setAttribute('d', springPath(bot[0], bot[1], top[0], top[1], 6, 7));
    }
    setLine(cursor, [xa(a), Y0], [xa(a), Y0 - H]);
    strokeTxt.textContent = `${fmt(Math.round(a))}° · ${T(st[0], st[1])}`;
    liftTxt.textContent = `${T('вс.', 'in')} ${fmt(valveLift(VALVES.intake, a), 1)} mm · ${T('изп.', 'ex')} ${fmt(valveLift(VALVES.exhaust, a), 1)} mm`;
  });
}

// ------------------------------------------------------------------ Fig. 9 – chain and the polygon effect

export function chainFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const CX = 102;
  const CY = 132;
  const RP = 62; // pitch radius on screen
  const gear = svg('path', { d: '', fill: '#c9d0d8', stroke: INK, 'stroke-width': 1.4 }, root);
  svg('circle', { cx: CX, cy: CY, r: 12, fill: BG, stroke: INK, 'stroke-width': 1.3 }, root);
  svg('circle', { cx: CX, cy: CY, r: RP, fill: 'none', stroke: PENCIL, 'stroke-width': 0.8, 'stroke-dasharray': '4 3' }, root);
  const links = svg('g', {}, root);
  const rollers = svg('g', {}, root);
  const yMax = line(root, CX - 20, CY - RP, 392, CY - RP, { stroke: PENCIL, 'stroke-width': 0.7, 'stroke-dasharray': '2 3' });
  const yMin = line(root, CX - 20, CY - RP, 392, CY - RP, { stroke: PENCIL, 'stroke-width': 0.7, 'stroke-dasharray': '2 3' });
  void yMax;
  const title = text(root, 14, 24, '', { size: 14, anchor: 'start', color: RED });
  const sub = text(root, 14, 42, '', { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });
  // Speed trace (chain speed / ω·R).
  const GX0 = 200;
  const GX1 = 390;
  const GY = 262;
  const GH = 60;
  line(root, GX0, GY, GX1 + 4, GY, { stroke: INK, 'stroke-width': 1.1 });
  line(root, GX0, GY, GX0, GY - GH - 6, { stroke: INK, 'stroke-width': 1.1 });
  text(root, GX0 + 4, GY - GH - 10, T('скорост на веригата', 'chain speed'), { size: 10.5, anchor: 'start', weight: 600, color: PENCIL });
  text(root, GX1, GY + 14, 't', { size: 11, anchor: 'end' });
  const trace = svg('path', { d: '', fill: 'none', stroke: BLUE, 'stroke-width': 2 }, root);
  const dPct = text(root, GX1, GY - GH - 10, '', { size: 12, anchor: 'end', color: RED });
  const hist: number[] = [];
  const SHOW = [
    { z: 8, demo: true },
    { z: Z_F, demo: false },
  ];
  let phase = 0;
  let lastIdx = -1;
  return animated(root, (t, dt) => {
    const idx = Math.floor(t / 9) % 2;
    const { z, demo } = SHOW[idx];
    if (idx !== lastIdx) {
      lastIdx = idx;
      hist.length = 0;
      const k = RP / (CHAIN_P * 1000 / (2 * Math.sin(Math.PI / z)));
      const out = sprocketOutline(z, 3).map(([x, y]) => [x * k, y * k] as [number, number]);
      gear.dataset.pts = JSON.stringify(out);
      title.textContent = demo ? T(`z = ${z} – преувеличено, за да се види`, `z = ${z} – exaggerated to show it`) : T(`z = ${z} – предното колело на мотора`, `z = ${z} – the bike’s front sprocket`);
      dPct.textContent = `Δv = ${fmt(polygonEffect(z) * 100, 1)} %`;
      const ym = CY - RP * Math.cos(Math.PI / z);
      setLine(yMin, [CX - 20, ym], [392, ym]);
    }
    const alpha = (2 * Math.PI) / z;
    const omega = 0.55; // rad/s on screen
    phase += omega * dt;
    const pts = JSON.parse(gear.dataset.pts!) as [number, number][];
    const rot = phase;
    gear.setAttribute('d', `${pathOf(pts.map(([x, y]) => [CX + x * Math.cos(rot) + y * Math.sin(rot), CY - (-x * Math.sin(rot) + y * Math.cos(rot))] as [number, number]))}Z`);
    // Rollers: vertices at angle 90° + kα − rot (counter-clockwise on screen means the angle grows; here the gear
    // turns clockwise so the top run moves to the right).
    const p = (2 * RP * Math.sin(Math.PI / z));
    const vert = (k: number): number => k * alpha - rot;
    // Contact vertex: the gap within ±α/2 of the top.
    let kc = Math.round((Math.PI / 2 + rot) / alpha);
    const ac = vert(kc);
    const cx = CX + RP * Math.cos(ac);
    const cy = CY - RP * Math.sin(ac);
    let ro = '';
    let li = '';
    const prev: [number, number][] = [];
    // Wrapped rollers going round the back (left) to the bottom.
    for (let j = 0; j <= Math.ceil(z / 2); j++) {
      const a = ac + j * alpha;
      prev.push([CX + RP * Math.cos(a), CY - RP * Math.sin(a)]);
    }
    // Top run: straight to the right from the contact roller.
    const run: [number, number][] = [];
    for (let j = 1; cx + j * p < 400; j++) run.push([cx + j * p, cy]);
    const all = [...[...prev].reverse(), ...run];
    for (let i = 0; i + 1 < all.length; i++) li += `M${all[i][0].toFixed(1)} ${all[i][1].toFixed(1)}L${all[i + 1][0].toFixed(1)} ${all[i + 1][1].toFixed(1)}`;
    for (const [x, y] of all) ro += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#f4f4f2" stroke="#2b2f36" stroke-width="1.2"/>`;
    links.innerHTML = `<path d="${li}" stroke="#4a5260" stroke-width="7" stroke-linecap="round" opacity="0.75"/>`;
    rollers.innerHTML = ro;
    kc += 0;
    // Chain speed: the horizontal speed of the contact roller.
    const v = Math.sin(ac);
    hist.push(v);
    if (hist.length > 220) hist.shift();
    const lo = Math.cos(Math.PI / 8);
    trace.setAttribute('d', pathOf(hist.map((h, i) => [GX0 + (i * (GX1 - GX0)) / 220, GY - 8 - ((h - lo) / (1 - lo)) * (GH - 14)] as [number, number])));
    sub.textContent = T(`v = z·p·n/60 · в 6-та при 14000 min⁻¹: ${fmt(chainSpeed(14000, 5), 1)} m/s`, `v = z·p·n/60 · in 6th at 14000 rpm: ${fmt(chainSpeed(14000, 5), 1)} m/s`);
  });
}

// ------------------------------------------------------------------ Fig. 10 – rear suspension over a bump

export function suspensionFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const GY = 262;
  const WX = 92;
  const WR = 24;
  const KV = 1.1; // px per mm vertically
  const KX = 70; // px per m along the road
  const V = 30 / 3.6;
  const BUMP = { at: 2.2, len: 1.6, h: 55 };
  const road = (x: number): number => (x > BUMP.at && x < BUMP.at + BUMP.len ? (BUMP.h * (1 - Math.cos((2 * Math.PI * (x - BUMP.at)) / BUMP.len))) / 2 : 0);
  const roadEl = svg('path', { d: '', fill: '#e8e2d2', stroke: INK, 'stroke-width': 1.6 }, root);
  const wheel = svg('g', {}, root);
  svg('circle', { r: WR, fill: '#2a2e35' }, wheel);
  svg('circle', { r: WR - 8, fill: '#cfd6de' }, wheel);
  svg('circle', { r: 3, fill: INK }, wheel);
  const spokes = svg('path', { d: '', stroke: INK, 'stroke-width': 1.2 }, root);
  const spring = svg('path', { d: '', fill: 'none', stroke: RED, 'stroke-width': 2.2 }, root);
  const dampBody = svg('rect', { x: WX + 14, width: 10, fill: '#e7c46a', stroke: INK, 'stroke-width': 1.1 }, root);
  const dampRod = line(root, WX + 19, 0, WX + 19, 0, { stroke: INK, 'stroke-width': 2 });
  const body = svg('rect', { x: WX - 40, width: 80, height: 34, rx: 5, fill: '#c9d4e2', stroke: INK, 'stroke-width': 1.5 }, root);
  const bodyTxt = text(root, WX, 0, `m = ${SUSP.ms} kg`, { size: 11.5 });
  // Strip chart.
  const CX0 = 190;
  const CX1 = 392;
  const CY0 = 150;
  const CH = 100;
  line(root, CX0, CY0, CX1 + 4, CY0, { stroke: INK, 'stroke-width': 1.1 });
  line(root, CX0, CY0 + 20, CX0, CY0 - CH, { stroke: INK, 'stroke-width': 1.1 });
  text(root, CX1, CY0 + 14, 't', { size: 11, anchor: 'end' });
  const trRoad = svg('path', { d: '', fill: 'none', stroke: PENCIL, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }, root);
  const trWheel = svg('path', { d: '', fill: 'none', stroke: BLUE, 'stroke-width': 1.8 }, root);
  const trBody = svg('path', { d: '', fill: 'none', stroke: RED, 'stroke-width': 2.4 }, root);
  text(root, CX0 + 6, CY0 - CH + 6, T('път', 'road'), { size: 10.5, anchor: 'start', color: PENCIL, weight: 600 });
  text(root, CX0 + 40, CY0 - CH + 6, T('колело', 'wheel'), { size: 10.5, anchor: 'start', color: BLUE, weight: 600 });
  text(root, CX0 + 86, CY0 - CH + 6, T('мотор', 'bike'), { size: 10.5, anchor: 'start', color: RED, weight: 600 });
  const title = text(root, 14, 24, '', { size: 14, anchor: 'start', color: RED });
  const sub = text(root, 14, 42, '', { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });

  const k = wheelRate(SAG);
  const cCrit = 2 * Math.sqrt(k * SUSP.ms);
  const RUN = 3.2;
  let mode = -1;
  let tSim = 0;
  let zs = 0;
  let vs = 0;
  let zu = 0;
  let vu = 0;
  const hist: [number, number, number][] = [];
  return animated(root, (t, dt) => {
    const m = Math.floor(t / (RUN / 0.45)) % 2;
    if (m !== mode) {
      mode = m;
      tSim = 0;
      zs = zu = vs = vu = 0;
      hist.length = 0;
      title.textContent = m === 0 ? T('с демпфер (ζ ≈ 0,35)', 'with the damper (ζ ≈ 0.35)') : T('без демпфер – само пружина', 'no damper – the spring alone');
      sub.textContent = T(`k = ${fmt(Math.round(k / 1000), 0)} N/mm на колелото · f = ${fmt(F_NAT, 1)} Hz`, `k = ${fmt(Math.round(k / 1000), 0)} N/mm at the wheel · f = ${fmt(F_NAT, 1)} Hz`);
    }
    const c = m === 0 ? 0.35 * cCrit : 0.03 * cCrit;
    // Quarter-bike model, slow motion ×0.45; road under the wheel moves at V.
    const steps = 30;
    const h = (dt * 0.45) / steps;
    for (let i = 0; i < steps && tSim < RUN; i++) {
      const zr = road(V * tSim) / 1000;
      const fs = k * (zu - zs) + c * (vu - vs);
      const ft = Math.max(-SUSP.mu * G * 50, SUSP.kt * (zr - zu));
      vs += (fs / SUSP.ms) * h;
      vu += ((ft - fs) / SUSP.mu) * h;
      zs += vs * h;
      zu += vu * h;
      tSim += h;
    }
    const xRoad = V * tSim;
    hist.push([road(xRoad), zu * 1000, zs * 1000]);
    // Road scrolls left under the wheel.
    const pts: [number, number][] = [[0, 300]];
    for (let px = 0; px <= 180; px += 3) pts.push([px, GY - KV * road(xRoad + (px - WX) / KX)]);
    pts.push([180, 300]);
    roadEl.setAttribute('d', `${pathOf(pts)}Z`);
    const wy = GY - WR - KV * zu * 1000;
    wheel.setAttribute('transform', `translate(${WX} ${wy.toFixed(1)})`);
    const rot = -xRoad / ((WR / KX) * 1) ;
    let sp = '';
    for (let i = 0; i < 3; i++) {
      const a = rot + (i * 2 * Math.PI) / 3;
      sp += `M${WX} ${wy.toFixed(1)}L${(WX + (WR - 9) * Math.cos(a)).toFixed(1)} ${(wy + (WR - 9) * Math.sin(a)).toFixed(1)}`;
    }
    spokes.setAttribute('d', sp);
    const by = 130 - KV * zs * 1000;
    body.setAttribute('y', by.toFixed(1));
    bodyTxt.setAttribute('y', (by + 22).toFixed(1));
    spring.setAttribute('d', springPath(WX - 10, wy, WX - 10, by + 34, 7, 8));
    dampBody.setAttribute('y', (by + 34).toFixed(1));
    dampBody.setAttribute('height', `${Math.max(4, (wy - by - 34) * 0.55)}`);
    setLine(dampRod, [WX + 19, by + 34 + (wy - by - 34) * 0.4], [WX + 19, wy]);
    const n = hist.length;
    const xs = (i: number): number => CX0 + ((CX1 - CX0) * i) / Math.max(n - 1, 1) * Math.min(1, n / 160);
    const yv = (mm: number): number => CY0 - mm * 1.3;
    trRoad.setAttribute('d', pathOf(hist.map((q, i) => [xs(i), yv(q[0])] as [number, number])));
    trWheel.setAttribute('d', pathOf(hist.map((q, i) => [xs(i), yv(q[1])] as [number, number])));
    trBody.setAttribute('d', pathOf(hist.map((q, i) => [xs(i), yv(q[2])] as [number, number])));
    if (hist.length > 400) hist.splice(0, 1);
  });
}

// ------------------------------------------------------------------ Fig. 11 – leaning into a turn

export function leanFig(host: HTMLElement): IllustrationHandle {
  const root = makeRoot(host);
  const R = 60;
  const K = 0.16; // px per mm
  const GX = 190;
  const GY = 268;
  line(root, 10, GY, 390, GY, { stroke: INK, 'stroke-width': 2 });
  for (let x = 14; x < 390; x += 12) line(root, x, GY, x - 7, GY + 7, { stroke: PENCIL, 'stroke-width': 0.8 });
  // The bike from behind, drawn upright about the tyre crown centre (local y up = negative).
  const g = svg('g', {}, root);
  const rt = TYRE_RT * 1000 * K;
  const hb = (H_CG / 1000 - TYRE_RT) * 1000 * K;
  svg('rect', { x: -rt, y: -rt - 60, width: 2 * rt, height: 60 + 2 * rt, rx: rt, fill: '#2a2e35' }, g);
  svg('rect', { x: -rt + 4, y: -rt - 52, width: 2 * rt - 8, height: 14, rx: 3, fill: '#8d96a2' }, g);
  svg('path', { d: `M-30 ${-hb + 6}L30 ${-hb + 6}L20 ${-rt - 40}L-20 ${-rt - 40}Z`, fill: '#c94a3a', stroke: INK, 'stroke-width': 1.2 }, g);
  svg('rect', { x: -9, y: -rt - 36, width: 18, height: 10, rx: 2, fill: '#ffb02e', stroke: INK, 'stroke-width': 0.8 }, g);
  svg('rect', { x: -26, y: -hb - 4, width: 52, height: 10, rx: 4, fill: '#2a2e35' }, g);
  svg('path', { d: `M-24 ${-hb - 4}Q-30 ${-hb - 50} -9 ${-hb - 70}H9Q30 ${-hb - 50} 24 ${-hb - 4}Z`, fill: '#3a4555', stroke: INK, 'stroke-width': 1.2 }, g);
  svg('circle', { cx: 0, cy: -hb - 84, r: 14, fill: '#e8e8e8', stroke: INK, 'stroke-width': 1.4 }, g);
  svg('rect', { x: -10, y: -hb - 88, width: 20, height: 7, rx: 3, fill: '#2a2e35' }, g);
  const cgMark = svg('circle', { cx: 0, cy: -hb, r: 5, fill: BG, stroke: INK, 'stroke-width': 1.6 }, g);
  void cgMark;
  line(g, 0, 0, 0, -hb - 110, { stroke: PENCIL, 'stroke-width': 1, 'stroke-dasharray': '6 3 2 3' });
  // Forces at the CG (screen space).
  arrowDefs(root, 'lnk', INK);
  arrowDefs(root, 'lnr', RED);
  arrowDefs(root, 'lnb', BLUE);
  const wArrow = line(root, 0, 0, 0, 0, { stroke: INK, 'stroke-width': 2.4, 'marker-end': 'url(#ah-lnk)' });
  const cArrow = line(root, 0, 0, 0, 0, { stroke: RED, 'stroke-width': 2.4, 'marker-end': 'url(#ah-lnr)' });
  const rArrow = line(root, 0, 0, 0, 0, { stroke: BLUE, 'stroke-width': 2, 'stroke-dasharray': '6 4', 'marker-end': 'url(#ah-lnb)' });
  const wTxt = text(root, 0, 0, 'm·g', { size: 12.5 });
  const cTxt = text(root, 0, 0, 'm·v²/R', { size: 12.5, color: RED });
  const vert = line(root, GX, GY, GX, GY - 160, { stroke: PENCIL, 'stroke-width': 0.9, 'stroke-dasharray': '3 3' });
  void vert;
  const arc = svg('path', { d: '', fill: 'none', stroke: INK, 'stroke-width': 1.3 }, root);
  const arcTxt = text(root, 0, 0, '', { size: 13 });
  const contact = svg('circle', { r: 3.5, fill: RED }, root);
  const title = text(root, 14, 24, '', { size: 14, anchor: 'start', color: RED });
  const sub = text(root, 14, 42, '', { size: 11.5, anchor: 'start', color: PENCIL, weight: 600 });
  const sub2 = text(root, 14, 58, '', { size: 11.5, anchor: 'start', color: BLUE, weight: 600 });
  const vMax = vCorner(R);
  return animated(root, (t) => {
    const u = (Math.sin(t * 0.45 - Math.PI / 2) + 1) / 2;
    const v = (30 / 3.6) + (vMax * 0.99 - 30 / 3.6) * u;
    const phi = leanBike(v, R);
    const phi0 = leanIdeal(v, R);
    // Tyre crown centre sits rt above the contact; the bike turns about it (leaning left, into a left turn).
    const ctx = GX;
    const cty = GY - rt;
    g.setAttribute('transform', `translate(${ctx} ${cty.toFixed(1)}) rotate(${(-phi / deg).toFixed(2)})`);
    contact.setAttribute('cx', `${GX}`);
    contact.setAttribute('cy', `${GY}`);
    const cgx = ctx - hb * Math.sin(phi);
    const cgy = cty - hb * Math.cos(phi);
    const W = 60;
    const a = (v * v) / R;
    setLine(wArrow, [cgx, cgy], [cgx, cgy + W]);
    setLine(cArrow, [cgx, cgy], [cgx + W * (a / G), cgy]);
    setLine(rArrow, [cgx, cgy], [GX + (cgx - GX) * 0.12, GY - (GY - cgy) * 0.12]);
    wTxt.setAttribute('x', (cgx - 8).toFixed(1));
    wTxt.setAttribute('y', (cgy + W * 0.6).toFixed(1));
    wTxt.setAttribute('text-anchor', 'end');
    cTxt.setAttribute('x', (cgx + W * (a / G) + 6).toFixed(1));
    cTxt.setAttribute('y', (cgy - 6).toFixed(1));
    cTxt.setAttribute('text-anchor', 'start');
    arc.setAttribute('d', arcPath(GX, GY, 150, -90 - phi / deg, -90));
    const am = (-90 - phi / deg / 2) * deg;
    arcTxt.setAttribute('x', (GX + 164 * Math.cos(am)).toFixed(1));
    arcTxt.setAttribute('y', (GY + 164 * Math.sin(am)).toFixed(1));
    arcTxt.textContent = `${fmt(phi / deg, 0)}°`;
    title.textContent = T(`завой R = ${R} m · v = ${fmt(v * 3.6, 0)} km/h`, `turn R = ${R} m · v = ${fmt(v * 3.6, 0)} km/h`);
    sub.textContent = T(`tan φ₀ = v²/(g·R) → φ₀ = ${fmt(phi0 / deg, 0)}°, мотора: ${fmt(phi / deg, 0)}°`, `tan φ₀ = v²/(g·R) → φ₀ = ${fmt(phi0 / deg, 0)}°, the bike: ${fmt(phi / deg, 0)}°`);
    sub2.textContent = T(`граница при μ = ${fmt(MU_TYRE, 1)}: ${fmt(vMax * 3.6, 0)} km/h`, `limit with μ = ${fmt(MU_TYRE, 1)}: ${fmt(vMax * 3.6, 0)} km/h`);
  });
}
