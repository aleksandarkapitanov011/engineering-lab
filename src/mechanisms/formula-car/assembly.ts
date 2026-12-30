/** Assembly: the right-hand suspension joint by joint (the left one is on the car already, `fixed`), then the bodywork; the wheels come last. */
import type { AssemblyDef, AssemblyStep } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });
type Text = [string, string];
const step = (partId: string, requires: string[], hint: Text, removeHint?: Text): AssemblyStep => ({ partId, requires, hint: L(...hint), ...(removeHint ? { removeHint: L(...removeHint) } : {}) });
const both = (id: string, requires: (side: string) => string[], hint: Text, removeHint?: Text): AssemblyStep[] => ['R', 'L'].map((s) => step(id + s, requires(s), hint, removeHint));

const UNDER_COVER: Text = ['Капакът на двигателя я притиска – първо него.', 'The engine cover holds it down – that first.'];

/** Steps of the right corner of an axle: `rod` is its track rod or toe link, `inner` what the rod is joined to. */
function corner(axle: 'front' | 'rear', rod: string, inner: string[], rodHint: Text): AssemblyStep[] {
  const id = (name: string): string => `${axle}${name}R`;
  return [
    step(id('Rocker'), [], ['Кобилицата се плъзва на лагерите си, а торсионната пружина минава през нея и влиза в далечната опора.', 'The rocker slides onto its bearings, and the torsion spring passes through it into the far socket.'], ['За кобилицата са закачени тласкащият прът, общият елемент и щангата – първо тях.', 'The pushrod, the heave element and the anti-roll bar are joined to the rocker – those first.']),
    step(`${axle}Heave`, [id('Rocker')], ['Елементът свързва двете кобилици – дясната трябва да е на място.', 'The element joins the two rockers – the right one must be in place.']),
    step(`${axle}RollBar`, [id('Rocker')], ['Връзките на щангата влизат в двете кобилици – първо дясната.', 'The links of the bar fit into the two rockers – the right one first.']),
    step(id('UpperArm'), [], ['Двата края на горната вилица се закрепват за корпуса.', 'The two ends of the upper wishbone are fixed to the body.'], ['Шенкелът виси на вилицата – първо него.', 'The upright hangs on the wishbone – that first.']),
    step(id('LowerArm'), [], ['Двата края на долната вилица се закрепват за корпуса.', 'The two ends of the lower wishbone are fixed to the body.'], ['Шенкелът стои върху вилицата – първо него.', 'The upright stands on the wishbone – that first.']),
    step(id('Upright'), [id('UpperArm'), id('LowerArm')], ['Шенкелът се хваща за шарнирите на двете вилици – първо тях.', 'The upright is held by the ball joints of the two wishbones – those first.'], ['По шенкела са закачени прътите, въздуховодите и барабанът – първо тях.', 'The rods, the ducts and the drum are fixed to the upright – those first.']),
    step(rod, [...inner, id('Upright')], rodHint),
    step(id('Pushrod'), [id('Rocker'), id('Upright')], ['Прътът стига от шенкела до кобилицата – първо двете.', 'The rod reaches from the upright to the rocker – both of those first.']),
  ];
}
/** Then what goes round the brake, and the hub. */
const outer = (axle: 'front' | 'rear', before: string[]): AssemblyStep[] => [
  step(`${axle}DuctsR`, [`${axle}UprightR`, `${axle}PushrodR`, ...before], ['Въздуховодите се завинтват за шенкела, след като всички пръти са закачени.', 'The ducts are screwed to the upright once all the rods are joined.'], ['Барабанът се опира на тях – първо него.', 'The drum rests on them – that first.']),
  step(`${axle}DrumR`, [`${axle}DuctsR`], ['Барабанът затваря пространството около спирачката – първо въздуховодите.', 'The drum closes the space round the brake – the ducts first.'], ['Главината минава през барабана – първо нея.', 'The hub passes through the drum – that first.']),
  step(`${axle}HubR`, [`${axle}DrumR`], ['Главината влиза отвън, през барабана, в лагера на шенкела.', 'The hub goes in from outside, through the drum, into the bearing of the upright.'], ['Колелото стои върху главината – първо него.', 'The wheel sits on the hub – that first.']),
];

export const assembly: AssemblyDef = {
  parTimeSec: 380,
  steps: [
    step('steeringRack', [], ['Рейката се закрепва напречно в носещото тяло, пред краката на пилота.', 'The rack is fixed across the survival cell, ahead of the driver’s feet.'], ['Валът и кормилният прът са закачени за рейката – първо тях.', 'The column and the track rod are joined to the rack – those first.']),
    step('steeringColumn', ['steeringRack'], ['Зъбното колело в края на вала влиза в рейката – първо нея.', 'The pinion at the end of the column fits into the rack – that first.']),
    ...corner('front', 'trackRodR', ['steeringRack'], ['Кормилният прът свързва рейката с шенкела – първо двете.', 'The track rod joins the rack to the upright – both of those first.']),
    ...outer('front', ['trackRodR']),
    ...corner('rear', 'toeLinkR', [], ['Напречният прът държи посоката на шенкела – първо него.', 'The toe link holds the direction of the upright – the upright first.']),
    step('driveShaftR', ['rearUprightR'], ['Полуоската влиза в шарнира на скоростната кутия и в шенкела – първо шенкела.', 'The drive shaft fits into the joint of the gearbox and into the upright – the upright first.'], ['Обтекателят е около нея – първо него.', 'The cover is round it – that first.']),
    step('shaftCoverR', ['driveShaftR'], ['Обтекателят се затваря около полуоската – първо нея.', 'The cover closes round the drive shaft – that first.']),
    ...outer('rear', ['toeLinkR', 'shaftCoverR']),
    step('floor', [], ['Колата е на стойки: дъното се вдига отдолу и се завинтва за носещото тяло. Всичко друго ляга върху него.', 'The car stands on trestles: the floor is lifted from below and bolted to the survival cell. Everything else rests on it.'], ['Кутиите, дъската и дифузорът са закрепени за дъното – първо тях.', 'The pods, the plank and the diffuser are fixed to the floor – those first.']),
    step('plank', ['floor'], ['Дъската се завинтва под дъното – първо дъното.', 'The plank is screwed on under the floor – the floor first.']),
    step('diffuser', ['floor'], ['Дифузорът продължава дъното назад – първо дъното.', 'The diffuser carries the floor on to the back – the floor first.']),
    step('crashBox', [], ['Удароопорната част се закача за корпуса на скоростната кутия.', 'The crash structure is bolted to the casing of the gearbox.'], ['Крилото и изпускателната тръба стоят върху нея – първо тях.', 'The wing and the exhaust pipe stand on it – those first.']),
    step('engine', ['floor'], ['Двигателят се завинтва отпред за отсека с горивото, отзад за скоростната кутия – и така става част от носещата конструкция. Дъното вече е под него.', 'The engine is bolted to the fuel tank bay in front and to the gearbox behind – and so becomes part of the car’s structure. The floor is already beneath it.'], ['Изпускателната тръба, страничните кутии и капакът са пред него – първо тях.', 'The exhaust pipe, the side pods and the cover are in the way – those first.']),
    step('exhaust', ['crashBox', 'rearHeave', 'rearRollBar', 'engine'], ['Тръбата минава над задните пружини и ляга върху удароопорната част – първо тях.', 'The pipe passes over the rear springs and rests on the crash structure – those first.'], ['Капакът на двигателя я покрива – първо него.', 'The engine cover hides it – that first.']),
    step('rearWing', ['crashBox', 'exhaust'], ['Стойката на крилото стъпва върху удароопорната част, а тръбата минава под нея.', 'The wing’s pylon stands on the crash structure, and the pipe runs beneath it.']),
    ...both('pod', () => ['floor', 'engine'], ['Кутията се закрепва за дъното и за ръба на кабината – първо дъното.', 'The pod is fixed to the floor and to the rim of the cockpit – the floor first.'], UNDER_COVER),
    step('engineCover', ['podR', 'podL', 'exhaust', 'rearPushrodR', 'shaftCoverR'], ['Капакът е отгоре: ръбовете му лягат върху страничните кутии, а тръбата и задното окачване вече трябва да са на място.', 'The cover goes on top: its edges rest on the side pods, and the pipe and the rear suspension must already be in place.'], ['Перката, подпорите и камерата са върху капака – първо тях.', 'The fin, the struts and the camera stand on the cover – those first.']),
    step('engineFin', ['engineCover'], ['Перката влиза в гребена на капака – първо капака.', 'The fin fits into the ridge of the cover – the cover first.']),
    step('hoop', ['engineCover'], ['Подпорите минават през отвора на капака – първо капака.', 'The struts pass through the opening of the cover – the cover first.']),
    step('camera', ['engineCover'], ['Камерата се закрепва върху капака – първо капака.', 'The camera is fixed on top of the cover – the cover first.']),
    ...both('bodyWinglets', (s) => [`pod${s}`, 'engineCover'], ['Крилцата стъпват върху страничната кутия – първо нея и капака до нея.', 'The winglets stand on the side pod – that and the cover beside it first.'], ['Огледалото се опира на тях – първо него.', 'The mirror rests on them – that first.']),
    ...both('mirrors', (s) => [`bodyWinglets${s}`], ['Огледалото стъпва до кабината, а външният му край ляга върху крилцата – първо тях.', 'The mirror stands beside the cockpit, and its outer end rests on the winglets – those first.']),
    step('halo', [], ['Дъгата се завинтва в три точки за носещото тяло.', 'The halo is bolted to the survival cell at three points.'], ['Подглавникът и ветробранът са под нея – първо тях.', 'The headrest and the wind deflector are beneath it – those first.']),
    step('windscreen', ['halo'], ['Ветробранът се напасва зад средната подпора на дъгата – първо дъгата.', 'The deflector is fitted behind the halo’s middle strut – the halo first.']),
    step('headrest', ['halo'], ['Подглавникът е последен в кабината: слага се след като пилотът е седнал под дъгата.', 'The headrest is the last thing in the cockpit: it goes in once the driver sits under the halo.']),
    step('probe', [], ['Тръбата се завинтва отгоре на тялото, пред кабината, където въздухът още е чист.', 'The probe is screwed on top of the body ahead of the cockpit, where the air is still clean.']),
    step('hatch', ['frontHeave', 'frontRollBar', 'frontUpperArmR', 'frontPushrodR'], ['Капакът затваря кобилиците и пружините – първо всичко под него.', 'The hatch closes in the rockers and the springs – everything under it first.']),
    step('nose', ['steeringRack'], ['Носът се закача с няколко бързи закопчалки за предната стена на тялото и затваря рейката зад себе си – първо нея.', 'The nose is held by a few quick fasteners on the front wall of the survival cell and closes in the rack – that first.'], ['Крилото виси на носа – първо него.', 'The wing hangs on the nose – that first.']),
    step('frontWing', ['nose'], ['Крилото виси на носа – първо носа.', 'The wing hangs on the nose – the nose first.']),
    ...both('frontWheel', (s) => (s === 'R' ? ['frontHubR'] : []), ['Колелото се надява на главината и се затяга с една гайка.', 'The wheel slides onto the hub and is tightened with one nut.']),
    ...both('rearWheel', (s) => (s === 'R' ? ['floor', 'rearHubR'] : ['floor']), ['Задното колело е последно: с него до дъното се стига трудно.', 'The rear wheel comes last: with it on, the floor is hard to reach.']),
  ],
};
