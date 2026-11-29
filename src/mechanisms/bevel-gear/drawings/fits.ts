/** Fits sheet of the bevel gear pair: tolerance-zone diagrams (ISO 286) of its joints and a summary table. */
import type { DrawingNote } from '../../../core/types';
import { fitsNotes as SPUR_FITS_NOTES, fitsSheetSvg, type FitSpec } from '../../spur-gear/drawings/fits';
import { COMMON_NOTES, L, N } from '../../helical-bevel/drawings/kit';

/** ISO 286-2 / ISO 492 values (µm). Hole = outer part, shaft = inner part. */
export const FITS: FitSpec[] = [
  { key: 'f1', title: 'ø28 H7/k6', where: 'колело z₂ – вал 2', hole: { name: 'H7', ES: 21, EI: 0 }, shaft: { name: 'k6', es: 15, ei: 2 } },
  { key: 'f2', title: 'ø25 k6 – лагер', where: 'вътрешен пръстен 6005 – вал 1', hole: { name: 'пръстен', ES: 0, EI: -10 }, shaft: { name: 'k6', es: 15, ei: 2 } },
  { key: 'f3', title: 'ø47 H7 – лагер', where: 'опора – външен пръстен 6005', hole: { name: 'H7', ES: 25, EI: 0 }, shaft: { name: 'пръстен', es: 0, ei: -11 } },
  { key: 'f4', title: '8 N9/h9', where: 'шпонков канал във вал 2 – шпонка', hole: { name: 'N9', ES: 0, EI: -36 }, shaft: { name: 'h9', es: 0, ei: -36 } },
  { key: 'f5', title: '8 JS9/h9', where: 'канал в главината – шпонка', hole: { name: 'JS9', ES: 18, EI: -18 }, shaft: { name: 'h9', es: 0, ei: -36 } },
  { key: 'f6', title: 'ø18 H7/h9', where: 'входящ край – главина на съединителя', hole: { name: 'H7', ES: 18, EI: 0 }, shaft: { name: 'h9', es: 0, ei: -43 } },
];

export const fitsNotes: Record<string, DrawingNote> = {
  ...SPUR_FITS_NOTES,
  title: COMMON_NOTES.title,
  f1: N(
    L('ø28 H7/k6 – коничното колело върху вал 2', 'ø28 H7/k6 – the bevel gear on shaft 2'),
    L(
      'Полето на отвора H7 (0…+21 µm) и полето на вала k6 (+2…+15 µm) се застъпват: според действителните размери ще има малка хлабина (до 19 µm) или малък натяг (до 15 µm). Преходната сглобка центрира колелото точно – важно за конично колело, чийто връх трябва да лежи на оста; моментът се предава от шпонката.',
      'The H7 bore zone (0…+21 µm) and the k6 shaft zone (+2…+15 µm) overlap: depending on the actual sizes there is a small clearance (up to 19 µm) or a small interference (up to 15 µm). The transition fit centres the gear accurately – important for a bevel gear, whose apex must lie on the axis; the key transmits the torque.',
    ),
  ),
  f2: N(
    L('Лагер върху вал k6', 'Bearing on a k6 shaft'),
    L(
      'Отворът на лагера е с отрицателно поле (0…−10 µm). Затова валът k6 с лагера дава винаги натяг (от 2 до 25 µm): въртящият се вътрешен пръстен не бива да се превърта по вала.',
      'The bearing bore has a negative zone (0…−10 µm). So the k6 shaft always gives interference with it (2 to 25 µm): the rotating inner ring must not creep round the shaft.',
    ),
  ),
  f3: N(
    L('Лагер в отвор H7', 'Bearing in an H7 bore'),
    L(
      'Външният пръстен стои неподвижно и може да седи с хлабина (0…36 µm). Така се монтира лесно, а подложките под капака могат да го придвижат по оста – с тях се нагласява монтажното разстояние на коничното колело.',
      'The outer ring stands still and may sit with clearance (0…36 µm). So it is easy to fit, and the shims under the cap can move it along the axis – they set the mounting distance of the bevel gear.',
    ),
  ),
  f4: N(
    L('Шпонка в канала на вала: N9/h9', 'Key in the shaft keyway: N9/h9'),
    L('Еднакви полета (36 µm), но N9 е изместено надолу – сглобката е стегната и шпонката не се движи при реверс.', 'Equal zones (36 µm), but N9 is shifted down – the fit is tight and the key does not move when the direction reverses.'),
  ),
  f5: N(
    L('Шпонка в главината: JS9/h9', 'Key in the hub: JS9/h9'),
    L('Симетричното поле JS9 (±18 µm) е по-хлабаво: колелото се надява върху вече поставената шпонка без пресоване.', 'The symmetric JS9 zone (±18 µm) is looser: the gear slides onto the key already in place without pressing.'),
  ),
  f6: N(
    L('ø18 H7/h9 – съединител на входящия край', 'ø18 H7/h9 – coupling on the input end'),
    L(
      'Краят на вала е h9 (0…−43 µm), отворът на съединителя H7. Винаги има хлабина (0…61 µm): съединителят се слага и сваля на ръка, а моментът минава през шпонката. Този размер се проверява във „Виртуално измерване“.',
      'The shaft end is h9 (0…−43 µm), the coupling bore H7. There is always clearance (0…61 µm): the coupling goes on and off by hand and the torque passes through the key. This size is checked in “Virtual measurement”.',
    ),
  ),
  table: N(
    L('Всички сглобки в предавката', 'All fits in the drive'),
    L(
      'Сглобките на лагерите ø20, ø25 и ø30 са от същите интервали на ISO 286 – числата за 6004 и 6006 са близки до тези за 6005.',
      'The bearing fits ø20, ø25 and ø30 come from the same ISO 286 ranges – the numbers for 6004 and 6006 are close to those of 6005.',
    ),
  ),
};

function fitsSvg(): string {
  return fitsSheetSvg(
    FITS,
    [
      ['Колело z₂ – вал 2', 'ø28 H7/k6', 'EL-BG-003/004', FITS[0]],
      ['Лагери – валове', 'ø20, ø25, ø30 k6', '6004, 6005, 6006', FITS[1]],
      ['Лагери – опори', 'ø42, ø47, ø55 H7', '6004, 6005, 6006', FITS[2]],
      ['Шпонка – вал 2', '8 N9 / h9', 'ISO 773', FITS[3]],
      ['Съединител – вал 1', 'ø18 H7/h9', 'EL-BG-002', FITS[5]],
    ],
    { number: 'EL-BG-005', sheet: '5/5' },
  );
}

export const fitsSheet = { id: 'fits', title: L('Допуски', 'Fits'), render: fitsSvg, notes: fitsNotes };
