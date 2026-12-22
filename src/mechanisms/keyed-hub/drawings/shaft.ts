/**
 * Detail drawing of the shaft (scale 2:1): the stepped outline with the keyway on top, the tapped hole in the end
 * (hidden lines), the cross-section through the keyway with its width and depth, the fits, roughness and the
 * technical requirements.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, path, polyline, roughness, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { hd, LT, N, notesBlock, T, vd } from '../../common/drafting';
import { D, KEY, SHOULDER_D, Z } from '../params';

const S = 2;

export const shaftNotes: Record<string, DrawingNote> = {
  k6: N(
    LT('ø30 k6 – лагерна и главинна шийка', 'ø30 k6 – bearing and hub seats'),
    LT('Отклонения +2 … +15 µm. С вътрешния пръстен на лагера и с отвора H7 на главината дава преходна сглобка.', 'Deviations +2 … +15 µm. With the bearing’s inner ring and the hub’s H7 bore it gives a transition fit.'),
  ),
  d38: N(LT('Рамо ø38', 'Shoulder ø38'), LT('Опора на главината по оста; височината 4 mm е достатъчна и за упор на лагера.', 'The axial stop of the hub; its 4 mm height is also enough to locate the bearing.')),
  len: N(LT('Обща дължина 123 mm', 'Overall length 123 mm'), LT('Сума от участъците: 65 + 10 + 48 mm.', 'The sum of the steps: 65 + 10 + 48 mm.')),
  seat: N(LT('Шийка за главината 48 mm', 'Hub seat 48 mm'), LT('2 mm по-къса от главината (50 mm), за да я притисне челната шайба.', '2 mm shorter than the hub (50 mm), so that the end washer clamps it.')),
  keyway: N(
    LT('Шпонков канал 8 N9 × 40', 'Keyway 8 N9 × 40'),
    LT(
      'Затворен канал с прави краища за шпонка форма B, на 5 mm от раменото. Фрезова се с челно-цилиндрична фреза ø8 или с дискова фреза (тогава краищата са дъги).',
      'A closed slot with square ends for a form B key, 5 mm from the shoulder. It is milled with an ø8 end mill, or with a disc cutter (then the ends are arcs).',
    ),
  ),
  pos: N(LT('Положение на канала', 'Position of the keyway'), LT('Каналът не стига до рамото: краят му и преходът на диаметъра не трябва да съвпадат – две концентрации на напрежения на едно място.', 'The keyway stops short of the shoulder: its end and the step in diameter must not coincide – two stress raisers in one place.')),
  n9: N(
    LT('Ширина 8 N9', 'Width 8 N9'),
    LT('N9 = −36 … 0 µm: шпонката h9 влиза в канала с лек натиск и не се клати. В главината – JS9, по-свободно.', 'N9 = −36 … 0 µm: the h9 key goes into the slot with a light press and does not rock. In the hub – JS9, a little looser.'),
  ),
  depth: N(
    LT('26 −0,2 – дълбочина на канала', '26 −0.2 – keyway depth'),
    LT('Дълбочината t1 = 4 mm се задава като размер от дъното до противоположната страна: 30 − 4 = 26 mm. Така се мери лесно с микрометър.', 'The depth t1 = 4 mm is given as a size from the bottom to the opposite side: 30 − 4 = 26 mm. That way it is easy to measure with a micrometer.'),
  ),
  thread: N(LT('Резбован отвор M8 в челото', 'Tapped hole M8 in the end'), LT('M8 с дълбочина на резбата 16 mm за болта на челната шайба. Невидимите контури са с прекъсната линия.', 'M8 with 16 mm of thread for the end washer bolt. Hidden outlines are drawn dashed.')),
  ra: N(LT('Грапавост Ra 0,8 по шийките', 'Roughness Ra 0.8 on the seats'), LT('Шлифовани шийки под лагера и главината; канала – Ra 3,2.', 'Ground seats under the bearing and the hub; the keyway – Ra 3.2.')),
  raKey: N(LT('Ra 3,2 по страните на канала', 'Ra 3.2 on the keyway sides'), LT('Страните на канала носят натиска от шпонката – фрезовани чисто, без заусенци.', 'The keyway sides carry the key’s pressure – cleanly milled, without burrs.')),
  sectionB: N(LT('Сечение B–B', 'Section B–B'), LT('Напречно сечение през канала: показва ширината и дълбочината му. Валът в напречен разрез се щрихира.', 'A cross-section through the keyway: it shows its width and depth. A shaft in a cross-section is hatched.')),
  cutB: N(LT('Следа на сечението B–B', 'Cutting plane B–B'), LT('Равнината минава напряко през канала, а сечението се чертае вдясно от изгледа.', 'The plane crosses the keyway, and the section is drawn to the right of the view.')),
  mat: N(LT('Материал C45, подобрен', 'Material C45, quenched and tempered'), LT('Закален и отвърнат до 220–260 HB: добре се обработва и издържа на умора при огъване с въртене.', 'Quenched and tempered to 220–260 HB: it machines well and stands rotating bending fatigue.')),
  iso2768: N(LT('Общи допуски ISO 2768-m', 'General tolerances ISO 2768-m'), LT('Размерите без допуск се изработват със средния клас на точност, напр. ±0,2 mm за 30…120 mm.', 'Sizes without a tolerance are made to the medium class, e.g. ±0.2 mm for 30…120 mm.')),
  edges: N(LT('Ръбове', 'Edges'), LT('Неуказаните фаски 1 × 45°, ръбовете на канала – притъпени 0,2 mm.', 'Chamfers not shown are 1 × 45°, the keyway edges are broken by 0.2 mm.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Мащаб 2:1, материал C45, лист 2 от 3.', 'Scale 2:1, material C45, sheet 2 of 3.')),
};

export function shaftSvg(): string {
  const X = (z: number): number => 60 + (z - Z.shaftStart) * S;
  const Ya = 100;
  const Y = (r: number): number => Ya - r * S;
  const pts = (list: [number, number][]): [number, number][] => list.map(([z, r]) => [X(z), Y(r)]);
  const r = D / 2;
  const rs = SHOULDER_D / 2;
  const rk = r - KEY.t1;
  let s = sheetStart();
  // Outline with chamfers; the keyway on top drops the outline to r − t1.
  s += polyline(
    pts([
      [Z.shaftStart, r - 1], [Z.shaftStart + 1, r], [Z.shoulder0, r], [Z.shoulder0, rs], [Z.shoulder1, rs], [Z.shoulder1, r], [Z.keyway0, r],
      [Z.keyway0, rk], [Z.keyway1, rk], [Z.keyway1, r], [Z.shaftEnd - 1, r], [Z.shaftEnd, r - 1], [Z.shaftEnd, -r + 1], [Z.shaftEnd - 1, -r],
      [Z.shoulder1, -r], [Z.shoulder1, -rs], [Z.shoulder0, -rs], [Z.shoulder0, -r], [Z.shaftStart + 1, -r], [Z.shaftStart, -r + 1],
    ]),
    'thick',
    true,
  );
  s += line(X(Z.shaftStart + 1), Y(r), X(Z.shaftStart + 1), Y(-r), 'thin') + line(X(Z.shaftEnd - 1), Y(r), X(Z.shaftEnd - 1), Y(-r), 'thin');
  s += note('keyway', line(X(Z.keyway0), Y(rk), X(Z.keyway1), Y(rk), 'thick'), { x: X(Z.keyway0), y: Y(r) - 1, w: (Z.keyway1 - Z.keyway0) * S, h: KEY.t1 * S + 2 });
  // Tapped hole M8 × 16 in the end (hidden).
  const t0 = Z.shaftEnd - 16;
  let th = polyline(pts([[Z.shaftEnd, 3.4], [t0 - 3, 3.4], [t0 - 5, 0], [t0 - 3, -3.4], [Z.shaftEnd, -3.4]]), 'hidden-line');
  th += line(X(Z.shaftEnd), Y(4), X(t0), Y(4), 'hidden-line') + line(X(Z.shaftEnd), Y(-4), X(t0), Y(-4), 'hidden-line') + line(X(t0), Y(4), X(t0), Y(-4), 'hidden-line');
  s += note('thread', th, { x: X(t0 - 5), y: Y(4.5), w: (Z.shaftEnd - t0 + 5) * S, h: 9 * S });
  s += line(X(Z.shaftStart) - 8, Ya, X(Z.shaftEnd) + 8, Ya, 'center');

  // Lengths below, diameters on the steps.
  const yl = Y(-rs);
  s += hd(X(Z.shaftStart), Y(-r), X(Z.shoulder0), Y(-rs), yl + 10, '65');
  s += hd(X(Z.shoulder0), Y(-rs), X(Z.shoulder1), Y(-rs), yl + 10, '10', { outside: true });
  s += hd(X(Z.shoulder1), Y(-rs), X(Z.shaftEnd), Y(-r), yl + 10, '48', { note: 'seat' });
  s += hd(X(Z.shaftStart), Y(-r), X(Z.shaftEnd), Y(-r), yl + 22, '123', { note: 'len' });
  s += hd(X(Z.keyway0), Y(rk), X(Z.keyway1), Y(rk), Y(rs) - 10, '40', { note: 'keyway' });
  s += hd(X(Z.shoulder1), Y(rs), X(Z.keyway0), Y(r), Y(rs) - 10, '5', { note: 'pos', outside: true });
  s += vd(X(-60), Y(r), X(-60), Y(-r), X(-60), 'ø30 k6', { note: 'k6' });
  s += vd(X(-20), Y(rs), X(-20), Y(-rs), X(-20), 'ø38', { note: 'd38' });
  s += vd(X(-2), Y(r), X(-2), Y(-r), X(-2), 'ø30 k6', { note: 'k6' });
  s += roughness(X(-72), Y(r), '0,8', 'ra');
  s += roughness(X(22), Y(-r), '0,8', 'ra', true);

  // Cutting plane B–B through the keyway, and the section to the right.
  const zb = 10;
  let cp = line(X(zb), Y(r) - 7, X(zb), Y(r) - 1, 'thick') + line(X(zb), Y(-r) + 1, X(zb), Y(-r) + 7, 'thick');
  cp += text(X(zb) + 4, Y(r) - 3, 'B', { size: 4.4 }) + text(X(zb) + 4, Y(-r) + 7, 'B', { size: 4.4 });
  s += note('cutB', cp, { x: X(zb) - 3, y: Y(r) - 9, w: 12, h: 2 * r * S + 18 });
  const cx = 362;
  const cy = Ya;
  const rr = r * 2;
  const b2 = (KEY.b / 2) * 2;
  const ykw = Math.sqrt(rr * rr - b2 * b2);
  const sec = `M${cx + b2} ${cy - ykw}A${rr} ${rr} 0 1 1 ${cx - b2} ${cy - ykw}L${cx - b2} ${cy - rk * 2}L${cx + b2} ${cy - rk * 2}Z`;
  s += note('sectionB', path(sec, 'hatch') + `<path class="thick" fill="none" d="${sec}"/>` + line(cx - rr - 5, cy, cx + rr + 5, cy, 'center') + line(cx, cy - rr - 5, cx, cy + rr + 5, 'center'), {
    x: cx - rr,
    y: cy - rr,
    w: 2 * rr,
    h: 2 * rr,
  });
  s += text(cx, cy - rr - 18, T('B–B (2:1)', 'B–B (2:1)'), { size: 4.2 });
  s += hd(cx - b2, cy - rk * 2, cx + b2, cy - rk * 2, cy - rr - 8, '8 N9', { note: 'n9' });
  s += vd(cx + b2, cy - rk * 2, cx, cy + rr, cx + rr + 10, '26', { note: 'depth', tol: ['0', '−0,2'] });
  s += roughness(cx - b2 - 1, cy - rk * 2 - 6, '3,2', 'raKey', true);

  s += notesBlock(26, 196, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. C45, подобрен до 220…260 HB.', '1. C45, quenched and tempered to 220…260 HB.'), key: 'mat' },
    { t: T('2. Общи допуски ISO 2768-m.', '2. General tolerances ISO 2768-m.'), key: 'iso2768' },
    { t: T('3. Неуказани фаски 1 × 45°; ръбовете на канала – притъпени.', '3. Chamfers not shown 1 × 45°; keyway edges broken.'), key: 'edges' },
  ]);
  s += titleBlock(410, 287, {
    name: T('Вал', 'Shaft'),
    material: 'C45 +QT',
    scale: '2:1',
    number: 'MD-KH-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('0,70 kg', '0.70 kg'),
  });
  return s + sheetEnd();
}
