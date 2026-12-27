/**
 * Sheet of the parallel key (scale 5:1): the key B 8 × 7 × 40 in three views with its tolerances, the table of
 * parallel key sizes of ISO/R 773 for shafts 17…65 mm with the row of the model marked, and the three keyway fits.
 */
import type { DrawingNote } from '../../../core/types';
import { PARALLEL_KEYS } from '../../../core/engineering';
import { line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, N, notesBlock, T, vd } from '../../common/drafting';
import { D, KEY } from '../params';

const S = 5;

export const keyNotes: Record<string, DrawingNote> = {
  L: N(LT('L = 40 h14 – дължина', 'L = 40 h14 – length'), LT('Дължините на шпонките са от редица: …, 32, 36, 40, 45, 50, 56, 63, 70 … Допускът h14 е груб – краищата не носят.', 'Key lengths come from a series: …, 32, 36, 40, 45, 50, 56, 63, 70 … The h14 tolerance is coarse – the ends carry nothing.')),
  b: N(LT('b = 8 h9 – ширина', 'b = 8 h9 – width'), LT('Носещият размер: страните предават момента. h9 = 0 … −36 µm.', 'The working size: the sides pass the torque. h9 = 0 … −36 µm.')),
  h: N(LT('h = 7 h11 – височина', 'h = 7 h11 – height'), LT('Височината не носи – отгоре има хлабина, затова допускът е по-свободен.', 'The height carries nothing – there is a gap on top, so the tolerance is looser.')),
  chamfer: N(LT('Фаски s = 0,25 … 0,4', 'Chamfers s = 0.25 … 0.4'), LT('Ръбовете на шпонката са скосени, за да не опират в закръглението на дъното на канала.', 'The key’s edges are chamfered so that they clear the radius at the bottom of the keyway.')),
  formB: N(
    LT('Форма B – прави краища', 'Form B – square ends'),
    LT('Форма A има два закръглени края (за канал от челна фреза), B – прави краища, C – един закръглен. Работната дължина на B е цялата L.', 'Form A has two round ends (for an end-milled slot), B square ends, C one round end. The working length of B is the whole L.'),
  ),
  table: N(
    LT('Размери на призматичните шпонки', 'Sizes of parallel keys'),
    LT('Шпонката се избира по диаметъра на вала; t1 е дълбочината в вала, t2 – в главината. Ред „над 22 до 30“ е за вала на модела.', 'The key is chosen by the shaft diameter; t1 is the depth in the shaft, t2 in the hub. The row “over 22 up to 30” is the model’s shaft.'),
  ),
  row: N(LT('Редът на модела', 'The model’s row'), LT('ø30: шпонка 8 × 7, t1 = 4, t2 = 3,3 mm.', 'ø30: key 8 × 7, t1 = 4, t2 = 3.3 mm.')),
  free: N(LT('Свободна сглобка H9 / D10', 'Free fit H9 / D10'), LT('За главини, които се плъзгат по шпонката (направляваща шпонка).', 'For hubs that slide along the key (a feather key).')),
  normal: N(LT('Нормална сглобка N9 / JS9', 'Normal fit N9 / JS9'), LT('Най-честата: шпонката стои в канала на вала, главината се сглобява лесно. Това е сглобката на модела.', 'The most common: the key stays in the shaft, the hub goes on easily. This is the model’s fit.')),
  tight: N(LT('Плътна сглобка P9 / P9', 'Tight fit P9 / P9'), LT('За реверсивен и ударен момент: без хлабина, шпонката не „бие“.', 'For reversing and shock torques: no play, the key does not hammer.')),
  material: N(LT('Материал C45+C', 'Material C45+C'), LT('Студено изтеглена стомана с Rm ≥ 600 MPa – по-здрава от главината, така че се смачква главината, а не шпонката.', 'Cold-drawn steel with Rm ≥ 600 MPa – stronger than the hub, so the hub crushes before the key.')),
  designation: N(
    LT('Означение', 'Designation'),
    LT('„Шпонка DIN 6885 – B 8 × 7 × 40“: форма, b × h, L. По ISO/R 773 размерите са същите.', '“Key DIN 6885 – B 8 × 7 × 40”: form, b × h, L. ISO/R 773 gives the same sizes.'),
  ),
  title: N(LT('Основен надпис', 'Title block'), LT('Мащаб 5:1 – шпонката е начертана пет пъти по-голяма; лист 3 от 3.', 'Scale 5:1 – the key is drawn five times larger; sheet 3 of 3.')),
};

export function keySvg(): string {
  const x0 = 40;
  const L = KEY.L * S;
  const h = KEY.h * S;
  const b = KEY.b * S;
  const c = 0.4 * S;
  let s = sheetStart();
  // Front view (length × height) and, below it, the top view (length × width); side view on the right.
  const yF = 52;
  const front: [number, number][] = [[x0, yF + c], [x0 + c, yF], [x0 + L - c, yF], [x0 + L, yF + c], [x0 + L, yF + h - c], [x0 + L - c, yF + h], [x0 + c, yF + h], [x0, yF + h - c]];
  s += note('formB', polyline(front, 'thick', true) + line(x0, yF + c, x0 + L, yF + c, 'thin') + line(x0, yF + h - c, x0 + L, yF + h - c, 'thin'), { x: x0, y: yF, w: L, h });
  const yT = 108;
  const top: [number, number][] = [[x0, yT + c], [x0 + c, yT], [x0 + L - c, yT], [x0 + L, yT + c], [x0 + L, yT + b - c], [x0 + L - c, yT + b], [x0 + c, yT + b], [x0, yT + b - c]];
  s += polyline(top, 'thick', true) + line(x0, yT + c, x0 + L, yT + c, 'thin') + line(x0, yT + b - c, x0 + L, yT + b - c, 'thin');
  s += line(x0 - 5, yT + b / 2, x0 + L + 5, yT + b / 2, 'center');
  const xS = x0 + L + 18;
  const side: [number, number][] = [[xS + c, yF], [xS + b - c, yF], [xS + b, yF + c], [xS + b, yF + h - c], [xS + b - c, yF + h], [xS + c, yF + h], [xS, yF + h - c], [xS, yF + c]];
  s += note('chamfer', polyline(side, 'thick', true), { x: xS - 1, y: yF - 1, w: b + 2, h: h + 2 });
  s += line(xS + b / 2, yF - 5, xS + b / 2, yF + h + 5, 'center');
  s += hd(x0, yF, x0 + L, yF, yF - 10, '40', { note: 'L', tol: ['0', '−0,62'] });
  s += vd(x0, yF, x0, yF + h, x0 - 10, '7 h11', { note: 'h' });
  s += hd(xS, yF + h, xS + b, yF + h, yF + h + 10, '8 h9', { note: 'b', outside: true });
  s += text(x0 + L / 2, 30, T('Призматична шпонка DIN 6885 – B 8 × 7 × 40', 'Parallel key DIN 6885 – B 8 × 7 × 40'), { size: 3.8, cls: 'label' });

  // Table of sizes (d over…up to, b × h, t1, t2), the model's row marked.
  const rows = PARALLEL_KEYS.filter((k) => k.over >= 12 && k.upTo <= 65);
  const tx = 306;
  const ty = 30;
  const cw = [40, 22, 18, 18];
  const rh = 6.6;
  const W = cw.reduce((a, v) => a + v, 0);
  const H = rh * (rows.length + 1);
  let t = `<rect class="tb-fill" x="${tx}" y="${ty}" width="${W}" height="${H}"/><rect class="tbl-head" x="${tx}" y="${ty}" width="${W}" height="${rh}"/>`;
  t += `<rect class="thick" x="${tx}" y="${ty}" width="${W}" height="${H}"/>`;
  const cols = [tx, tx + cw[0], tx + cw[0] + cw[1], tx + cw[0] + cw[1] + cw[2]];
  for (const x of cols.slice(1)) t += line(x, ty, x, ty + H, 'thin');
  const head = [T('вал d, mm', 'shaft d, mm'), 'b × h', 't1', 't2'];
  head.forEach((hh, i) => (t += text(cols[i] + cw[i] / 2, ty + 4.8, hh, { size: 2.9, cls: 'label' })));
  rows.forEach((k, i) => {
    const y = ty + rh * (i + 1);
    const ours = D > k.over && D <= k.upTo;
    let r = line(tx, y, tx + W, y, 'thin');
    if (ours) r += `<rect x="${tx}" y="${y}" width="${W}" height="${rh}" style="fill:#3c78c8;opacity:0.16"/>`;
    const cells = [T(`над ${k.over} до ${k.upTo}`, `over ${k.over} to ${k.upTo}`), `${k.b} × ${k.h}`, comma(k.t1, 1), comma(k.t2, 1)];
    cells.forEach((cc, j) => (r += text(cols[j] + cw[j] / 2, y + 4.8, cc, { size: 2.8 })));
    t += ours ? note('row', r, { x: tx, y, w: W, h: rh }) : r;
  });
  s += note('table', text(tx + W / 2, ty - 3, T('ПРИЗМАТИЧНИ ШПОНКИ (ISO/R 773, DIN 6885-1)', 'PARALLEL KEYS (ISO/R 773, DIN 6885-1)'), { size: 3, cls: 'label' }), { x: tx, y: ty - 8, w: W, h: 7 }) + t;

  s += dataTable(tx, ty + H + 14, T('СГЛОБКИ НА КАНАЛИТЕ (вал / главина)', 'KEYWAY FITS (shaft / hub)'), [
    [T('Свободна', 'Free'), 'H9 / D10', 'free'],
    [T('Нормална (модела)', 'Normal (the model)'), 'N9 / JS9', 'normal'],
    [T('Плътна', 'Tight'), 'P9 / P9', 'tight'],
  ], [52, 46]);

  s += notesBlock(26, 196, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Шпонка DIN 6885 – B 8 × 7 × 40.', '1. Key DIN 6885 – B 8 × 7 × 40.'), key: 'designation' },
    { t: T('2. Материал C45+C, Rm ≥ 600 MPa.', '2. Material C45+C, Rm ≥ 600 MPa.'), key: 'material' },
  ]);
  s += titleBlock(410, 287, {
    name: T('Шпонка B 8 × 7 × 40', 'Key B 8 × 7 × 40'),
    material: 'C45+C',
    scale: '5:1',
    number: 'MD-KH-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: T('0,02 kg', '0.02 kg'),
  });
  return s + sheetEnd();
}
