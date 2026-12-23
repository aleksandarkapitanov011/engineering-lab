/**
 * Close-up of the mesh. The chain does not grip by friction like a belt: its rollers sit in the seats of the teeth.
 * On the small sprocket the tight side comes in with F₁, and every seated roller hands part of the pull to its tooth –
 * the first one the most: of what reaches a roller, the share q = sin α / sin(α + 360°/z) goes on to the next one, so
 * the tension falls tooth by tooth to F₂ (and on the large sprocket rises the same way before the chain leaves). Most
 * of the pull is carried by the first three or four teeth; when the chain has worn longer, its rollers ride higher
 * up the teeth and that first tooth takes still more.
 *
 * The overlay draws the tension of the chain as a band round the loop (its height shows the force), and a marked link
 * that runs round with the sprocket – its tension is the live number. The chain moves a pitch for every tooth that
 * passes, which is also when its speed dips by the polygon effect.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { chainState, toothShare, type ChainState } from './loads';
import { CHAIN, CHAIN_Z, DRUM, LOOP, TOOTH_W, Z1, Z2, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const deg = 180 / Math.PI;

export const COLORS = { low: '#3f8cff', high: '#ff5a3c', marked: '#ff3b5c', teeth: '#ffb020' };
/** z of the overlay: in front of the chain. */
const ZC = CHAIN_Z + TOOTH_W / 2 + 10;
/** The tension band: its base outside the chain and the height of F₁, mm. */
const BAND = { base: 22, height: 60 };

/** Where along the loop λ (links) is: on the small sprocket, the slack side, the large sprocket or the tight side. */
export type Stretch = 'small' | 'slack' | 'large' | 'tight';

export function stretchAt(l0: number): { on: Stretch; local: number } {
  const l = ((l0 % LOOP.total) + LOOP.total) % LOOP.total;
  if (l < LOOP.lA1) return { on: 'small', local: l };
  if (l < LOOP.lA1 + LOOP.lS) return { on: 'slack', local: l - LOOP.lA1 };
  if (l < LOOP.lA1 + LOOP.lS + LOOP.lA2) return { on: 'large', local: l - LOOP.lA1 - LOOP.lS };
  return { on: 'tight', local: l - LOOP.lA1 - LOOP.lS - LOOP.lA2 };
}

/**
 * Tension of the chain λ links along the loop: F₁ on the tight side, falling roller by roller round the small
 * sprocket to F₂, F₂ along the slack side, and rising roller by roller round the large one back to F₁.
 */
export function tensionAt(s: ChainState, l: number): number {
  const { on, local } = stretchAt(l);
  const dF = s.F1 - s.F2;
  if (on === 'tight') return s.F1;
  if (on === 'slack') return s.F2;
  if (on === 'small') return s.F2 + dF * toothShare(Z1) ** (Math.floor(local) + 1);
  return s.F2 + dF * toothShare(Z2) ** (Math.floor(LOOP.lA2 - local) + 1);
}

/** Outward normal of the loop at λ: from the sprocket centre on the arcs, away from the inside on the runs. */
function normalAt(l: number): [number, number] {
  const { on } = stretchAt(l);
  const p = LOOP.at(l);
  const c: [number, number] = on === 'small' ? [0, 0] : on === 'large' ? [DRUM.x, DRUM.y] : [DRUM.x / 2, DRUM.y / 2];
  if (on === 'small' || on === 'large') {
    const n = Math.hypot(p[0] - c[0], p[1] - c[1]);
    return [(p[0] - c[0]) / n, (p[1] - c[1]) / n];
  }
  // A run: the normal of its direction, on the side away from the line of centres.
  const q = LOOP.at(l + 0.05);
  const t = [q[0] - p[0], q[1] - p[1]];
  const len = Math.hypot(t[0], t[1]);
  let n: [number, number] = [-t[1] / len, t[0] / len];
  if (n[0] * (p[0] - c[0]) + n[1] * (p[1] - c[1]) < 0) n = [-n[0], -n[1]];
  return n;
}

function overlay(s: ChainState): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const low = new THREE.Color(COLORS.low);
  const high = new THREE.Color(COLORS.high);
  const add = (o: THREE.Object3D, order: number): void => {
    o.renderOrder = order;
    root.add(o);
  };
  // The tension band round the loop.
  const N = Math.ceil(LOOP.total * 8);
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const l = (i / N) * LOOP.total;
    const p = LOOP.at(l);
    const n = normalAt(l);
    const T = tensionAt(s, Math.min(l, LOOP.total - 1e-6));
    const h = BAND.base + (BAND.height * Math.max(0, T)) / Math.max(s.F1, 1e-9);
    c.copy(low).lerp(high, Math.min(1, Math.max(0, (T - s.F2) / Math.max(s.F1 - s.F2, 1e-9))));
    pos.push(p[0] + BAND.base * n[0], p[1] + BAND.base * n[1], ZC, p[0] + h * n[0], p[1] + h * n[1], ZC);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  const idx: number[] = [];
  for (let i = 0; i < N; i++) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bandGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  bandGeo.setIndex(idx);
  const bandMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthTest: false });
  disposables.push(bandGeo, bandMat);
  add(new THREE.Mesh(bandGeo, bandMat), 40);
  // The marked link: a ring round its middle that runs round with the chain.
  const dotGeo = new THREE.TorusGeometry(9, 2.4, 10, 28);
  const dotMat = new THREE.MeshBasicMaterial({ color: COLORS.marked, depthTest: false, transparent: true });
  disposables.push(dotGeo, dotMat);
  const dot = new THREE.Mesh(dotGeo, dotMat);
  add(dot, 43);
  return {
    object: root,
    update(angle) {
      // The chain moves one pitch for every tooth of the small sprocket: link 0 spans λ = shift … shift + 1.
      const l = (angle * Z1) / (2 * Math.PI) + 0.5;
      const p = LOOP.at(l);
      dot.position.set(p[0], p[1], ZC);
      return { contacts: Math.round(tensionAt(s, l)) };
    },
    dispose() {
      disposables.forEach((x) => x.dispose());
      root.removeFromParent();
    },
  };
}

/** How many teeth of a sprocket of z teeth carry `share` of the pull between them. */
export const teethCarrying = (z: number, share = 0.9): number => Math.ceil(Math.log(1 - share) / Math.log(toothShare(z)));

export function createCloseUp(d: Drive): CloseUpDef {
  const s = chainState(d, d.cfg.power);
  const q1 = toothShare(Z1);
  return {
    title: L('Зацепването на веригата', 'The mesh of the chain'),
    button: L('Зацепване', 'Mesh'),
    intro: L(
      `Веригата не държи с триене като ремъка – ролките ѝ сядат в гнездата между зъбите. На малкото колело опънатият клон влиза с F₁ и всяка седнала ролка предава част от силата на своя зъб, първата – най-много: от това, което стига до една ролка, към следващата продължава делът q = ${nb(q1, 2)}. Така опъването пада зъб по зъб до F₂, а на голямото колело расте по същия начин, преди веригата да излезе. Лентата около веригата показва колко е опънато всяко звено, а червеният пръстен е едно звено, което обикаля с колелото. ${nb(100 * (1 - q1 ** teethCarrying(Z1)), 0)} % от силата носят първите ${teethCarrying(Z1)} зъба от ${Math.round((d.beta1 * deg * Z1) / 360)} в обхвата.`,
      `A chain does not grip by friction like a belt – its rollers sit in the seats between the teeth. On the small sprocket the tight side comes in with F₁, and every seated roller hands part of the pull to its tooth, the first one the most: of what reaches a roller, the share q = ${q1.toFixed(2)} goes on to the next. So the tension falls tooth by tooth to F₂, and on the large sprocket it rises the same way before the chain leaves. The band round the chain shows how tight each link is, and the red ring is one link running round with the sprocket. ${(100 * (1 - q1 ** teethCarrying(Z1))).toFixed(0)} % of the pull is carried by the first ${teethCarrying(Z1)} teeth of the ${Math.round((d.beta1 * deg * Z1) / 360)} in the wrap.`,
    ),
    countLabel: L('Опъване на отбелязаното звено, N', 'Tension of the marked link, N'),
    camera: { target: [40, 20, CHAIN_Z], dir: [0, 0.05, 1], radius: 170 },
    focusParts: ['sprocket1', 'sprocket2', 'chain', 'washer1', 'washer2'],
    legend: [
      { color: COLORS.high, label: L('Опънато звено (F₁)', 'Tight link (F₁)') },
      { color: COLORS.low, label: L('Отпуснато звено (F₂)', 'Slack link (F₂)') },
      { color: COLORS.marked, label: L('Отбелязаното звено', 'The marked link'), dot: true },
    ],
    createOverlay: () => overlay(s),
    facts(inputRpm) {
      const v = (Z1 * CHAIN.p * inputRpm) / 60000;
      return [
        { label: L('Клонове F₁ / F₂', 'Sides F₁ / F₂'), value: `${nb(s.F1, 0)} / ${nb(s.F2, 0)} N` },
        { label: L('Дял към следващата ролка q = sin α / sin(α + 360°/z)', 'Share to the next roller q = sin α / sin(α + 360°/z)'), value: `${nb(q1, 2)} (z₁) / ${nb(toothShare(Z2), 2)} (z₂)` },
        { label: L('Първият зъб на малкото колело носи', 'The first tooth of the small sprocket carries'), value: `${nb((1 - q1) * (s.F1 - s.F2), 0)} N (${nb(100 * (1 - q1), 0)} %)` },
        { label: L('Зъби, които носят 90 % от силата', 'Teeth that carry 90 % of the pull'), value: `${teethCarrying(Z1)} / ${teethCarrying(Z2)}` },
        { label: L('Полигонен ефект Δv/v = 1 − cos(180°/z₁)', 'Polygon effect Δv/v = 1 − cos(180°/z₁)'), value: `${nb(100 * d.polygon, 2)} %, ↕ ${nb(d.rise, 2)} mm` },
        { label: L(`Удари на ролки в зъбите при ${nb(inputRpm, 0)} min⁻¹`, `Roller impacts on the teeth at ${inputRpm.toFixed(0)} min⁻¹`), value: `${nb((inputRpm * Z1) / 60, 1)} /s` },
        { label: L('Скорост на веригата', 'Chain speed'), value: `${nb(v, 2)} m/s` },
        { label: L('Обхват β₁ / β₂', 'Arc of contact β₁ / β₂'), value: `${nb(d.beta1 * deg, 0)}° / ${nb(d.beta2 * deg, 0)}°` },
      ];
    },
  };
}
