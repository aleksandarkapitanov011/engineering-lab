/** Detail drawing of the drive rotor: side view (1:2), the lobe profile at full size with its generating circles, and the data of the profile. */
import type { DrawingNote } from '../../../core/types';
import { lobeProfile, lobeRootRadius, lobeTipRadius } from '../../../core/engineering';
import { circle, line, note, part3d, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { A, BRG_FRONT, BRG_REAR, CASE, DISPLACEMENT, GAP, ROTOR } from '../params';

type P2 = [number, number];
const tip = 2 * (lobeTipRadius(ROTOR) - (ROTOR.relief ?? 0));
const root = 2 * (lobeRootRadius(ROTOR) - (ROTOR.relief ?? 0));
const g = A / 4 / ROTOR.lobes;
const twist = Math.round((ROTOR.twist * 180) / Math.PI);

export const rotorNotes: Record<string, DrawingNote> = {
  side: N(LT('Страничен изглед', 'Side view'), LT('Линиите по ротора са върховете на гърбиците. Усукването прави подаването на въздуха по-равномерно и компресора по-тих.', 'The lines along the rotor are the crests of the lobes. The twist makes the air delivery smoother and the supercharger quieter.')),
  profile: N(LT('Профил на гърбиците', 'Lobe profile'), LT(`Епициклоида извън делителната окръжност ø${A} и хипоциклоида вътре в нея. И двете се чертаят от точка на окръжност с радиус ${comma(g, 1)} mm, която се търкаля. Така двата ротора остават на еднаква хлабина във всяко положение.`, `An epicycloid outside the pitch circle ø${A} and a hypocycloid inside it, both drawn by a point of a rolling circle of radius ${g} mm. That keeps the two rotors at the same gap in every position.`)),
  tip: N(LT(`ø${comma(tip, 1)}`, `ø${tip.toFixed(1)}`), LT(`Външният диаметър. Отворът в корпуса е ø${comma(2 * CASE.bore, 1)}.`, `The outside diameter. The bore of the casing is ø${(2 * CASE.bore).toFixed(1)}.`)),
  root: N(LT(`ø${comma(root, 1)}`, `ø${root.toFixed(1)}`), LT('Диаметърът в дъното между две гърбици; там влиза върхът на другия ротор.', 'The diameter at the bottom between two lobes; the tip of the other rotor comes in there.')),
  pitch: N(LT(`Делителна окръжност ø${A}`, `Pitch circle ø${A}`), LT('Двете делителни окръжности се търкалят една по друга без плъзгане – също както при зъбните колела пред тях.', 'The two pitch circles roll on each other without slip – just as those of the gears in front of them do.')),
  length: N(LT(`Дължина ${ROTOR.L}`, `Length ${ROTOR.L}`), LT(`Обемът расте направо с дължината: ${comma(DISPLACEMENT, 2)} l на оборот при ${ROTOR.L} mm.`, `The volume grows in proportion to the length: ${DISPLACEMENT.toFixed(2)} l a turn at ${ROTOR.L} mm.`)),
  overall: N(LT('Обща дължина', 'Overall length'), LT('Валът е запресован в ротора и се шлифова на центри заедно с него.', 'The shaft is pressed into the rotor and ground between centres together with it.')),
  front: N(LT('ø25 k5', 'ø25 k5'), LT(`Шийка за лагер 6205 и за зъбното колело. Вътрешният пръстен се върти с вала, затова сглобката е стегната.`, 'Seat of the 6205 bearing and of the gear. The inner ring turns with the shaft, so the fit is tight.')),
  rear: N(LT('ø20 k5', 'ø20 k5'), LT('Шийка за лагер 6204. Външният му пръстен се плъзга в плочата, когато роторът се удължи.', 'Seat of the 6204 bearing. Its outer ring slides in the plate when the rotor grows longer.')),
  ra: N(LT('Грапавост', 'Roughness'), LT('Шийките за лагерите се шлифоват на Ra 0,8.', 'The bearing seats are ground to Ra 0.8.')),
  data: N(LT('Данни за профила', 'Profile data'), LT('С тези числа профилът се чертае и се програмира машината.', 'These numbers draw the profile and program the machine.')),
  balance: N(LT('Балансиране', 'Balancing'), LT('Клас G 2,5 по ISO 21940-11 за работните обороти. Дисбалансът расте с квадрата на оборотите.', 'Grade G 2.5 to ISO 21940-11 at the working speed. The force of an unbalance grows with the square of the speed.')),
  coating: N(LT('Покритие', 'Coating'), LT('Тънко полимерно покритие намалява хлабината; при случаен допир се износва то, а не роторът.', 'A thin polymer coating makes the gap smaller; if the rotors ever touch, the coating wears, not the rotor.')),
  mirror: N(LT('Водимият ротор', 'The driven rotor'), LT('Огледален: лява вместо дясна винтова линия, всичко друго е същото.', 'A mirror image: a left-hand helix instead of a right-hand one, all else the same.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Работен чертеж, лист 2 от 3.', 'A detail drawing, sheet 2 of 3.')),
};

export function rotorSvg(): string {
  let s = sheetStart() + moreHatches();
  const X = (z: number): number => 108 + z / 2;
  const y0 = 80;
  const Y = (x: number): number => y0 - x / 2;
  const steps: [number, number, number][] = [[-120.4, -107, 10], [-107, -100, 12.5], [100, BRG_FRONT.z0, 14], [BRG_FRONT.z0, 146, 12.5], [146, 157, 10]];
  let v = '';
  for (const [a, b, r] of steps) v += polyline([[X(a), Y(-r)], [X(a), Y(r)], [X(b), Y(r)], [X(b), Y(-r)]], 'thick', true);
  const prof = lobeProfile(ROTOR, 30);
  const at = (z: number): number => (ROTOR.twist * z) / ROTOR.L;
  const zs = Array.from({ length: 51 }, (_, i) => -100 + 4 * i);
  const xs = (z: number): number[] => prof.map(([x, y]) => x * Math.cos(at(z)) - y * Math.sin(at(z)));
  v += polyline([...zs.map((z): P2 => [X(z), Y(Math.max(...xs(z)))]), ...zs.map((z): P2 => [X(z), Y(Math.min(...xs(z)))]).reverse()], 'thick', true);
  for (let i = 0; i < ROTOR.lobes; i++) {
    const seen = zs.filter((z) => Math.sin(at(z) + (2 * Math.PI * i) / ROTOR.lobes) > 0);
    if (seen.length > 1) v += polyline(seen.map((z): P2 => [X(z), Y((tip / 2) * Math.cos(at(z) + (2 * Math.PI * i) / ROTOR.lobes))]), 'thick');
  }
  s += note('side', v, { x: X(-100), y: Y(60), w: 100, h: 60 });
  s += line(X(-128), y0, X(165), y0, 'center');
  s += hd(X(-100), Y(-30), X(100), Y(-30), Y(-76), `${ROTOR.L}`, { note: 'length' });
  s += hd(X(-120.4), Y(-10), X(157), Y(-10), Y(-98), comma(277.4, 1), { note: 'overall' });
  s += vd(X(146), Y(12.5), X(146), Y(-12.5), X(188), `ø${BRG_FRONT.d} k5`, { note: 'front' });
  s += vd(X(-120.4), Y(10), X(-120.4), Y(-10), X(-138), `ø${BRG_REAR.d} k5`, { note: 'rear' });
  s += roughness(X(122), Y(12.5), '0,8', 'ra');
  s += text(X(0), 32, T('Изглед (1:2)', 'View (1:2)'), { size: 3.8, cls: 'label' });

  // The profile at full size.
  const cx = 316;
  const cy = 92;
  const pr = prof.map(([x, y]): P2 => [cx + x, cy - y]);
  let p = path(pd(pr), 'hatch') + polyline(pr, 'thick', true);
  p += `<circle class="thick" style="fill:#e4e7ea" cx="${cx}" cy="${cy}" r="15"/>`;
  s += note('profile', p, { x: cx - 45, y: cy - 52, w: 105, h: 104 });
  s += note('pitch', circle(cx, cy, A / 2, 'center') + text(cx - 52, cy + 34, `ø${A}`, { size: 3.2, anchor: 'end' }), { x: cx - 68, y: cy + 27, w: 18, h: 9 });
  // The two rolling circles on the pitch circle: outside for the lobe, inside for the valley.
  const on = (deg: number, r: number): P2 => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];
  for (const [d, r] of [[0, A / 2 + g], [60, A / 2 - g]] as const) {
    const [px, py] = on(d, r);
    s += circle(px, py, g, 'thin') + circle(px, py, 0.5, 'thin');
  }
  s += line(cx - 66, cy, cx + 68, cy, 'center') + line(cx, cy - 62, cx, cy + 62, 'center');
  s += note('tip', circle(cx, cy, tip / 2, 'thin') + text(cx + 46, cy - 48, `ø${comma(tip, 1)}`, { size: 3.4, anchor: 'start' }), { x: cx + 44, y: cy - 54, w: 26, h: 9 });
  s += note('root', circle(cx, cy, root / 2, 'hidden-line') + text(cx + 46, cy + 52, `ø${comma(root, 1)}`, { size: 3.4, anchor: 'start' }) + line(cx + 45, cy + 50, ...on(-50, root / 2), 'thin'), { x: cx + 44, y: cy + 45, w: 26, h: 9 });
  s += text(cx, 26, T('Профил в средата (1:1)', 'Profile at mid-length (1:1)'), { size: 3.8, cls: 'label' });

  s += dataTable(230, 172, T('ДАННИ ЗА ПРОФИЛА', 'PROFILE DATA'), [
    [T('гърбици', 'lobes'), `${ROTOR.lobes}`, 'data'],
    [T('междуосово разстояние', 'centre distance'), `${A} mm`, 'data'],
    [T('делителна окръжност', 'pitch circle'), `ø${A} mm`, 'pitch'],
    [T('търкаляща се окръжност', 'rolling circle'), `r = ${comma(g, 1)} mm`, 'profile'],
    [T('вътрешно отместване', 'inward offset'), `${comma(ROTOR.relief ?? 0, 1)} mm (${comma(GAP, 1)} / 2)`, 'data'],
    [T('усукване по дължината', 'twist over the length'), `${twist}°, ${T('дясно', 'right-hand')}`, 'side'],
    [T('обем на компресора', 'volume of the supercharger'), `${comma(DISPLACEMENT, 2)} ${T('l на оборот', 'l a turn')}`, 'length'],
  ], [94, 86]);
  s += part3d(28, 152, 92, 74, 'rotorDrive', T('Водещ ротор', 'Drive rotor'));
  s += notesBlock(28, 238, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Балансиран G 2,5 по ISO 21940-11.', '1. Balanced G 2.5 to ISO 21940-11.'), key: 'balance' },
    { t: T('2. Гърбиците с полимерно покритие.', '2. Lobes with a polymer coating.'), key: 'coating' },
    { t: T('3. Водимият ротор – огледален.', '3. Driven rotor – mirror image.'), key: 'mirror' },
  ], 180);
  s += titleBlock(410, 287, { name: T('Водещ ротор', 'Drive rotor'), material: T('Al сплав / стомана 42CrMo4', 'Al alloy / steel 42CrMo4'), scale: '1:2 (1:1)', number: 'MD-RB-002', author: 'Mechanical Design', date: '2026', sheet: '2/3', mass: '—' });
  return s + sheetEnd();
}
