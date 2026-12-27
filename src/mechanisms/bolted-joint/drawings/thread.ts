/**
 * Sheet of the ISO metric thread M10 (scale 20:1): the basic profile of ISO 68-1 between the bolt (below) and the
 * nut (above) with its fundamental triangle, the diameters and the parts of H, the table of the M10 sizes and how a
 * thread designation is read.
 */
import type { DrawingNote } from '../../../core/types';
import { leadAngle } from '../../../core/engineering';
import { arrowHead, f, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, T, vd } from '../../common/drafting';
import { AS, BOLT, THREAD } from '../params';

const K = 20; // sheet mm per mm

export const threadNotes: Record<string, DrawingNote> = {
  profile: N(
    LT('Основен профил по ISO 68-1', 'Basic profile, ISO 68-1'),
    LT(
      'Общият профил на болта (отдолу, щрихиран) и гайката (отгоре). Получава се от равностранен триъгълник с височина H, на който върхът е отрязан на H/8, а дъното – на H/4. Истинските профили са малко навътре от него с полето на допуска.',
      'The common profile of the bolt (below, hatched) and the nut (above). It comes from an equilateral triangle of height H with its top cut off at H/8 and its bottom at H/4. The real profiles lie a little inside it, by their tolerance.',
    ),
  ),
  triangle: N(
    LT('Изходният триъгълник H', 'The fundamental triangle H'),
    LT('H = 0,866·P = 1,299 mm за P = 1,5 mm. Страните са под 60° една спрямо друга.', 'H = 0.866·P = 1.299 mm for P = 1.5 mm. The flanks are at 60° to each other.'),
  ),
  pitch: N(
    LT('Стъпка P = 1,5 mm', 'Pitch P = 1.5 mm'),
    LT(
      'Разстоянието между два съседни зъба по оста. При еднозаходна резба е и ходът: за един оборот гайката минава P = 1,5 mm.',
      'The distance between two neighbouring crests along the axis. For a single-start thread it is also the lead: the nut moves P = 1.5 mm per turn.',
    ),
  ),
  angle: N(
    LT('Ъгъл на профила 60°', 'Profile angle 60°'),
    LT(
      'Метричната резба е с 60°. Колкото по-голям е ъгълът, толкова по-голямо е триенето в резбата при същата сила – и толкова по-сигурно се самозаключва.',
      'The metric thread has 60°. The larger the angle, the more friction in the thread at the same force – and the more surely it locks itself.',
    ),
  ),
  d: N(LT('d = D – номинален диаметър', 'd = D – nominal diameter'), LT('Външният диаметър на болта и номиналният на гайката: 10 mm.', 'The major diameter of the bolt and the nominal one of the nut: 10 mm.')),
  d2: N(
    LT('d₂ – среден диаметър', 'd₂ – pitch diameter'),
    LT('На него ширината на зъба и на канала са равни (P/2). Там болтът и гайката се допират и там се мери резбата.', 'Where the width of a thread and of a groove are equal (P/2). The bolt and the nut touch there, and the thread is gauged there.'),
  ),
  d1: N(
    LT('D₁ – вътрешен диаметър на гайката', 'D₁ – minor diameter of the nut'),
    LT(
      'D₁ = d − 1,0825·P = 8,376 mm. Дъното на болта е малко по-дълбоко (d₃ = 8,160 mm) – със закръгление, което намалява концентрацията на напрежения.',
      'D₁ = d − 1.0825·P = 8.376 mm. The root of the bolt goes a little deeper (d₃ = 8.160 mm) – with a radius that lowers the stress concentration.',
    ),
  ),
  h58: N(LT('Работна височина 5H/8', 'Working depth 5H/8'), LT('Височината, на която зъбите на болта и гайката се застъпват: 0,812 mm за M10.', 'The depth over which the threads of the bolt and the nut overlap: 0.812 mm for M10.')),
  table: N(
    LT('Размери на M10', 'Sizes of M10'),
    LT('Всички се получават от d и P с формулите на ISO 68-1 и ISO 898-1 – в приложението ги смята src/core/engineering.', 'All follow from d and P with the formulas of ISO 68-1 and ISO 898-1 – in the app src/core/engineering computes them.'),
  ),
  desig: N(
    LT('Как се чете означението', 'How to read a designation'),
    LT(
      '„M10 × 1,25 – 6g – LH“: метрична, d = 10, фина стъпка 1,25 (едрата не се пише), поле на допуска 6g за болт, лява резба (дясната не се пише).',
      '“M10 × 1.25 – 6g – LH”: metric, d = 10, a fine pitch of 1.25 (the coarse one is not written), tolerance class 6g for a bolt, left-hand (right-hand is not written).',
    ),
  ),
  fine: N(
    LT('Фина резба', 'Fine thread'),
    LT('По-малката стъпка дава по-голямо напрегнато сечение и по-малък ъгъл на подема: здраво и самозаключващо, но витките се изронват по-лесно.', 'A smaller pitch gives a larger stress area and a smaller lead angle: strong and self-locking, but the turns strip more easily.'),
  ),
  title: N(LT('Основен надпис', 'Title block'), LT('Мащаб 20:1 – профилът е увеличен двадесет пъти.', 'Scale 20:1 – the profile is drawn twenty times larger.')),
};

export function threadSvg(): string {
  const P = BOLT.pitch * K;
  const H = THREAD.H * K;
  const x0 = 50;
  const yMaj = 82; // major diameter line
  const yMin = yMaj + (5 / 8) * H; // minor diameter of the nut D₁
  const yPitch = yMaj + (3 / 8) * H; // pitch diameter (half the triangle height below the top of the triangle)
  const yTop = yMaj - H / 8; // top of the fundamental triangle
  const yBot = yTop + H;
  const n = 4;
  const xEnd = x0 + n * P;

  let s = sheetStart() + moreHatches();
  // Basic profile, starting with half a crest at x0.
  const prof: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * P;
    prof.push([x, yMaj], [x + P / 16, yMaj], [x + P / 16 + (5 * P) / 16, yMin], [x + P / 16 + (9 * P) / 16, yMin], [x + P - P / 16, yMaj]);
  }
  prof.push([xEnd, yMaj]);
  const below = [...prof, [xEnd, yMin + 26], [x0, yMin + 26]] as [number, number][];
  const above = [...prof, [xEnd, yTop - 26], [x0, yTop - 26]] as [number, number][];
  const pdp = (pts: [number, number][]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z';
  let v = path(pdp(below), 'hatch') + path(pdp(above), 'hatch2') + polyline(prof, 'thick');
  v += text(xEnd - 6, yMin + 20, T('болт', 'bolt'), { size: 4, anchor: 'end', cls: 'label' });
  v += text(xEnd - 6, yTop - 16, T('гайка', 'nut'), { size: 4, anchor: 'end', cls: 'label' });
  s += note('profile', v, { x: x0, y: yTop - 26, w: n * P, h: yMin - yTop + 52 });
  // Fundamental triangles (thin, dashed).
  let tri = '';
  for (let i = 0; i < n; i++) {
    const xc = x0 + i * P; // crest centre
    tri += `<path class="hidden-line" d="M${f(xc)} ${f(yTop)}L${f(xc + P / 2)} ${f(yBot)}L${f(xc + P)} ${f(yTop)}"/>`;
  }
  s += note('triangle', tri, { x: x0, y: yTop - 1, w: n * P, h: H + 2 });
  // Diameter lines extended to the right, with names.
  const ext = (y: number, name: string, key: string, cls: 'thin' | 'center' = 'thin'): string =>
    note(key, line(x0 - 8, y, xEnd + 34, y, cls) + text(xEnd + 36, y + 1.6, name, { anchor: 'start', size: 4 }), { x: xEnd + 34, y: y - 5, w: 16, h: 8 });
  s += ext(yMaj, 'd = D', 'd') + ext(yPitch, 'd₂ = D₂', 'd2', 'center') + ext(yMin, 'D₁', 'd1');
  // Pitch between two crest centres, above the nut.
  const xc1 = x0 + P;
  s += hd(xc1, yTop, xc1 + P, yTop, yTop - 32, 'P = 1,5', { note: 'pitch' });
  // H on the left, 5H/8 next to it.
  s += vd(x0, yTop, x0 + P / 2, yBot, x0 - 22, 'H', { note: 'triangle' });
  s += vd(x0, yMaj, x0 + P / 16 + (5 * P) / 16, yMin, x0 - 12, '5H/8', { note: 'h58' });
  // 60° between the flanks of one groove (at the bottom vertex of the triangle).
  {
    const vx = x0 + 2 * P + P / 2;
    const r = 34;
    const sn = 0.5;
    const cs = Math.sqrt(3) / 2;
    const [lx, ly, rx, ry] = [vx - r * sn, yBot - r * cs, vx + r * sn, yBot - r * cs];
    let g = line(vx, yBot, vx - (r + 6) * sn, yBot - (r + 6) * cs, 'thin') + line(vx, yBot, vx + (r + 6) * sn, yBot - (r + 6) * cs, 'thin');
    g += `<path class="thin" d="M${f(lx)} ${f(ly)}A${r} ${r} 0 0 1 ${f(rx)} ${f(ry)}"/>`;
    g += arrowHead(lx, ly, (150 * Math.PI) / 180) + arrowHead(rx, ry, (30 * Math.PI) / 180);
    g += text(vx, yBot - r - 3, '60°', { size: 4.2 });
    s += note('angle', g, { x: vx - 14, y: yBot - r - 10, w: 28, h: 10 });
  }
  s += text(x0 + (n * P) / 2, 22, T('Основен профил на метричната резба ISO 68-1 (P = 1,5 mm)', 'Basic profile of the ISO metric thread, ISO 68-1 (P = 1.5 mm)'), { size: 3.8, cls: 'label' });

  // Sizes of M10.
  s += dataTable(276, 34, T('РЕЗБА M10 (ISO 261, ISO 724)', 'THREAD M10 (ISO 261, ISO 724)'), [
    [T('Номинален диаметър d', 'Nominal diameter d'), '10 mm', 'd'],
    [T('Стъпка P (едра)', 'Pitch P (coarse)'), `${comma(BOLT.pitch, 2)} mm`, 'pitch'],
    [T('Среден диаметър d₂', 'Pitch diameter d₂'), `${comma(THREAD.d2, 3)} mm`, 'd2'],
    [T('Вътрешен диаметър d₃ (болт)', 'Minor diameter d₃ (bolt)'), `${comma(THREAD.d3, 3)} mm`, 'd1'],
    [T('Вътрешен диаметър D₁ (гайка)', 'Minor diameter D₁ (nut)'), `${comma(THREAD.D1, 3)} mm`, 'd1'],
    [T('Височина H', 'Height H'), `${comma(THREAD.H, 3)} mm`, 'triangle'],
    [T('Напрегнато сечение As', 'Stress area As'), `${comma(AS, 1)} mm²`, 'table'],
    [T('Ъгъл на подема φ', 'Lead angle φ'), `${comma(leadAngle(BOLT.pitch, THREAD.d2), 2)}°`, 'table'],
  ], [80, 34]);
  // How a designation is read.
  s += dataTable(276, 112, T('ОЗНАЧЕНИЕ: M10 × 1,25 – 6g – LH', 'DESIGNATION: M10 × 1.25 – 6g – LH'), [
    ['M', T('метрична резба ISO', 'ISO metric thread'), 'desig'],
    ['10', T('номинален диаметър, mm', 'nominal diameter, mm'), 'desig'],
    ['× 1,25', T('фина стъпка (едрата не се пише)', 'fine pitch (coarse is not written)'), 'fine'],
    ['6g', T('поле на допуска на болта', 'tolerance class of the bolt'), 'desig'],
    ['LH', T('лява резба', 'left-hand thread'), 'desig'],
  ], [20, 94]);

  s += notesBlock(26, 200, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Профилът е общ за болта и гайката; реалните профили са навътре с полетата 6g / 6H.', '1. The profile is common to the bolt and the nut; the real profiles lie inside it by 6g / 6H.'), key: 'profile' },
    { t: T('2. Дъното на болта е закръглено (d₃ < D₁) заради умората.', '2. The root of the bolt is rounded (d₃ < D₁) for fatigue.'), key: 'd1' },
    { t: T('3. Резбата се мери по средния диаметър d₂ (с калибър или с три телчета).', '3. The thread is gauged on the pitch diameter d₂ (with a gauge or three wires).'), key: 'd2' },
  ], 196);
  s += titleBlock(410, 287, {
    name: T('Метрична резба M10', 'Metric thread M10'),
    material: '—',
    scale: '20:1',
    number: 'MD-BJ-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
  });
  return s + sheetEnd();
}
