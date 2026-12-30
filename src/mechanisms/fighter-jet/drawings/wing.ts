/**
 * Sheet 6: the right wing from above at 1:20 with the skin see-through – slat, flap, aileron and what moves them – and a
 * section through the flap's actuator at 1:10, the flap also in its lowest position. Hinges, angles and rods are those of
 * surfaces.ts.
 */
import { line, note } from '../../../ui/svgdraw';
import { L, N, T, angleDim, nb, onView, vd } from '../../superbike/drawings/kit';
import type { V3 } from '../engineShapes';
import { SPAN } from '../params';
import { HINGES, RODS, TRACK, TRACKS, TRAVEL, onHinge, roundSlat, turned, type Surface } from '../surfaces';
import { STROKES } from './scheme';
import { angleAt, assembly, cross, phantom, type View } from './sheet';

/** Place across the jet where the section goes, a little outside the flap's actuator. */
const CUT_Z = 2090;
/** The flap's outline there, measured on the 3D model (x, y); a test compares it with the hinge and the part's size. */
export const FLAP_LINE: [number, number][] = [[675, 2009], [1021, 2013], [1346, 2013], [1349, 2061], [1352, 2119], [1231, 2109], [1128, 2099], [1025, 2087], [867, 2060], [675, 2030]];

const views: View[] = [
  { x: 28, y: 24, k: 0.05, spec: { ink: { ghost: ['wingR'] }, parts: ['wingR', 'slatR', 'flapR', 'aileronR', 'wingServosR'], dir: 'top', centre: [2440, 2000, 3600], w: 5000, h: 4000 }, label: L('Отгоре, обшивката прозрачна', 'From above, skin see-through'), key: 'v-top' },
  { x: 30, y: 231, k: 0.1, spec: { ink: {}, parts: ['wingR', 'flapR', 'wingServosR'], cut: { keep: [0, 0, -1], at: -CUT_Z }, dir: 'right', centre: [1400, 1990, CUT_Z], w: 1640, h: 430 }, label: L('В–В (1:10)', 'C–C (1:10)'), key: 'v-flap' },
];

const at = (id: Surface, z: number): V3 => onHinge(id, z);
/** Sweep of the slat's hinge, which runs along the leading edge, and of the flap's. */
const sweep = (id: 'slat' | 'flap'): number => (Math.atan2(HINGES[id][0][0] - HINGES[id][1][0], HINGES[id][1][2] - HINGES[id][0][2]) * 180) / Math.PI;
export const SWEEP = { slat: sweep('slat'), flap: sweep('flap') };
const HYDRAULIC = L('Стомана, 21 MPa', 'Steel, 21 MPa');

export const wing = assembly({
  id: 'wing',
  title: L('Крило', 'Wing'),
  name: L('Дясно крило с механизация', 'Right wing with its moving surfaces'),
  material: L('Алуминиева сплав, стомана', 'Aluminium alloy, steel'),
  number: 'EL-FJ-005',
  sheet: 6,
  scale: '1:20',
  views,
  items: [
    { part: 'wingR', name: L('Крило', 'Wing'), at: [2500, 2150, 3000], to: [192, 146] },
    { part: 'slatR', name: L('Предкрилник', 'Slat'), at: [2780, 2050, 3820], to: [206, 170] },
    { part: 'flapR', name: L('Задкрилка', 'Flap'), at: [850, 2060, 2700], to: [38, 92] },
    { part: 'aileronR', name: L('Елерон', 'Aileron'), at: [480, 1930, 4400], to: [38, 191] },
    { key: 'flap-servo', name: L('Цилиндър на задкрилката', 'Flap actuator'), material: HYDRAULIC, about: L(`Дърпа прът ø${2 * RODS.flapRod.r} mm, закачен над оста на задкрилката, и я спуска. Ход ${nb(STROKES.flap, 0)} mm.`, `It moves a rod of ø${2 * RODS.flapRod.r} mm that holds the flap above its hinge, and so lowers it. Stroke ${nb(STROKES.flap, 0)} mm.`), at: [1640, 2072, 2050], to: [38, 40] },
    { key: 'aileron-servo', name: L('Цилиндър на елерона', 'Aileron actuator'), material: HYDRAULIC, about: L(`Рогчето му е късо, затова ход от ${nb(STROKES.aileron, 0)} mm стига за целия ъгъл. Късото рамо иска голяма сила, но цилиндърът се побира в тънкото крило.`, `Its horn is short, so a stroke of ${nb(STROKES.aileron, 0)} mm is enough for the whole angle. A short arm needs a large force, but the actuator fits into the thin wing.`), at: [1190, 1950, 3980], to: [38, 160] },
    { key: 'slat-motor', name: L('Двигател на предкрилника', 'Slat motor'), material: L('Стомана, алуминиева сплав', 'Steel, aluminium alloy'), about: L('Върти общия вал. Така четирите релси излизат точно еднакво и предкрилникът не се заклинва.', 'It turns the common shaft. So the four tracks go out exactly alike and the slat does not jam.'), at: [...roundSlat('R', 2560, TRACK.shaft.r, TRACK.shaft.deg)] as V3, to: [252, 80] },
    { key: 'slat-shaft', name: L('Вал със зъбни колела', 'Shaft with pinions'), material: L('Стомана, бронз', 'Steel, bronze'), about: L('Минава по предния лонжерон. Под всяка релса има малко зъбно колело.', 'It runs along the front spar. Under each track there is a small pinion.'), at: [...roundSlat('R', 3100, TRACK.shaft.r, TRACK.shaft.deg)] as V3, to: [232, 116] },
    { key: 'slat-track', name: L('Крива релса', 'Curved track'), qty: TRACKS.length, material: L('Лагерна стомана', 'Bearing steel'), about: L(`Част от окръжност с радиус ${nb(TRACK.r, 1)} mm около ос под крилото. Затова предкрилникът излиза напред и едновременно се навежда.`, `Part of a circle of ${TRACK.r} mm radius about a line below the wing. That is why the slat goes forwards and tilts down at the same time.`), at: [...roundSlat('R', 2000, TRACK.r, -12)] as V3, to: [226, 37] },
    { key: 'flap-hinge', name: L('Ос на задкрилката', 'Flap hinge'), material: L('Високоякостна стомана', 'High-strength steel'), about: L('Лежи под крилото: при спускане горната страна остава гладка и потокът не се къса.', 'It lies below the wing: as the flap goes down the upper side stays smooth and the flow does not break away.'), view: 1, at: at('flap', CUT_Z), to: [97, 274] },
  ],
  extra: ([top, cut]) => {
    let s = '';
    // The middle of the jet is off the sheet: half the span is given from it.
    const [xr, yTip] = onView(top, [0, 0, SPAN / 2]);
    s += line(...onView(top, at('flap', 1700)), ...onView(top, at('flap', 3560)), 'center') + line(...onView(top, at('aileron', 3400)), ...onView(top, at('aileron', 4800)), 'center');
    const ends = (z0: number, z1: number, x: number, from: number, key: string): string => {
      const [a, b] = [onView(top, [from, 0, z0]), onView(top, [from, 0, z1])];
      return vd(a[0], a[1], b[0], b[1], x, `${Math.round(z1 - z0)}`, { note: key, size: 2.6, at: 0.65 });
    };
    s += ends(1729, 3470, 28, 460, 'd-flap') + ends(3472, 4725, 28, 230, 'd-aileron');
    s += vd(xr + 42, yTip, 275, onView(top, [0, 0, 1641])[1], 282, `${SPAN / 2 - 1641}`, { note: 'd-wing', size: 2.8, at: 0.3 });
    // Sweep of the leading edge.
    const q = onView(top, [4785, 0, 1720]);
    s += line(...q, q[0], q[1] + 34, 'thin') + note('sweep', angleAt(q[0], q[1], 30, 90, 90 + SWEEP.slat, `${nb(SWEEP.slat, 0)}°`, [q[0] - 6, q[1] + 26]), { x: q[0] - 16, y: q[1] + 22, w: 14, h: 12 });
    // Where the section goes.
    const [, yc] = onView(top, [0, 0, CUT_Z]);
    s += line(40, yc, 58, yc, 'center') + line(128, yc, 146, yc, 'center') + T(150, yc + 1.4, L('В', 'C'), { size: 3.2, cls: 'label' }) + T(54, yc - 2, L('В', 'C'), { size: 3.2, cls: 'label' });
    // The section: the flap lowered.
    const h = onView(cut, at('flap', CUT_Z));
    s += phantom(FLAP_LINE.map(([x, y]) => onView(cut, turned('flap', 'R', TRAVEL.flap, [x, y, CUT_Z]))), true) + cross(h, 4);
    const tip = onView(cut, [700, 2020, 0]);
    const r = Math.hypot(tip[0] - h[0], tip[1] - h[1]) - 4;
    const a0 = 180 + (Math.atan2(h[1] - tip[1], h[0] - tip[0]) * 180) / Math.PI;
    s += note('d-angle', angleDim(h[0], h[1], r, a0, a0 - TRAVEL.flap, `${TRAVEL.flap}°`), { x: h[0] - r - 10, y: h[1] + 4, w: 16, h: 16 });
    return s;
  },
  list: { x: 286, widths: [9, 51, 7, 57] },
  req: {
    x: 288,
    y: 22,
    w: 118,
    lines: [
      { t: L(`Задкрилка ${TRAVEL.flap}° надолу, предкрилник ${TRAVEL.slat}°, елерон ±${TRAVEL.aileron}° (приети).`, `Flap ${TRAVEL.flap}° down, slat ${TRAVEL.slat}°, aileron ±${TRAVEL.aileron}° (assumed).`), key: 'd-angle' },
      { t: L('Двете крила се движат еднакво: разлика в задкрилките би завъртяла самолета.', 'Both wings move alike: a difference between the flaps would roll the jet.') },
      { t: L('Повърхностите се движат по целия ход без опиране.', 'The surfaces move over their whole travel without touching.') },
      { t: L('Шарнирите се смазват; луфтът се проверява.', 'The hinges are greased and checked for play.'), key: 'flap-hinge' },
    ],
  },
  notes: {
    'v-top': N(L('Изглед отгоре', 'Top view'), L('Дясното крило; носът е вдясно, тялото – горе. Обшивката е прозрачна, за да се видят цилиндрите и валът.', 'The right wing; the nose is to the right, the body at the top. The skin is see-through to show the actuators and the shaft.')),
    'v-flap': N(L('Разрез В–В', 'Section C–C'), L('През цилиндъра на задкрилката. С прекъсната линия е задкрилката в най-ниското положение.', 'Through the flap’s actuator. The broken line is the flap in its lowest position.')),
    'd-flap': N(L('Дължина на задкрилката', 'Length of the flap'), L('Близо до тялото: там подемната сила отляво и отдясно остава равна, а рамото до средата е малко.', 'Close to the body, where the arm to the middle of the jet is short.')),
    'd-aileron': N(L('Дължина на елерона', 'Length of the aileron'), L('Далеч от средата: малка сила на голямо рамо завърта самолета лесно.', 'Far from the middle: a small force on a long arm rolls the jet easily.')),
    'd-wing': N(L('Дължина на крилото', 'Length of the wing'), L(`От корена до върха. Целият самолет е широк ${SPAN} mm.`, `From the root to the tip. The whole jet is ${SPAN} mm wide.`)),
    sweep: N(L('Стреловидност', 'Sweep'), L('Наклонът на предния ръб назад. При скорост близо до звука въздухът „усеща“ само частта от скоростта, която е напречна на ръба, и ударните вълни идват по-късно.', 'How far the leading edge leans back. Near the speed of sound the wing “feels” only the part of the speed that is square to the edge, so the shock waves come later.')),
    'd-angle': N(L('Ъгъл на задкрилката', 'Angle of the flap'), L('Спусната, задкрилката прави крилото по-извито: то носи повече при ниска скорост, но и спира повече.', 'Lowered, the flap bends the wing more: it lifts more at a low speed, but it also drags more.')),
  },
});
