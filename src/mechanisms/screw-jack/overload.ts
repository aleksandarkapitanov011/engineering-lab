/**
 * Overload of the screw jack: the load on the cap grows – a heavier machine, or a pipe over the lever that lets the
 * same man push harder without feeling it. The nut reaches its allowed pressure first, right at the rated load:
 * a power screw is sized by wear. Then one man can no longer turn it, the lever bends for good (if the hand keeps
 * pushing), the screw yields under compression and torsion, and at full lift it buckles – the screw is a slender
 * column. The bronze flanks would be crushed far above all that.
 *
 * The strengths are the minimum values of the standards: EN 10083 for the screw C45+N, EN 10025 for the lever
 * S235, EN 1982 for the sand-cast nut CuSn12 (Rp0,2 140 MPa); the column follows the Tetmajer line of the screw
 * steel (estimated, see params).
 */
import type { LText, StudyDef } from '../../core/types';
import { failureLoad, overloadStudy } from '../common/study';
import { HAND_MAX, LEVER_STEEL, NUT_Z, P_NUT, SCREW_STEEL, screwJack, type ScrewJack } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** Yield strength of the sand-cast tin bronze CuSn12 (EN 1982, CC483K-GS), MPa. */
export const BRONZE_RP = 140;

/** The loads (kN) at which each part gives way, for the configuration of `d` (its lift and lever). */
export function failureLoads(d: ScrewJack) {
  const at = (load: number): ScrewJack => screwJack({ ...d.cfg, load: 1000 * load });
  const top = 2000;
  return {
    nut: failureLoad((F) => at(F).pNut / P_NUT, top),
    hand: failureLoad((F) => at(F).hand / HAND_MAX, top),
    lever: failureLoad((F) => at(F).sigmaLever / LEVER_STEEL.Re, top),
    screw: failureLoad((F) => at(F).sigmaV / SCREW_STEEL.Re, top),
    buckling: failureLoad((F) => at(F).sigma / at(F).column.sigmaK, top),
    flanks: failureLoad((F) => at(F).pNut / BRONZE_RP, top),
  };
}

export function createOverload(d: ScrewJack): StudyDef {
  const f = failureLoads(d);
  const F0 = d.cfg.load / 1000;
  const max = Math.ceil((1.12 * Math.max(f.screw, f.buckling)) / 10) * 10;
  const k = (F: number): string => nb(F / F0, 1);
  const ke = (F: number): string => ne(F / F0, 1);
  return overloadStudy({
    title: L('Претоварване на крика', 'Overloading the jack'),
    intro: L(
      `Товарът на капачката расте от номиналните ${nb(F0, 0)} kN нагоре – по-тежка машина или тръба върху лоста, с която същият човек бута по-силно, без да усети. Плъзгачът показва кое поддава първо и с какво. Изкълчването е при ${nb(d.cfg.lift, 0)} mm ход.`,
      `The load on the cap grows from its nominal ${ne(F0, 0)} kN – a heavier machine, or a pipe over the lever with which the same man pushes harder without feeling it. The slider shows what gives way first, and how. Buckling is at ${ne(d.cfg.lift, 0)} mm lift.`,
    ),
    note: L(
      `Гайката стига допустимото налягане още при ${k(f.nut)}·F – ходовият винт се оразмерява от износването, не от якостта. Якостта на винта стига до ${k(f.screw)}·F, а изкълчването при пълен ход – до ${k(f.buckling)}·F: при наклонен товар винтът се огъва встрани много преди това, затова за изкълчване се иска сигурност 3,5. Бронзовите фланкове биха се смачкали чак при ${nb(f.flanks, 0)} kN. Якостите са минималните по стандартите; линията на Тетмайер за стоманата на винта е оценена.`,
      `The nut reaches its allowed pressure already at ${ke(f.nut)}·F – a power screw is sized by wear, not by strength. The strength of the screw reaches ${ke(f.screw)}·F, and buckling at full lift ${ke(f.buckling)}·F: a tilted load bends the screw sideways long before that, which is why a safety of 3.5 is asked against buckling. The bronze flanks would be crushed only at ${ne(f.flanks, 0)} kN. The strengths are the minimum values of the standards; the Tetmajer line of the screw steel is estimated.`,
    ),
    load: { label: L('Товар F', 'Load F'), unit: 'kN', nominal: F0, max, step: 1, decimals: 1 },
    view: { target: [120, 230, 0], dir: [0.45, 0.35, 1], radius: 300 },
    section: true,
    parts: ['nut', 'screw', 'lever', 'cap'],
    modes: [
      {
        id: 'nut',
        label: L('Гайката се износва бързо', 'The nut wears fast'),
        kind: 'function',
        parts: ['nut'],
        at: f.nut,
        formula: `p = F / (π·d₂·H₁·z) = ${P_NUT} MPa`,
        explain: L(
          `над ${P_NUT} MPa гресът се изстисква от фланковете и бронзът се изтрива: хлабината расте, а ${NUT_Z} навивки не стигат. Затова гайката е по-евтината част – сменя се тя.`,
          `over ${P_NUT} MPa the grease is squeezed out of the flanks and the bronze wears away: the play grows, and ${NUT_Z} threads are not enough. That is why the nut is the cheaper part – it is the one replaced.`,
        ),
      },
      {
        id: 'hand',
        label: L('Един човек не може да го завърти', 'One man can no longer turn it'),
        kind: 'function',
        parts: ['lever'],
        at: f.hand,
        formula: `F_h = T / a = ${HAND_MAX} N`,
        explain: L(
          `ръката трябва да бута с над ${HAND_MAX} N. Тук обикновено се слага тръба на лоста – и тя пуска товара към всичко надолу по стълбата.`,
          `the hand must push with over ${HAND_MAX} N. This is where a pipe usually goes over the lever – and it lets the load on to everything further down the ladder.`,
        ),
      },
      {
        id: 'lever',
        label: L('Лостът се огъва трайно', 'The lever bends for good'),
        kind: 'yield',
        parts: ['lever'],
        at: f.lever,
        formula: 'σ = 32·F_h·(a − r) / (π·d³) = Re',
        explain: L(
          `калиброваният лост S235 се огъва до главата. Това е добре: кривият лост е предупреждение, преди да поддаде винтът.`,
          'the bright S235 bar bends at the head. That is a good thing: a bent lever is a warning before the screw gives way.',
        ),
      },
      {
        id: 'screw',
        label: L('Винтът се провлича', 'The screw yields'),
        kind: 'yield',
        parts: ['screw'],
        at: f.screw,
        formula: 'σv = √(σ² + 3τ²) = Re',
        explain: L(
          'сърцевината ø25 между гайката и главата се провлича от натиска и усукването: винтът се скъсява и резбата му вече не влиза в гайката.',
          'the ø25 core between the nut and the head yields under compression and torsion: the screw gets shorter and its thread no longer fits the nut.',
        ),
      },
      {
        id: 'buckling',
        label: L(`Винтът се изкълчва (ход ${nb(d.cfg.lift, 0)} mm)`, `The screw buckles (lift ${ne(d.cfg.lift, 0)} mm)`),
        kind: 'yield',
        parts: ['screw'],
        at: f.buckling,
        formula: 'σ = σ_k (Tetmajer)',
        explain: L(
          'вдигнатият винт е стълб, запънат в гайката и свободен горе: огъва се встрани и товарът пада. При наклонен товар това идва много по-рано.',
          'the wound-up screw is a column fixed in the nut and free at the top: it bends sideways and the load falls. A tilted load brings it much sooner.',
        ),
      },
      {
        id: 'flanks',
        label: L('Бронзовите фланкове се смачкват', 'The bronze flanks are crushed'),
        kind: 'fracture',
        parts: ['nut'],
        at: f.flanks,
        formula: `p = Rp0,2 = ${BRONZE_RP} MPa`,
        explain: L('резбата на гайката се размазва и винтът минава през нея – далеч над всичко останало.', 'the thread of the nut is smeared and the screw goes through it – far above everything else.'),
      },
    ],
  });
}
