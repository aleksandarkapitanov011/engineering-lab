import type { QuizQuestion } from '../../core/types';
import { MACHINE_RATIO, RATIO, ROD, RPM } from './params';
import { pistonAcceleration } from './physics';

const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const g = (n: number): number => Math.round(pistonAcceleration(n, ROD) / 9.81 / 100) * 100;

export const quiz: QuizQuestion[] = [
  {
    q: L('Колко пъти се отваря един клапан за 100 оборота на коляновия вал?', 'How many times does a valve open in 100 turns of the crankshaft?'),
    options: [L('100', '100'), L('50', '50'), L('200', '200'), L('25', '25')],
    correct: 1,
    explain: L('Четирите такта траят два оборота, а клапанът се отваря веднъж на цикъл. Затова разпределителният вал се върти два пъти по-бавно от коляновия.', 'The four strokes take two turns, and a valve opens once in a cycle. That is why the camshaft turns at half the speed of the crankshaft.'),
  },
  {
    q: L('Защо клапаните се затварят с въздух, а не с навити пружини?', 'Why are the valves shut by air and not by coiled springs?'),
    options: [
      L('Въздухът охлажда клапаните', 'The air cools the valves'),
      L('Стоманената пружина би затрептяла при такива обороти, а въздухът почти няма маса', 'A steel spring would start to shake at such speeds, while air has almost no mass'),
      L('Навитите пружини са твърде слаби', 'Coiled springs are too weak'),
      L('Въздухът влиза в цилиндъра и помага на горенето', 'The air enters the cylinder and helps the burning'),
    ],
    correct: 1,
    explain: L('При 10 500 min⁻¹ клапанът се отваря и затваря около 88 пъти в секунда. Навитата пружина започва да трепти сама и клапанът спира да следва гърбицата.', 'At 10,500 min⁻¹ a valve opens and shuts about 88 times a second. A coiled spring starts to shake by itself, and the valve no longer follows its cam.'),
  },
  {
    q: L('Оборотите се удвояват. Какво става със силата, която дърпа мотовилката в горната точка?', 'The speed doubles. What happens to the force that pulls at the rod at the top?'),
    options: [L('Не се променя', 'It stays the same'), L('Става два пъти по-голяма', 'It becomes twice as large'), L('Става четири пъти по-голяма', 'It becomes four times as large'), L('Намалява, защото буталото минава по-бързо', 'It falls, because the piston passes faster')],
    correct: 2,
    explain: L(`Ускорението расте с квадрата на оборотите: от около ${g(RPM.best / 2)} пъти земното при ${RPM.best / 2} min⁻¹ до ${g(RPM.best)} при 10 500.`, `The acceleration grows with the square of the speed: from about ${g(RPM.best / 2)} times gravity at ${RPM.best / 2} min⁻¹ to ${g(RPM.best)} at 10,500.`),
  },
  {
    q: L('Защо над 10 500 min⁻¹ двигателят не става по-мощен?', 'Why does the engine give no more power above 10,500 min⁻¹?'),
    options: [
      L('Количеството гориво на час вече не расте', 'The fuel allowed in an hour no longer grows'),
      L('Клапаните спират да се отварят', 'The valves stop opening'),
      L('Турбокомпресорът се изключва', 'The turbocharger switches off'),
      L('Свещите не успяват да дадат искра', 'The spark plugs cannot keep up'),
    ],
    correct: 0,
    explain: L('Правилникът ограничава енергията на горивото и границата спира да расте при 10 500 min⁻¹. По-високите обороти само увеличават триенето.', 'The rules limit the energy of the fuel, and the limit levels off at 10,500 min⁻¹. More speed only adds friction.'),
  },
  {
    q: L(`Степента на сгъстяване е ${RATIO}. Какво означава това?`, `The compression ratio is ${RATIO}. What does that mean?`),
    options: [
      L(`Налягането в цилиндъра е ${RATIO} bar`, `The pressure in the cylinder is ${RATIO} bar`),
      L(`На една част гориво има ${RATIO} части въздух`, `There are ${RATIO} parts of air to one of fuel`),
      L(`Турбокомпресорът сгъстява въздуха ${RATIO} пъти`, `The turbocharger compresses the air ${RATIO} times`),
      L(`Обемът над буталото долу е ${RATIO} пъти по-голям от обема горе`, `The room over the piston at the bottom is ${RATIO} times that at the top`),
    ],
    correct: 3,
    explain: L('Това е отношение на обеми. Налягането расте много повече, защото въздухът и се нагрява, и влиза вече сгъстен от турбокомпресора.', 'It is a ratio of volumes. The pressure rises far more, because the air also heats up and comes in already compressed by the turbocharger.'),
  },
  {
    q: L('Откъде идва енергията, която върти компресора?', 'Where does the energy that turns the compressor come from?'),
    options: [L('От коляновия вал през ремък', 'From the crankshaft through a belt'), L('От насрещния въздух', 'From the air rushing in'), L('От горещия газ, който излиза от цилиндрите', 'From the hot gas that leaves the cylinders'), L('От батерията', 'From the battery')],
    correct: 2,
    explain: L('Газът върти турбината, а тя е на един вал с компресора. Без турбина тази енергия би излязла през тръбата.', 'The gas turns the turbine, which shares a shaft with the compressor. Without a turbine that energy would leave through the pipe.'),
  },
  {
    q: L(`Електрическата машина се върти ${MACHINE_RATIO.toFixed(1)} пъти по-бързо от коляновия вал. Каква е ползата?`, `The electric machine turns ${MACHINE_RATIO.toFixed(1)} times faster than the crankshaft. What is gained?`),
    options: [
      L('Дава същата мощност с по-малък момент, затова е малка и лека', 'It gives the same power with less torque, so it can be small and light'),
      L('Коляновият вал се върти по-бързо', 'The crankshaft turns faster'),
      L('Не се нуждае от охлаждане', 'It needs no cooling'),
      L('Батерията се изтощава по-бавно', 'The battery runs down more slowly'),
    ],
    correct: 0,
    explain: L('Мощността е момент по обороти, а размерът на електрическата машина зависи главно от момента.', 'Power is torque times speed, and the size of an electric machine depends mostly on its torque.'),
  },
];
