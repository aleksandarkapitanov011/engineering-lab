/** Sheet 4: piston and connecting rod at 1:1 in two sections, and the crankshaft from the side, with the sizes that matter. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { fmt } from '../../../i18n';
import { leader, line, note, sheetEnd, sheetStart } from '../../../ui/svgdraw';
import { moreHatches } from '../../common/drafting';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, hd, onView, table, tableH, vd, viewImage, type SheetView } from '../../superbike/drawings/kit';
import castings from '../castings.json';
import { BORE, CRANKPIN, CRANK_R, MAIN, MAIN_X, PIN_R, PITCH, ROD, S, STROKE, THROW_X } from '../params';
import { pistonAcceleration, pistonSpeed } from '../physics';
import { TITLE, heading, section, title, type P2 } from './kit';

/** The crank pin of cylinder 1 at top dead centre stands CRANK_R above the crank axis. */
const a = (u: number, v: number): P2 => [72 + u, 210 - v];
const b = (u: number, v: number): P2 => [168 + u, 210 - v];
const crank: SheetView = { x: 220, y: 36, k: 0.4, spec: { ink: {}, dir: 'right', centre: [20, 0, 0], w: 474, h: 160, parts: ['crankshaft', 'flywheel', 'crankGears'] } };
const on = (x: number, y: number): P2 => onView(crank, [x, y, 0]);
const V = castings.volumes;
/** Mass of steel, titanium and aluminium pieces, g. */
export const MASS = { piston: V.piston * 2.78, pin: V.wristPin * 7.8, rings: (V.rings + V.clips) * 7.8, rod: V.conrod * 4.43 + V.rodBolts * 7.8 + V.rodShells * 8.3, crank: (V.crankshaft * 7.8 + V.heavyPlugs * 18) / 1000 };

const notes: Record<string, DrawingNote> = {
  across: N(L('Напречно на коляновия вал', 'Across the crankshaft'), L('Така мотовилката се люлее около болта на буталото. Челото на буталото е дъното на горивната камера.', 'In this plane the rod swings about the piston pin. The crown of the piston is the floor of the combustion chamber.')),
  length: N(L('Дължина на мотовилката', 'Length of the rod'), L('Между двата лагера. По-дълга мотовилка се накланя по-малко и притиска буталото по-слабо настрани.', 'Between its two bearings. A longer rod leans less and presses the piston less to the side.')),
  along: N(L('По дължината на вала', 'Along the crankshaft'), L('Вижда се плаващият болт с двата осигурителни пръстена и лагерът от две черупки.', 'Shows the floating pin with its two clips and the bearing of two shells.')),
  bore: N(L('Диаметър на цилиндъра', 'Bore'), L('80 mm за целия клас. Буталото е с 0,7 mm по-малко, защото се нагрява и разширява повече от втулката; пръстените запълват луфта.', '80 mm for the whole class. The piston is 0.7 mm smaller because it gets hotter and grows more than the liner; the rings fill the gap.')),
  pin: N(L('Болт на буталото', 'Piston pin'), L('Кух, за да е лек. Плава свободно и в мотовилката, и в буталото.', 'Hollow, to be light. It floats freely in the rod and in the piston.')),
  crank: N(L('Колянов вал', 'Crankshaft'), L('Трите шийки са през 120°. Противотежестите уравновесяват долната част на мотовилките; тежките волфрамови тапи позволяват да са по-малки.', 'The three crank pins stand 120° apart. The counterweights balance the lower part of the rods; heavy tungsten plugs let them be smaller.')),
  data: N(L('Данни', 'Data'), L('Масите са от обема на 3D частите и плътността на материала; в скоби е най-малката позволена. Ускорението е в горна мъртва точка.', 'The masses come from the volume of the 3D parts and the density of the material; the least allowed is in brackets. The acceleration is that at top dead centre.')),
  title: TITLE,
};
function render(): string {
  let o = sheetStart() + moreHatches();
  o += heading('across', 34, 24, L('Бутало и мотовилка, М 1:1', 'Piston and rod, 1:1')) + heading('along', 136, 24, L('Разрез през оста', 'Section through the axis')) + heading('crank', 246, 24, L('Колянов вал, М 1:2,5', 'Crankshaft, 1:2.5'));
  o += section('rodAcross', a) + section('rodAlong', b) + viewImage(crank, S);
  const pin = CRANK_R + ROD;
  for (const p of [a, b]) {
    o += line(...p(0, 176), ...p(0, -16), 'center') + line(...p(-44, pin), ...p(44, pin), 'center') + line(...p(-44, CRANK_R), ...p(44, CRANK_R), 'center');
  }
  o += vd(...a(43, pin), ...a(43, CRANK_R), 119.5, `${ROD}`, { note: 'length', size: 3 });
  o += hd(...a(-BORE / 2, 168), ...a(BORE / 2, 168), 30, `⌀${BORE}`, { note: 'bore', size: 3 });
  o += leader(...b(22, pin - PIN_R), 206, 88, `⌀${fmt(2 * PIN_R, 1)}`, 'pin');
  o += line(...on(-215, 0), ...on(255, 0), 'center');
  o += hd(...on(THROW_X[1], -69), ...on(THROW_X[0], -69), 108, `${PITCH}`, { note: 'crank', size: 2.8 });
  o += hd(...on(MAIN_X[3], -69), ...on(MAIN_X[2], -69), 108, `${PITCH}`, { note: 'crank', size: 2.8 });
  const data = [
    [L('Величина', 'Quantity'), L('Стойност', 'Value')],
    [L('Ход на буталото', 'Stroke'), `${STROKE} mm`],
    [L('Основна шийка', 'Main journal'), `⌀${2 * MAIN.r} × ${MAIN.w} mm`],
    [L('Шийка за две мотовилки', 'Crank pin for two rods'), `⌀${2 * CRANKPIN.r} × ${fmt(CRANKPIN.w, 1)} mm`],
    [L('Бутало с болта и пръстените (≥ 350 g)', 'Piston with pin and rings (≥ 350 g)'), `${fmt(Math.round(MASS.piston + MASS.pin + MASS.rings))} g`],
    [L('Мотовилка с болтове и лагери (≥ 320 g)', 'Rod with bolts and bearings (≥ 320 g)'), `${fmt(Math.round(MASS.rod))} g`],
    [L('Колянов вал', 'Crankshaft'), `${fmt(MASS.crank, 1)} kg`],
    [L('Средна скорост на буталото при 10 500 min⁻¹', 'Mean piston speed at 10,500 min⁻¹'), `${fmt(pistonSpeed(10500), 1)} m/s`],
    [L('Най-голямо ускорение', 'Greatest acceleration'), `${fmt(Math.round(pistonAcceleration(10500, ROD) / 9.81 / 10) * 10)} g`],
  ];
  o += note('data', table(262, 122, L('ДАННИ', 'DATA'), [88, 50], data), { x: 262, y: 122, w: 138, h: tableH(data.length) });
  o += requirements(32, 258, [
    { t: L('Коляновият вал е стоманен, мотовилката – титанова, буталото – алуминиево.', 'The crankshaft is of steel, the rod of titanium, the piston of aluminium.') },
    { t: L('Луфтът между мотовилката и вала се запълва с масло под налягане.', 'Pressurised oil fills the gap between the rod and the shaft.') },
  ], 185);
  return o + title(L('Бутало, мотовилка и колянов вал', 'Piston, rod and crankshaft'), '1:1', 4) + sheetEnd();
}
export const movingParts: DrawingDef = { id: 'moving', title: L('Бутало, мотовилка, вал', 'Piston, rod, crankshaft'), render, notes };
