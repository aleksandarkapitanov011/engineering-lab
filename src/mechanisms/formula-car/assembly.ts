/** Assembly: the bodywork goes onto the survival cell with its suspension (`fixed`); the wheels come last. */
import type { AssemblyDef, AssemblyStep } from '../../core/types';

const L = (bg: string, en: string) => ({ bg, en });
type Text = [string, string];
const step = (partId: string, requires: string[], hint: Text, removeHint?: Text): AssemblyStep => ({ partId, requires, hint: L(...hint), ...(removeHint ? { removeHint: L(...removeHint) } : {}) });
const both = (id: string, requires: (side: string) => string[], hint: Text, removeHint?: Text): AssemblyStep[] => ['R', 'L'].map((s) => step(id + s, requires(s), hint, removeHint));

const UNDER_COVER: Text = ['Капакът на двигателя я притиска – първо него.', 'The engine cover holds it down – that first.'];

export const assembly: AssemblyDef = {
  parTimeSec: 200,
  steps: [
    step('floor', [], ['Колата е на стойки: дъното се вдига отдолу и се завинтва за носещото тяло. Всичко друго ляга върху него.', 'The car stands on trestles: the floor is lifted from below and bolted to the survival cell. Everything else rests on it.'], ['Кутиите, дъската и дифузорът са закрепени за дъното – първо тях.', 'The pods, the plank and the diffuser are fixed to the floor – those first.']),
    step('plank', ['floor'], ['Дъската се завинтва под дъното – първо дъното.', 'The plank is screwed on under the floor – the floor first.']),
    step('diffuser', ['floor'], ['Дифузорът продължава дъното назад – първо дъното.', 'The diffuser carries the floor on to the back – the floor first.']),
    step('crashBox', [], ['Удароопорната част се закача за корпуса на скоростната кутия.', 'The crash structure is bolted to the casing of the gearbox.'], ['Крилото и изпускателната тръба стоят върху нея – първо тях.', 'The wing and the exhaust pipe stand on it – those first.']),
    step('exhaust', ['crashBox'], ['Тръбата ляга върху удароопорната част – първо нея.', 'The pipe rests on the crash structure – that first.'], ['Капакът на двигателя я покрива – първо него.', 'The engine cover hides it – that first.']),
    step('rearWing', ['crashBox', 'exhaust'], ['Стойката на крилото стъпва върху удароопорната част, а тръбата минава под нея.', 'The wing’s pylon stands on the crash structure, and the pipe runs beneath it.']),
    ...both('pod', () => ['floor'], ['Кутията се закрепва за дъното и за ръба на кабината – първо дъното.', 'The pod is fixed to the floor and to the rim of the cockpit – the floor first.'], UNDER_COVER),
    step('engineCover', ['podR', 'podL', 'exhaust'], ['Капакът е отгоре: ръбовете му лягат върху страничните кутии, а тръбата вече трябва да е на място.', 'The cover goes on top: its edges rest on the side pods, and the pipe must already be in place.'], ['Перката, подпорите и камерата са върху капака – първо тях.', 'The fin, the struts and the camera stand on the cover – those first.']),
    step('engineFin', ['engineCover'], ['Перката влиза в гребена на капака – първо капака.', 'The fin fits into the ridge of the cover – the cover first.']),
    step('hoop', ['engineCover'], ['Подпорите минават през отвора на капака – първо капака.', 'The struts pass through the opening of the cover – the cover first.']),
    step('camera', ['engineCover'], ['Камерата се закрепва върху капака – първо капака.', 'The camera is fixed on top of the cover – the cover first.']),
    ...both('bodyWinglets', (s) => [`pod${s}`, 'engineCover'], ['Крилцата стъпват върху страничната кутия – първо нея и капака до нея.', 'The winglets stand on the side pod – that and the cover beside it first.'], ['Огледалото се опира на тях – първо него.', 'The mirror rests on them – that first.']),
    ...both('mirrors', (s) => [`bodyWinglets${s}`], ['Огледалото стъпва до кабината, а външният му край ляга върху крилцата – първо тях.', 'The mirror stands beside the cockpit, and its outer end rests on the winglets – those first.']),
    step('halo', [], ['Дъгата се завинтва в три точки за носещото тяло.', 'The halo is bolted to the survival cell at three points.'], ['Подглавникът и ветробранът са под нея – първо тях.', 'The headrest and the wind deflector are beneath it – those first.']),
    step('windscreen', ['halo'], ['Ветробранът се напасва зад средната подпора на дъгата – първо дъгата.', 'The deflector is fitted behind the halo’s middle strut – the halo first.']),
    step('headrest', ['halo'], ['Подглавникът е последен в кабината: слага се след като пилотът е седнал под дъгата.', 'The headrest is the last thing in the cockpit: it goes in once the driver sits under the halo.']),
    step('probe', [], ['Тръбата се завинтва отгоре на тялото, пред кабината, където въздухът още е чист.', 'The probe is screwed on top of the body ahead of the cockpit, where the air is still clean.']),
    step('nose', [], ['Носът се закача с няколко бързи закопчалки за предната стена на тялото.', 'The nose is held by a few quick fasteners on the front wall of the survival cell.'], ['Крилото виси на носа – първо него.', 'The wing hangs on the nose – that first.']),
    step('frontWing', ['nose'], ['Крилото виси на носа – първо носа.', 'The wing hangs on the nose – the nose first.']),
    ...both('frontWheel', () => [], ['Колелото се надява на главината и се затяга с една гайка.', 'The wheel slides onto the hub and is tightened with one nut.']),
    ...both('rearWheel', () => ['floor'], ['Задното колело е последно: с него до дъното се стига трудно.', 'The rear wheel comes last: with it on, the floor is hard to reach.']),
  ],
};
