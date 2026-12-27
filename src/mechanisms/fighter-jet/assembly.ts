/**
 * Assembly: the jet is built up from its skeleton. What has no step stands ready from the start (parts.ts): the frames,
 * the cockpit tub, the bays, the air ducts, the right engine, the pipes, cables and boxes.
 */
import type { AssemblyDef, AssemblyStep, ToolChoice, Vec3 } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });
type Text = [string, string];
type Step = Pick<AssemblyStep, 'mount' | 'dismount' | 'optional'>;

const step = (partId: string, requires: string[], hint: Text, removeHint?: Text, more: Step = {}): AssemblyStep => ({
  partId,
  requires,
  hint: L(...hint),
  ...(removeHint ? { removeHint: L(...removeHint) } : {}),
  ...more,
});
/** Right and left; `*` in a name stands for the side's letter. How it is done is asked on the right side only. */
const both = (id: string, requires: string[], hint: Text, removeHint?: Text, more: Step = {}): AssemblyStep[] =>
  ['R', 'L'].map((w) => step(id + w, requires.map((r) => r.replace('*', w)), hint, removeHint, w === 'R' ? more : {}));
const way = (ok: boolean, label: Text, why: Text): ToolChoice => ({ ok, label: L(...label), why: L(...why) });

const steps: AssemblyStep[] = [
  // ---------------------------------------------------------------- inside the skeleton
  step(
    'radar',
    [],
    ['Радарът се плъзга отпред върху шарнира си в носа.', 'The radar slides onto its joint in the nose from the front.'],
    ['Обшивката на носа го покрива – първо тялото.', 'The skin of the nose covers it – the fuselage first.'],
    {
      optional: {
        lockedBy: 'fuselage',
        consequence: L(
          'Радарът е забравен. Самолетът не вижда напред, а носът е олекнал: центърът на тежестта се измества назад и устойчивостта намалява. Когато радарът е свален, на мястото му се слага тежест.',
          'The radar was forgotten. The jet cannot see ahead, and its nose has become lighter: the centre of gravity moves back and the jet is less stable. When a radar is out, a weight is put in its place.',
        ),
        stops: [],
      },
    },
  ),
  step(
    'parachute',
    [],
    ['Контейнерът с парашута се слага в опашката, между двигателите.', 'The container with the parachute goes into the tail, between the engines.'],
    ['Обшивката на опашката го покрива – първо тялото.', 'The skin of the tail covers it – the fuselage first.'],
    {
      mount: [
        way(true, ['Сух и сгънат по схемата', 'Dry and folded as the instructions show'], ['Така платът и въжетата излизат едно след друго, без да се оплетат.', 'That way the cloth and the lines come out one after another, without tangling.']),
        way(false, ['Натъпкан плътно, за да се събере', 'Stuffed in tightly so that it fits'], ['Въжетата се оплитат и парашутът излиза на топка, без да се отвори.', 'The lines tangle, and the parachute comes out as a ball without opening.']),
        way(false, ['Още мокър от последното кацане', 'Still wet from the last landing'], ['Мокрият плат замръзва на височина и не се разтваря. Освен това плесенясва и отслабва.', 'Wet cloth freezes at height and does not open. It also grows mould and loses strength.']),
      ],
      optional: {
        lockedBy: 'fuselage',
        consequence: L(
          'Спирачният парашут е забравен. След кацане самолетът спира само с колелата и въздушните спирачки: пробегът е по-дълъг, а дисковете се нагряват повече.',
          'The braking parachute was forgotten. After landing only the wheels and the air brakes stop the jet: it rolls further, and the discs get hotter.',
        ),
        stops: [],
      },
    },
  ),
  ...both(
    'wingTank',
    [],
    ['Клетките на резервоара лягат между ребрата, докато крилото още няма обшивка.', 'The cells of the tank go between the ribs while the wing has no skin yet.'],
    ['Обшивката на крилото го покрива – първо крилото.', 'The skin of the wing covers it – the wing first.'],
    {
      mount: [
        way(true, ['Нови уплътнения и проба с въздух', 'New seals and a test with air'], ['С малко налягане и сапунена вода течът се вижда сега, а не когато резервоарът е пълен с керосин.', 'With a little pressure and soapy water a leak shows now, not when the tank is full of kerosene.']),
        way(false, ['Старите уплътнения, ако изглеждат здрави', 'The old seals, if they look sound'], ['Смачканата гума вече не пружинира и връзката пропуска, щом крилото се огъне.', 'Squashed rubber no longer springs back, and the joint leaks as soon as the wing bends.']),
        way(false, ['Проба направо с керосин', 'A test with kerosene straight away'], ['Ако има теч, парите между ребрата могат да се запалят от една искра.', 'If there is a leak, one spark can set fire to the vapour between the ribs.']),
      ],
      dismount: [
        way(true, ['Източване и продухване, после разкачане', 'Drain and air it, then disconnect'], ['Празният, но непроветрен резервоар е по-опасен от пълния: в него има пари и въздух.', 'An empty tank that has not been aired is more dangerous than a full one: it holds vapour and air.']),
        way(false, ['Източване и веднага сваляне', 'Drain it and take it off at once'], ['Вътре остават пари от керосин, смесени с въздух, които се палят от искра.', 'Kerosene vapour mixed with air stays inside, and a spark sets fire to it.']),
      ],
    },
  ),
  step(
    'spoolL',
    [],
    ['Роторът влиза отзад, преди корпусът да се затвори около него.', 'The rotor goes in from behind, before the casing closes round it.'],
    ['Корпусът е затворен около ротора – първо двигателя.', 'The casing is closed round the rotor – the engine first.'],
  ),
  step(
    'engineL',
    ['spoolL'],
    ['Модулите на корпуса се затварят около ротора – първо ротора.', 'The modules of the casing close round the rotor – the rotor first.'],
    ['Двигателят е под обшивката – първо тялото.', 'The engine is under the skin – the fuselage first.'],
    {
      mount: [
        way(true, ['С количка и подемник, по водачи', 'With a cradle and a hoist, along guides'], ['Около двигателя има само няколко сантиметра. Водачите го пазят от удар в тръбите, докато окачванията поемат тежестта. Десният вече е на място.', 'There are only a few centimetres round the engine. The guides keep it off the pipes until the mounts take the weight. The right one is in place already.']),
        way(false, ['С кран, хванат за форсажната камера', 'With a crane, held by the afterburner'], ['Форсажната камера е тънък лист и се смачква. Двигателят се носи само за окачванията си.', 'The afterburner is thin sheet and gets crushed. An engine is carried by its mounts only.']),
        way(false, ['Първо всички болтове докрай, после тръбите', 'All the bolts fully tight first, then the pipes'], ['Нагрят, двигателят се удължава с милиметри. Задното окачване трябва да остане подвижно по дължина.', 'When hot, the engine grows longer by millimetres. The rear mount has to stay free to move lengthwise.']),
      ],
      dismount: [
        way(true, ['Затваряне на крановете, разкачане, спускане', 'Shut the valves, disconnect, lower it'], ['Горивото и маслото са под налягане. Краищата на тръбите веднага се затварят с капачки, за да не влезе прах.', 'Fuel and oil are under pressure. The ends of the pipes are capped at once to keep dust out.']),
        way(false, ['Спускане, докато кабелите се откачат сами', 'Lower it until the cables come off by themselves'], ['Куплунгите се чупят, а скъсана жица се открива трудно.', 'The plugs break, and a torn wire is hard to find.']),
      ],
    },
  ),

  // ---------------------------------------------------------------- the skin
  step(
    'fuselage',
    ['wingTankR', 'wingTankL', 'engineL'],
    ['Тялото затваря двигателите и пътя към резервоарите в крилата – първо тях.', 'The fuselage closes in the engines and the way to the wing tanks – those first.'],
    ['На тялото още има закачени части. Свалете крилата, опашката, колесника и кабината.', 'Parts are still fixed to the fuselage. Take off the wings, the tail, the landing gear and what is in the cockpit.'],
    {
      mount: [
        way(true, ['Нитове с уплътнител в отворите', 'Rivets with sealant in the holes'], ['Нитът запълва отвора и носи с целия си диаметър. В завода обшивката се занитва преди двигателите, а те влизат през капаци; тук е по-късно, за да се види вътрешността.', 'A rivet fills its hole and carries with its full width. In the factory the skin is riveted before the engines, which go in through hatches; here it comes later, so that the inside can be seen.']),
        way(false, ['Заваряване по ръбовете', 'Welding along the edges'], ['Якостта на тези алуминиеви сплави идва от закаляване. Край заварката тя се губи, а тънкият лист се измята.', 'These aluminium alloys get their strength from heat treatment. Beside a weld it is lost, and the thin sheet warps.']),
        way(false, ['Само лепило', 'Glue only'], ['Лепилото разпределя силата добре, но ако се отлепи в единия край, нищо не спира отлепването нататък.', 'Glue spreads the load well, but once it lets go at one end, nothing stops it from peeling on.']),
      ],
    },
  ),
  ...both(
    'wing',
    ['fuselage', 'wingTank*'],
    ['Крилото се плъзга отстрани върху ребрата и се закрепва за корена на тялото – първо тялото и резервоара.', 'The wing slides over the ribs from the side and is fixed to its root on the fuselage – the fuselage and the tank first.'],
    ['На крилото още има подвижни повърхности, а килът стъпва до корена му – първо тях.', 'Its moving surfaces are still on the wing, and the fin stands beside its root – those first.'],
    {
      mount: [
        way(true, ['Точни болтове, стегнати с динамометричен ключ', 'Close-fitting bolts, tightened with a torque wrench'], ['Болтът лежи в отвора почти без хлабина, затова всички носят заедно и дупките не се разбиват.', 'The bolts sit in their holes almost without play, so all of them share the load and the holes do not wear.']),
        way(false, ['Болтове с хлабина, за да влизат лесно', 'Bolts with play, so that they go in easily'], ['Силата се поема от един-два болта. Крилото мърда при всеки порив и отворите се напукват от умора.', 'One or two bolts take all the load. The wing shifts with every gust, and fatigue cracks start at the holes.']),
        way(false, ['Колкото може по-силно, с удължител', 'As tight as possible, with a pipe on the spanner'], ['Претегленият болт вече е разтеглен и се къса при по-малко натоварване.', 'An overtightened bolt has already been stretched and breaks at a smaller load.']),
      ],
    },
  ),
  ...both('fin', ['fuselage', 'wing*'], ['Килът се закрепва за тялото и долният му ръб стига до корена на крилото – първо крилото.', 'The fin is fixed to the fuselage, and its lower edge reaches the wing root – the wing first.'], ['Кормилото още е на него – първо кормилото.', 'The rudder is still on it – that first.']),
  ...both(
    'stab',
    ['fuselage'],
    ['Стабилизаторът се надява отстрани на вала, около който се върти целият.', 'The stabiliser slides from the side onto the shaft about which it turns as a whole.'],
    undefined,
    {
      mount: [
        way(true, ['Грес по вала, после гайка с осигуровка', 'Grease on the shaft, then a nut with a lock'], ['Валът се върти непрекъснато по малко. Гресата пази лагерите, а осигуровката не дава на гайката да се развие.', 'The shaft keeps turning a little all the time. The grease protects the bearings, and the lock keeps the nut from working loose.']),
        way(false, ['На сухо, за да не се цапа', 'Dry, to keep it clean'], ['Без грес повърхностите се протриват от малките движения и валът започва да заяжда.', 'Without grease the small movements wear the surfaces, and the shaft begins to stick.']),
        way(false, ['Гайка без осигуровка', 'A nut without a lock'], ['Вибрациите я развиват. Без стабилизатора самолетът не може да се управлява.', 'Vibration undoes it. Without its stabiliser the jet cannot be controlled.']),
      ],
    },
  ),
  ...both('intake', ['fuselage'], ['Въздухозаборникът се закрепва под корена на крилото и продължава във въздушния канал – първо тялото.', 'The intake is fixed under the wing root and leads into the air duct – the fuselage first.'], ['Колесникът и соплото пречат – първо тях.', 'The landing gear and the nozzle are in the way – those first.']),
  ...both(
    'nozzle',
    ['fuselage', 'intake*'],
    ['Соплото се плъзга отзад върху форсажната камера; отпред опира в гондолата на двигателя, която продължава въздухозаборника.', 'The nozzle slides onto the afterburner from behind; in front it meets the engine’s nacelle, which carries on from the intake.'],
    undefined,
    {
      mount: [
        way(true, ['С паста за висока температура по болтовете', 'With high-temperature paste on the bolts'], ['До соплото металът става изключително горещ. Пастата пази резбата да не се спече, за да може после да се развие.', 'The metal beside the nozzle gets extremely hot. The paste keeps the threads from seizing, so that they can be undone later.']),
        way(false, ['С обикновена грес', 'With ordinary grease'], ['Гресата изгаря още при първия полет и болтовете се спичат.', 'The grease burns off on the first flight, and the bolts seize.']),
        way(false, ['С гумен пръстен за уплътнение', 'With a rubber ring as a seal'], ['Гумата не издържа и на половината от тази температура. Тук уплътнява метал върху метал.', 'Rubber does not stand even half this temperature. Here metal seals against metal.']),
      ],
    },
  ),
  step('louvres', ['fuselage'], ['Жалузите лягат в отворите отгоре на тялото – първо тялото.', 'The louvres go into the openings on top of the fuselage – the fuselage first.']),
  step('airBrakes', ['fuselage'], ['Плочите се закачат на шарнирите в опашката – първо тялото.', 'The plates hang on their hinges in the tail – the fuselage first.']),
  step(
    'antennas',
    ['fuselage'],
    ['Антените се завинтват върху обшивката – първо тялото.', 'The antennas are screwed onto the skin – the fuselage first.'],
    undefined,
    {
      mount: [
        way(true, ['Върху почистен до метал кръг', 'On a ring cleaned to bare metal'], ['Обшивката е част от антената: основата трябва да има електрически контакт с нея. Ръбът се уплътнява след това.', 'The skin is part of the antenna: the base has to touch it electrically. The edge is sealed afterwards.']),
        way(false, ['Върху боята, за да не ръждясва', 'On the paint, against corrosion'], ['Боята изолира. Радиовръзката отслабва и шуми.', 'Paint insulates. The radio becomes weak and noisy.']),
      ],
    },
  ),
  step('probes', ['fuselage'], ['Датчиците се завинтват отстрани на носа – първо тялото.', 'The probes are screwed onto the sides of the nose – the fuselage first.']),
  step('beacons', ['fuselage'], ['Маяците се завинтват върху обшивката – първо тялото.', 'The beacons are screwed onto the skin – the fuselage first.']),

  // ---------------------------------------------------------------- what moves on the wings and the tail
  ...both('slat', ['wing*'], ['Предкрилникът се закача на релсите по предния ръб на крилото – първо крилото.', 'The slat hangs on the tracks along the wing’s leading edge – the wing first.']),
  ...both('flap', ['wing*'], ['Задкрилката се закача на шарнирите на крилото, до тялото – първо крилото.', 'The flap hangs on the hinges of the wing, next to the body – the wing first.'], ['Елеронът до нея закрива края ѝ – първо него.', 'The aileron beside it covers its end – that first.']),
  ...both(
    'aileron',
    ['wing*', 'flap*'],
    ['Елеронът е до външния край на задкрилката – първо нея, за да се нагласи междината.', 'The aileron sits at the outer end of the flap – the flap first, to set the gap.'],
    undefined,
    {
      mount: [
        way(true, ['Болт с гайка и шплент, после проба с лоста', 'A bolt with a nut and a split pin, then a test with the stick'], ['Шплентът не дава на гайката да се развие. Пробата показва, че лост наляво вдига левия елерон, а не десния.', 'The split pin keeps the nut from undoing. The test shows that stick to the left raises the left aileron, not the right one.']),
        way(false, ['Болт с гайка, проба не е нужна', 'A bolt with a nut, no test needed'], ['Разменени връзки обръщат управлението: самолетът се накланя на другата страна още при отлепването.', 'Swapped connections reverse the controls: the jet rolls the other way as soon as it leaves the ground.']),
        way(false, ['Занитване на пръта за елерона', 'Riveting the rod to the aileron'], ['Връзката трябва да се върти и да се сваля при проверка. Нитът не позволява нито едното.', 'The joint has to turn, and to come apart for checks. A rivet allows neither.']),
      ],
    },
  ),
  ...both('rudder', ['fin*'], ['Кормилото се закача на шарнирите по задния ръб на кила – първо кила.', 'The rudder hangs on the hinges along the fin’s trailing edge – the fin first.']),

  // ---------------------------------------------------------------- the landing gear (the jet stands on jacks)
  step('noseLeg', ['intakeR', 'intakeL'], ['Самолетът е на крикове. Въздухозаборниците влизат отпред и отдолу, където после стои кракът – първо тях.', 'The jet stands on jacks. The intakes go in from the front and below, where the leg stands later – those first.'], ['Колелата още са на крака – първо тях.', 'The wheels are still on the leg – those first.']),
  ...both(
    'mainLeg',
    ['intake*'],
    ['Кракът виси до въздухозаборника и му пречи да влезе – първо въздухозаборника.', 'The leg hangs beside the intake and keeps it from going in – the intake first.'],
    ['Колелото още е на крака – първо колелото.', 'The wheel is still on the leg – that first.'],
    {
      mount: [
        way(true, ['Първо масло, после азот под налягане', 'Oil first, then nitrogen under pressure'], ['Газът е пружината, а маслото, което минава през малък отвор, поглъща удара. И двете трябва да са точно колкото е нужно.', 'The gas is the spring, and the oil pushed through a small hole takes up the shock. Both have to be in the right amount.']),
        way(false, ['Само масло, без газ', 'Oil only, no gas'], ['Маслото почти не се свива. Без газ кракът е твърд прът и ударът отива в тялото.', 'Oil hardly compresses. Without gas the leg is a stiff rod, and the shock goes into the fuselage.']),
        way(false, ['Масло и сгъстен въздух', 'Oil and compressed air'], ['При силно свиване кислородът във въздуха може да запали маслените пари. Затова се ползва азот.', 'Under strong compression the oxygen in the air can set fire to the oil vapour. That is why nitrogen is used.']),
      ],
      dismount: [
        way(true, ['Първо се изпуска азотът', 'Let the nitrogen out first'], ['Газът е под високо налягане и може да изстреля буталото като снаряд.', 'The gas is under high pressure and can shoot the piston out.']),
        way(false, ['Направо се развиват болтовете', 'Undo the bolts straight away'], ['Кракът е заредена пружина: щом се отпусне, се разгъва изведнъж.', 'The leg is a loaded spring: once set free, it extends all at once.']),
      ],
    },
  ),
  step(
    'noseWheels',
    ['noseLeg'],
    ['Колелата се надяват на оста на крака – първо крака.', 'The wheels slide onto the axle of the leg – the leg first.'],
    ['Вратите пречат – първо тях.', 'The doors are in the way – those first.'],
    {
      mount: [
        way(true, ['Гуми, напълнени с азот', 'Tyres filled with nitrogen'], ['Азотът е сух и не поддържа горене. Във въздуха има влага, която замръзва на височина, и кислород, който пали нагрятата гума.', 'Nitrogen is dry and does not feed a fire. Air holds moisture, which freezes at height, and oxygen, which lets a hot tyre burn.']),
        way(false, ['Гуми, напълнени с въздух от компресор', 'Tyres filled with air from a compressor'], ['Компресорът вкарва влага и масло. При силно нагряване сместа вътре може да се взриви.', 'A compressor puts in moisture and oil. When very hot, the mixture inside can explode.']),
        way(false, ['По-меки гуми за по-плавно кацане', 'Softer tyres for a smoother landing'], ['Меката гума се огъва повече, прегрява и се разслоява при висока скорост. Плавността идва от крака.', 'A soft tyre flexes more, overheats and comes apart at high speed. The leg gives the smoothness.']),
      ],
    },
  ),
  ...both(
    'wheel',
    ['mainLeg*'],
    ['Колелото се надява на оста на крака, а дисковете на спирачката влизат в каналите на джантата – първо крака.', 'The wheel slides onto the axle of the leg, and the brake discs go into the slots of the rim – the leg first.'],
    ['Вратите пречат – първо тях.', 'The doors are in the way – those first.'],
    {
      mount: [
        way(true, ['С динамометричен ключ, докато колелото се върти', 'With a torque wrench while the wheel turns'], ['Въртенето намества ролките в лагера. После гайката се отпуска, затяга се с предписания момент и се осигурява.', 'Turning lets the rollers settle in the bearing. Then the nut is backed off, tightened to the given torque and locked.']),
        way(false, ['С ударен гайковерт', 'With an impact wrench'], ['Моментът не се знае, а ударите оставят следи по пътечките на лагера. Той прегрява и блокира.', 'The torque is unknown, and the blows mark the bearing’s races. It overheats and locks up.']),
        way(false, ['На ръка, за да се върти леко', 'By hand, so that it turns easily'], ['Хлабавият лагер клати колелото, дисковете бият и гайката се развива.', 'A loose bearing lets the wheel wobble, the discs run out of true and the nut undoes.']),
      ],
      dismount: [
        way(true, ['Първо се спуска налягането в гумата', 'Let the pressure out of the tyre first'], ['Джантата е от две половини, стегнати с болтове. Ако някой е скъсан, налягането ги разхвърля при развиването.', 'The rim is two halves held by bolts. If one is broken, the pressure throws them apart when the wheel is undone.']),
        way(false, ['Направо се развива гайката', 'Undo the nut straight away'], ['Пълната гума е опасна: ако джантата е пукната, половинките ѝ изхвърчат, щом оста ги пусне.', 'A full tyre is dangerous: if the rim is cracked, its halves fly apart once the axle lets go of them.']),
        way(false, ['Веднага след кацане, докато е топло', 'Right after landing, while it is hot'], ['Спирачките са много горещи, а топлината тепърва стига до гумата. Изчаква се да изстинат.', 'The brakes are very hot, and the heat is still on its way to the tyre. One waits until they have cooled.']),
      ],
    },
  ),
  step('noseDoors', ['noseWheels'], ['Вратите са след колелата: с тях до оста се стига трудно.', 'The doors come after the wheels: with them on, the axle is hard to reach.']),
  ...both('mainDoor', ['wheel*'], ['Вратите са след колелото: с тях до оста се стига трудно.', 'The doors come after the wheel: with them on, the axle is hard to reach.'], ['Фаровете са на голямата врата – първо тях.', 'The lights are on the big door – those first.']),
  step(
    'lights',
    ['mainDoorR', 'mainDoorL'],
    ['Фаровете се завинтват върху големите врати – първо вратите.', 'The lights are screwed onto the big doors – the doors first.'],
    undefined,
    {
      mount: [
        way(true, ['Насочване по знак на стената', 'Aiming at a mark on the wall'], ['Самолетът стои нивелиран на известно разстояние. Така лъчът пада на пистата точно там, където гледа пилотът.', 'The jet stands level at a known distance. So the beam falls on the runway just where the pilot looks.']),
        way(false, ['На око, при първото нощно кацане', 'By eye, on the first night landing'], ['Тогава вече е късно: ако лъчът свети нависоко, пистата се вижда чак при допира.', 'By then it is too late: if the beam points too high, the runway shows only at touch-down.']),
      ],
    },
  ),

  // ---------------------------------------------------------------- the cockpit
  step('sight', ['fuselage'], ['Прицелната глава се завинтва върху таблото, преди да се затвори кабината, но след тялото.', 'The head-up display is screwed onto the panel before the cockpit is closed, but after the fuselage.'], ['Предното стъкло е над нея – първо стъклото.', 'The windscreen is over it – the glass first.']),
  step(
    'seat',
    ['fuselage'],
    ['Креслото се спуска отгоре по релсите си – първо тялото.', 'The seat is lowered from above along its rails – the fuselage first.'],
    ['Капакът е над креслото – първо него.', 'The canopy is over the seat – that first.'],
    {
      mount: [
        way(true, ['С поставени предпазни щифтове', 'With the safety pins in'], ['В креслото има барутни заряди. Щифтовете с червени лентички се махат последни, точно преди полет, и се броят.', 'There are explosive charges in the seat. The pins with their red ribbons come out last, just before the flight, and are counted.']),
        way(false, ['Без щифтове, за да е готово', 'Without the pins, so that it is ready'], ['Едно закачане на ръкохватката изстрелва креслото, докато до него работят хора.', 'If the handle catches on anything, the seat fires while people are working beside it.']),
        way(false, ['Щифтовете се слагат после', 'The pins go in afterwards'], ['Най-опасно е точно при спускането: тогава креслото се движи и може да закачи нещо.', 'Lowering it is the most dangerous moment: the seat is moving and may catch on something.']),
      ],
      dismount: [
        way(true, ['Щифтовете на място, после се вдига с кран', 'Pins in, then lift it with a crane'], ['Докато щифтовете са вътре, зарядите не могат да се задействат.', 'While the pins are in, the charges cannot go off.']),
        way(false, ['Вдигане с дръжката между коленете', 'Lifting it by the handle between the knees'], ['Точно тази дръжка изстрелва креслото.', 'That very handle fires the seat.']),
      ],
    },
  ),
  step(
    'rearDeck',
    ['fuselage'],
    ['Капакът с отворите се слага зад креслото, докато кабината е отворена: отдолу е електрониката.', 'The cover with the holes goes behind the seat while the cockpit is open: the electronics are under it.'],
    ['Стъклото на кабината е над него – първо стъклото.', 'The canopy is over it – that first.'],
    {
      mount: [
        way(true, ['Преброяване на инструментите, после капакът', 'Count the tools, then put on the cover'], ['Забравен ключ отдолу може да заклини управлението или да направи късо. Затова всеки инструмент има място в куфара.', 'A spanner left underneath can jam the controls or cause a short circuit. That is why every tool has its place in the box.']),
        way(false, ['Затваряне веднага, за да не влезе прах', 'Close it at once to keep dust out'], ['Прахът е малка беда. Забравеният инструмент се движи при всяко рязко завиване.', 'Dust is a small trouble. A forgotten tool moves about in every hard turn.']),
      ],
    },
  ),
  step(
    'windscreen',
    ['fuselage', 'sight'],
    ['Стъклото затваря достъпа до прицелната глава – първо нея.', 'The glass closes the way to the head-up display – that first.'],
    ['Капакът и датчикът опират в рамката на стъклото – първо тях.', 'The canopy and the sensor close against the windscreen’s frame – those first.'],
    {
      mount: [
        way(true, ['Кръстосано, на няколко пъти', 'Crosswise, in several rounds'], ['Така рамката притиска стъклото равномерно и в него не остава напрежение.', 'That way the frame presses the glass evenly, and no stress is left in it.']),
        way(false, ['Болт по болт, направо докрай', 'Bolt after bolt, straight to the end'], ['Стъклото се огъва към първия болт. Напрежението остава и то се пука при студ или удар.', 'The glass bends towards the first bolt. The stress stays, and it cracks in the cold or when hit.']),
      ],
    },
  ),
  step('sensor', ['fuselage', 'windscreen'], ['Датчикът стои пред стъклото и се уплътнява към рамката му – първо стъклото.', 'The sensor stands in front of the windscreen and is sealed against its frame – the glass first.']),
  step(
    'canopy',
    ['seat', 'rearDeck', 'windscreen'],
    ['Капакът е последен в кабината: креслото влиза през отвора му, а той се уплътнява към предното стъкло.', 'The canopy comes last in the cockpit: the seat goes in through its opening, and it seals against the windscreen.'],
    undefined,
    {
      mount: [
        way(true, ['Ново уплътнение и проба с налягане', 'A new seal and a pressure test'], ['На височина в кабината налягането е по-високо от навън. Пробата на земята показва дали уплътнението държи.', 'At height the pressure in the cockpit is higher than outside. The test on the ground shows whether the seal holds.']),
        way(false, ['Почистване на стъклото с разтворител', 'Cleaning the glass with solvent'], ['Акрилното стъкло се покрива с малки пукнатини от разтворители. Мие се с вода и мек сапун.', 'Solvents cover acrylic glass with tiny cracks. It is washed with water and mild soap.']),
        way(false, ['Силикон вместо уплътнение', 'Silicone instead of a seal'], ['Капакът трябва да се отваря за секунда. Залепен, той затваря пилота вътре.', 'The canopy has to open within a second. Glued down, it traps the pilot inside.']),
      ],
    },
  ),
];

export const assembly: AssemblyDef = { parTimeSec: 270, steps };

/**
 * Where a part comes from, mm in the jet's frame (the right one of a pair; the left one is its mirror image). Chosen with
 * the collision audit: on these ways a part touches only its own seat, except the shells that slide over the skeleton.
 */
const WAY: Record<string, [number, number, number]> = {
  radar: [250, 0, 0],
  parachute: [0, 1500, 0],
  wingTank: [0, 1500, 0],
  spoolL: [-2500, 0, 0],
  engineL: [-1000, -2000, 0],
  fuselage: [0, 3000, 0],
  wing: [0, 0, 2200],
  fin: [-700, 1700, 170],
  stab: [0, 0, 1600],
  intake: [1100, -1100, 0],
  nozzle: [-1400, 0, 0],
  louvres: [0, 1200, 0],
  airBrakes: [0, 900, 0],
  antennas: [0, 0, 900],
  probes: [0, -900, 0],
  beacons: [-900, 0, 0],
  slat: [1000, 300, 500],
  flap: [-1100, 0, 0],
  aileron: [-1100, 0, 0],
  rudder: [-1100, 0, 330],
  noseLeg: [0, -1000, 0],
  mainLeg: [0, -700, 700],
  noseWheels: [0, -900, 0],
  wheel: [0, 0, 1200],
  noseDoors: [0, -900, 0],
  mainDoor: [0, -800, 0],
  lights: [900, 0, 0],
  sight: [300, 1000, 0],
  seat: [0, 1500, 0],
  rearDeck: [0, 1200, 0],
  windscreen: [700, 1200, 0],
  sensor: [700, 900, 0],
  canopy: [-300, 1500, 0],
};

const mounted = new Set(steps.map((s) => s.partId));
/** What the game needs to know about a part: that it stands ready, or the way it comes in (scene units; `unit` per mm). */
export function gameSpec(id: string, unit: number): { fixed: true } | { fixed: false; approach: Vec3 } {
  if (!mounted.has(id)) return { fixed: true };
  const mirrored = !WAY[id] && id.endsWith('L');
  const [x, y, z] = WAY[id] ?? WAY[id.slice(0, -1)];
  return { fixed: false, approach: [x * unit, y * unit, (mirrored ? -z : z) * unit] };
}
