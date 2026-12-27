/** Page 24 of the superbike notebook (Bulgarian and English): the electricity, from the generator to the spark. */
import type { LText, TheoryPage } from '../../core/types';
import { N_RED } from './physics';
import { ELECTRIC, electricPower, sparks } from './physicsCurrent';
import { currentFig } from './theoryFigs5';

const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const E = ELECTRIC;
const kW = (electricPower(E.battery, E.starter) / 1000).toFixed(1);

export const theoryCurrent: TheoryPage[] = [
  {
    id: 'current',
    title: L('Токът – от генератора до искрата', 'The current – from the generator to the spark'),
    sentences: [
      L(
        'В левия край на коляновия вал магнити се въртят около медни намотки. Така се ражда ток, който ==сменя посоката си== стотици пъти в секунда. **Регулаторът** го прави прав – само в една посока – и пази около ((14 V)).',
        'At the left end of the crankshaft magnets turn round copper coils. That makes a current which ==changes direction== hundreds of times a second. The **regulator** makes it direct – one way only – and keeps about ((14 V)).',
      ),
      L(
        `Акумулаторът е ==складът==. При палене само той дава ток на стартера: около ${E.starter} A при ${E.battery} V са близо **${kW} kW**. След това генераторът го пълни отново.`,
        `The battery is the ==store==. At the start it alone feeds the starter: about ${E.starter} A at ${E.battery} V is close to **${kW} kW**. Then the generator fills it up again.`,
      ),
      L(
        'Почти всеки кабел тръгва през __предпазител__ – тънка жичка, която изгаря първа, ако токът стане твърде голям. Така **жичката се жертва**, а кабелът не се запалва. Само дебелият кабел към стартера минава без него.',
        'Almost every cable starts through a __fuse__ – a thin strip that burns first when the current grows too big. So **the strip is lost** and the cable does not catch fire. Only the thick starter cable goes without one.',
      ),
      L(
        `Компютърът прекъсва тока на бобината точно навреме и тя превръща 12 V в около ((30 000 V)) – толкова, че токът ==прескача през въздуха==. При ${N_RED} min⁻¹ това са **${sparks(N_RED).toFixed(0)} искри в секунда**.`,
        `The computer cuts the coil’s current at the right moment, and the coil turns 12 V into about ((30 000 V)) – enough for the current to ==jump through the air==. At ${N_RED} rpm that is **${sparks(N_RED).toFixed(0)} sparks a second**.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 24 – пътят на тока по истинските кабели на мотора', 'fig. 24 – the way of the current along the bike’s real cables'),
      formulaNote: L('мощност = напрежение × ток (W = V · A)', 'power = voltage × current (W = V · A)'),
      sticky: L(
        'Оранжево – ток, синьо – сигнали, черно – връщане (двата черни към колелата са от датчиците). Токът винаги прави пълен кръг: каквото излезе от акумулатора, се връща в него.',
        'Orange – power, blue – signals, black – the way back (the two black ones to the wheels are the sensors’). The current always goes full circle: what leaves the battery comes back to it.',
      ),
      warning: L('Откачаш акумулатора? Първо минуса!', 'Taking the battery off? The minus first!'),
    },
    formula: 'P = U · I',
    illustration: currentFig,
  },
];
