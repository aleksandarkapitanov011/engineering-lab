/**
 * Close-up of the arcs of contact. A belt is elastic: on the motor pulley it comes in tight (F₁) and leaves slack
 * (F₂), so it shortens on the way round and creeps back over the rim. It does not do that over the whole arc: over
 * the first part – the idle arc – it sits still on the pulley and its tension stays; only over the last part, the
 * active arc φ, does it creep and its tension fall as e^(−μ′φ) (Euler–Eytelwein). On the fan pulley the same
 * happens the other way round: the belt comes in slack, stays slack over the idle arc and is stretched back up to F₁
 * over the active arc before it leaves. The more power, the longer the active arc; when it fills the arc of the
 * small pulley, the belt slips.
 *
 * The overlay draws the tension of the belt as a band round the loop (its height shows the force), the two arcs on
 * each pulley, and a marked piece of belt that runs round with the motor – its tension is the live number.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { MU_EFF, BELT_Z, FAN, PULLEY_W, R1, R2, SLIP, type Drive } from './params';
import { STRANDS, beltState, type BeltState } from './loads';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = 180 / Math.PI;

export const COLORS = { low: '#3f8cff', high: '#ff5a3c', idle: '#9aa6b2', active: '#ffb020', marked: '#ff3b5c' };
/** z of the overlay: in front of the pulleys. */
const ZC = BELT_Z + PULLEY_W / 2 + 3;
/** The tension band: its base outside the belt and the height of F₁, mm. */
const BAND = { base: 14, height: 46 };

/** A point of the belt's datum line round the loop, with its outward normal, its running length and its tension. */
export interface LoopPoint {
  p: [number, number];
  n: [number, number];
  s: number;
  T: number;
  /** 'idle' / 'active' on a pulley, 'tight' / 'slack' on a strand. */
  zone: 'idle' | 'active' | 'tight' | 'slack';
  /** Where the point is: on the motor pulley, on the fan pulley or on a strand. */
  on: 'motor' | 'fan' | 'strand';
}

/**
 * The tension round the loop in the running direction: round the motor pulley (idle, then active), up the slack
 * strand, round the fan pulley (idle, then active), back along the tight strand.
 */
export function tensionLoop(s: BeltState, step = 3): LoopPoint[] {
  const { tight, slack } = STRANDS;
  const out: LoopPoint[] = [];
  let len = 0;
  let last: [number, number] | null = null;
  const push = (p: [number, number], n: [number, number], T: number, zone: LoopPoint['zone']): void => {
    if (last) len += Math.hypot(p[0] - last[0], p[1] - last[1]);
    const on = zone === 'tight' || zone === 'slack' ? 'strand' : Math.hypot(p[0], p[1]) < R1 + 1 ? 'motor' : 'fan';
    out.push({ p, n, s: len, T, zone, on });
    last = p;
  };
  const aIn1 = Math.atan2(tight.n[1], tight.n[0]);
  let aOut1 = Math.atan2(slack.n[1], slack.n[0]);
  while (aOut1 < aIn1) aOut1 += 2 * Math.PI;
  const aIn2 = Math.atan2(slack.n[1], slack.n[0]);
  let aOut2 = Math.atan2(tight.n[1], tight.n[0]);
  while (aOut2 < aIn2) aOut2 += 2 * Math.PI;
  const phi = Math.min(s.active, aOut1 - aIn1);
  const ln = (F: number): number => Math.max(F - s.Fc, 1e-9);
  const arc = (cx: number, cy: number, r: number, a0: number, a1: number, T: (a: number) => number, zone: (a: number) => LoopPoint['zone']): void => {
    const k = Math.max(2, Math.ceil(((a1 - a0) * r) / step));
    for (let j = 0; j <= k; j++) {
      const a = a0 + ((a1 - a0) * j) / k;
      const n: [number, number] = [Math.cos(a), Math.sin(a)];
      push([cx + r * n[0], cy + r * n[1]], n, T(a), zone(a));
    }
  };
  const straight = (a: [number, number], b: [number, number], n: [number, number], T: number, zone: LoopPoint['zone']): void => {
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (step * 4)));
    for (let j = 1; j < k; j++) push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k], n, T, zone);
  };
  // The motor pulley drives: the tension stays F₁ over the idle arc and falls to F₂ over the active arc at the exit.
  const s1 = aOut1 - phi;
  arc(0, 0, R1, aIn1, aOut1, (a) => (a <= s1 ? s.F1 : s.Fc + ln(s.F1) * Math.exp(-MU_EFF * (a - s1))), (a) => (a <= s1 ? 'idle' : 'active'));
  straight(slack.atMotor, slack.atFan, slack.n, s.F2, 'slack');
  // The fan pulley is driven: F₂ over the idle arc, up to F₁ over the active arc at the exit.
  const phi2 = Math.min(s.active, aOut2 - aIn2);
  const s2 = aOut2 - phi2;
  arc(FAN.x, FAN.y, R2, aIn2, aOut2, (a) => (a <= s2 ? s.F2 : s.Fc + ln(s.F2) * Math.exp(MU_EFF * (a - s2))), (a) => (a <= s2 ? 'idle' : 'active'));
  straight(tight.atFan, tight.atMotor, tight.n, s.F1, 'tight');
  const first = out[0];
  len += Math.hypot(first.p[0] - last![0], first.p[1] - last![1]);
  out.push({ ...first, s: len });
  return out;
}

/** The point of the loop at the running length s (wrapped round the loop). */
export function pointAt(loop: LoopPoint[], s: number): LoopPoint {
  const total = loop[loop.length - 1].s;
  const t = ((s % total) + total) % total;
  let lo = 0;
  let hi = loop.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (loop[mid].s <= t) lo = mid;
    else hi = mid;
  }
  const a = loop[lo];
  const b = loop[hi];
  const u = (t - a.s) / Math.max(b.s - a.s, 1e-9);
  return { p: [a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u], n: a.n, s: t, T: a.T + (b.T - a.T) * u, zone: a.zone, on: a.on };
}

function overlay(s: BeltState): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const loop = tensionLoop(s);
  const low = new THREE.Color(COLORS.low);
  const high = new THREE.Color(COLORS.high);
  const top = Math.max(s.F1, 1e-9);
  const add = (o: THREE.Object3D, order: number): void => {
    o.renderOrder = order;
    root.add(o);
  };
  // The tension band: from a base line outside the belt out to a height that follows the force.
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (const q of loop) {
    const h = BAND.base + (BAND.height * Math.max(0, q.T)) / top;
    c.copy(low).lerp(high, Math.min(1, Math.max(0, (q.T - s.F2) / Math.max(s.F1 - s.F2, 1e-9))));
    pos.push(q.p[0] + BAND.base * q.n[0], q.p[1] + BAND.base * q.n[1], ZC, q.p[0] + h * q.n[0], q.p[1] + h * q.n[1], ZC);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  const idx: number[] = [];
  for (let i = 0; i < loop.length - 1; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bandGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  bandGeo.setIndex(idx);
  const bandMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthTest: false });
  disposables.push(bandGeo, bandMat);
  add(new THREE.Mesh(bandGeo, bandMat), 40);
  // The two arcs on each pulley, as thick bands just outside the rim.
  const arcs = (zone: 'idle' | 'active', color: string): void => {
    const runs: THREE.Vector3[][] = [];
    let run: THREE.Vector3[] = [];
    for (const q of loop) {
      if (q.zone === zone) run.push(new THREE.Vector3(q.p[0] + 6 * q.n[0], q.p[1] + 6 * q.n[1], ZC));
      else if (run.length) {
        runs.push(run);
        run = [];
      }
    }
    if (run.length) runs.push(run);
    const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    disposables.push(mat);
    for (const r of runs) {
      if (r.length < 2) continue;
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r), Math.max(8, r.length), 2.6, 8, false);
      disposables.push(geo);
      add(new THREE.Mesh(geo, mat), 41);
    }
  };
  arcs('idle', COLORS.idle);
  arcs('active', COLORS.active);
  // The marked piece of belt.
  const dotGeo = new THREE.SphereGeometry(6, 18, 12);
  const dotMat = new THREE.MeshBasicMaterial({ color: COLORS.marked, depthTest: false, transparent: true });
  disposables.push(dotGeo, dotMat);
  const dot = new THREE.Mesh(dotGeo, dotMat);
  add(dot, 43);
  return {
    object: root,
    update(angle) {
      // The belt runs with the rim of the motor pulley: a turn of the motor moves it by π·d₁.
      const q = pointAt(loop, angle * R1);
      dot.position.set(q.p[0], q.p[1], ZC);
      return { contacts: Math.round(q.T) };
    },
    dispose() {
      disposables.forEach((x) => x.dispose());
      root.removeFromParent();
    },
  };
}

export function createCloseUp(d: Drive): CloseUpDef {
  const s = beltState(d, d.cfg.power, 1);
  const beta2 = 2 * Math.PI - d.beta1;
  const loopLength = tensionLoop(s).at(-1)!.s;
  return {
    title: L('Дъгата на обхващане', 'The arc of contact'),
    button: L('Дъга', 'Arc'),
    intro: L(
      `Ремъкът е еластичен: на шайбата на двигателя влиза опънат (F₁) и излиза отпуснат (F₂), затова по пътя се скъсява и пълзи назад по венеца. Не по цялата дъга: в началото – в покойната дъга – стои неподвижно върху шайбата и опъването му не се мени; само в последната част, работната дъга φ, пълзи и опъването пада като e^(−μ′φ). На шайбата на вентилатора е обратното – влиза отпуснат и се разтяга до F₁ точно преди да излезе. Лентата около ремъка показва колко е опънат всеки негов участък, а червената точка е едно парче ремък, което обикаля с двигателя. При ${nb(d.cfg.power, 1)} kW работната дъга е ${nb(s.active * deg, 0)}° от ${nb(d.beta1 * deg, 0)}° на малката шайба. Когато я запълни, ремъкът приплъзва.`,
      `A belt is elastic: on the motor pulley it comes in tight (F₁) and leaves slack (F₂), so it shortens on the way round and creeps back over the rim. Not over the whole arc: at first – over the idle arc – it sits still on the pulley and its tension stays; only over the last part, the active arc φ, does it creep, and its tension falls as e^(−μ′φ). On the fan pulley it is the other way round – it comes in slack and is stretched up to F₁ just before it leaves. The band round the belt shows how tight each piece of it is, and the red dot is one piece of belt running round with the motor. At ${d.cfg.power.toFixed(1)} kW the active arc is ${(s.active * deg).toFixed(0)}° of the ${(d.beta1 * deg).toFixed(0)}° of the small pulley. When it fills it, the belt slips.`,
    ),
    countLabel: L('Опъване на отбелязаното парче ремък, N', 'Tension of the marked piece of belt, N'),
    camera: { target: [FAN.x / 2, FAN.y / 2, BELT_Z], dir: [0, 0.05, 1], radius: 300 },
    focusParts: ['pulley1', 'pulley2', 'belts', 'bush1', 'bush2'],
    legend: [
      { color: COLORS.high, label: L('Опънат участък (F₁)', 'Tight piece (F₁)') },
      { color: COLORS.low, label: L('Отпуснат участък (F₂)', 'Slack piece (F₂)') },
      { color: COLORS.idle, label: L('Покойна дъга – без пълзене', 'Idle arc – no creep') },
      { color: COLORS.active, label: L('Работна дъга – ремъкът пълзи', 'Active arc – the belt creeps') },
      { color: COLORS.marked, label: L('Отбелязаното парче', 'The marked piece'), dot: true },
    ],
    createOverlay: () => overlay(s),
    facts(inputRpm) {
      const v = (Math.PI * d.cfg.d1 * inputRpm) / 60000;
      return [
        { label: L('Клонове F₁ / F₂ (на ремък)', 'Strands F₁ / F₂ (per belt)'), value: `${nb(s.F1, 0)} / ${nb(s.F2, 0)} N` },
        { label: L('Центробежна сила F_c', 'Centrifugal force F_c'), value: `${nb(s.Fc, 1)} N` },
        { label: L('Работна дъга φ = ln((F₁ − F_c)/(F₂ − F_c)) / μ′', 'Active arc φ = ln((F₁ − F_c)/(F₂ − F_c)) / μ′'), value: `${nb(s.active * deg, 0)}°` },
        { label: L('Дъга на обхващане β₁ / β₂', 'Arc of contact β₁ / β₂'), value: `${nb(d.beta1 * deg, 0)}° / ${nb(beta2 * deg, 0)}°` },
        { label: L('Покойна дъга на малката шайба', 'Idle arc on the small pulley'), value: `${nb(Math.max(0, d.beta1 - s.active) * deg, 0)}° (${nb((100 * Math.max(0, d.beta1 - s.active)) / d.beta1, 0)} %)` },
        { label: L('Пълзене – загуба на обороти', 'Creep – speed lost'), value: `≈ ${nb(100 * SLIP, 0)} %` },
        { label: L(`Огъвания на ремък при ${nb(inputRpm, 0)} min⁻¹`, `Bends of a belt at ${inputRpm.toFixed(0)} min⁻¹`), value: `${nb((2 * v * 1000) / loopLength, 1)} /s` },
      ];
    },
  };
}
