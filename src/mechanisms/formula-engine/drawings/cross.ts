/** Sheet 2: section A–A across the engine, stepped from cylinder 1 to cylinder 4 and up to that one's valves. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { line, sheetEnd, sheetStart } from '../../../ui/svgdraw';
import { moreHatches } from '../../common/drafting';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, angleDim } from '../../superbike/drawings/kit';
import { TITLE, heading, numbered, section, title, type Item, type P2 } from './kit';

const k = 0.4;
const at = (u: number, v: number): P2 => [152 + u * k, 219 - v * k];
/** A point of a bank (d along its bores, w outboard); the right bank stands on the left. */
const inBank = (right: boolean, d: number, w: number): P2 => at((right ? -1 : 1) * (d + w) * Math.SQRT1_2, (d - w) * Math.SQRT1_2);
const items: Item[] = [
  { part: 'crankshaft', at: at(-33, 31), to: [160, 240] },
  { part: 'block', at: at(30, 92), to: [172, 148] },
  { part: 'sump', at: at(-70, -60), to: [110, 256] },
  { part: 'linersR', name: L('Втулка', 'Cylinder liner'), qty: 6, at: inBank(true, 118, 41), to: [40, 206] },
  { part: 'rodsR', name: L('Мотовилка', 'Connecting rod'), qty: 6, at: inBank(true, 90, 4), to: [138, 148] },
  { part: 'pistonsR', name: L('Бутало', 'Piston'), qty: 6, at: inBank(true, 158, 20), to: [40, 190] },
  { part: 'headR', name: L('Цилиндрова глава', 'Cylinder head'), qty: 2, at: inBank(true, 190, 55), to: [30, 172] },
  { part: 'valvesL', name: L('Клапан', 'Valve'), qty: 24, at: inBank(false, 225, 32), to: [274, 168] },
  { part: 'springsL', name: L('Въздушна пружина', 'Air spring'), qty: 24, at: inBank(false, 246, -31), to: [218, 88] },
  { part: 'followersL', name: L('Кобилица', 'Finger follower'), qty: 24, at: at(212, 139), to: [274, 152] },
  { part: 'camEL', name: L('Изпускателен вал', 'Exhaust camshaft'), qty: 2, at: inBank(false, 282, 42), to: [274, 136] },
  { part: 'camIL', name: L('Всмукателен вал', 'Intake camshaft'), qty: 2, at: inBank(false, 285, -36), to: [230, 104] },
  { part: 'plugsR', name: L('Запалителна свещ', 'Spark plug'), qty: 6, at: inBank(true, 198, 3), to: [30, 156] },
  { part: 'coilsR', name: L('Запалителна бобина', 'Ignition coil'), qty: 6, at: inBank(true, 296, 3), to: [40, 118] },
  { part: 'railR', name: L('Гориворазпределител с инжектори', 'Fuel rail with injectors'), qty: 2, at: at(-208, 66), to: [30, 222] },
  { part: 'trumpets', at: at(-121, 272), to: [84, 60] },
  { part: 'cooler', at: at(20, 350), to: [230, 60] },
];
const notes: Record<string, DrawingNote> = {
  section: N(L('Разрез А–А', 'Section A–A'), L('Равнината е на стъпала: вляво минава през средата на цилиндър 1, вдясно – през средата на цилиндър 4, а в неговата глава се измества към клапаните. Двата цилиндъра са отместени с 20 mm, защото мотовилките им са една до друга на общата шийка.', 'The plane is stepped: on the left it passes through the middle of cylinder 1, on the right through that of cylinder 4, and in its head it moves over to the valves. The two cylinders are 20 mm apart because their rods stand side by side on one crank pin.')),
  vee: N(L('Ъгъл между двете редици', 'Angle between the two banks'), L('90° позволява на турбокомпресора и на всмукателната част да влязат между редиците и държи двигателя нисък.', '90° leaves room for the intake between the banks and keeps the engine low.')),
  title: TITLE,
};
function render(): string {
  let o = sheetStart() + moreHatches();
  o += heading('section', 34, 24, L('Разрез А–А, М 1:2,5', 'Section A–A, 1:2.5'));
  o += section('cross', at, { hide: /^(valves|springs|followers)/ }) + section('whole', at, { bare: true });
  o += line(...at(0, 490), ...at(0, -100), 'center') + line(...at(-125, 0), ...at(125, 0), 'center');
  for (const r of [true, false]) o += line(...inBank(r, -30, 0), ...inBank(r, 345, 0), 'center');
  const [cx, cy] = at(0, 0);
  o += `<g data-note="vee"><rect class="hit" x="${cx - 12}" y="${cy - 36}" width="24" height="12"/>${angleDim(cx, cy, 26, -135, -45, '90°')}</g>`;
  o += numbered(items, notes, 288, 247, [8, 54, 8, 52]);
  o += requirements(32, 268, [{ t: L('Клапаните, пружините и кобилиците не се разрязват.', 'Valves, springs and followers are not cut.') }, { t: L('Показан е цилиндър 1 в горна мъртва точка.', 'Shown with cylinder 1 at top dead centre.') }], 170);
  return o + title(L('Двигател – напречен разрез', 'Engine – cross section'), '1:2,5', 2) + sheetEnd();
}
export const cross: DrawingDef = { id: 'cross', title: L('Напречен разрез', 'Cross section'), render, notes };
