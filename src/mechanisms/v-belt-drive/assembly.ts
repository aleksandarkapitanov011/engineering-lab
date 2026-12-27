/**
 * Assembly of the V-belt drive. The motor stands on its slide rails, the fan with its shaft, bearings and impeller
 * on its pedestal – all already in place. Each shaft gets its key, its pulley and the taper bush that locks the
 * pulley on it; the belts go on last, while the motor is pushed towards the fan so they slip into the grooves
 * without force, and are then tensioned with the push screws.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { BUSH, D0, IDLER } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

const KEY_MOUNT: ToolChoice[] = [
  ok(L('Натиск с пръсти, после леко с гумен чук', 'Press it in with your fingers, then lightly with a rubber mallet'), L('Правилно. Шпонката ляга на дъното на канала по цялата си дължина.', 'Right. The key sits on the bottom of the keyway over its whole length.')),
  bad(L('Стоманен чук', 'A steel hammer'), L('Ръбовете се сплескват и втулката вече не минава.', 'The edges burr and the bush no longer goes over it.')),
];

const PULLEY_MOUNT: ToolChoice[] = [
  ok(
    L('Шайбата – с ръка на вала, конусите почистени и сухи', 'The pulley by hand onto the shaft, the tapers cleaned and dry'),
    L('Правилно. Шайбата още се плъзга свободно: стяга я едва втулката. Масло по конусите би намалило триенето и втулката би превъртяла.', 'Right. The pulley still slides freely: only the bush will lock it. Oil on the tapers would cut the friction and the bush would slip.'),
  ),
  bad(L('Набиване с чук до рамото', 'Hammering it on to the shoulder'), L('Ударите минават през вала до лагерите на двигателя и вдлъбват пътищата им. Чугунената шайба може и да се пукне.', 'The blows go through the shaft into the motor bearings and dent their raceways. The cast iron pulley may even crack.')),
];

const BUSH_MOUNT: ToolChoice[] = [
  ok(
    L(`Втулката в шайбата, двата винта на ред до ${BUSH.screwTorque} N·m, после пак проверка`, `The bush into the pulley, the two screws in turns to ${BUSH.screwTorque} N·m, then checked again`),
    L(
      'Правилно. Винтовете вкарват конуса на втулката в шайбата и разрезът ѝ се свива около вала. Затягат се на малки стъпки, за да влезе втулката право; след половин час работа се дотягат.',
      'Right. The screws draw the cone of the bush into the pulley and its split closes round the shaft. They are tightened in small steps so the bush goes in straight; after half an hour of running they are checked again.',
    ),
  ),
  bad(L('Единия винт докрай, после другия', 'One screw fully, then the other'), L('Втулката влиза накриво, шайбата се люлее и ремъците бият. Винтовете се затягат на ред.', 'The bush goes in crooked, the pulley wobbles and the belts flap. The screws are tightened in turns.')),
  bad(L('Удари по втулката, за да влезе по-навътре', 'Blows on the bush to drive it further in'), L('Конусът не се набива – ударите отиват в лагерите, а втулката може да се пукне. Стяга я само силата на винтовете.', 'The taper is not driven in by blows – they go into the bearings and the bush may crack. Only the force of the screws locks it.')),
];

const BELT_MOUNT: ToolChoice[] = [
  ok(
    L('Двигателят по-близо, ремъците с ръка в каналите, винтовете до сила на проверката, линия по челата', 'The motor closer, the belts into the grooves by hand, the screws to the test force, a straightedge across the faces'),
    L(
      `Правилно. Ремъците влизат без насилие. С винтовете на шините двигателят се отмества, докато сила ${nb(D0.testMin, 0)}–${nb(D0.testMax, 0)} N по средата на клона огъва ремъка с ${nb(D0.deflection, 1)} mm. Линия, опряна на двете шайби, показва дали са в една равнина. Накрая – болтовете на краката.`,
      `Right. The belts go on without force. With the screws of the rails the motor moves back until a force of ${D0.testMin.toFixed(0)}–${D0.testMax.toFixed(0)} N in the middle of the span deflects a belt by ${D0.deflection.toFixed(1)} mm. A straightedge against both pulleys shows they are in one plane. Last – the foot bolts.`,
    ),
  ),
  bad(
    L('Прехвърляне през ръба на шайбата с отвертка', 'Levering them over the rim with a screwdriver'),
    L('Кордът в ремъка се скъсва отвътре – ремъкът изглежда цял, но се разтяга и скъсва след дни. Ремъците влизат само когато двигателят е доближен.', 'The cord inside the belt breaks – the belt looks whole but stretches and snaps within days. Belts go on only with the motor moved closer.'),
  ),
  bad(
    L('Опъване „колкото може повече, да не приплъзват“', 'Tensioning “as tight as possible, so they don’t slip”'),
    L(
      `Прекомерното опъване не помага на ремъците – то товари валовете и лагерите. Силата върху вала расте над ${nb(D0.forces.shaftMax / 1000, 1)} kN, лагерите прегряват, валът на двигателя се огъва.`,
      `Overtensioning does not help the belts – it loads the shafts and the bearings. The force on the shaft grows past ${(D0.forces.shaftMax / 1000).toFixed(1)} kN, the bearings run hot and the motor shaft bends.`,
    ),
  ),
  bad(
    L('Един стар и един нов ремък', 'One old belt and one new one'),
    L('Старият е разтегнат и по-дълъг: новият носи почти целия товар и се износва бързо. Ремъците се сменят само заедно, като комплект.', 'The old one has stretched and is longer: the new one carries nearly all the load and wears fast. Belts are changed only together, as a set.'),
  ),
];

const IDLER_MOUNT: ToolChoice[] = [
  ok(
    L('Оста – в долния край на слота, ролката на ръка, гайката отпред до опора', 'The stub at the inner end of the slot, the idler on by hand, the front nut down to its seat'),
    L(
      `Правилно. Ролката е прибрана навътре, за да влязат ремъците свободно. След опъването с шините тя се избутва навън с ${IDLER.push} mm, докато легне на горния клон, и гайката отзад се затяга.`,
      `Right. The idler is drawn in so the belts go on freely. After the rails have tensioned them it is pushed out by ${IDLER.push} mm until it rests on the upper strand, and the nut behind is tightened.`,
    ),
  ),
  bad(
    L('Ролката – на долния, опънатия клон', 'The idler on the lower, tight strand'),
    L('Там силата е най-голяма: ролката би носила целия опън и би отнела обхват от малката шайба точно там, където ремъкът тегли. Обтегачът стои на отпуснатия клон.', 'The pull is greatest there: the idler would carry the full tension and take arc from the small pulley just where the belt pulls. An idler goes on the slack strand.'),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 80,
  steps: [
    {
      partId: 'keyMotor',
      requires: ['motorShaft'],
      hint: L('Шпонката ляга в канала на вала на двигателя.', 'The key goes into the keyway of the motor shaft.'),
      removeHint: L('Шайбата и втулката я покриват – първо свалете тях.', 'The pulley and the bush cover it – take them off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'pulley1',
      requires: ['keyMotor'],
      hint: L('Малката шайба отива на вала на двигателя – първо поставете шпонката.', 'The small pulley goes onto the motor shaft – fit the key first.'),
      removeHint: L('Втулката я стяга, а ремъците я обхващат – първо свалете тях.', 'The bush locks it and the belts wrap it – take them off first.'),
      mount: PULLEY_MOUNT,
    },
    {
      partId: 'bush1',
      requires: ['pulley1'],
      hint: L('Втулката влиза в конуса на шайбата – първо поставете шайбата.', 'The bush goes into the taper of the pulley – fit the pulley first.'),
      removeHint: L('Ремъците са на шайбата – първо свалете ремъците.', 'The belts are on the pulley – take the belts off first.'),
      mount: BUSH_MOUNT,
    },
    {
      partId: 'keyFan',
      requires: ['fanShaft'],
      hint: L('Шпонката ляга в канала на вала на вентилатора.', 'The key goes into the keyway of the fan shaft.'),
      removeHint: L('Шайбата и втулката я покриват – първо свалете тях.', 'The pulley and the bush cover it – take them off first.'),
      mount: KEY_MOUNT,
    },
    {
      partId: 'pulley2',
      requires: ['keyFan'],
      hint: L('Голямата шайба отива на вала на вентилатора – първо поставете шпонката.', 'The large pulley goes onto the fan shaft – fit the key first.'),
      removeHint: L('Втулката я стяга, а ремъците я обхващат – първо свалете тях.', 'The bush locks it and the belts wrap it – take them off first.'),
      mount: PULLEY_MOUNT,
    },
    {
      partId: 'bush2',
      requires: ['pulley2'],
      hint: L('Втулката влиза в конуса на шайбата – първо поставете шайбата.', 'The bush goes into the taper of the pulley – fit the pulley first.'),
      removeHint: L('Ремъците са на шайбата – първо свалете ремъците.', 'The belts are on the pulley – take the belts off first.'),
      mount: BUSH_MOUNT,
    },
    {
      partId: 'idler',
      requires: ['idlerArm'],
      hint: L('Обтегачът се надява на оста в слота на рамото и се стяга с гайката отпред.', 'The idler goes onto the stub in the slot of the arm and is held by the nut in front.'),
      removeHint: L('Ремъците минават по него – първо свалете ремъците.', 'The belts run over it – take the belts off first.'),
      mount: IDLER_MOUNT,
    },
    {
      partId: 'belts',
      requires: ['bush1', 'bush2', 'idler'],
      hint: L('Ремъците обхващат двете шайби и обтегача – първо стегнете втулките и поставете обтегача.', 'The belts wrap both pulleys and the idler – lock the bushes and fit the idler first.'),
      mount: BELT_MOUNT,
    },
  ],
};
