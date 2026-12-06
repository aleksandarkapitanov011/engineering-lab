/** Assembly order of the superbike: from the frame outwards, the fairings last (and first off). */
import type { AssemblyDef } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });

export const assembly: AssemblyDef = {
  parTimeSec: 200,
  steps: [
    { partId: 'crankshaft', requires: [], hint: L('Коляновият вал ляга в лагерите на картера първи – всичко в двигателя се върти около него.', 'The crankshaft goes into the crankcase bearings first – everything in the engine turns round it.'), removeHint: L('На шийките още стоят мотовилките – първо буталата.', 'The con rods are still on the pins – the pistons first.') },
    { partId: 'pistons', requires: ['crankshaft'], hint: L('Мотовилките се захващат за шийките на коляновия вал – първо трябва да има вал.', 'The con rods bolt onto the crank pins – the crankshaft has to be there first.'), removeHint: L('Буталата са в цилиндрите – първо свалете цилиндрите.', 'The pistons are inside the cylinders – take off the cylinders first.') },
    { partId: 'cylinders', requires: ['pistons'], hint: L('Цилиндрите се надяват върху буталата – първо буталата.', 'The cylinders slide down over the pistons – the pistons first.'), removeHint: L('Главите с клапаните седят върху цилиндрите.', 'The heads with the valves sit on the cylinders.') },
    { partId: 'valvetrain', requires: ['cylinders'], hint: L('Клапаните и валовете са в главите, които затварят цилиндрите отгоре.', 'The valves and camshafts sit in the heads, which close the cylinders from the top.'), removeHint: L('Капаците на двигателя затварят главите – първо тях.', 'The engine covers close the heads – those first.') },
    { partId: 'engine', requires: ['valvetrain'], hint: L('Картерът, главите и капаците затварят механизма; двигателят е носещ – рамата и махалото се закрепват за него.', 'The crankcase, heads and covers close the internals; the engine is a stressed member – the frame and the swingarm bolt onto it.'), removeHint: L('По двигателя още има закачени части (ауспух, радиатор, махало, предно зъбно колело, обтекатели).', 'Parts are still mounted on the engine (exhaust, radiator, swingarm, front sprocket, fairings).') },
    { partId: 'swingarm', requires: ['engine'], hint: L('Оста на махалото минава през картера на двигателя – първо двигателят.', 'The swingarm spindle runs through the engine crankcase – the engine first.'), removeHint: L('На махалото още стоят колелото, веригата или амортисьорът.', 'The wheel, the chain or the shock is still on the swingarm.') },
    { partId: 'shock', requires: ['swingarm'], hint: L('Амортисьорът свързва махалото (през лоста) с двигателя – първо махалото.', 'The shock links the swingarm (through the linkage) to the engine – the swingarm first.') },
    { partId: 'wheelR', requires: ['swingarm'], hint: L('Задното колело се надява на главината на махалото.', 'The rear wheel fits onto the hub of the swingarm.'), removeHint: L('Първо свалете веригата.', 'First take off the chain.') },
    { partId: 'sprocketF', requires: ['engine'], hint: L('Предното зъбно колело се надява на изходящия вал на двигателя.', 'The front sprocket fits onto the engine output shaft.'), removeHint: L('Веригата е на зъбното колело – първо свалете веригата.', 'The chain is on the sprocket – take off the chain first.') },
    { partId: 'sprocketR', requires: ['wheelR'], hint: L('Задното зъбно колело се закрепва за главината на колелото.', 'The rear sprocket bolts to the wheel hub.'), removeHint: L('Веригата е на зъбното колело – първо свалете веригата.', 'The chain is on the sprocket – take off the chain first.') },
    { partId: 'chain', requires: ['sprocketF', 'sprocketR'], hint: L('Веригата се слага на двете зъбни колела и се затваря със съединително звено.', 'The chain goes onto both sprockets and is closed with a master link.') },
    { partId: 'fork', requires: [], hint: L('Вилката влиза през главата на рамата.', 'The fork goes through the steering head of the frame.'), removeHint: L('На вилката още стоят колелото, кормилото или калникът.', 'The wheel, the bars or the mudguard are still on the fork.') },
    { partId: 'wheelF', requires: ['fork'], hint: L('Предното колело се закрепва между краката на вилката.', 'The front wheel fits between the fork legs.'), removeHint: L('Първо свалете калника.', 'First take off the mudguard.') },
    { partId: 'fender', requires: ['wheelF'], hint: L('Калникът се закрепва над колелото към краката на вилката.', 'The mudguard bolts to the fork legs above the wheel.') },
    { partId: 'bars', requires: ['fork'], hint: L('Полукормилата се затягат на тръбите на вилката.', 'The clip-ons clamp onto the fork tubes.'), removeHint: L('Предният обтекател закрива кормилото – първо него.', 'The front fairing covers the bars – that first.') },
    { partId: 'radiator', requires: ['engine'], hint: L('Радиаторът се свързва с маркучите на двигателя.', 'The radiator connects to the engine hoses.'), removeHint: L('Обтекателите го закриват – първо тях.', 'The fairings cover it – those first.') },
    { partId: 'exhaust', requires: ['engine'], hint: L('Колекторите се закрепват за главите на цилиндрите.', 'The headers bolt to the cylinder heads.'), removeHint: L('Долният обтекател закрива ауспуха.', 'The belly pan covers the exhaust.') },
    { partId: 'rearsets', requires: ['engine'], hint: L('Стъпенките се закрепват към двигателя и рамата.', 'The rearsets bolt to the engine and the frame.') },
    { partId: 'tank', requires: ['engine'], hint: L('Резервоарът стои над въздушната кутия на двигателя – първо двигателят.', 'The tank sits over the engine airbox – the engine first.') },
    { partId: 'tail', requires: ['tank'], hint: L('Опашката се закрепва зад резервоара, на подрамката.', 'The tail fits behind the tank, onto the subframe.'), removeHint: L('Седалката е върху опашката – първо седалката.', 'The seat is on the tail – the seat first.') },
    { partId: 'seat', requires: ['tail'], hint: L('Седалката ляга върху опашката.', 'The seat sits on the tail.') },
    { partId: 'belly', requires: ['exhaust'], hint: L('Долният обтекател затваря отдолу ауспуха и двигателя.', 'The belly pan closes off the exhaust and engine from below.') },
    { partId: 'sideL', requires: ['radiator'], hint: L('Страничният обтекател се закрепва към радиатора и рамата.', 'The side fairing fixes to the radiator and the frame.') },
    { partId: 'sideR', requires: ['radiator'], hint: L('Страничният обтекател се закрепва към радиатора и рамата.', 'The side fairing fixes to the radiator and the frame.') },
    { partId: 'nose', requires: ['bars', 'radiator'], hint: L('Предният обтекател покрива кормилото и таблото.', 'The front fairing covers the bars and the dash.'), removeHint: L('Слюдата е на обтекателя – първо нея.', 'The screen is on the fairing – that first.') },
    { partId: 'screen', requires: ['nose'], hint: L('Слюдата се завинтва на предния обтекател.', 'The screen screws onto the front fairing.') },
  ],
};
