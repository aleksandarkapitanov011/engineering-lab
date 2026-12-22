/**
 * Assembly of the keyed shaft–hub joint: the shaft goes into the bearing of the pedestal, the key into the
 * shaft's keyway, the pulley over the key against the shoulder, then the end washer and the bolt. The end washer
 * can be forgotten: with the bolt alone the hub is not clamped against the shoulder and walks along the shaft.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const KEY_MOUNT: ToolChoice[] = [
  ok(
    L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'),
    L(
      'Правилно. Шпонката влиза в канала на вала с лек натиск (N9/h9) и трябва да легне на дъното му по цялата дължина.',
      'Right. The key goes into the shaft’s keyway with a light press (N9/h9) and must sit on the bottom of it over its whole length.',
    ),
  ),
  bad(
    L('Стоманен чук', 'A steel hammer'),
    L(
      'Стоманеният чук сплесква ръбовете на шпонката и тя вече не влиза в канала на главината – или влиза и я разцепва.',
      'A steel hammer burrs the key’s edges, so it no longer fits the hub’s keyway – or it does and splits the hub.',
    ),
  ),
];

const PULLEY_MOUNT: ToolChoice[] = [
  ok(
    L('Надяване с канала срещу шпонката, леко натискане до раменото', 'Slide it on with the keyway in line with the key, push gently to the shoulder'),
    L('Правилно. Отворът H7 на k6 вал е преходна сглобка: влиза с лек натиск. Каналът на главината (JS9) е малко по-свободен от този на вала.', 'Right. An H7 bore on a k6 shaft is a transition fit: it goes on with a light push. The hub’s keyway (JS9) is a little looser than the shaft’s.'),
  ),
  bad(
    L('Удари с чук по джантата на шайбата', 'Hammer blows on the pulley’s rim'),
    L('Ударите огъват джантата и разбиват лагера (чугунена джанта направо се пука). Ако шайбата не влиза, каналът не е срещу шпонката или има заусенци.', 'Blows bend the rim and damage the bearing (a cast iron rim simply cracks). If the pulley does not go on, the keyway is not in line with the key or there are burrs.'),
  ),
];

const PULLEY_DISMOUNT: ToolChoice[] = [
  ok(
    L('Скоба за сваляне (съемник), опряна в челото на вала', 'A puller resting on the shaft end'),
    L('Правилно. Съемникът дърпа главината равномерно, без удари по джантата.', 'Right. The puller draws the hub off evenly, with no blows on the rim.'),
  ),
  bad(
    L('Лост между шайбата и лагерната опора', 'A lever between the pulley and the pedestal'),
    L('Лостът натоварва джантата и лагера странично – и двете се повреждат.', 'The lever loads the rim and the bearing sideways – both get damaged.'),
  ),
];

const BOLT_MOUNT: ToolChoice[] = [
  ok(L('Динамометричен ключ 13, 25 N·m', 'Torque wrench, 13 mm, 25 N·m'), L('Правилно. 25 N·m е обичайният момент за M8 – 8.8 при намаслена резба.', 'Right. 25 N·m is the usual torque for an oiled M8 – 8.8.')),
  bad(L('Ударен гайковерт', 'An impact wrench'), L('Ударният гайковерт лесно превишава момента и скъсва болт M8 в резбата на вала.', 'An impact wrench easily overshoots the torque and breaks an M8 bolt in the shaft’s thread.')),
];

export const assembly: AssemblyDef = {
  parTimeSec: 70,
  steps: [
    {
      partId: 'shaft',
      requires: ['pedestal'],
      hint: L('Валът влиза в лагера на опората – опората трябва да е на място.', 'The shaft goes into the bearing of the pedestal – the pedestal must be in place.'),
      removeHint: L('Шайбата е на вала – първо я свалете.', 'The pulley is on the shaft – take it off first.'),
    },
    {
      partId: 'key',
      requires: ['shaft'],
      hint: L('Шпонката ляга в канала на вала – първо поставете вала.', 'The key goes into the shaft’s keyway – put the shaft in first.'),
      removeHint: L('Главината на шайбата покрива шпонката – първо свалете шайбата.', 'The pulley’s hub covers the key – take the pulley off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'pulley',
      requires: ['key'],
      hint: L(
        'Шайбата се надява с канала си върху шпонката. Без шпонка тя ще се превърта на вала.',
        'The pulley slides on with its keyway over the key. Without the key it would slip on the shaft.',
      ),
      removeHint: L('Челната шайба и болтът държат шайбата – първо ги свалете.', 'The end washer and the bolt hold the pulley – take them off first.'),
      mount: PULLEY_MOUNT,
      dismount: PULLEY_DISMOUNT,
    },
    {
      partId: 'endWasher',
      requires: ['pulley'],
      hint: L('Челната шайба ляга на челото на главината – първо поставете шайбата.', 'The end washer lies on the face of the hub – put the pulley on first.'),
      removeHint: L('Болтът държи челната шайба – първо развийте болта.', 'The bolt holds the end washer – undo the bolt first.'),
      optional: {
        lockedBy: 'endBolt',
        consequence: L(
          'Болтът е затегнат без челната шайба. Главата му ляга само в челото на вала, а главината не е притисната към раменото: тя се плъзга по оста при всеки удар на ремъка и изтрива шпонката.',
          'The bolt was tightened without the end washer. Its head bears only on the shaft end and the hub is not pressed against the shoulder: it walks along the shaft with every jerk of the belt and wears the key.',
        ),
        stops: [],
      },
    },
    {
      partId: 'endBolt',
      requires: ['pulley'],
      hint: L('Болтът се завива в челото на вала през челната шайба – първо поставете шайбата на вала.', 'The bolt screws into the shaft end through the end washer – put the pulley on first.'),
      mount: BOLT_MOUNT,
    },
  ],
};
