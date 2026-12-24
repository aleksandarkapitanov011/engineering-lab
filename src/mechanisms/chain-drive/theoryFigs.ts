/**
 * Animated figures of the roller chain notebook, drawn with the drive itself (the parts of the Model tab): the
 * rollers seating in the small sprocket; the polygon the chain rides on beside its pulsing speed; the drive beside
 * the rating curves; the slack side sagging more and less; a worn chain riding up the teeth of the large sprocket;
 * every link coloured by its tension as the pull falls tooth by tooth; the Mounting tool's misaligned drum shaft
 * seen from above; and the two lives of the chain against the power. Every number comes from params.ts.
 */
import * as THREE from 'three';
import type { IllustrationHandle, LabParam, MountingOverlay } from '../../core/types';
import { chainRating, polygonVariation } from '../../core/engineering';
import { svg } from '../../ui/illus';
import { BLUE, GREEN, INK, ORANGE, PENCIL, RED, T, V, card, fmt, frame, inkPlot, line, modelFigure, pathOf, text, type ModelFig } from '../common/notebook3d';
import { chainDrive } from './index';
import { BETA1_DEG, CHAIN, CHAIN_Z, D0, LINKS, LOOP, POWER_KW, R1, R2, Z1, Z2, loopFor, type Loop } from './params';
import { chainState, toothShare } from './loads';
import { teethCarrying } from './closeup';
import { ANGLE_ALLOWED, OFFSET_ALLOWED, mountedOf } from './mounting';
import { CHAIN_REQUIRED, LUBES, fatigueOf } from './fatigue';

const drive = () => chainDrive;
/** The drive without the gearmotor, the drum and the base. */
const DRIVE = ['outShaft', 'key1', 'sprocket1', 'washer1', 'chain', 'drumShaft', 'key2', 'sprocket2', 'washer2'];
const DRUM_C = V(LOOP.cx, LOOP.cy, CHAIN_Z);
const MID = V(LOOP.cx / 2, LOOP.cy / 2, CHAIN_Z);
const RUN = chainState(D0, POWER_KW);

type RGB = [number, number, number];
const mixC = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const STEEL3: RGB = [0.7, 0.72, 0.76];
const RED3: RGB = [0.88, 0.22, 0.16];
const BLUE3: RGB = [0.25, 0.48, 0.88];
const ORANGE3: RGB = [0.96, 0.56, 0.14];
const GREEN3: RGB = [0.22, 0.68, 0.38];

/** The tool's values: its defaults with some of them changed. */
function valuesOf(params: LabParam[], over: Record<string, number>): Record<string, number> {
  const v: Record<string, number> = {};
  for (const p of params) v[p.id] = Number(p.default);
  return { ...v, ...over };
}

/**
 * The links of the model's chain: `colour(fn)` paints every link by its place λ on the loop (links from the top of
 * the small sprocket, the way the chain runs); `place(loop, adjust)` lays the links on another loop, `adjust` moving
 * each roller centre. Both read the angle the model turned the small sprocket to.
 */
function chainOf(f: ModelFig) {
  const g = f.part('chain');
  const get = (n: string) => g.getObjectByName(n) as THREE.InstancedMesh;
  const inner = get('links-inner');
  const rollers = get('links-rollers');
  const outer = get('links-outer');
  const master = get('links-master');
  const clip = get('links-clip');
  // Light plates, so the colours read on them as well as on the bright ones.
  const lit = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.1, roughness: 0.55 });
  for (const m of [inner, outer, master]) m.material = lit;
  const c = new THREE.Color();
  const shift = (): number => ((f.s.bodyAngles().driver ?? 0) * Z1) / (2 * Math.PI);
  const at = (k: number): { mesh: THREE.InstancedMesh; i: number }[] =>
    k % 2 === 0 ? [{ mesh: inner, i: k >> 1 }, { mesh: rollers, i: k >> 1 }] : k < LINKS - 1 ? [{ mesh: outer, i: k >> 1 }] : [{ mesh: master, i: 0 }];
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const tmp = new THREE.Vector3();
  const api = {
    colour(fn: (lambda: number) => RGB): void {
      const s = shift();
      for (let k = 0; k < LINKS; k++) {
        const [r, gg, b] = fn((((k + 0.5 + s) % LOOP.total) + LOOP.total) % LOOP.total);
        c.setRGB(r, gg, b, THREE.SRGBColorSpace);
        for (const { mesh, i } of at(k)) if (mesh !== rollers) mesh.setColorAt(i, c);
      }
      for (const m of [inner, outer, master]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    },
    place(loop: Loop, adjust: (lambda: number, p: [number, number]) => [number, number] = (_l, p) => p): void {
      const s = shift();
      const k0 = loop.total / LINKS;
      for (let k = 0; k < LINKS; k++) {
        const la = (k + s) * k0;
        const a = adjust(((la % loop.total) + loop.total) % loop.total, loop.at(la));
        const lb = (k + 1 + s) * k0;
        const b = adjust(((lb % loop.total) + loop.total) % loop.total, loop.at(lb));
        q.setFromAxisAngle(zAxis, Math.atan2(b[1] - a[1], b[0] - a[0]));
        mtx.compose(tmp.set(a[0], a[1], CHAIN_Z), q, one);
        for (const { mesh, i } of at(k)) mesh.setMatrixAt(i, mtx);
        if (k === LINKS - 1) clip.setMatrixAt(0, mtx);
      }
      for (const m of [inner, rollers, outer, master, clip]) m.instanceMatrix.needsUpdate = true;
    },
  };
  // The colour buffers exist before the first frame, so the materials are built with them.
  api.colour(() => STEEL3);
  return api;
}

/** Which stretch of the loop λ is on and how far into it (links). */
function stretchOf(l: number): { on: 'small' | 'slack' | 'large' | 'tight'; x: number } {
  if (l < LOOP.lA1) return { on: 'small', x: l };
  if (l < LOOP.lA1 + LOOP.lS) return { on: 'slack', x: l - LOOP.lA1 };
  if (l < LOOP.lA1 + LOOP.lS + LOOP.lA2) return { on: 'large', x: l - LOOP.lA1 - LOOP.lS };
  return { on: 'tight', x: l - LOOP.lA1 - LOOP.lS - LOOP.lA2 };
}

/** The tension of the chain at λ (N): F₁ on the tight side, falling tooth by tooth on the small sprocket to F₂. */
function tensionAt(l: number, F1 = RUN.F1, F2 = RUN.F2): number {
  const s = stretchOf(l);
  if (s.on === 'tight') return F1;
  if (s.on === 'slack') return F2;
  if (s.on === 'small') return F2 + (F1 - F2) * toothShare(Z1) ** s.x;
  return F2 + (F1 - F2) * toothShare(Z2) ** (LOOP.lA2 - s.x);
}

// ------------------------------------------------------------------ 1. Form fit

export function meshFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit']);
    const ch = chainOf(f);
    const pull = f.arrow(RED, 3);
    const dir = V(LOOP.up2[0] - LOOP.up1[0], LOOP.up2[1] - LOOP.up1[1], 0).normalize();
    const tail = V(LOOP.up1[0], LOOP.up1[1] + 20, CHAIN_Z + 22).addScaledVector(dir, 30);
    pull.set(tail, tail.clone().addScaledVector(dir, 60));
    f.pin(tail.clone().addScaledVector(dir, 30).add(V(0, 14, 0)), 'F', { color: RED, size: 16 });
    f.leader(V(R1 * Math.cos(LOOP.phase1 + 2.5), R1 * Math.sin(LOOP.phase1 + 2.5), CHAIN_Z + 8), T('ролка в гнездото', 'a roller in its seat'), 0.1, 36, { color: ORANGE, anchor: 'middle' });
    const ov = f.c.overlay;
    card(ov, 258, 150, 136, 144);
    text(ov, 326, 168, T('ремък: триене', 'belt: friction'), { size: 10.5, color: PENCIL });
    text(ov, 326, 186, T('приплъзва ~1 %', 'slips ~1 %'), { size: 13, color: BLUE });
    text(ov, 326, 212, T('верига: форма', 'chain: form fit'), { size: 10.5, color: PENCIL });
    text(ov, 326, 232, `i = ${Z2} / ${Z1}`, { size: 15 });
    text(ov, 326, 250, T('точно, без приплъзване', 'exactly, no slip'), { size: 9.5, color: GREEN });
    text(ov, 326, 280, T(`обхват ${fmt(BETA1_DEG, 0)}°`, `wrap ${fmt(BETA1_DEG, 0)}°`), { size: 10, color: PENCIL });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 3);
      if (tick++ % 2 === 0) ch.colour((l) => (stretchOf(l).on === 'small' ? ORANGE3 : STEEL3));
      f.stage.textContent = T('ролките сядат в гнездата', 'the rollers seat between the teeth');
      frame(f, V(20, 0, CHAIN_Z), V(0.25 + 0.05 * Math.sin(t * 0.3), 0.22, 1), 165, 0.2, -0.12);
    };
  });
}

// ------------------------------------------------------------------ 2. Polygon effect

export function polygonFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit']);
    // The polygon the rollers make on the small sprocket, turning with it.
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < Z1; k++) pts.push(V(R1 * Math.cos((2 * Math.PI * k) / Z1), R1 * Math.sin((2 * Math.PI * k) / Z1), 0));
    const poly = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#d23b2c', depthTest: false }));
    poly.renderOrder = 20;
    poly.position.z = CHAIN_Z + 14;
    f.c.scene.add(poly);
    const ov = f.c.overlay;
    card(ov, 216, 30, 178, 150);
    const pl = inkPlot(ov, { x0: 240, x1: 384, y0: 156, y1: 46, xMax: 3, yMin: 0.89, yMax: 1.01, xTicks: [0, 1, 2, 3], yTicks: [0.9, 1], xLabel: T('зъби', 'teeth'), yLabel: 'v / v₀', size: 9, digits: 2 });
    const curve = (z: number): string => {
      const c: [number, number][] = [];
      for (let i = 0; i <= 150; i++) {
        const u = (3 * i) / 150;
        const phi = ((u % 1) * 2 * Math.PI) / z - Math.PI / z;
        c.push([pl.x(u), pl.y(Math.cos(phi))]);
      }
      return pathOf(c);
    };
    svg('path', { d: curve(7), fill: 'none', stroke: RED, 'stroke-width': 1.3, 'stroke-dasharray': '4 3' }, ov);
    svg('path', { d: curve(Z1), fill: 'none', stroke: GREEN, 'stroke-width': 2.2 }, ov);
    const dot = svg('circle', { r: 4.5, fill: GREEN, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    text(ov, 14, 266, `z = ${Z1}: −${fmt(100 * polygonVariation(Z1), 2)} %`, { size: 14, anchor: 'start', color: GREEN });
    text(ov, 14, 286, T(`z = 7: −${fmt(100 * polygonVariation(7), 1)} % – повече зъби, по-кръгло колело`, `z = 7: −${fmt(100 * polygonVariation(7), 1)} % – more teeth, a rounder sprocket`), { size: 11.5, anchor: 'start', color: RED });
    return (t, dt) => {
      f.turn(dt, 3);
      const a = f.s.bodyAngles().driver ?? 0;
      poly.rotation.z = a + LOOP.phase1;
      const teeth = (((a * Z1) / (2 * Math.PI)) % 3 + 3) % 3;
      const phi = ((teeth % 1) * 2 * Math.PI) / Z1 - Math.PI / Z1;
      dot.setAttribute('cx', pl.x(teeth).toFixed(1));
      dot.setAttribute('cy', pl.y(Math.cos(phi)).toFixed(1));
      f.stage.textContent = T('веригата ляга на многоъгълник', 'the chain lies on a polygon');
      frame(f, V(0, 6, CHAIN_Z), V(0.04 * Math.sin(t * 0.3), 0.06, 1), 115, 0.38, 0.05);
    };
  });
}

// ------------------------------------------------------------------ 3. Choosing the chain

export function ratingFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit', 'motor']);
    const ch = chainOf(f);
    ch.colour(() => mixC(GREEN3, RED3, Math.min(1, D0.Pd / D0.rating.rated)));
    const ov = f.c.overlay;
    card(ov, 200, 30, 194, 160);
    const lg = Math.log10;
    const pl = inkPlot(ov, { x0: 226, x1: 384, y0: 166, y1: 46, xMin: 1, xMax: lg(3000), yMin: lg(0.5), yMax: lg(200), xTicks: [1, 2, 3], yTicks: [0, 1, 2], xLabel: 'lg n₁', yLabel: 'lg P, kW', size: 9 });
    const pitches: [string, number, string][] = [
      ['10A', 15.875, PENCIL],
      ['12A', 19.05, PENCIL],
      [CHAIN.name, CHAIN.p, BLUE],
      ['20A', 31.75, PENCIL],
    ];
    for (const [name, p, col] of pitches) {
      const c: [number, number][] = [];
      let peak = 10;
      for (let i = 0; i <= 80; i++) {
        const n = 10 * 300 ** (i / 80);
        const P = chainRating(p, Z1, n).rated;
        if (P > chainRating(p, Z1, peak).rated) peak = n;
        if (P >= 0.5 && P <= 200) c.push([pl.x(lg(n)), pl.y(lg(P))]);
      }
      svg('path', { d: pathOf(c), fill: 'none', stroke: col, 'stroke-width': col === BLUE ? 2.2 : 1.2 }, ov);
      text(ov, pl.x(lg(peak)) - 4, pl.y(lg(chainRating(p, Z1, peak).rated)) - 4, name, { size: 9, anchor: 'end', color: col });
    }
    line(ov, pl.x(lg(D0.n1)), pl.y(lg(D0.Pd)), pl.x(lg(D0.n1)), pl.y(lg(D0.rating.rated)), { stroke: GREEN, 'stroke-width': 1.6, 'stroke-dasharray': '3 2' });
    const dot = svg('circle', { cx: pl.x(lg(D0.n1)), cy: pl.y(lg(D0.Pd)), r: 4.5, fill: ORANGE, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    text(ov, 12, 48, `P·Ks = ${fmt(D0.Pd, 1)} ≤ ${fmt(D0.rating.rated, 2)} kW`, { size: 13, anchor: 'start' });
    text(ov, 12, 66, `${CHAIN.name} · z₁ = ${Z1} · n₁ = ${fmt(D0.n1, 0)} min⁻¹`, { size: 10.5, anchor: 'start', color: PENCIL });
    text(ov, 12, 82, T('отляво на върха: умора на пластините', 'left of the peak: fatigue of the plates'), { size: 10.5, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      f.turn(dt, 6);
      dot.setAttribute('r', (4.5 + 1.5 * Math.sin(t * 3)).toFixed(1));
      f.stage.textContent = T('коя верига', 'which chain');
      frame(f, MID, V(0.35 + 0.05 * Math.sin(t * 0.3), 0.35, 1), 520, 0.06, -0.48);
    };
  });
}

// ------------------------------------------------------------------ 4. Links, centre distance and sag

export function lengthFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit']);
    const ch = chainOf(f);
    const ov = f.c.overlay;
    card(ov, 8, 214, 240, 80);
    text(ov, 18, 236, T(`X = ${LINKS} звена – четен брой`, `X = ${LINKS} links – an even number`), { size: 14, anchor: 'start' });
    text(ov, 18, 256, `a = ${fmt(D0.a, 0)} mm · a₀ ≈ 30…50·p = ${fmt(30 * CHAIN.p, 0)}…${fmt(50 * CHAIN.p, 0)}`, { size: 11, anchor: 'start', color: PENCIL });
    const sag = text(ov, 18, 280, '', { size: 14, anchor: 'start' });
    text(ov, 240, 280, T('×2', '×2'), { size: 9.5, anchor: 'end', color: PENCIL });
    let shown = -1;
    let loop = LOOP;
    return (t, dt) => {
      f.turn(dt, 4);
      // The sag swings from 0.5 % to 4 % of the span, drawn twice as deep.
      const pct = 0.005 + 0.035 * (0.5 + 0.5 * Math.sin((t + 2) * 0.9));
      const key = Math.round(pct * 2000);
      if (key !== shown) {
        shown = key;
        loop = loopFor(Z1, Z2, D0.a, 2 * pct * LOOP.span);
      }
      ch.place(loop);
      ch.colour((l) => (stretchOf(l).on === 'slack' ? BLUE3 : stretchOf(l).on === 'tight' ? RED3 : STEEL3));
      const ok = pct >= 0.01 && pct <= 0.03;
      sag.textContent = `f = ${fmt(100 * pct, 1)} % ${T('от клона', 'of the span')} ${ok ? '✓' : ''}`;
      sag.setAttribute('fill', ok ? BLUE : RED);
      f.stage.textContent = T('отпуснатият клон виси отдолу', 'the slack side hangs below');
      frame(f, MID, V(0.04 * Math.sin(t * 0.3), 0.05, 1), 470, 0, 0.12);
    };
  });
}

// ------------------------------------------------------------------ 5. Wear

export function wearFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit']);
    const ch = chainOf(f);
    const limit = Math.min(0.03, 2 / Z2);
    const ov = f.c.overlay;
    card(ov, 8, 30, 168, 92);
    const pct = text(ov, 92, 58, '', { size: 20 });
    text(ov, 92, 76, T('удължение', 'elongation'), { size: 11, color: PENCIL });
    text(ov, 92, 98, T(`граница ${fmt(100 * limit, 0)} % (200/z₂)`, `limit ${fmt(100 * limit, 0)} % (200/z₂)`), { size: 11, color: RED });
    text(ov, 92, 114, T('ролките ×3 нагоре', 'the rollers ×3 up'), { size: 9, color: PENCIL });
    text(ov, 14, 270, T(`${LINKS} звена: ${fmt(D0.length, 0)} → +${fmt(D0.wearLimit, 0)} mm`, `${LINKS} links: ${fmt(D0.length, 0)} → +${fmt(D0.wearLimit, 0)} mm`), { size: 12, anchor: 'start' });
    text(ov, 14, 288, T('Мери се по 8 стъпки: 203,2 → 209,3 mm', 'Measured over 8 pitches: 203.2 → 209.3 mm'), { size: 11, anchor: 'start', color: PENCIL });
    const start = LOOP.lA1 + LOOP.lS;
    return (t, dt) => {
      f.turn(dt, 3);
      const e = 0.06 * (0.5 - 0.5 * Math.cos((t + 6) * 0.5));
      // A longer pitch sits on a larger circle: the rollers on the large sprocket ride up its teeth.
      const lift = 1 + (3 * e * CHAIN.p) / (2 * Math.sin(Math.PI / Z2)) / R2;
      ch.place(LOOP, (l, p) => {
        const x = l - start;
        if (x < 0 || x > LOOP.lA2) return p;
        const k = Math.min(1, x / 2, (LOOP.lA2 - x) / 2);
        const s = 1 + (lift - 1) * k;
        return [LOOP.cx + (p[0] - LOOP.cx) * s, LOOP.cy + (p[1] - LOOP.cy) * s];
      });
      const bad = e > limit;
      ch.colour(() => mixC(GREEN3, RED3, Math.min(1, e / limit)));
      pct.textContent = `${fmt(100 * e, 1)} %`;
      pct.setAttribute('fill', bad ? RED : GREEN);
      f.stage.textContent = bad ? T('ролките стигат върховете', 'the rollers reach the tips') : T('ставите се износват', 'the joints wear');
      frame(f, DRUM_C.clone().add(V(70, 0, 0)), V(0.15 + 0.04 * Math.sin(t * 0.3), 0.1, 1), 230, -0.22, 0);
    };
  });
}

// ------------------------------------------------------------------ 6. The teeth share the pull

export function teethFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit']);
    const ch = chainOf(f);
    const q = toothShare(Z1);
    const carry = teethCarrying(Z1);
    const n = Math.round(LOOP.lA1);
    const ov = f.c.overlay;
    card(ov, 250, 30, 144, 150);
    const l = 262;
    const r = 386;
    const top = 60;
    const bottom = 160;
    line(ov, l, bottom, r, bottom, { stroke: INK, 'stroke-width': 1.2 });
    text(ov, l, 48, T('дял на зъба', 'share of a tooth'), { size: 10.5, anchor: 'start' });
    text(ov, r, 174, T('зъб 1, 2, 3…', 'tooth 1, 2, 3…'), { size: 9.5, anchor: 'end', color: PENCIL });
    const bw = (r - l) / n;
    for (let k = 0; k < n; k++) {
      const h = q ** k * (1 - q) * (bottom - top) * 2.6;
      svg('rect', { x: l + k * bw + 0.6, y: bottom - h, width: Math.max(0.5, bw - 1.2), height: h, rx: 1, fill: k < carry ? ORANGE : PENCIL }, ov);
    }
    text(ov, 14, 262, `z = ${Z1}: q = ${fmt(q, 2)} · F₁ = ${fmt(RUN.F1, 0)} N → F₂ = ${fmt(RUN.F2, 0)} N`, { size: 13, anchor: 'start' });
    text(ov, 14, 282, T(`първите ${carry} от ${n} зъба в обхвата носят 90 %`, `the first ${carry} of the ${n} teeth in the wrap carry 90 %`), { size: 12, anchor: 'start', color: ORANGE });
    f.leader(V(LOOP.up1[0] + 60, LOOP.up1[1] + 4, CHAIN_Z), 'F₁', 4, -22, { color: RED });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 2);
      if (tick++ % 2 === 0) ch.colour((la) => mixC(BLUE3, RED3, (tensionAt(la) - RUN.F2) / (RUN.F1 - RUN.F2)));
      f.stage.textContent = T('силата пада зъб по зъб', 'the pull falls tooth by tooth');
      frame(f, V(20, 10, CHAIN_Z), V(0.05 * Math.sin(t * 0.3), 0.08, 1), 130, 0.32, 0.04);
    };
  });
}

// ------------------------------------------------------------------ 7. The sprockets in one plane

export function alignFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['pillows']);
    const mo = chainDrive.mounting!;
    let overlay: MountingOverlay | null = null;
    let shown = '';
    const ov = f.c.overlay;
    card(ov, 6, 222, 388, 72);
    const head = text(ov, 16, 242, '', { size: 13, anchor: 'start' });
    const bx = 16;
    const bw = 368;
    const scale = 1.4;
    svg('rect', { x: bx, y: 254, width: bw, height: 12, fill: '#e6e8ec' }, ov);
    const offBar = svg('rect', { x: bx, y: 254, width: 0, height: 12 }, ov);
    const angBar = svg('rect', { x: bx, y: 254, width: 0, height: 12 }, ov);
    const lim = bx + bw / scale;
    line(ov, lim, 250, lim, 270, { stroke: RED, 'stroke-width': 1.8, 'stroke-dasharray': '4 3' });
    text(ov, lim, 284, '100 %', { size: 11, color: RED });
    text(ov, bx, 284, `Δ / ${fmt(OFFSET_ALLOWED, 0)} mm + α / ${fmt(ANGLE_ALLOWED, 2)}°`, { size: 10, anchor: 'start', color: PENCIL });
    return (t, dt) => {
      const u = ((t + 6) % 8) / 8;
      const off = Math.round(20 * 0.75 * Math.min(1, u / 0.4)) / 20;
      const ang = Math.round(100 * 0.1 * Math.min(1, Math.max(0, (u - 0.45) / 0.35))) / 100;
      const key = `${off}/${ang}`;
      if (key !== shown) {
        shown = key;
        const res = mo.evaluate(valuesOf(mo.params, { offset: off, angular: ang }), D0.n1);
        for (const [id, pose] of Object.entries(res.poses)) f.s.setBodyPose(id, pose);
        if (overlay) {
          f.c.scene.remove(overlay.object);
          overlay.dispose();
        }
        overlay = res.createOverlay();
        f.c.scene.add(overlay.object);
      }
      f.turn(dt, 4);
      overlay?.update(f.s.bodyAngles().driver ?? 0);
      const m = mountedOf(D0, off, ang, 2, 1, 1);
      const bad = m.use > 1;
      const wOff = (off / OFFSET_ALLOWED / scale) * bw;
      offBar.setAttribute('width', wOff.toFixed(1));
      offBar.setAttribute('fill', bad ? RED : GREEN);
      angBar.setAttribute('x', (bx + wOff).toFixed(1));
      angBar.setAttribute('width', ((ang / ANGLE_ALLOWED / scale) * bw).toFixed(1));
      angBar.setAttribute('fill', bad ? '#ff8a6a' : '#7fd8a6');
      head.textContent = T(`Δ = ${fmt(off, 2)} mm + α = ${fmt(ang, 2)}° → ${fmt(100 * m.use, 0)} % от допустимото`, `Δ = ${fmt(off, 2)} mm + α = ${fmt(ang, 2)}° → ${fmt(100 * m.use, 0)} % of the allowed`);
      head.setAttribute('fill', bad ? RED : INK);
      f.stage.textContent = bad ? T('заедно – вече твърде много', 'together – now too much') : T('колелата отгоре', 'the sprockets from above');
      frame(f, V(LOOP.cx / 2, LOOP.cy / 2, CHAIN_Z - 30), V(0.02, 1, 0.16 + 0.03 * Math.sin(t * 0.3)), 390, 0, 0.12);
    };
  });
}

// ------------------------------------------------------------------ 9. The two lives of a chain

export function livesFig(host: HTMLElement): IllustrationHandle {
  return modelFigure(host, drive, (f) => {
    f.keep(DRIVE, ['gearUnit', 'motor']);
    const ch = chainOf(f);
    const ov = f.c.overlay;
    card(ov, 206, 30, 188, 150);
    const lg = (H: number): number => Math.log10(Math.min(1e6, Math.max(100, H)));
    const pl = inkPlot(ov, { x0: 232, x1: 384, y0: 156, y1: 46, xMin: 2, xMax: 14, yMin: 2, yMax: 6, xTicks: [2, 6, 10, 14], yTicks: [2, 4, 6], xLabel: 'P, kW', yLabel: 'lg h', size: 9 });
    const curve = (life: (p: number) => number): string => {
      const c: [number, number][] = [];
      for (let i = 0; i <= 80; i++) {
        const p = 2 + (12 * i) / 80;
        c.push([pl.x(p), pl.y(lg(life(p)))]);
      }
      return pathOf(c);
    };
    svg('path', { d: curve((p) => fatigueOf(D0, p, 1).chain.plateHours), fill: 'none', stroke: RED, 'stroke-width': 2 }, ov);
    text(ov, pl.x(9.5), pl.y(lg(fatigueOf(D0, 9.5, 1).chain.plateHours)) + 12, T('пластини', 'plates'), { size: 9, anchor: 'start', color: RED });
    const colors = [ORANGE, '#b08600', PENCIL];
    const names = [T('капково', 'drip'), T('с четка', 'by brush'), T('сухо', 'dry')];
    LUBES.forEach((lub, i) => {
      svg('path', { d: curve((p) => fatigueOf(D0, p, lub.id).chain.wearHours), fill: 'none', stroke: colors[i], 'stroke-width': i ? 1.2 : 2, 'stroke-dasharray': i ? '5 4' : '' }, ov);
      text(ov, pl.x(2.3), pl.y(lg(fatigueOf(D0, 2.3, lub.id).chain.wearHours)) - 4, names[i], { size: 9, anchor: 'start', color: colors[i] });
    });
    line(ov, pl.x(2), pl.y(lg(CHAIN_REQUIRED)), pl.x(14), pl.y(lg(CHAIN_REQUIRED)), { stroke: RED, 'stroke-width': 1.1, 'stroke-dasharray': '5 4' });
    const dot = svg('circle', { r: 4.5, stroke: '#fff', 'stroke-width': 1.5 }, ov);
    const head = text(ov, 12, 48, '', { size: 12, anchor: 'start' });
    text(ov, 12, 66, T(`нужни ${fmt(CHAIN_REQUIRED, 0)} h`, `${fmt(CHAIN_REQUIRED, 0)} h needed`), { size: 11, anchor: 'start', color: RED });
    let tick = 0;
    return (t, dt) => {
      f.turn(dt, 6);
      const u = 0.5 - 0.5 * Math.cos(((t + 2) / 6) * Math.PI);
      const p = 3 + 9 * u;
      const life = fatigueOf(D0, p, 1).chain;
      const bad = life.hours < CHAIN_REQUIRED;
      if (tick++ % 4 === 0) ch.colour(() => mixC(GREEN3, RED3, Math.min(1, Math.max(0, (lg(CHAIN_REQUIRED * 3) - lg(life.hours)) / 1.2))));
      dot.setAttribute('cx', pl.x(p).toFixed(1));
      dot.setAttribute('cy', pl.y(lg(life.hours)).toFixed(1));
      dot.setAttribute('fill', bad ? RED : GREEN);
      head.textContent = life.wears
        ? T(`${fmt(p, 1)} kW: износва се за ${fmt(life.hours, 0)} h`, `${fmt(p, 1)} kW: it wears out in ${fmt(life.hours, 0)} h`)
        : T(`${fmt(p, 1)} kW: пластините се уморяват за ${fmt(life.hours, 0)} h`, `${fmt(p, 1)} kW: the plates tire in ${fmt(life.hours, 0)} h`);
      head.setAttribute('fill', bad ? RED : INK);
      f.stage.textContent = T('двата живота на веригата', 'the two lives of a chain');
      frame(f, MID, V(0.35 + 0.05 * Math.sin(t * 0.3), 0.35, 1), 520, 0.06, -0.48);
    };
  });
}
