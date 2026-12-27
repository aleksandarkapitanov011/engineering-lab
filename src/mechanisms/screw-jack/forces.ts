/**
 * Forces in the screw jack, drawn on the jack at rest (wound down, the lever along +x). The load goes down through
 * the cap and the screw into the thread of the nut, through its collar into the body and the floor. The torque goes
 * the other way round: the hand pushes the end of the lever, the lever bears on the two edges of the cross hole –
 * about ten times harder than the hand, since the hole is only ø52 wide – and the head turns against two
 * resistances, the thread in the nut and the ring of the cap. The thread torque passes on into the nut, the grub
 * screw and the body, and the floor holds it by friction. Lowering reverses the motion: with a self-locking thread
 * the hand must still push, but much less.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck } from '../../core/types';
import { lt } from '../../i18n';
import { BODY, HAND_MAX, LEVER, LEVER_STEEL, NUT, P_NUT, SCREW, SCREW_STEEL, SK_REQUIRED, THREAD, Y, screwJack, type ScrewJack } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const kN = (v: number): string => nb(v / 1000, 1);

export const COLORS = { load: '#ff5a3c', thread: '#3fb6ff', collar: '#b48cff', hand: '#3ddc84', bearing: '#ffb020' };

const SCREW_PARTS = ['screw', 'cap', 'capScrew', 'stopWasher', 'stopScrew'];
const LEVER_PARTS = ['lever', 'screw'];
const BODY_PARTS = ['body', 'nut', 'nutScrew'];

/** Height of the middle of the nut, where the thread forces are drawn. */
const NUT_MID = (NUT.y0 + NUT.y1) / 2;
/** Mean radius of the foot ring on the floor. */
const FOOT_R = BODY.footR - 9;

/** What the lever, the head, the thread and the collar carry while the screw turns up (+1) or down (−1). */
export function jackForces(d: ScrewJack, sense: 1 | -1) {
  const F = d.cfg.load;
  // Torques that resist the motion (positive) or drive it (negative): the thread, the collar, the hand's in all.
  const Tthread = sense > 0 ? d.thread.raise : d.thread.lower;
  const Tcollar = d.Tcollar;
  const Thand = Tthread + Tcollar;
  const a = d.cfg.arm;
  const r = SCREW.headR;
  const hand = (1000 * Math.abs(Thand)) / a;
  return {
    F,
    Tthread,
    Tcollar,
    Thand,
    hand,
    /** The circumferential force of the thread on the pitch diameter and its two halves on either side. */
    Ft: (2000 * Math.abs(Tthread)) / THREAD.d2,
    /** The friction force of the ring on its friction radius. */
    Fc: (1000 * Tcollar) / d.rCollar,
    /** The edges of the cross hole: near the hand and on the far side (the lever as a beam on two supports). */
    R1: (hand * (a / r + 1)) / 2,
    R2: (hand * (a / r - 1)) / 2,
  };
}

export function createForces(d: ScrewJack): ForcesDef {
  return {
    title: L('Сили в крика', 'Forces in the jack'),
    intro: L(
      'Товарът минава надолу – капачка, винт, резбата на гайката, яката ѝ, корпусът, подът. Моментът върви по друг път: ръката бута края на лоста, лостът опира в двата ръба на напречния отвор – около десет пъти по-силно от ръката, защото отворът е широк само ø52 – и главата се върти срещу две съпротивления: резбата в гайката и пръстена на капачката. Стрелките са на крика в долно положение.',
      'The load goes down – the cap, the screw, the thread of the nut, its collar, the body, the floor. The torque takes another path: the hand pushes the end of the lever, the lever bears on the two edges of the cross hole – about ten times harder than the hand, since the hole is only ø52 wide – and the head turns against two resistances: the thread in the nut and the ring of the cap. The arrows are drawn on the jack wound down.',
    ),
    legend: [
      { color: COLORS.load, label: L('Товар F и опорите му', 'The load F and its supports') },
      { color: COLORS.thread, label: L('Обиколна сила в резбата F_t', 'Circumferential force in the thread F_t') },
      { color: COLORS.collar, label: L('Триене под капачката', 'Friction under the cap') },
      { color: COLORS.hand, label: L('Ръката', 'The hand') },
      { color: COLORS.bearing, label: L('Лостът в отвора на главата', 'The lever in the hole of the head') },
    ],
    groups: [
      { id: 'screw', label: L('На винта', 'On the screw'), focus: SCREW_PARTS, view: { target: [0, 255, 0], dir: [0.8, 0.5, 0.55], radius: 165 } },
      { id: 'lever', label: L('На лоста', 'On the lever'), focus: LEVER_PARTS, view: { target: [260, Y.lever, 0], dir: [0.2, 1, 0.7], radius: 320 } },
      { id: 'body', label: L('На гайката и корпуса', 'On the nut and the body'), focus: BODY_PARTS, view: { target: [0, 150, 0], dir: [0.8, 0.45, 0.6], radius: 190 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'load', label: L('Товар F', 'Load F'), kind: 'range', min: 5, max: 80, step: 1, default: d.cfg.load / 1000, format: (v) => `${nb(v, 0)} kN` },
      {
        id: 'sense',
        label: L('Посока', 'Direction'),
        kind: 'choice',
        options: [1, -1],
        default: 1,
        format: (v) => (v > 0 ? '↑' : '↓'),
        hint: L('Надолу – триенето сменя посоката си и ръката бута много по-слабо', 'Down – the friction changes its direction and the hand pushes much less'),
      },
    ],
    evaluate(v) {
      const sense: 1 | -1 = (v.sense ?? 1) < 0 ? -1 : 1;
      const j = screwJack({ ...d.cfg, load: 1000 * Math.min(80, Math.max(1, v.load ?? d.cfg.load / 1000)) });
      const f = jackForces(j, sense);
      // The screw turns about +y going up: a point on +x moves to −z. Resistances push the other way.
      const turnZ = -sense;
      const resist = (T: number): number => -turnZ * Math.sign(T || 1);
      const hz = turnZ * Math.sign(f.Thand || 1);
      const r2 = THREAD.d2 / 2;
      const arrows: ForceArrow[] = [];
      const pair = (y: number, r: number, z: number, mag: number, label: string, color: string, group: string): void => {
        arrows.push(
          { at: [r, y, 0], dir: [0, 0, z], magnitude: mag, label, color, group },
          { at: [-r, y, 0], dir: [0, 0, -z], magnitude: mag, label: '', color, group },
        );
      };
      // On the screw: the load on the cap, the nut holding it up, the thread and the collar resisting the turn, the
      // lever pushing the head round.
      arrows.push(
        { at: [0, Y.capTop, 0], dir: [0, -1, 0], magnitude: f.F, label: `F = ${kN(f.F)} kN`, color: COLORS.load, mode: 'to', group: 'screw' },
        { at: [r2, NUT_MID, 0], dir: [0, 1, 0], magnitude: f.F / 2, label: `F/2`, color: COLORS.load, mode: 'to', group: 'screw' },
        { at: [-r2, NUT_MID, 0], dir: [0, 1, 0], magnitude: f.F / 2, label: '', color: COLORS.load, mode: 'to', group: 'screw' },
      );
      pair(NUT_MID, r2, resist(f.Tthread), f.Ft / 2, `F_t/2 = ${kN(f.Ft / 2)} kN`, COLORS.thread, 'screw');
      pair(Y.collar, j.rCollar, resist(f.Tcollar), f.Fc / 2, `${nb(f.Fc / 2, 0)} N`, COLORS.collar, 'screw');
      arrows.push(
        { at: [SCREW.headR, Y.lever, 0], dir: [0, 0, hz], magnitude: f.R1, label: `${kN(f.R1)} kN`, color: COLORS.bearing, group: 'screw' },
        { at: [-SCREW.headR, Y.lever, 0], dir: [0, 0, -hz], magnitude: f.R2, label: `${kN(f.R2)} kN`, color: COLORS.bearing, group: 'screw' },
      );
      // On the lever: the hand at its end, the edges of the hole pushing back.
      const tip = Math.min(j.cfg.arm, LEVER.out - 20);
      arrows.push(
        { at: [tip, Y.lever, 0], dir: [0, 0, hz], magnitude: f.hand, label: `F_h = ${nb(f.hand, 0)} N`, color: COLORS.hand, mode: 'to', group: 'lever' },
        { at: [SCREW.headR, Y.lever, LEVER.r], dir: [0, 0, -hz], magnitude: f.R1, label: `R₁ = ${kN(f.R1)} kN`, color: COLORS.bearing, mode: 'to', group: 'lever' },
        { at: [-SCREW.headR, Y.lever, -LEVER.r], dir: [0, 0, hz], magnitude: f.R2, label: `R₂ = ${kN(f.R2)} kN`, color: COLORS.bearing, mode: 'to', group: 'lever' },
      );
      // On the nut and the body: the thread pushes the nut down and drags it round; the collar sits on the boss,
      // the floor holds the body up and, by friction, against the turn.
      const rc = (NUT.r + NUT.collarR) / 2;
      arrows.push(
        { at: [r2, NUT_MID, 0], dir: [0, -1, 0], magnitude: f.F / 2, label: 'F/2', color: COLORS.load, mode: 'to', group: 'body' },
        { at: [-r2, NUT_MID, 0], dir: [0, -1, 0], magnitude: f.F / 2, label: '', color: COLORS.load, mode: 'to', group: 'body' },
        { at: [rc, BODY.top, 0], dir: [0, -1, 0], magnitude: f.F / 2, label: '', color: COLORS.load, mode: 'to', group: 'body' },
        { at: [-rc, BODY.top, 0], dir: [0, -1, 0], magnitude: f.F / 2, label: '', color: COLORS.load, mode: 'to', group: 'body' },
        { at: [FOOT_R, 0, 0], dir: [0, 1, 0], magnitude: f.F / 2, label: `F/2`, color: COLORS.load, mode: 'to', group: 'body' },
        { at: [-FOOT_R, 0, 0], dir: [0, 1, 0], magnitude: f.F / 2, label: '', color: COLORS.load, mode: 'to', group: 'body' },
      );
      pair(NUT_MID, r2, -resist(f.Tthread), f.Ft / 2, `F_t/2`, COLORS.thread, 'body');
      pair(4, FOOT_R, resist(f.Tthread), (1000 * Math.abs(f.Tthread)) / (2 * FOOT_R), `${nb((1000 * Math.abs(f.Tthread)) / (2 * FOOT_R), 0)} N`, COLORS.thread, 'body');

      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(L('Ръката', 'The hand'), 'F_h = T / a', f.hand, HAND_MAX, 'N', 1, L('колкото човек носи продължително', 'what a man can keep up')),
        check(L('Гайката: налягане по фланковете', 'The nut: pressure on the flanks'), 'p = F / (π·d₂·H₁·z)', j.pNut, P_NUT, 'MPa', 1, L('бронз по стомана, гресиран', 'bronze on steel, greased')),
        check(L('Винтът: натиск и усукване', 'The screw: compression and torsion'), 'σv = √(σ² + 3τ²)', j.sigmaV, SCREW_STEEL.Re, 'MPa', 1.5),
        check(
          L(`Винтът: изкълчване при ${nb(j.cfg.lift, 0)} mm ход`, `The screw: buckling at ${ne(j.cfg.lift, 0)} mm lift`),
          'σ_k (Tetmajer) / σ',
          j.sigma,
          j.column.sigmaK,
          'MPa',
          SK_REQUIRED,
          L('запъната в гайката, свободна горе', 'fixed in the nut, free at the top'),
        ),
        check(L('Лостът: огъване до главата', 'The lever: bending at the head'), 'σ = 32·F_h·(a − r) / (π·d³)', j.sigmaLever, LEVER_STEEL.Re, 'MPa', 1.2),
      ];
      const values = [
        { label: L('Момент в резбата', 'Torque in the thread'), value: `${nb(f.Tthread, 1)} N·m` },
        { label: L('Момент под капачката', 'Torque under the cap'), value: `${nb(f.Tcollar, 1)} N·m` },
        { label: L('Момент на ръката', 'Torque of the hand'), value: `${nb(f.Thand, 1)} N·m` },
        { label: L('Обиколна сила в резбата F_t', 'Circumferential force in the thread F_t'), value: `${nb(f.Ft, 0)} N` },
        { label: L('Ръката F_h', 'The hand F_h'), value: lt(L(`${nb(f.hand, 0)} N на ${j.cfg.arm} mm`, `${ne(f.hand, 0)} N at ${j.cfg.arm} mm`)) },
        { label: L('Ръбовете на отвора R₁ / R₂', 'Edges of the hole R₁ / R₂'), value: `${nb(f.R1, 0)} / ${nb(f.R2, 0)} N` },
        { label: L('Подът под пръстена', 'The floor under the ring'), value: `${nb(f.F / (Math.PI * (BODY.footR ** 2 - (BODY.footR - 18) ** 2)), 1)} MPa` },
      ];
      const warnings: LabWarning[] = [];
      if (sense < 0 && f.Tthread < 0)
        warnings.push({
          level: 'error',
          text: L(
            `Резбата не се самоспира: при спускане товарът сам върти винта с ${nb(-f.Tthread, 1)} N·m и ръката трябва да го спира${f.Thand > 0 ? ' – засега помага триенето под капачката' : ''}.`,
            `The thread does not lock itself: going down, the load turns the screw by itself with ${ne(-f.Tthread, 1)} N·m and the hand must hold it back${f.Thand > 0 ? ' – for now the friction under the cap helps' : ''}.`,
          ),
        });
      else if (sense < 0)
        warnings.push({
          level: 'info',
          text: L(
            `Надолу ръката бута само с ${nb(f.hand, 0)} N: товарът помага, а триенето пречи – резбата държи, затова все пак трябва да се бута.`,
            `Going down the hand pushes with only ${ne(f.hand, 0)} N: the load helps and the friction hinders – the thread holds, so it must still be pushed.`,
          ),
        });
      warnings.push({
        level: 'info',
        text: L(
          `Лостът опира в ръбовете на отвора с ${nb(f.R1, 0)} и ${nb(f.R2, 0)} N – ${nb(f.R1 / f.hand, 0)} пъти ръката. Затова отворът се прави гладък и се закръгля.`,
          `The lever bears on the edges of the hole with ${ne(f.R1, 0)} and ${ne(f.R2, 0)} N – ${ne(f.R1 / f.hand, 0)} times the hand. That is why the hole is made smooth and rounded.`,
        ),
      });
      return { values, checks, arrows, warnings };
    },
    arrowScale: 2.4,
    still: true,
  };
}

