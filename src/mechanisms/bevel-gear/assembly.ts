import type { AssemblyDef, LText } from '../../core/types';
import { BEARING_DISMOUNT, BEARING_MOUNT, GEAR_DISMOUNT, GEAR_MOUNT, KEY_DISMOUNT, KEY_MOUNT } from '../common/tools';

const L = (bg: string, en: string): LText => ({ bg, en });

/**
 * Assembly order of the bevel gear pair. On both shafts the bearings slide on from the outer end, where the
 * diameters step down, so the bearing next to the gear has to go on first. The gear of shaft 2 goes on
 * from the apex end against the shoulder. The key is optional: without it the gear slips on the shaft.
 */
export const assembly: AssemblyDef = {
  parTimeSec: 100,
  steps: [
    {
      partId: 'shaft1',
      requires: ['base'],
      hint: L('Валът се поставя в опорите на основата.', 'The shaft goes into the supports of the base.'),
      removeHint: L('Валът излиза последен: първо свалете лагерите му.', 'The shaft comes out last: remove its bearings first.'),
    },
    {
      partId: 'brg1B',
      requires: ['shaft1'],
      hint: L(
        'Лагер B сяда на шийката ø25 до колелото. Минава от входящия край през по-тънките шийки – първо поставете вал 1.',
        'Bearing B sits on the ø25 seat next to the pinion. It passes from the input end over the thinner seats – place shaft 1 first.',
      ),
      removeHint: L('Лагер A е по пътя му към входящия край – първо свалете лагер A.', 'Bearing A is in its way to the input end – remove bearing A first.'),
      mount: BEARING_MOUNT,
      dismount: BEARING_DISMOUNT,
    },
    {
      partId: 'brg1A',
      requires: ['brg1B'],
      hint: L(
        'Лагер B (отвор ø25) трябва да мине до колелото през шийката ø20 на лагер A. Ако A е вече там, B не може да мине – първо поставете лагер B.',
        'Bearing B (bore ø25) has to pass to the pinion over the ø20 seat of bearing A. With A already there, B cannot pass – fit bearing B first.',
      ),
      mount: BEARING_MOUNT,
      dismount: BEARING_DISMOUNT,
    },
    {
      partId: 'shaft2',
      requires: ['base'],
      hint: L('Валът се поставя в опорите на основата.', 'The shaft goes into the supports of the base.'),
      removeHint: L('Валът излиза последен: върху него още има лагери, колело или шпонка.', 'The shaft comes out last: there are still bearings, the gear or the key on it.'),
    },
    {
      partId: 'key2',
      requires: ['shaft2'],
      hint: L('Шпонката ляга в канала на вал 2, затова първо трябва да има вал.', 'The key lies in the keyway of shaft 2, so the shaft has to be there first.'),
      removeHint: L('Шпонката е под главината на коничното колело – първо свалете колелото.', 'The key is under the hub of the bevel gear – remove the gear first.'),
      mount: KEY_MOUNT,
      dismount: KEY_DISMOUNT,
      optional: {
        lockedBy: 'gear2',
        consequence: L(
          'Коничното колело е без шпонка. Малкото колело го върти, но то се превърта около вал 2 и валът стои – изходът не получава въртящ момент.',
          'The bevel gear has no key. The pinion turns it, but it slips round shaft 2 and the shaft stands still – the output gets no torque.',
        ),
        stops: ['shaft2', 'brg2A', 'brg2B'],
      },
    },
    {
      partId: 'gear2',
      requires: ['shaft2'],
      hint: L(
        'Колелото се надява на вал 2 откъм върха на конусите, до рамото ø35 – първо трябва да има вал.',
        'The gear goes onto shaft 2 from the apex end, up to the ø35 shoulder – the shaft has to be there first.',
      ),
      mount: GEAR_MOUNT,
      dismount: GEAR_DISMOUNT,
    },
    {
      partId: 'brg2A',
      requires: ['shaft2'],
      hint: L('Лагерът сяда на шийката ø30 k6 на вал 2 – първо поставете вала.', 'The bearing sits on the ø30 k6 seat of shaft 2 – place the shaft first.'),
      removeHint: L('Лагер B е по пътя му към изходящия край – първо свалете лагер B.', 'Bearing B is in its way to the output end – remove bearing B first.'),
      mount: BEARING_MOUNT,
      dismount: BEARING_DISMOUNT,
    },
    {
      partId: 'brg2B',
      requires: ['brg2A'],
      hint: L(
        'Лагер A (отвор ø30) минава до рамото през шийката ø25 на лагер B. Ако B е вече там, A не може да мине – първо поставете лагер A.',
        'Bearing A (bore ø30) passes to the shoulder over the ø25 seat of bearing B. With B already there, A cannot pass – fit bearing A first.',
      ),
      mount: BEARING_MOUNT,
      dismount: BEARING_DISMOUNT,
    },
  ],
};
