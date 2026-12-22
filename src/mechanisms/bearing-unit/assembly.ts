/**
 * Assembly of the bearing arrangement. The roller bearing comes apart, and that sets the order: its outer ring with
 * the rollers is pressed into the housing from the right and closed with cover B; on the bench the shaft gets the
 * ball bearing, its retaining ring and the inner ring of the roller bearing (both warmed); then the shaft slides in
 * from the left, bearing A into its bore and the inner ring B under the rollers, and cover A closes it. The sleeve,
 * the pinion and the end plate go on from the right. The retaining ring can be forgotten: cover A then goes on
 * over a bearing whose inner ring is held on one side only.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const HEAT_INNER: ToolChoice[] = [
  ok(
    L('Индукционен нагревател до 100 °C, после надяване до рамото', 'An induction heater to 100 °C, then slide it on to the collar'),
    L('Правилно. Вътрешният пръстен е със стягане k5: загрят с 80 K, той се разширява с около 0,04 mm и минава без сила.', 'Right. The inner ring has a k5 interference: warmed by 80 K it grows by about 0.04 mm and goes on with no force.'),
  ),
  bad(
    L('Набиване с чук през външния пръстен', 'Hammering it on through the outer ring'),
    L('Силата минава през сачмите и вдлъбва пътеките – лагерът бучи от първия ден.', 'The force goes through the balls and dents the raceways – the bearing rumbles from day one.'),
  ),
  bad(
    L('Нагряване с горелка до червено', 'Heating it red with a torch'),
    L('Над 125 °C лагерната стомана губи твърдостта си, а грестта изгаря.', 'Above 125 °C bearing steel loses its hardness and the grease burns.'),
  ),
];

const PRESS_OUTER: ToolChoice[] = [
  ok(
    L('Монтажна втулка върху външния пръстен и преса', 'A fitting sleeve on the outer ring and a press'),
    L('Правилно. Силата минава само през пръстена със сглобката – външния, в отвора H7.', 'Right. The force goes only through the ring with the fit – the outer one, in the H7 bore.'),
  ),
  bad(
    L('Удари по ролките', 'Blows on the rollers'),
    L('Ролките оставят следи по пътеката и лагерът шуми.', 'The rollers mark the raceway and the bearing whines.'),
  ),
];

const RING_MOUNT: ToolChoice[] = [
  ok(L('Клещи за осигурителни пръстени', 'Retaining ring pliers'), L('Правилно. Пръстенът се разтваря колкото да мине и щраква в канала до лагера.', 'Right. The ring opens just enough to pass and snaps into the groove next to the bearing.')),
  bad(L('Отвертка', 'A screwdriver'), L('Пръстенът се разтваря прекалено, остава разкривен и не държи.', 'The ring is spread too far, stays bent and does not hold.')),
];

const SEAL_MOUNT: ToolChoice[] = [
  ok(
    L('Монтажна втулка, устната към лагера, намазана с грес', 'A fitting sleeve, the lip towards the bearing, greased'),
    L('Правилно. Отворената страна на устната гледа към грестта, която пази; сухата устна изгаря в първите минути.', 'Right. The open side of the lip faces the grease it keeps in; a dry lip burns in the first minutes.'),
  ),
  bad(L('Наобратно – устната навън', 'Back to front – the lip outwards'), L('Устната пуска грестта навън и пропуска праха вътре.', 'The lip lets the grease out and the dirt in.')),
];

const COVER_MOUNT: ToolChoice[] = [
  ok(L('Динамометричен ключ 13, 25 N·m, на кръст', 'Torque wrench, 13 mm, 25 N·m, crosswise'), L('Правилно. Капакът ляга равно и притиска външния пръстен по цялата обиколка.', 'Right. The cover seats flat and presses the outer ring all round.')),
  bad(L('Болтовете един след друг докрай', 'One bolt fully after another'), L('Капакът ляга накриво, издатината натиска пръстена от едната страна.', 'The cover seats crooked and its spigot presses the ring on one side.')),
];

const PINION_MOUNT: ToolChoice[] = [
  ok(L('Загряване до 80 °C и надяване до втулката', 'Warm it to 80 °C and slide it on to the sleeve'), L('Правилно. Отворът H7 минава по шийката без сила; изстинало, колелото стои плътно.', 'Right. The H7 bore passes over the journal with no force; once cool the pinion sits tight.')),
  bad(L('Набиване с чук по зъбите', 'Hammering it on by the teeth'), L('Ударите пукат зъбите и минават през вала до лагерите.', 'The blows crack the teeth and go through the shaft into the bearings.')),
];

const KEY_MOUNT: ToolChoice[] = [
  ok(L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'), L('Правилно. Шпонката ляга на дъното на канала по цялата си дължина.', 'Right. The key sits on the bottom of the keyway over its whole length.')),
  bad(L('Стоманен чук', 'A steel hammer'), L('Ръбовете се сплескват и главината вече не влиза.', 'The edges burr and the hub no longer goes on.')),
];

const SCREW_MOUNT: ToolChoice[] = [
  ok(L('Динамометричен ключ 16, 49 N·m, с фиксатор на резбата', 'Torque wrench, 16 mm, 49 N·m, with thread locker'), L('Правилно. Шайбата притиска колелото и цялата верига до рамото; фиксаторът пази болта от развиване.', 'Right. The plate clamps the pinion and the whole chain to the collar; the locker keeps the screw from working loose.')),
  bad(L('Ударен гайковерт', 'An impact wrench'), L('Силата е непредсказуема – болтът се къса или остава хлабав.', 'The force is unpredictable – the screw snaps or stays loose.')),
];

export const assembly: AssemblyDef = {
  parTimeSec: 150,
  steps: [
    {
      partId: 'bearingB',
      requires: ['housing'],
      hint: L('Външният пръстен с ролките влиза в корпуса отдясно до рамото.', 'The outer ring with the rollers goes into the housing from the right up to the shoulder.'),
      removeHint: L('Капак B държи пръстена – първо го свалете.', 'Cover B holds the ring – take it off first.'),
      mount: PRESS_OUTER,
    },
    {
      partId: 'coverB',
      requires: ['bearingB'],
      hint: L('Капак B притиска външния пръстен на ролковия лагер – първо поставете лагера.', 'Cover B presses the outer ring of the roller bearing – fit the bearing first.'),
      removeHint: L('Уплътнението е в капака – първо го извадете.', 'The seal sits in the cover – take it out first.'),
      mount: COVER_MOUNT,
    },
    {
      partId: 'sealB',
      requires: ['coverB'],
      hint: L('Уплътнението се пресова в капак B.', 'The seal is pressed into cover B.'),
      removeHint: L('Втулката минава през уплътнението – първо свалете втулката.', 'The sleeve runs through the seal – take the sleeve off first.'),
      mount: SEAL_MOUNT,
    },
    {
      partId: 'shaft',
      requires: ['housing'],
      hint: L('Валът влиза в корпуса отляво.', 'The shaft goes into the housing from the left.'),
      removeHint: L('Лагерите и капаците държат вала – първо свалете капак A и частите вдясно.', 'The bearings and the covers hold the shaft – take cover A and the parts on the right off first.'),
    },
    {
      partId: 'innerB',
      requires: ['shaft', 'bearingB'],
      hint: L('Вътрешният пръстен влиза под ролките – първо поставете вала и ролковия лагер в корпуса.', 'The inner ring slides under the rollers – put the shaft and the roller bearing into the housing first.'),
      removeHint: L('Втулката го държи към рамото – първо свалете втулката.', 'The sleeve holds it against the collar – take the sleeve off first.'),
      mount: HEAT_INNER,
    },
    {
      partId: 'bearingA',
      requires: ['shaft'],
      hint: L('Лагер A се надява отляво до рамото ø48 – първо поставете вала.', 'Bearing A goes on from the left up to the ø48 collar – put the shaft in first.'),
      removeHint: L('Пръстенът и капак A го държат – първо ги свалете.', 'The retaining ring and cover A hold it – take them off first.'),
      mount: HEAT_INNER,
    },
    {
      partId: 'circlip',
      requires: ['bearingA'],
      hint: L('Пръстенът щраква в канала пред лагер A – първо поставете лагера.', 'The ring snaps into the groove in front of bearing A – fit the bearing first.'),
      removeHint: L('Капак A покрива пръстена – първо го свалете.', 'Cover A covers the ring – take it off first.'),
      mount: RING_MOUNT,
      optional: {
        lockedBy: 'coverA',
        consequence: L(
          'Капак A е затворен без осигурителния пръстен. Докато колелото дърпа вала към рамото, всичко изглежда наред – но при обратно въртене осовата сила се обръща и валът излиза от вътрешния пръстен на лагер A.',
          'Cover A was closed without the retaining ring. While the pinion pulls the shaft against the collar all looks well – but when it runs backwards the axial force turns round and the shaft walks out of the inner ring of bearing A.',
        ),
        stops: [],
      },
    },
    {
      partId: 'coverA',
      requires: ['bearingA'],
      hint: L('Капак A притиска външния пръстен на лагер A – първо поставете лагера.', 'Cover A presses the outer ring of bearing A – fit the bearing first.'),
      removeHint: L('Уплътнението е в капака – първо го извадете.', 'The seal sits in the cover – take it out first.'),
      mount: COVER_MOUNT,
    },
    {
      partId: 'sealA',
      requires: ['coverA'],
      hint: L('Уплътнението се пресова в капак A.', 'The seal is pressed into cover A.'),
      mount: SEAL_MOUNT,
    },
    {
      partId: 'couplingKey',
      requires: ['shaft'],
      hint: L('Шпонката ляга в канала на края за съединителя – първо поставете вала.', 'The key goes into the keyway of the coupling end – put the shaft in first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'sleeve',
      requires: ['innerB'],
      hint: L('Втулката опира във вътрешния пръстен на лагер B – първо го поставете.', 'The sleeve bears on the inner ring of bearing B – fit it first.'),
      removeHint: L('Колелото е пред втулката – първо свалете колелото.', 'The pinion is in front of the sleeve – take the pinion off first.'),
    },
    {
      partId: 'pinionKey',
      requires: ['shaft'],
      hint: L('Шпонката ляга в канала на края на вала – първо поставете вала.', 'The key goes into the keyway at the shaft end – put the shaft in first.'),
      removeHint: L('Колелото покрива шпонката – първо свалете колелото.', 'The pinion covers the key – take the pinion off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'pinion',
      requires: ['pinionKey', 'sleeve'],
      hint: L('Колелото се надява с канала си върху шпонката до втулката – първо поставете шпонката и втулката.', 'The pinion goes on with its keyway over the key up to the sleeve – fit the key and the sleeve first.'),
      removeHint: L('Шайбата го държи – първо я свалете.', 'The end plate holds it – take it off first.'),
      mount: PINION_MOUNT,
    },
    {
      partId: 'endPlate',
      requires: ['pinion'],
      hint: L('Шайбата притиска колелото – първо поставете колелото.', 'The plate clamps the pinion – put the pinion on first.'),
      mount: SCREW_MOUNT,
    },
  ],
};
