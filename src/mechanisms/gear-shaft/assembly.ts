/**
 * Assembly of the shaft on two bearings. The shaft is fitted out on the bench – keys, gear, sleeve, bearings,
 * retaining ring – then laid into the lower halves of the pedestals and closed with the caps. The spacer sleeve can
 * be forgotten: bearing B then goes on without it and the gear is left free to walk along the shaft.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });

const KEY_MOUNT: ToolChoice[] = [
  ok(L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'), L('Правилно. Шпонката трябва да легне на дъното на канала по цялата си дължина.', 'Right. The key must sit on the bottom of the keyway over its whole length.')),
  bad(L('Стоманен чук', 'A steel hammer'), L('Стоманеният чук сплесква ръбовете и шпонката вече не влиза в канала на главината.', 'A steel hammer burrs the edges and the key no longer fits the hub’s keyway.')),
];

const GEAR_MOUNT: ToolChoice[] = [
  ok(
    L('Загряване до 80 °C и надяване до рамото', 'Warm it to 80 °C and slide it on to the collar'),
    L('Правилно. Загрятият отвор H7 се разширява и колелото минава по ø40 k6 без сила; изстинало, то стои плътно.', 'Right. The warmed H7 bore grows and the gear slides over the ø40 k6 seat with no force; once cool it sits tight.'),
  ),
  bad(L('Набиване с чук по зъбите', 'Hammering it on by the teeth'), L('Ударите по зъбите ги пукат и нащърбват – колелото после шуми и се чупи.', 'Blows on the teeth crack and chip them – the gear then whines and breaks.')),
];

const BEARING_MOUNT: ToolChoice[] = [
  ok(
    L('Индукционен нагревател до 80 °C или монтажна втулка на вътрешния пръстен', 'An induction heater to 80 °C, or a fitting sleeve on the inner ring'),
    L('Правилно. Силата минава само през пръстена, който се сглобява с натяг – вътрешния.', 'Right. The force goes only through the ring with the interference fit – the inner one.'),
  ),
  bad(
    L('Удари по външния пръстен', 'Blows on the outer ring'),
    L('Силата минава през сачмите и оставя вдлъбнатини по пътеките – лагерът бучи от първия ден.', 'The force goes through the balls and dents the raceways – the bearing rumbles from day one.'),
  ),
];

const BEARING_DISMOUNT: ToolChoice[] = [
  ok(L('Съемник, захванат за вътрешния пръстен', 'A puller gripping the inner ring'), L('Правилно. Лагерът слиза без сила през сачмите.', 'Right. The bearing comes off with no force through the balls.')),
  bad(L('Длето и чук', 'A chisel and a hammer'), L('Длетото поврежда шийката на вала, а лагерът става за скрап.', 'The chisel scores the shaft seat, and the bearing is scrap.')),
];

const CIRCLIP_MOUNT: ToolChoice[] = [
  ok(L('Клещи за осигурителни пръстени', 'Retaining ring pliers'), L('Правилно. Клещите разтварят пръстена точно колкото да мине по вала и да щракне в канала.', 'Right. The pliers open the ring just enough to pass over the shaft and snap into the groove.')),
  bad(L('Отвертка', 'A screwdriver'), L('Пръстенът се разтваря прекалено, остава разкривен и не държи в канала.', 'The ring is spread too far, stays bent and does not hold in its groove.')),
];

const CAP_MOUNT: ToolChoice[] = [
  ok(L('Динамометричен ключ 16, 40 N·m, на кръст', 'Torque wrench, 16 mm, 40 N·m, in turn'), L('Правилно. Двата болта се затягат поравно, за да не се изкриви гнездото на лагера.', 'Right. The two bolts are tightened evenly so that the bearing seat is not distorted.')),
  bad(L('Единия болт докрай, после другия', 'One bolt fully, then the other'), L('Капакът ляга накриво и стиска външния пръстен на овал.', 'The cap seats crooked and squeezes the outer ring oval.')),
];

const cap = (which: 'A' | 'B'): AssemblyDef['steps'][number] => ({
  partId: `cap${which}`,
  requires: [`bearing${which}`],
  hint: L(`Капакът затваря лагер ${which} отгоре – първо положете вала с лагерите.`, `The cap closes bearing ${which} from above – lay the shaft with its bearings in first.`),
  mount: CAP_MOUNT,
});

export const assembly: AssemblyDef = {
  parTimeSec: 120,
  steps: [
    {
      partId: 'shaft',
      requires: ['pedestalA', 'pedestalB'],
      hint: L('Валът се полага в долните половини на опорите.', 'The shaft is laid into the lower halves of the pedestals.'),
      removeHint: L('Лагерите и колелото са на вала, а капаците ги държат – първо свалете капаците.', 'The bearings and the gear are on the shaft and the caps hold them – take the caps off first.'),
    },
    {
      partId: 'couplingKey',
      requires: ['shaft'],
      hint: L('Шпонката ляга в канала на вала – първо поставете вала.', 'The key goes into the shaft’s keyway – put the shaft in first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'bearingA',
      requires: ['shaft'],
      hint: L('Лагер A се надява отляво до рамото ø44 – първо поставете вала.', 'Bearing A goes on from the left up to the ø44 collar – put the shaft in first.'),
      removeHint: L('Капакът на опора A държи лагера – първо го свалете.', 'The cap of pedestal A holds the bearing – take it off first.'),
      mount: BEARING_MOUNT,
      dismount: BEARING_DISMOUNT,
    },
    {
      partId: 'gearKey',
      requires: ['shaft'],
      hint: L('Шпонката ляга в канала под колелото – първо поставете вала.', 'The key goes into the keyway under the gear – put the shaft in first.'),
      removeHint: L('Колелото покрива шпонката – първо свалете колелото.', 'The gear covers the key – take the gear off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'gear',
      requires: ['gearKey'],
      hint: L('Колелото се надява отдясно с канала си върху шпонката. Без шпонка то ще се превърта.', 'The gear goes on from the right with its keyway over the key. Without the key it would slip round.'),
      removeHint: L('Втулката и лагер B са пред колелото – първо ги свалете.', 'The sleeve and bearing B are in front of the gear – take them off first.'),
      mount: GEAR_MOUNT,
    },
    {
      partId: 'sleeve',
      requires: ['gear'],
      hint: L('Втулката опира в колелото – първо поставете колелото.', 'The sleeve bears on the gear – put the gear on first.'),
      removeHint: L('Лагер B е пред втулката – първо го свалете.', 'Bearing B is in front of the sleeve – take it off first.'),
      optional: {
        lockedBy: 'bearingB',
        consequence: L(
          'Лагер B е надянат без дистанционната втулка. Нищо не държи колелото към рамото: то се мести по оста при всяко пускане и зъбите му лягат само с ръб.',
          'Bearing B was fitted without the spacer sleeve. Nothing holds the gear against the collar: it walks along the shaft at every start and its teeth bear only on one edge.',
        ),
        stops: [],
      },
    },
    {
      partId: 'bearingB',
      requires: ['gear'],
      hint: L('Лагер B се надява отдясно след колелото – първо поставете колелото.', 'Bearing B goes on from the right after the gear – put the gear on first.'),
      removeHint: L('Пръстенът и капакът на опора B държат лагера – първо ги свалете.', 'The retaining ring and the cap of pedestal B hold the bearing – take them off first.'),
      mount: BEARING_MOUNT,
      dismount: BEARING_DISMOUNT,
    },
    {
      partId: 'circlip',
      requires: ['bearingB'],
      hint: L('Пръстенът щраква в канала зад лагер B – първо поставете лагера.', 'The ring snaps into the groove behind bearing B – fit the bearing first.'),
      mount: CIRCLIP_MOUNT,
    },
    cap('A'),
    cap('B'),
  ],
};
