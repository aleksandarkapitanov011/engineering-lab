/**
 * Forces in the roller chain drive. The small sprocket turns counter-clockwise (seen from the front) and pulls the
 * chain in along the upper side: that one is tight (F₁ = F + F₂), the lower one only hangs (F₂, from its own weight).
 * Unlike a belt, the chain needs no pretension, so the pull on the shafts is hardly more than the pull F itself. On
 * the drum shaft the large sprocket hangs out in front of the front bearing, and the conveyor belt pulls the drum the
 * other way – far harder than the chain: the front bearing gets the two partly cancelling, the rear one the belt.
 * The arrows are drawn just in front of the sprockets.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { BEARING, DRUM_BODY, GEAR_LEVER, L10H_REQUIRED, SIDES, chainState, type V2 } from './loads';
import { CHAIN, CHAIN_Z, DRUM, PILLOW_Z, SAG_RATIO, TOOTH_W, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { tight: '#ff5a3c', slack: '#3fb6ff', shaft: '#b48cff', bearing: '#ffb020', belt: '#3ddc84' };
/** z of the arrows: just in front of the sprockets. */
const ZA = CHAIN_Z + TOOTH_W / 2 + 16;
/** How far outside the chain the side arrows run, mm. */
const OUT = 30;

const v3 = (p: V2, z: number): Vec3 => [p[0], p[1], z];
const neg = (p: V2): V2 => [-p[0], -p[1]];
const unit = (p: V2): V2 => {
  const l = Math.hypot(p[0], p[1]);
  return [p[0] / l, p[1] / l];
};

export function createForces(d: Drive): ForcesDef {
  const { tight, slack } = SIDES;
  const mid: Vec3 = [DRUM.x / 2, DRUM.y / 2, CHAIN_Z];
  return {
    title: L('Сили във верижната предавка', 'Forces in the chain drive'),
    intro: L(
      'Малкото колело се върти обратно на часовника и прибира веригата по горния клон – той е опънатият, F₁ = F + F₂. Долният само виси: дърпа с F₂ от собственото си тегло, затова веригата не се опъва предварително и валовете носят малко повече от самата сила F. На вала на барабана голямото колело виси пред предния лагер, а лентата на транспортьора дърпа барабана на другата страна – много по-силно от веригата. Задай мощността и провисването.',
      'The small sprocket turns counter-clockwise and pulls the chain in along the upper side – that one is tight, F₁ = F + F₂. The lower one only hangs: it pulls with F₂ from its own weight, so a chain is not pretensioned and the shafts carry little more than the pull F itself. On the drum shaft the large sprocket hangs in front of the front bearing, and the conveyor belt pulls the drum the other way – much harder than the chain. Set the power and the sag.',
    ),
    legend: [
      { color: COLORS.tight, label: L('Опънат клон F₁', 'Tight side F₁') },
      { color: COLORS.slack, label: L('Отпуснат клон F₂', 'Slack side F₂') },
      { color: COLORS.shaft, label: L('Сила върху вала', 'Load on the shaft') },
      { color: COLORS.belt, label: L('Лентата и теглото на барабана', 'The belt and the weight of the drum') },
      { color: COLORS.bearing, label: L('Реакции на лагерите', 'Reactions of the bearings') },
    ],
    groups: [
      { id: 'sides', label: L('Клоновете', 'The sides'), focus: ['sprocket1', 'sprocket2', 'chain', 'washer1', 'washer2'], view: { target: mid, dir: [0, 0.05, 1], radius: 470 } },
      { id: 'shafts', label: L('Валовете', 'The shafts'), focus: ['outShaft', 'sprocket1', 'drumShaft', 'sprocket2', 'gearUnit'], view: { target: mid, dir: [0.25, 0.3, 1], radius: 480 } },
      {
        id: 'bearings',
        label: L('Лагерите на барабана', 'The drum bearings'),
        focus: ['drumShaft', 'rings', 'pillows', 'sprocket2', 'drum'],
        view: { target: [DRUM.x, DRUM.y, -320], dir: [1, 0.4, 0.45], radius: 650 },
      },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'power', label: L('Мощност на двигателя P', 'Motor power P'), kind: 'range', min: 0, max: 15, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      {
        id: 'sag',
        label: L('Провисване на долния клон', 'Sag of the lower side'),
        kind: 'range',
        min: 0.2,
        max: 6,
        step: 0.1,
        default: 100 * SAG_RATIO,
        format: (v) => `${nb(v, 1)} %`,
        hint: L('2 % от клона – около 15 mm', '2 % of the span – about 15 mm'),
      },
    ],
    evaluate(v) {
      const sag = Math.max(0.002, (v.sag ?? 100 * SAG_RATIO) / 100);
      const s = chainState(d, v.power, sag);
      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, note?: LText, required = 1): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(stress, 1e-9),
        required,
        ...(note ? { note } : {}),
      });
      const worst = Math.min(s.lifeFront, s.lifeRear);
      const checks: StrengthCheck[] = [
        check(
          L('Веригата срещу скъсване', 'The chain against breaking'),
          'S = F_u / F₁',
          s.F1,
          CHAIN.Fu,
          'N',
          L(`F_u = ${nb(CHAIN.Fu / 1000, 1)} kN по ISO 606; изисква се S ≥ 7`, `F_u = ${(CHAIN.Fu / 1000).toFixed(1)} kN to ISO 606; S ≥ 7 is required`),
          7,
        ),
        check(
          L('Изходящият вал на редуктора', 'The output shaft of the gear unit'),
          'F_r ≤ F_r,max(x)',
          s.shaftLoad,
          s.gearFrAllowed,
          'N',
          L(`На ${nb(GEAR_LEVER, 1)} mm от челото`, `At ${GEAR_LEVER.toFixed(1)} mm from the face`),
        ),
        check(
          L(`Лагерите ${BEARING.name} на барабана: живот`, `The drum bearings ${BEARING.name}: life`),
          'L10h = (C / P)³·10⁶ / (60·n₂)',
          L10H_REQUIRED,
          worst,
          'h',
          L(`C = ${nb(BEARING.C / 1000, 1)} kN, P = ${nb(Math.max(s.front, s.rear), 0)} N`, `C = ${(BEARING.C / 1000).toFixed(1)} kN, P = ${Math.max(s.front, s.rear).toFixed(0)} N`),
        ),
      ];
      const warnings: LabWarning[] = [];
      for (const c of checks)
        if (c.safety < c.required)
          warnings.push({
            level: 'error',
            text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 2)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(2)}.`),
          });
      if (sag < 0.01)
        warnings.push({
          level: 'warn',
          text: L(
            `Опъната веригата не е по-здрава – отпуснатият клон дърпа с ${nb(s.F2, 0)} N вместо с около 120 N, и това натоварва валовете и лагерите постоянно, дори в покой.`,
            `A chain pulled tight is no stronger – the slack side pulls with ${s.F2.toFixed(0)} N instead of about 120 N, and that loads the shafts and the bearings all the time, even at rest.`,
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Веригата тегли с F = ${nb(s.F, 0)} N, а дърпа валовете с ${nb(s.shaftLoad, 0)} N – ${v.power > 0 ? `само ${nb(s.shaftLoad / Math.max(s.F, 1e-9), 2)} пъти повече` : 'и в покой'}: зъбите държат с форма, не с триене. Лентата дърпа барабана с ${nb(s.onDrum[0], 0)} N на другата страна, затова предният лагер носи ${nb(s.front, 0)} N, а задният ${nb(s.rear, 0)} N.`,
            `The chain pulls with F = ${s.F.toFixed(0)} N and loads the shafts with ${s.shaftLoad.toFixed(0)} N – ${v.power > 0 ? `only ${(s.shaftLoad / Math.max(s.F, 1e-9)).toFixed(2)} times more` : 'at rest too'}: the teeth hold by form, not by friction. The belt pulls the drum with ${s.onDrum[0].toFixed(0)} N the other way, so the front bearing carries ${s.front.toFixed(0)} N and the rear one ${s.rear.toFixed(0)} N.`,
          ),
        });
      const values = [
        { label: L('Момент на малкото / на голямото колело', 'Torque of the small / of the large sprocket'), value: `${nb(s.T1, 0)} / ${nb(s.T2, 0)} N·m` },
        { label: L('Сила F = 1000·P / v', 'Pull F = 1000·P / v'), value: `${nb(s.F, 0)} N` },
        { label: L('Отпуснат клон F₂ = q·g·L²/(8·f) + q·v²', 'Slack side F₂ = q·g·L²/(8·f) + q·v²'), value: `${nb(s.F2, 0)} N` },
        { label: L('Опънат клон F₁ = F + F₂', 'Tight side F₁ = F + F₂'), value: `${nb(s.F1, 0)} N` },
        { label: L('Сила по валовете / по метода 1,15·F', 'Load on the shafts / by the method 1.15·F'), value: `${nb(s.shaftLoad, 0)} / ${nb(s.shaftMethod, 0)} N` },
        { label: L('Лента на барабана: опънат / отпуснат клон', 'Belt on the drum: tight / slack side'), value: `${nb(s.belt.tight, 0)} / ${nb(s.belt.slack, 0)} N` },
        { label: L('Огъващ момент: вал на редуктора / на барабана', 'Bending moment: gear unit shaft / drum shaft'), value: `${nb(s.gearMoment / 1000, 0)} / ${nb(s.drumMoment / 1000, 0)} N·m` },
        { label: L('Лагери на барабана: преден / заден', 'Drum bearings: front / rear'), value: `${nb(s.front, 0)} / ${nb(s.rear, 0)} N` },
      ];
      const arrows: ForceArrow[] = [];
      // The sides at both sprockets, a little outside the chain: each pulls its sprocket along the side.
      const out = (p: V2, centre: V2): V2 => {
        const n = unit([p[0] - centre[0], p[1] - centre[1]]);
        return [p[0] + OUT * n[0], p[1] + OUT * n[1]];
      };
      const drum: V2 = [DRUM.x, DRUM.y];
      arrows.push(
        { at: v3(out(tight.at1, [0, 0]), ZA), dir: v3(tight.dir, 0), magnitude: s.F1, label: `F₁ = ${nb(s.F1, 0)} N`, color: COLORS.tight, group: 'sides' },
        { at: v3(out(slack.at1, [0, 0]), ZA), dir: v3(slack.dir, 0), magnitude: s.F2, label: `F₂ = ${nb(s.F2, 0)} N`, color: COLORS.slack, group: 'sides' },
        { at: v3(out(tight.at2, drum), ZA), dir: v3(neg(tight.dir), 0), magnitude: s.F1, label: '', color: COLORS.tight, group: 'sides' },
        { at: v3(out(slack.at2, drum), ZA), dir: v3(neg(slack.dir), 0), magnitude: s.F2, label: '', color: COLORS.slack, group: 'sides' },
      );
      // Their sum on each shaft, at the middle of the sprocket.
      arrows.push(
        { at: [0, 0, ZA], dir: v3(s.onSmall, 0), magnitude: s.shaftLoad, label: `${nb(s.shaftLoad, 0)} N`, color: COLORS.shaft, group: 'shafts' },
        { at: [DRUM.x, DRUM.y, ZA], dir: v3(s.onLarge, 0), magnitude: s.shaftLoad, label: `${nb(s.shaftLoad, 0)} N`, color: COLORS.shaft, group: 'shafts' },
      );
      // The drum shaft: the chain at the sprocket, the belt and the weight at the drum, the two bearings holding it.
      const r = DRUM_BODY.D / 2;
      arrows.push(
        { at: [DRUM.x, DRUM.y, CHAIN_Z], dir: v3(s.onLarge, 0), magnitude: s.shaftLoad, label: `${nb(s.shaftLoad, 0)} N`, color: COLORS.shaft, group: 'bearings' },
        { at: [DRUM.x + r, DRUM.y, DRUM_BODY.z], dir: [1, 0, 0], magnitude: s.onDrum[0], label: lbl(s.onDrum[0]), color: COLORS.belt, group: 'bearings' },
        { at: [DRUM.x, DRUM.y - r, DRUM_BODY.z], dir: [0, -1, 0], magnitude: -s.W[1], label: `G = ${nb(-s.W[1], 0)} N`, color: COLORS.belt, group: 'bearings' },
        { at: [DRUM.x, DRUM.y, PILLOW_Z[0]], dir: v3(s.RA, 0), magnitude: s.front, label: `${nb(s.front, 0)} N`, color: COLORS.bearing, mode: 'to', gap: 34, group: 'bearings' },
        { at: [DRUM.x, DRUM.y, PILLOW_Z[1]], dir: v3(s.RB, 0), magnitude: s.rear, label: `${nb(s.rear, 0)} N`, color: COLORS.bearing, mode: 'to', gap: 34, group: 'bearings' },
      );
      return { values, checks, arrows, warnings };
    },
    arrowScale: 4,
  };
}

/** The label of the belt arrow: both sides of the belt together. */
const lbl = (F: number): string => `T₁ + T₂ = ${nb(F, 0)} N`;
