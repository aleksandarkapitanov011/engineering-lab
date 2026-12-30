/** Sheet 3: section along the crankshaft and the turbocharger's shaft; those two and the gears are not cut. */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { line, sheetEnd, sheetStart } from '../../../ui/svgdraw';
import { moreHatches } from '../../common/drafting';
import { requirements } from '../../helical-bevel/drawings/kit';
import { L, N, hd, viewImage, type SheetView } from '../../superbike/drawings/kit';
import { MAIN_X, S, TURBO } from '../params';
import { TITLE, heading, numbered, section, title, type Item, type P2 } from './kit';

const k = 0.25;
const view: SheetView = { x: 30, y: 44, k, spec: { ink: {}, dir: 'right', centre: [-95, 195, 0], w: 1010, h: 610, parts: ['crankshaft', 'crankGears', 'flywheel', 'turboShaft', 'compressorWheel', 'centreGear'] } };
const at = (x: number, y: number): P2 => [view.x + (x + 95 + view.spec.w / 2) * k, view.y + (195 + view.spec.h / 2 - y) * k];
const items: Item[] = [
  { part: 'crankshaft', at: at(16, 5), to: [180, 214] },
  { part: 'mainShells', at: at(MAIN_X[1], 23), to: [198, 214] },
  { part: 'crankGears', at: at(201, 30), to: [262, 200] },
  { part: 'centreGear', at: at(-180, 125), to: [138, 200] },
  { part: 'flywheel', at: at(-207, -45), to: [114, 214] },
  { part: 'rearCase', at: at(-195.6, 143), to: [100, 186] },
  { part: 'turboShaft', at: at(-350, TURBO.y), to: [84, 186] },
  { part: 'turbineHousing', at: at(-440, 262), to: [66, 186] },
  { part: 'bearingHousing', at: at(-312, 362), to: [96, 36] },
  { part: 'compressorWheel', at: at(-262, TURBO.y + 25), to: [118, 36] },
  { part: 'compressorHousing', at: at(-250, 405), to: [132, 36] },
  { part: 'intakeDuct', at: at(-60, 480), to: [172, 36] },
  { part: 'lid', at: at(-100, 392), to: [154, 36] },
  { part: 'cooler', at: at(40, 350), to: [204, 36] },
  { part: 'plenum', at: at(100, 252), to: [232, 36] },
  { part: 'block', at: at(107, 92), to: [262, 172] },
  { part: 'sump', at: at(16, -84), to: [226, 214] },
  { part: 'oilTank', at: at(384, 120), to: [272, 120] },
];
const notes: Record<string, DrawingNote> = {
  section: N(L('Разрез Б–Б', 'Section B–B'), L('Вертикалната равнина през коляновия вал. Над него, успоредно, е валът на турбокомпресора: отпред компресорът, отзад турбината.', 'The upright plane through the crankshaft. Above it and parallel lies the turbocharger’s shaft: the compressor in front, the turbine behind.')),
  mains: N(L('Основни лагери', 'Main bearings'), L('Четири лагера носят вала, по един от двете страни на всяка шийка на мотовилка. Стъпката 101 mm следва от разстоянието между цилиндрите.', 'Four bearings carry the shaft, one on either side of each crank pin. The step of 101 mm follows from the spacing of the cylinders.')),
  turbo: N(L('Между двете колела', 'Between the two wheels'), L('Най-много 175 mm по правилник: по-къс вал се огъва по-малко при 150 000 оборота в минута.', 'At most 175 mm by the rules: a shorter shaft bends less at 150,000 revolutions per minute.')),
  title: TITLE,
};
function render(): string {
  let o = sheetStart() + moreHatches();
  o += heading('section', 34, 24, L('Разрез Б–Б, М 1:4', 'Section B–B, 1:4'));
  o += viewImage(view, S) + section('along', at, { hide: /^(turboShaft|centreGear|shaftNut)$/ });
  o += line(...at(-300, 0), ...at(270, 0), 'center') + line(...at(-595, TURBO.y), ...at(-190, TURBO.y), 'center');
  o += hd(...at(MAIN_X[2], -90), ...at(MAIN_X[1], -90), 206, '101', { note: 'mains', size: 2.8 });
  const { compressor: c, turbine: b } = TURBO;
  o += hd(...at(b.x, 225), ...at(c.x, 225), 158, `${c.x - b.x}`, { note: 'turbo', size: 2.8 });
  o += numbered(items, notes, 286, 214, [8, 54, 8, 54]);
  o += requirements(32, 236, [{ t: L('Валовете, зъбните колела и колелата на турбокомпресора не се разрязват.', 'The shafts, the gears and the turbocharger’s wheels are not cut.') }, { t: L('Каналите за масло в блока и коляновия вал минават извън тази равнина.', 'The oil drillings of the block and the crankshaft lie outside this plane.') }], 190);
  return o + title(L('Двигател – надлъжен разрез', 'Engine – longitudinal section'), '1:4', 3) + sheetEnd();
}
export const along: DrawingDef = { id: 'along', title: L('Надлъжен разрез', 'Longitudinal section'), render, notes };
