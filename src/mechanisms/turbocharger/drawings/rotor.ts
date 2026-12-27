/** Detail drawing of what turns: the shaft with its turbine wheel (2:1) and the compressor wheel from the front (2:1), with the data of the blades. */
import type { DrawingNote } from '../../../core/types';
import type { OrthoSpec } from '../../../three/orthoAxes';
import { hd, comma, dataTable, LT, moreHatches, N, notesBlock, T, vd } from '../../common/drafting';
import { line, note, roughness, sheetEnd, sheetStart, text, titleBlock, view3d } from '../../../ui/svgdraw';
import { datum, fcf } from '../../../ui/gdt';
import { B0, BUSH, CWHEEL, LIMIT, SHAFT, TWHEEL } from '../params';
import { compressorAngle, turbineAngle } from '../wheels';
import { sectionPen } from './section';

const n0 = (v: number): string => comma(v, 0);
export const rotorNotes: Record<string, DrawingNote> = {
  shaft: N(LT('Вал с турбинно колело', 'Shaft with the turbine wheel'), LT('Лятото колело от никелова сплав е заварено челно към стоманения вал. След това валът се шлифова спрямо колелото. Лопатките са завъртени в равнината на чертежа.', 'The cast wheel of nickel alloy is welded end to end to the steel shaft. The shaft is ground after that. The blades are turned into the plane of the drawing.')),
  wheel: N(LT('Компресорно колело отпред', 'The compressor wheel from the front'), LT(`${CWHEEL.main} дълги лопатки и ${CWHEEL.split} къси между тях. Късите почват по-навътре, за да не задръстват входа.`, `${CWHEEL.main} long blades and ${CWHEEL.split} short ones between them. The short ones start further in, so that they do not crowd the inlet.`)),
  journal: N(LT(`ø${SHAFT.d} h6`, `ø${SHAFT.d} h6`), LT(`Шийка за двете плаващи втулки. Между нея и втулката има ${comma(BUSH.gapIn, 2)} mm масло по диаметъра.`, `Journal for the two floating bushes. Between it and the bush there is ${BUSH.gapIn} mm of oil on the diameter.`)),
  neck: N(LT(`ø${comma(SHAFT.neck, 1)}`, `ø${SHAFT.neck}`), LT('Тънката част носи опорната втулка и компресорното колело. Тук напрежението от усукването е най-голямо.', 'The thin part carries the thrust collar and the compressor wheel. The stress from twisting is highest here.')),
  land: N(LT(`ø${SHAFT.sealD}`, `ø${SHAFT.sealD}`), LT('Поясът с канала за уплътнителния пръстен. По-дебел е, за да се заварява колелото върху голяма площ.', 'The land with the groove of the sealing ring. It is thicker so that the wheel is welded over a large area.')),
  wheelD: N(LT(`ø${TWHEEL.d2}`, `ø${TWHEEL.d2}`), LT('Външен диаметър на турбинното колело, където газът влиза.', 'Outside diameter of the turbine wheel, where the gas comes in.')),
  exducer: N(LT(`ø${2 * TWHEEL.r1}`, `ø${2 * TWHEEL.r1}`), LT('Диаметърът на изхода. Колкото е по-голям, толкова повече газ минава, но толкова по-бавно се развърта колелото.', 'The diameter at the outlet. The larger it is, the more gas passes, but the slower the wheel spins up.')),
  length: N(LT('Обща дължина', 'Overall length'), LT('От носа на турбинното колело до края на резбата.', 'From the nose of the turbine wheel to the end of the thread.')),
  ra: N(LT('Грапавост', 'Roughness'), LT('Шийката се полира до Ra 0,2: масленият слой е само няколко стотни от милиметъра.', 'The journal is polished to Ra 0.2: the film of oil is only a few hundredths of a millimetre thick.')),
  data: N(LT('Данни за колелата', 'Data of the wheels'), LT('С тези числа се чертаят лопатките. Ъглите са спрямо равнината през вала.', 'These numbers draw the blades. The angles are against the plane through the shaft.')),
  balance: N(LT('Балансиране', 'Balancing'), LT('Клас G 1 по ISO 21940-11. Колелото, валът и гайката се белязват и се сглобяват пак в същото положение.', 'Grade G 1 to ISO 21940-11. The wheel, the shaft and the nut are marked and go back in the same position.')),
  thread: N(LT('Лява резба', 'Left-hand thread'), LT('Когато валът ускорява, гайката изостава – при лява резба това я стяга.', 'As the shaft speeds up the nut lags behind – with a left-hand thread that tightens it.')),
  stress: N(LT('Проверка на якост', 'Strength check'), LT(`При ${n0(B0.rpm)} min⁻¹: ${n0(B0.sigma)} MPa в отвора на колелото от допустими ${LIMIT.wheelMpa}, ${comma(B0.tau, 1)} MPa усукване в шийката от допустими ${LIMIT.shaftMpa}.`, `At ${n0(B0.rpm)} min⁻¹: ${n0(B0.sigma)} MPa at the bore of the wheel of an allowed ${LIMIT.wheelMpa}, ${B0.tau.toFixed(1)} MPa of twisting in the neck of an allowed ${LIMIT.shaftMpa}.`)),
  title: N(LT('Основен надпис', 'Title block'), LT('Работен чертеж, лист 2 от 3.', 'A detail drawing, sheet 2 of 3.')),
};

export function rotorSvg(): string {
  let s = sheetStart() + moreHatches();
  const k = 2;
  const X = (z: number): number => 164 + k * z;
  const y0 = 100;
  const Y = (r: number): number => y0 - k * r;
  const [w, r, d, n] = [TWHEEL, SHAFT.sealD / 2, SHAFT.d / 2, SHAFT.neck / 2];
  s += note('shaft', sectionPen(X, Y).shaft(), { x: X(w.nose), y: Y(w.r2), w: k * (SHAFT.end - w.nose), h: 2 * k * w.r2 });
  s += line(X(w.nose - 4), y0, X(SHAFT.end + 4), y0, 'center');
  s += text(X(-7), 26, T('Вал с турбинно колело (2:1)', 'Shaft with the turbine wheel (2:1)'), { size: 3.8, cls: 'label' });
  // Sizes.
  s += hd(X(SHAFT.seal0), Y(r), X(SHAFT.seal1), Y(r), Y(17), comma(SHAFT.seal1 - SHAFT.seal0, 0), { outside: true, note: 'land' });
  s += hd(X(SHAFT.seal1), Y(-r), X(SHAFT.step), Y(-d), Y(-21), comma(SHAFT.step - SHAFT.seal1, 1), { note: 'journal' });
  s += hd(X(SHAFT.step), Y(-d), X(SHAFT.end), Y(-n), Y(-21), comma(SHAFT.end - SHAFT.step, 1), { note: 'neck' });
  s += hd(X(w.nose), Y(-w.hub), X(SHAFT.end), Y(-n), Y(-36), comma(SHAFT.end - w.nose, 0), { note: 'length' });
  s += vd(X(w.z2), Y(w.r2), X(w.z2), Y(-w.r2), X(w.nose) - 17, `ø${w.d2}`, { note: 'wheelD', at: 0.3 });
  s += vd(X(w.z1), Y(w.r1), X(w.z1), Y(-w.r1), X(w.nose) - 6, `ø${2 * w.r1}`, { note: 'exducer', at: 0.7 });
  const D = (z: number, h: number, label: string, key: string): string => note(key, line(X(z), Y(h), X(z + 6), Y(h + 7), 'thin') + line(X(z + 6), Y(h + 7), X(z + 6) + (label.length > 6 ? 28 : 17), Y(h + 7), 'thin') + text(X(z + 6) + 1, Y(h + 7) - 1.4, label, { size: 3.4, anchor: 'start' }), { x: X(z + 5), y: Y(h + 7) - 7, w: 20, h: 9 });
  s += D(SHAFT.seal1 - 1, r, `ø${SHAFT.sealD}`, 'land') + D(-1, d, `ø${SHAFT.d} h6`, 'journal') + D(22, n, `ø${comma(SHAFT.neck, 1)}`, 'neck') + D(42, n, `M${comma(SHAFT.neck, 1)}×0,5 LH`, 'thread');
  s += roughness(X(-15), Y(d), '0,2', 'ra') + datum(X(-8), Y(-d), 'A', 'down', 5, 'datum');
  s += fcf(X(-42), Y(33), 'runout', '0,01', ['A'], { to: [X(-46), Y(w.r2 - 0.4)], from: 'left', knee: [X(-46), Y(33) + 3.8], note: 'runout' });
  s += fcf(X(20), Y(22), 'runout', '0,005', ['A'], { to: [X(16), Y(n)], from: 'left', knee: [X(16), Y(22) + 3.8], note: 'runout' });

  // The compressor wheel seen from the front.
  const [vw, vx, vy] = [66, 280, 34];
  const front: OrthoSpec = { dir: 'right', centre: [0, 0, 20], w: vw, h: vw, parts: ['compressorWheel'], ink: {} };
  s += note('wheel', view3d(vx, vy, k, front, 1), { x: vx, y: vy, w: k * vw, h: k * vw });
  const [cx, cy] = [vx + (k * vw) / 2, vy + (k * vw) / 2];
  s += line(cx - 63, cy, cx + 63, cy, 'center') + line(cx, cy - 66, cx, cy + 66, 'center');
  s += text(cx, 26, T('Компресорно колело (2:1)', 'Compressor wheel (2:1)'), { size: 3.8, cls: 'label' });

  const deg = (v: number): string => `${n0(Math.abs(v))}°`;
  s += dataTable(230, 178, T('ДАННИ ЗА КОЛЕЛАТА', 'DATA OF THE WHEELS'), [
    [T('', ''), T('компресор / турбина', 'compressor / turbine'), 'data'],
    [T('външен диаметър', 'outside diameter'), `ø${CWHEEL.d2} / ø${w.d2} mm`, 'data'],
    [T('диаметър при оста (вход / изход)', 'axial end (inlet / outlet)'), `ø${2 * CWHEEL.r1} / ø${2 * w.r1} mm`, 'exducer'],
    [T('лопатки', 'blades'), `${CWHEEL.main} + ${CWHEEL.split} / ${w.main}`, 'wheel'],
    [T('ъгъл при външния ръб', 'angle at the rim'), `${deg(compressorAngle(0))} / ${deg(turbineAngle(0))}`, 'data'],
    [T('ъгъл при оста', 'angle at the axial end'), `${deg(compressorAngle(1))} / ${deg(turbineAngle(1))}`, 'data'],
    [T('дебелина на лопатка', 'thickness of a blade'), `${comma(CWHEEL.blade, 1)} / ${comma(w.blade, 1)} mm`, 'data'],
    [T('напрежение: колело / вал', 'stress: wheel / shaft'), `${n0(B0.sigma)} / ${comma(B0.tau, 0)} MPa`, 'stress'],
  ], [96, 84]);
  s += notesBlock(28, 200, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Балансира се сглобен, G 1 по ISO 21940-11.', '1. Balanced as an assembly, G 1 to ISO 21940-11.'), key: 'balance' },
    { t: T('2. Гайката е с лява резба.', '2. The nut has a left-hand thread.'), key: 'thread' },
    { t: T(`3. Най-много ${LIMIT.rpm / 1000} 000 min⁻¹.`, `3. No more than ${LIMIT.rpm / 1000} 000 min⁻¹.`), key: 'stress' },
  ], 176);
  s += titleBlock(410, 287, { name: T('Вал и колела', 'Shaft and wheels'), material: T('Ni сплав / стомана / Al', 'Ni alloy / steel / Al'), scale: '2:1', number: 'MD-TC-002', author: 'Mechanical Design', date: '2026', sheet: '2/3', mass: '—' });
  return s + sheetEnd();
}
