/** Assembly: the block with the crankshaft and the whole left bank stand ready (`fixed`); the right bank, both drives, the turbocharger, the electric machine and the pumps are put together. */
import type { AssemblyDef, AssemblyStep } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });
type Text = [string, string];
const step = (partId: string, requires: string[], hint: Text, removeHint?: Text): AssemblyStep => ({ partId, requires, hint: L(...hint), ...(removeHint ? { removeHint: L(...removeHint) } : {}) });
const both = (id: string, requires: (side: string) => string[], hint: Text, removeHint?: Text): AssemblyStep[] => ['R', 'L'].map((s) => step(id + s, requires(s), hint, removeHint));

const CASE: Text = ['Задният капак ги покрива – първо него.', 'The timing case covers them – that first.'];
const FRONT: Text = ['Предният капак го покрива – първо него.', 'The front case covers it – that first.'];
const COVER: Text = ['Капакът на главата е отгоре – първо него.', 'The cam cover is on top – that first.'];

const bank: AssemblyStep[] = [
  step('rodsR', [], ['Мотовилките се хващат за шийките на коляновия вал.', 'The rods take hold of the crank pins.'], ['Буталните болтове минават през мотовилките – първо тях. Отдолу пречи картерът.', 'The piston pins pass through the rods – those first. From below the sump is in the way.']),
  step('pistonsR', ['rodsR'], ['Буталото сяда върху горния край на мотовилката – първо нея.', 'The piston sits on the top end of the rod – that first.'], ['Държат го болтът и пръстените – първо тях.', 'The pin and the rings hold it – those first.']),
  step('pinsR', ['rodsR', 'pistonsR'], ['Болтът свързва двете: буталото и мотовилката трябва да са един в друг.', 'The pin joins the two: piston and rod must be one inside the other.'], ['Главата затваря цилиндрите – първо нея.', 'The head closes the cylinders – that first.']),
  step('ringsR', ['pistonsR'], ['Пръстените се разтварят и влизат в каналите на буталото – първо него.', 'The rings are spread and slip into the grooves of the piston – that first.'], ['Главата затваря цилиндрите – първо нея.', 'The head closes the cylinders – that first.']),
  step('sump', ['rodsR'], ['Картерът затваря вала – първо се стягат мотовилките отдолу.', 'The sump closes in the shaft – the rods are bolted up from below first.'], ['Болтовете, помпите и машината са закрепени за него – първо тях.', 'The bolts, the pumps and the electric machine are fixed to it – those first.']),
  step('caseBolts', ['sump'], ['Болтовете минават през картера и стягат основните лагери – първо него.', 'The bolts pass through the sump and clamp the main bearings – that first.']),
  step('flywheel', [], ['Маховикът се завинтва за задния край на вала.', 'The flywheel is bolted to the rear end of the shaft.']),
  step('gasketR', ['pistonsR', 'ringsR', 'pinsR'], ['След гарнитурата цилиндрите са затворени – първо буталата с пръстените и болтовете.', 'Once the gasket is on, the cylinders get closed – the pistons with their rings and pins first.'], ['Главата я притиска – първо нея.', 'The head clamps it – that first.']),
  step('valvesR', [], ['Клапаните влизат в главата отдолу, откъм цилиндъра. Затова се слагат, докато главата още е на масата.', 'The valves go into the head from below, from the side of the cylinder. So they are fitted while the head is still on the bench.'], ['Излизат само надолу, а там е блокът – първо главата.', 'They only come out downwards, and the block is there – the head first.']),
  step('headR', ['gasketR', 'valvesR'], ['Под нея трябва да е гарнитурата, а в нея – клапаните.', 'The gasket must be under it and the valves in it.'], ['Още е стегната и по нея има закрепени неща – първо тях.', 'It is still clamped, and things are fixed to it – those first.']),
  step('headStudsR', ['headR'], ['Шпилките стягат главата към блока – първо нея.', 'The studs clamp the head to the block – that first.'], ['Разпределителните валове са над гайките – първо тях.', 'The camshafts are above the nuts – those first.']),
  step('springsR', ['headR'], ['Въздушните бутала сядат върху стъблата на клапаните, отгоре на главата – първо нея.', 'The air pistons sit on the stems of the valves, on top of the head – that first.'], ['Кобилиците ги притискат – първо тях.', 'The followers press on them – those first.']),
  step('followerShaftsR', ['headR'], ['Осите лежат в главата – първо нея.', 'The shafts lie in the head – that first.'], ['Кобилиците се люлеят на тях – първо тях.', 'The followers swing on them – those first.']),
  step('followersR', ['followerShaftsR', 'springsR'], ['Кобилицата стои на оста си и ляга върху клапана – първо двете.', 'A follower sits on its shaft and rests on the valve – both of those first.'], ['Гърбиците ги притискат отгоре – първо валовете.', 'The cams press on them from above – the camshafts first.']),
  step('camIR', ['followersR', 'headStudsR'], ['Валът ляга върху кобилиците и покрива гайките на главата – първо и двете.', 'The camshaft lies on the followers and covers the nuts of the head – both first.'], ['Държат го капачките – първо тях.', 'The caps hold it – those first.']),
  step('camER', ['followersR', 'headStudsR'], ['Валът ляга върху кобилиците и покрива гайките на главата – първо и двете.', 'The camshaft lies on the followers and covers the nuts of the head – both first.'], ['Държат го капачките – първо тях.', 'The caps hold it – those first.']),
  step('camCapsR', ['camIR', 'camER'], ['Капачките притискат двата вала – първо тях.', 'The caps hold down the two camshafts – those first.'], COVER),
];

const timing: AssemblyStep[] = [
  step('rearNeedles', [], ['Иглените лагери се плъзват върху осите на задната плоча.', 'The needle bearings slide onto the axles of the timing plate.'], ['Зъбните колела са върху тях – първо тях.', 'The gears are on them – those first.']),
  step('centreGear', ['rearNeedles'], ['Колелото се върти върху иглените лагери – първо тях.', 'The gear turns on the needle bearings – those first.'], CASE),
  ...both('idler', () => ['rearNeedles'], ['Колелото се върти върху иглените лагери – първо тях.', 'The gear turns on the needle bearings – those first.'], CASE),
  step('camGearIR', ['camCapsR', 'idlerR'], ['Колелото се слага, когато валът вече е в лагерите си, и влиза в зацепване с междинното.', 'The gear goes on once the camshaft is in its bearings, and it meshes with the idler.'], ['Болтът го държи – първо него.', 'The bolt holds it – that first.']),
  step('camGearER', ['camCapsR', 'camGearIR'], ['То се движи от съседното колело – първо него.', 'It is driven by the gear beside it – that first.'], ['Болтът го държи – първо него.', 'The bolt holds it – that first.']),
  step('camGearIL', ['idlerL'], ['Колелото влиза в зацепване с лявото междинно – първо него.', 'The gear meshes with the left idler – that first.'], ['Болтът го държи – първо него.', 'The bolt holds it – that first.']),
  step('camGearEL', ['camGearIL'], ['То се движи от съседното колело – първо него.', 'It is driven by the gear beside it – that first.'], ['Болтът го държи – първо него.', 'The bolt holds it – that first.']),
  ...both('camGearBolts', (s) => [`camGearI${s}`, `camGearE${s}`, 'centreGear'], ['Стягат се накрая, когато отметките на всички валове съвпаднат.', 'They are tightened last, when the marks of all the shafts line up.'], CASE),
  step('rearCase', ['camGearBoltsR', 'camGearBoltsL', 'flywheel'], ['Капакът закрива зъбните колела – първо всички те да са стегнати.', 'The case hides the gears – all of them must be tight first.'], ['Опорите към скоростната кутия са завинтени върху него – първо тях.', 'The posts for the gearbox are bolted onto it – those first.']),
  step('camCoverR', ['camCapsR', 'rearCase'], ['Капакът се слага, когато валовете са стегнати и сверени.', 'The cover goes on once the camshafts are tight and timed.'], ['Бобините и помпата минават през него – първо тях.', 'The coils and the pump pass through it – those first.']),
  step('plugsR', ['camCoverR'], ['Свещите се завиват през гнездата на капака – първо него.', 'The plugs are screwed in through the wells of the cover – that first.'], ['Бобините стоят върху тях – първо тях.', 'The coils sit on them – those first.']),
  step('coilsR', ['plugsR'], ['Бобината се натиска върху свещта – първо нея.', 'The coil is pushed onto the plug – that first.'], ['Кабелният сноп е закачен за нея – първо него.', 'The loom is plugged into it – that first.']),
];

const front: AssemblyStep[] = [
  step('frontPlate', [], ['Плочата затваря блока отпред.', 'The plate closes the block in front.'], ['Зъбните колела са върху осите ѝ – първо тях.', 'The gears are on its axles – those first.']),
  step('machineHousing', ['caseBolts'], ['Машината виси отстрани на картера – първо той да е стегнат.', 'The machine hangs beside the sump – that must be tight first.'], ['В него още има части – първо статорът.', 'There are still parts in it – the stator first.']),
  step('stator', ['machineHousing'], ['Статорът се набива в корпуса – първо него.', 'The stator is pressed into the housing – that first.'], ['Намотките са в каналите му – първо тях.', 'The windings are in its slots – those first.']),
  step('windings', ['stator'], ['Намотките лежат в каналите на статора – първо него.', 'The windings lie in the slots of the stator – that first.'], ['Роторът и щитът са пред тях – първо тях.', 'The rotor and the end plate are before them – those first.']),
  step('rotor', ['windings'], ['Магнитите се привличат от стоманата, затова роторът влиза последен и по водач.', 'The magnets are pulled to the steel, so the rotor goes in last and along a guide.'], ['Държи го предният щит – първо него.', 'The end plate holds it – that first.']),
  step('machinePlate', ['rotor'], ['Щитът носи предния лагер на ротора – първо него.', 'The plate carries the front bearing of the rotor – that first.'], ['Зъбното колело е пред него – първо него.', 'The pinion is before it – that first.']),
  step('pumpHousing', ['caseBolts'], ['Помпите висят отстрани на картера – първо той да е стегнат.', 'The pumps hang beside the sump – that must be tight first.'], ['В него още има части – първо тях.', 'There are still parts in it – those first.']),
  step('pumpRotors', ['pumpHousing'], ['Роторите влизат в корпуса – първо него.', 'The rotors go into the housing – that first.'], ['Външните ротори, водното колело и зъбното колело ги държат – първо тях.', 'The outer rotors, the impeller and the gear hold them – those first.']),
  step('pumpOuters', ['pumpRotors'], ['Външният ротор обхваща вътрешния – първо него.', 'The outer rotor goes round the inner one – that first.']),
  step('impeller', ['pumpRotors'], ['Водното колело е в края на същия вал – първо него.', 'The impeller is at the end of the same shaft – that first.'], ['Корпусът го затваря – първо него.', 'The housing closes it in – that first.']),
  step('waterHousing', ['impeller'], ['Корпусът се затваря над колелото – първо него.', 'The housing closes over the impeller – that first.'], ['Водните тръби са закачени за него – първо тях.', 'The water pipes are joined to it – those first.']),
  step('machineIdler', ['frontPlate'], ['Колелото се върти на ос от предната плоча – първо нея.', 'The gear turns on an axle of the front plate – that first.'], FRONT),
  step('pumpIdler', ['frontPlate'], ['Колелото се върти на ос от предната плоча – първо нея.', 'The gear turns on an axle of the front plate – that first.'], FRONT),
  step('pinion', ['machinePlate', 'frontPlate'], ['Малкото колело се слага на вала на машината, след като тя е затворена.', 'The pinion goes onto the shaft of the machine once that is closed.'], FRONT),
  step('pumpGear', ['pumpRotors', 'frontPlate'], ['Колелото е в края на вала на помпите – първо него.', 'The gear is at the end of the pump shaft – that first.'], FRONT),
  step('frontCase', ['machineIdler', 'pumpIdler', 'pinion', 'pumpGear'], ['Капакът закрива четирите колела – първо всички те.', 'The case hides the four gears – all of them first.'], ['Опорите и резервоарът са пред него – първо тях.', 'The mounts and the tank are before it – those first.']),
  step('mounts', ['frontCase', 'headStudsR'], ['Опорите хващат главите и предния капак – първо тях.', 'The mounts take hold of the heads and the front case – those first.']),
];

const top: AssemblyStep[] = [
  step('railR', ['headStudsR'], ['Дюзите влизат в главата – първо тя да е стегната.', 'The injectors go into the head – that must be tight first.'], ['Горивната тръба и кабелите са закачени за него – първо тях.', 'The fuel pipe and the wires are joined to it – those first.']),
  step('plungerR', ['camCoverR'], ['Буталцето минава през капака и стъпва върху гърбицата – първо капака.', 'The plunger passes through the cover and stands on the cam – the cover first.'], ['То е вътре в помпата – първо нея.', 'It is inside the pump – that first.']),
  step('fuelPumpR', ['plungerR', 'railR'], ['Помпата се слага над буталцето, а тръбата ѝ стига до горивния колектор.', 'The pump goes over the plunger, and its pipe reaches the fuel rail.'], ['Горивото още е закачено за нея – първо подаването.', 'The fuel is still joined to it – the feed first.']),
  step('throttlesR', ['headStudsR'], ['Тръбите се завинтват за каналите на главата – първо тя да е стегната.', 'The pipes are screwed to the ports of the head – that must be tight first.'], ['Клапите са вътре, а колекторът – отгоре. Първо тях.', 'The butterflies are inside and the plenum on top. Those first.']),
  step('butterfliesR', ['throttlesR'], ['Оста с клапите минава през трите тръби – първо тях.', 'The shaft with the butterflies passes through the three pipes – those first.']),
  step('plenum', ['throttlesR', 'butterfliesR'], ['Колекторът стъпва върху всички дроселови тръби – първо тях.', 'The plenum stands on all the throttle bodies – those first.'], ['Вътре са фуниите – първо тях.', 'The trumpets are inside – those first.']),
  step('trumpets', ['plenum'], ['Фуниите се слагат отгоре, през дъното на колектора – първо него.', 'The trumpets go in from above, through the floor of the plenum – that first.'], ['Охладителят е над тях – първо него.', 'The cooler is above them – that first.']),
  step('cooler', ['trumpets'], ['Охладителят ляга над фуниите – първо тях.', 'The cooler lies above the trumpets – those first.'], ['Капакът го затваря – първо него.', 'The lid closes it in – that first.']),
  step('lid', ['cooler'], ['Капакът притиска охладителя – първо него.', 'The lid clamps the cooler – that first.'], ['Тръбата за сгъстен въздух влиза в него – първо нея.', 'The charge pipe goes into it – that first.']),
];

const hot: AssemblyStep[] = [
  step('rearPosts', ['rearCase'], ['Опорите се завинтват през задния капак – първо него.', 'The posts are bolted through the timing case – that first.'], ['Турбокомпресорът стои върху тях – първо подпорите му.', 'The turbocharger stands on them – its struts first.']),
  step('turboStruts', ['rearPosts'], ['Подпорите стъпват върху задните опори – първо тях.', 'The struts stand on the rear posts – those first.'], ['Държат лагерния корпус – първо него.', 'They carry the bearing housing – that first.']),
  step('bearingHousing', ['turboStruts'], ['Корпусът се завинтва върху подпорите – първо тях.', 'The housing is bolted onto the struts – those first.'], ['Валът и корпусите от двете страни се държат за него – първо тях.', 'The shaft and the housings on either side hold on to it – those first.']),
  step('turboBearings', ['bearingHousing'], ['Лагерите влизат в корпуса – първо него.', 'The bearings go into the housing – that first.'], ['Валът минава през тях – първо него.', 'The shaft passes through them – that first.']),
  step('heatShield', ['bearingHousing'], ['Щитът се слага откъм турбината, преди вала.', 'The shield goes on at the turbine’s side, before the shaft.'], ['Турбинното колело е пред него – първо вала.', 'The turbine wheel is before it – the shaft first.']),
  step('turboShaft', ['turboBearings', 'heatShield'], ['Валът минава през щита и лагерите – първо тях.', 'The shaft passes through the shield and the bearings – those first.'], ['От другата страна го държи компресорното колело – първо него.', 'The compressor wheel holds it at the other end – that first.']),
  step('backPlate', ['bearingHousing'], ['Плочата затваря корпуса откъм компресора.', 'The plate closes the housing on the compressor’s side.'], ['Компресорното колело е пред нея – първо него.', 'The compressor wheel is before it – that first.']),
  step('compressorWheel', ['turboShaft', 'backPlate'], ['Колелото се стяга с гайка в края на вала – първо вала и плочата зад него.', 'The wheel is clamped by a nut at the end of the shaft – the shaft and the plate behind it first.'], ['Корпусът го обхваща – първо него.', 'The housing goes round it – that first.']),
  step('compressorHousing', ['compressorWheel'], ['Корпусът се надява върху колелото – първо него.', 'The housing slips over the wheel – that first.'], ['Държат го скобата и тръбите – първо тях.', 'The clamp and the pipes hold it – those first.']),
  step('turbineHousing', ['turboShaft'], ['Корпусът се надява върху турбинното колело – първо вала с него.', 'The housing slips over the turbine wheel – the shaft with it first.'], ['Държат го скобата и изпускателните тръби – първо тях.', 'The clamp and the exhaust pipes hold it – those first.']),
  ...both('exhaust', (s) => ['turbineHousing', ...(s === 'R' ? ['headStudsR', 'railR'] : [])], ['Тръбите свързват главата с турбината – първо двете.', 'The pipes join the head to the turbine – both of those first.'], ['Регулиращият клапан е закрепен за колектора – първо него.', 'The wastegate is fixed to the manifold – that first.']),
  step('tailPipe', ['turbineHousing'], ['Тръбата продължава турбината назад – първо нея.', 'The pipe carries on behind the turbine – that first.'], ['Обходните тръби влизат в нея – първо тях.', 'The bypass pipes go into it – those first.']),
  ...both('gateValve', (s) => [`exhaust${s}`], ['Клапанчето ляга върху леглото в колектора – първо него.', 'The valve rests on the seat in the manifold – that first.'], ['То е вътре в корпуса си – първо него.', 'It is inside its housing – that first.']),
  ...both('wastegate', (s) => [`gateValve${s}`, 'tailPipe'], ['Корпусът се затваря над клапанчето, а тръбата му влиза в изпускателната.', 'The housing closes over the valve, and its pipe goes into the tail pipe.']),
  step('chargePipe', ['lid', 'compressorHousing'], ['Тръбата свързва компресора с капака на колектора – първо двата.', 'The pipe joins the compressor to the lid of the plenum – both first.']),
  step('clamps', ['compressorHousing', 'turbineHousing', 'exhaustR', 'exhaustL', 'tailPipe', 'wastegateR', 'wastegateL', 'chargePipe'], ['Скобите стягат корпусите и тръбите един към друг – първо всички тях.', 'The clamps hold the housings and the pipes together – all of those first.']),
  step('turboLines', ['bearingHousing', 'compressorHousing', 'wastegateR', 'wastegateL'], ['Маркучите свързват лагерния корпус, компресора и регулиращите клапани – първо тях.', 'The hoses join the bearing housing, the compressor and the wastegates – those first.']),
  step('intakeDuct', ['compressorHousing', 'chargePipe', 'lid'], ['Тръбопроводът минава над всичко и влиза в компресора – затова е сред последните.', 'The duct passes over everything into the compressor – so it is among the last.']),
];

const lines: AssemblyStep[] = [
  step('filter', ['pumpHousing'], ['Филтърът се завива до помпите – първо тях.', 'The filter is screwed on beside the pumps – those first.'], ['Тръбите са закачени за него – първо тях.', 'The pipes are joined to it – those first.']),
  step('oilTank', ['frontCase'], ['Резервоарът стои пред предния капак – първо него.', 'The tank stands before the front case – that first.'], ['Тръбите и отдушниците са закачени за него – първо тях.', 'The pipes and the breathers are joined to it – those first.']),
  step('oilPipes', ['pumpRotors', 'pumpOuters', 'filter', 'oilTank', 'bearingHousing'], ['Маркучите свързват помпите, филтъра, резервоара и турбото – първо всички тях.', 'The hoses join the pumps, the filter, the tank and the turbocharger – all of those first.']),
  step('waterPipes', ['waterHousing', 'headStudsR', 'machineHousing'], ['Маркучите тръгват от главите и водната помпа – първо тях.', 'The hoses start from the heads and the water pump – those first.']),
  step('breathers', ['camCoverR', 'oilTank'], ['Маркучите свързват капаците на главите с резервоара – първо тях.', 'The hoses join the cam covers to the tank – those first.']),
  step('fuelFeed', ['fuelPumpR'], ['Маркучът носи гориво до двете помпи – първо тях.', 'The hose takes fuel to the two pumps – those first.']),
  step('sensors', ['caseBolts', 'rearCase', 'plenum', 'tailPipe'], ['Датчиците се завиват в готовите части – първо тях.', 'The sensors are screwed into the finished parts – those first.'], ['Кабелният сноп е закачен за тях – първо него.', 'The loom is plugged into them – that first.']),
  step('drivers', ['lid'], ['Кутиите се завинтват върху капака на колектора – първо него.', 'The boxes are screwed onto the lid of the plenum – that first.'], ['Кабелните снопове са включени в тях – първо тях.', 'The looms are plugged into them – those first.']),
  step('harnessR', ['drivers', 'coilsR', 'railR', 'sensors', 'throttlesR'], ['Снопът се закача за управлението, бобините, дюзите и датчиците – първо тях.', 'The loom is plugged into the drivers, the coils, the injectors and the sensors – those first.']),
  step('harnessL', ['drivers', 'sensors', 'bearingHousing', 'machineHousing'], ['Снопът се закача за управлението, датчиците, турбото и електрическата машина – първо тях.', 'The loom is plugged into the drivers, the sensors, the turbocharger and the electric machine – those first.']),
  step('highVoltage', ['machinePlate'], ['Кабелите се включват накрая, когато машината е затворена: до тях се работи само без напрежение.', 'The cables are joined last, once the machine is closed: nobody works near them with the voltage on.']),
];

export const assembly: AssemblyDef = { parTimeSec: 520, steps: [...bank, ...timing, ...front, ...top, ...hot, ...lines] };
