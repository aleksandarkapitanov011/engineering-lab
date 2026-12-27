/** Assembly: what a ground crew puts on a finished airframe. The rest of the jet stands ready (`fixed`). */
import type { AssemblyDef, AssemblyStep } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });
type Text = [string, string];
const both = (id: string, requires: string[], hint: Text, removeHint?: Text): AssemblyStep[] =>
  ['R', 'L'].map((s) => ({ partId: id + s, requires: requires.map((r) => r + s), hint: L(...hint), ...(removeHint ? { removeHint: L(...removeHint) } : {}) }));

export const assembly: AssemblyDef = {
  parTimeSec: 150,
  steps: [
    { partId: 'noseWheels', requires: [], hint: L('Самолетът е на крикове: предните колела се надяват на оста на крака.', 'The jet stands on jacks: the nose wheels slide onto the axle of the leg.'), removeHint: L('Вратите пречат – първо тях.', 'The doors are in the way – those first.') },
    ...both('wheel', [], ['Колелото се надява на оста, а дисковете на спирачката влизат в каналите на джантата.', 'The wheel slides onto the axle, and the brake discs go into the slots of the rim.'], ['Вратите пречат – първо тях.', 'The doors are in the way – those first.']),
    { partId: 'lights', requires: [], hint: L('Фаровете се закрепват в нишите, докато още има достъп.', 'The lights are fixed in the bays while there is still access.'), removeHint: L('Вратите пречат – първо тях.', 'The doors are in the way – those first.') },
    { partId: 'noseDoors', requires: ['noseWheels', 'lights'], hint: L('Вратите са последни: с тях до колелата и фаровете се стига трудно.', 'The doors come last: with them on, the wheels and the lights are hard to reach.') },
    ...['R', 'L'].map((s) => ({ partId: `mainDoor${s}`, requires: [`wheel${s}`, 'lights'], hint: L('Вратите са последни: с тях до колелото и фаровете се стига трудно.', 'The doors come last: with them on, the wheel and the lights are hard to reach.') })),
    ...both('slat', [], ['Предкрилникът се закача на релсите по предния ръб на крилото.', 'The slat hangs on the tracks along the wing’s leading edge.']),
    ...both('flap', [], ['Задкрилката се закача на шарнирите до тялото.', 'The flap hangs on the hinges next to the body.'], ['Елеронът до нея закрива края ѝ – първо него.', 'The aileron beside it covers its end – that first.']),
    ...both('aileron', ['flap'], ['Елеронът е до външния край на задкрилката – първо нея, за да се нагласи междината.', 'The aileron sits at the outer end of the flap – the flap first, to set the gap.']),
    ...both('stab', [], ['Стабилизаторът се надява на вала, около който се върти целият.', 'The stabiliser slides onto the shaft about which it turns as a whole.']),
    ...both('rudder', [], ['Кормилото се закача на шарнирите по задния ръб на кила.', 'The rudder hangs on the hinges along the fin’s trailing edge.']),
    { partId: 'sight', requires: [], hint: L('Прицелната глава се завинтва върху таблото, преди да се затвори кабината.', 'The head-up display is screwed onto the panel before the cockpit is closed.'), removeHint: L('Предното стъкло е над нея – първо стъклото.', 'The windscreen is over it – the glass first.') },
    { partId: 'seat', requires: [], hint: L('Креслото се спуска отгоре по релсите си. Капакът още не трябва да е сложен.', 'The seat is lowered from above along its rails. The canopy must not be on yet.'), removeHint: L('Капакът е над креслото – първо него.', 'The canopy is over the seat – that first.') },
    { partId: 'rearDeck', requires: [], hint: L('Капакът с отворите се завинтва зад креслото, докато кабината е отворена: отдолу е електрониката.', 'The cover with the holes is screwed down behind the seat while the cockpit is open: the electronics are under it.'), removeHint: L('Стъклото на кабината е над него – първо стъклото.', 'The canopy is over it – that first.') },
    { partId: 'windscreen', requires: ['sight'], hint: L('Стъклото затваря достъпа до прицелната глава – първо нея.', 'The glass closes the way to the head-up display – that first.'), removeHint: L('Капакът опира в рамката на стъклото – първо капака.', 'The canopy closes against the windscreen’s frame – the canopy first.') },
    { partId: 'sensor', requires: ['windscreen'], hint: L('Датчикът стои пред стъклото и се уплътнява към рамката му – първо стъклото.', 'The sensor stands in front of the windscreen and is sealed against its frame – the glass first.') },
    { partId: 'canopy', requires: ['seat', 'rearDeck', 'windscreen'], hint: L('Капакът е последен: креслото влиза през отвора му, а той се уплътнява към предното стъкло.', 'The canopy comes last: the seat goes in through its opening, and it seals against the windscreen.') },
  ],
};
