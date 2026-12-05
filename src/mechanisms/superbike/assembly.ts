/** Assembly order of the superbike: inside out, the fairings last (and first off). */
import type { AssemblyDef } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });

export const assembly: AssemblyDef = {
  parTimeSec: 240,
  steps: [
    { partId: 'crankshaft', requires: [], hint: L('Коляновият вал ляга в картера първи – всичко в двигателя се върти около него.', 'The crankshaft goes into the crankcase first – everything in the engine turns round it.'), removeHint: L('Валът е затворен в двигателя: първо свалете буталата и двигателя от рамата.', 'The crank is closed inside the engine: first take out the pistons and the engine.') },
    { partId: 'pistons', requires: ['crankshaft'], hint: L('Мотовилките се захващат за шийките на коляновия вал – първо трябва да има вал.', 'The con rods bolt onto the crank pins – the crankshaft has to be there first.'), removeHint: L('Буталата са в цилиндрите: първо свалете двигателя от мотора.', 'The pistons are inside the cylinders: take the engine out first.') },
    { partId: 'engine', requires: ['pistons'], hint: L('Двигателят влиза в рамата сглобен, с буталата и коляновия вал вътре.', 'The engine goes into the frame complete, with the pistons and crank inside.'), removeHint: L('По двигателя още има закачени части (ауспух, радиатор, предно зъбно колело, обтекатели).', 'Parts are still mounted on the engine (exhaust, radiator, front sprocket, fairings).') },
    { partId: 'swingarm', requires: [], hint: L('Оста на махалото минава през рамата.', 'The swingarm spindle goes through the frame.'), removeHint: L('На махалото още стоят колелото или амортисьорът.', 'The wheel or the shock is still on the swingarm.') },
    { partId: 'shock', requires: ['swingarm'], hint: L('Амортисьорът свързва махалото (през лоста) с рамата – първо махалото.', 'The shock links the swingarm (through the linkage) to the frame – the swingarm first.') },
    { partId: 'wheelR', requires: ['swingarm'], hint: L('Задното колело влиза в края на махалото – първо монтирайте махалото.', 'The rear wheel fits at the end of the swingarm – fit the swingarm first.'), removeHint: L('Първо свалете веригата и задните спирачка и зъбно колело.', 'First remove the chain, the rear brake and sprocket.') },
    { partId: 'sprocketR', requires: ['wheelR'], hint: L('Задното зъбно колело се закрепва за главината на колелото.', 'The rear sprocket bolts to the wheel hub.'), removeHint: L('Веригата е на зъбното колело – първо свалете веригата.', 'The chain is on the sprocket – remove the chain first.') },
    { partId: 'discR', requires: ['wheelR'], hint: L('Дискът се закрепва за главината на задното колело.', 'The disc bolts to the rear wheel hub.'), removeHint: L('Апаратът обхваща диска – първо свалете апарата.', 'The caliper straddles the disc – take off the caliper first.') },
    { partId: 'caliperR', requires: ['discR'], hint: L('Апаратът се слага върху диска – първо трябва да има диск.', 'The caliper goes over the disc – the disc has to be there first.') },
    { partId: 'sprocketF', requires: ['engine'], hint: L('Предното зъбно колело се надява на изходящия вал на двигателя.', 'The front sprocket fits onto the engine output shaft.'), removeHint: L('Веригата е на зъбното колело – първо свалете веригата.', 'The chain is on the sprocket – remove the chain first.') },
    { partId: 'chain', requires: ['sprocketF', 'sprocketR'], hint: L('Веригата се слага на двете зъбни колела и се затваря със съединително звено.', 'The chain goes onto both sprockets and is closed with a master link.') },
    { partId: 'fork', requires: [], hint: L('Вилката влиза през главата на рамата.', 'The fork goes through the steering head of the frame.'), removeHint: L('На вилката още стоят колелото, кормилото или калникът.', 'The wheel, the bars or the mudguard are still on the fork.') },
    { partId: 'wheelF', requires: ['fork'], hint: L('Предното колело се закрепва между краката на вилката.', 'The front wheel fits between the fork legs.'), removeHint: L('Първо свалете апаратите, дисковете и калника.', 'First remove the calipers, discs and mudguard.') },
    { partId: 'discsF', requires: ['wheelF'], hint: L('Дисковете се закрепват за главината на предното колело.', 'The discs bolt to the front wheel hub.'), removeHint: L('Апаратите обхващат дисковете – първо ги свалете.', 'The calipers straddle the discs – take them off first.') },
    { partId: 'calipersF', requires: ['discsF'], hint: L('Апаратите се слагат върху дисковете – първо дисковете.', 'The calipers go over the discs – the discs first.') },
    { partId: 'fender', requires: ['wheelF'], hint: L('Калникът се закрепва над колелото към краката на вилката.', 'The mudguard bolts to the fork legs above the wheel.') },
    { partId: 'bars', requires: ['fork'], hint: L('Полукормилата се затягат на тръбите на вилката.', 'The clip-ons clamp onto the fork tubes.'), removeHint: L('Предният обтекател закрива кормилото – първо него.', 'The front fairing covers the bars – that first.') },
    { partId: 'radiator', requires: ['engine'], hint: L('Радиаторът се свързва с маркучите на двигателя.', 'The radiator connects to the engine hoses.'), removeHint: L('Обтекателите го закриват – първо тях.', 'The fairings cover it – those first.') },
    { partId: 'exhaust', requires: ['engine'], hint: L('Колекторите се закрепват за главата на двигателя.', 'The headers bolt to the cylinder head.'), removeHint: L('Долният и десният обтекател закриват ауспуха.', 'The belly pan and right fairing cover the exhaust.') },
    { partId: 'subframe', requires: [], hint: L('Подрамката се закрепва за задния край на рамата.', 'The subframe bolts to the back of the frame.'), removeHint: L('Опашката и седалката още стоят на подрамката.', 'The tail and the seat are still on the subframe.') },
    { partId: 'rearsets', requires: [], hint: L('Стъпенките се закрепват към плочите на рамата.', 'The rearsets bolt to the frame plates.') },
    { partId: 'tank', requires: ['engine'], hint: L('Резервоарът стои над въздушната кутия на двигателя – първо двигателят.', 'The tank sits over the engine airbox – the engine first.') },
    { partId: 'tail', requires: ['subframe'], hint: L('Опашката се закрепва на подрамката.', 'The tail fits onto the subframe.'), removeHint: L('Седалката е върху опашката – първо седалката.', 'The seat is on the tail – the seat first.') },
    { partId: 'seat', requires: ['tail'], hint: L('Седалката ляга върху опашката.', 'The seat sits on the tail.') },
    { partId: 'belly', requires: ['exhaust'], hint: L('Долният обтекател затваря отдолу ауспуха и двигателя.', 'The belly pan closes off the exhaust and engine from below.') },
    { partId: 'sideL', requires: ['radiator'], hint: L('Страничният обтекател се закрепва към радиатора и рамата.', 'The side fairing fixes to the radiator and the frame.') },
    { partId: 'sideR', requires: ['radiator', 'exhaust'], hint: L('Десният обтекател закрива ауспуха – той трябва да е на място.', 'The right fairing covers the exhaust – it has to be in place.') },
    { partId: 'nose', requires: ['bars', 'radiator'], hint: L('Предният обтекател покрива кормилото и таблото.', 'The front fairing covers the bars and the dash.'), removeHint: L('Слюдата е на обтекателя – първо нея.', 'The screen is on the fairing – that first.') },
    { partId: 'screen', requires: ['nose'], hint: L('Слюдата се завинтва на предния обтекател.', 'The screen screws onto the front fairing.') },
  ],
};
