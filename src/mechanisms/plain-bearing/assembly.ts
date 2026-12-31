/**
 * Assembly of the plain bearing: the base, the lower shell in its webs, the shaft lowered onto it, the oil ring
 * (split, screwed together round the shaft), the upper shell over the ring, the seals, the cap and its two bolts,
 * and the oil last, through the plug on top. The tool choices are the lesson: the white metal is soft and is never
 * dragged or struck; the cap is drawn down evenly; the oil goes to the mark, not more and not less.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { CAP_BOLT, J0, OIL } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const SHAFT_MOUNT: ToolChoice[] = [
  ok(
    L('Спускане отгоре с кран и колани, бабитът намазан с масло', 'Lowered from above with a crane and slings, the white metal oiled'),
    L('Правилно. Валът ляга в долната вложка, без да се плъзга по нея; маслото пази бабита при първите обороти, докато се образува маслен клин.', 'Right. The shaft lies down in the lower shell without sliding on it; the oil protects the white metal in the first turns, until the oil wedge forms.'),
  ),
  bad(
    L('Вкарване отстрани по сухата вложка', 'Pushed in from the side over the dry shell'),
    L('Бабитът е мек (HB 25…30): ръбът на вала издрасква дълги бразди, през които после маслото изтича встрани и клинът не носи.', 'White metal is soft (HB 25…30): the edge of the shaft scores long grooves, through which the oil later runs out at the side and the wedge does not carry.'),
  ),
];

const RING_MOUNT: ToolChoice[] = [
  ok(
    L('Разглобяем пръстен, двете половини завинтени около вала, ставата гладка', 'A split ring, its two halves screwed together round the shaft, the joint smooth'),
    L('Правилно. Ставата трябва да е без стъпало, иначе пръстенът подскача и спира. Проверете, че виси свободно и се върти с пръст.', 'Right. The joint must have no step, or the ring jumps and stops. Check that it hangs free and turns at a touch.'),
  ),
  bad(
    L('Без пръстен – валът и без това е намазан', 'No ring – the shaft is oiled anyway'),
    L(`Маслото от монтажа стига за минути. После хлабината остава суха, бабитът се загрява до топене (около 230 °C) и се размазва по вала.`, `The oil from the assembly lasts minutes. Then the gap runs dry, the white metal heats up to melting (about 230 °C) and smears over the shaft.`),
  ),
];

const BOLT_MOUNT: ToolChoice[] = [
  ok(
    L(`Двата болта на ръка, после на ред до ${CAP_BOLT.torque} N·m`, `Both bolts by hand, then in turn to ${CAP_BOLT.torque} N·m`),
    L('Правилно. Капакът ляга равно по делителната равнина и стиска горната вложка еднакво – хлабината остава кръгла.', 'Right. The cap lies flat on the split and grips the upper shell evenly – the clearance stays round.'),
  ),
  bad(
    L('Единият болт докрай, после другият', 'One bolt all the way, then the other'),
    L('Капакът се накланя и притиска вложката от едната страна: отворът става овален и на две места хлабината изчезва – там бабитът се трие и загрява.', 'The cap tilts and pinches the shell on one side: the bore goes oval and in two places the clearance is gone – there the white metal rubs and heats up.'),
  ),
];

const OIL_FILL: ToolChoice[] = [
  ok(
    L(`ISO VG ${OIL.vg} през пробката отгоре до червената черта`, `ISO VG ${OIL.vg} through the plug on top up to the red line`),
    L('Правилно. Пръстенът се потапя с около 10 mm – достатъчно да гребе, без да бърка маслото.', 'Right. The ring dips about 10 mm – enough to scoop, without churning the oil.'),
  ),
  bad(
    L('Пълно догоре – повече масло, по-сигурно', 'Filled to the top – more oil, safer'),
    L('Пръстенът и валът бъркат маслото и го загряват, а то излиза през уплътненията. Над чертата не е по-сигурно, а по-горещо.', 'The ring and the shaft churn the oil and heat it, and it comes out through the seals. Above the line is not safer, only hotter.'),
  ),
  bad(
    L('По-рядко масло VG 22 – по-малко триене', 'A thinner oil VG 22 – less friction'),
    L(`Триенето наистина пада, но и маслото под вала изтънява под позволеното. Маслото се избира така, че при ${Math.round(J0.point.T)} °C слоят да е поне два пъти по-дебел от неравностите.`, `The friction does fall, but so does the film under the shaft, below what is allowed. The oil is chosen so that at ${Math.round(J0.point.T)} °C the film is at least twice as thick as the roughness.`),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 100,
  steps: [
    {
      partId: 'shellLower',
      requires: ['base'],
      hint: L('Долната вложка ляга в гнездата на основата, фланците ѝ отвън на ребрата.', 'The lower shell lies in the webs of the base, its flanges outside them.'),
      removeHint: L('Валът лежи на вложката – първо го вдигнете.', 'The shaft lies on the shell – lift it out first.'),
    },
    {
      partId: 'shaft',
      requires: ['shellLower'],
      hint: L('Валът ляга в долната вложка – тя трябва да е на място.', 'The shaft lies in the lower shell – it must be in place.'),
      removeHint: L('Пръстенът е на вала, а горната вложка и капакът са отгоре – първо тях.', 'The ring is on the shaft and the upper shell and the cap are on top – those first.'),
      mount: SHAFT_MOUNT,
    },
    {
      partId: 'ring',
      requires: ['shaft'],
      hint: L('Пръстенът се завинтва около вала, в средата между ребрата – валът трябва да е на място.', 'The ring is screwed together round the shaft, in the middle between the webs – the shaft must be in place.'),
      removeHint: L('Горната вложка е над пръстена – първо нея.', 'The upper shell is over the ring – that first.'),
      mount: RING_MOUNT,
    },
    {
      partId: 'shellUpper',
      requires: ['ring'],
      hint: L('Горната вложка покрива вала с прозореца над пръстена – пръстенът трябва да е на вала.', 'The upper shell covers the shaft with its window over the ring – the ring must be on the shaft.'),
      removeHint: L('Капакът я притиска – първо него.', 'The cap holds it down – that first.'),
    },
    {
      partId: 'seals',
      requires: ['shaft'],
      hint: L('Уплътненията обхващат вала в челните стени.', 'The seals go round the shaft in the end walls.'),
      removeHint: L('Капакът ги държи – първо него.', 'The cap holds them – that first.'),
    },
    {
      partId: 'cap',
      requires: ['shellUpper', 'seals'],
      hint: L('Капакът ляга върху горната вложка и уплътненията – и двете трябва да са на място.', 'The cap lies on the upper shell and the seals – both must be in place.'),
      removeHint: L('Болтовете го държат – първо тях.', 'The bolts hold it – those first.'),
    },
    {
      partId: 'bolts',
      requires: ['cap'],
      hint: L('Болтовете минават през фланците на капака и основата.', 'The bolts go through the flanges of the cap and the base.'),
      removeHint: L('Първо се източва маслото.', 'Drain the oil first.'),
      mount: BOLT_MOUNT,
    },
    {
      partId: 'oil',
      requires: ['bolts'],
      hint: L('Маслото се налива последно, през пробката на затворения корпус.', 'The oil goes in last, through the plug of the closed housing.'),
      mount: OIL_FILL,
    },
  ],
};
