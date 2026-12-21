/**
 * Assembly drawing of the bevel gear pair: section in the plane of the two shaft axes (y = AXIS_Y), seen
 * from above, scale 1:1, with balloons and the parts list. Sheet u = Xo + x, v = Yo + z (world mm).
 */
import type { DrawingNote, LText } from '../../../core/types';
import { lt } from '../../../i18n';
import { circle, dim, f, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { COMMON_NOTES, L, N, T, diaInside, hd, requirements, stepProfile, vd } from '../../helical-bevel/drawings/kit';
import { BRG_6004, BRG_6005, BRG_6006, DE2, DELTA2, GEAR2_HUB, KEY2, MOUNT_A1, MOUNT_A2, S1_BRG_A, S1_BRG_B, S2_BRG_A, S2_BRG_B, WALL_T, Z1, Z2 } from '../params';
import { backFaceZ } from '../parts';
import { BP1, PINION_END, SH1 } from './pinion';
import { BP2 } from './gear';

type P = [number, number];
const Xo = 196;
const Yo = 80;

/** A shaft axis on the sheet: origin (world x, z), direction of s and of r. */
interface Ax {
  o: P;
  d: P;
  n: P;
}
const AX1: Ax = { o: [0, 0], d: [-1, 0], n: [0, 1] };
const AX2: Ax = { o: [0, 0], d: [0, 1], n: [1, 0] };
const at = (a: Ax, s: number, r: number): P => [Xo + a.o[0] + a.d[0] * s + a.n[0] * r, Yo + a.o[1] + a.d[1] * s + a.n[1] * r];
const W = (x: number, z: number): P => [Xo + x, Yo + z];
const pd = (pts: P[]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z';
const hatched = (pts: P[], cls = 'hatch'): string => path(pd(pts), cls) + polyline(pts, 'thick', true);
const seg = (a: P, b: P, cls: Parameters<typeof line>[4] = 'thick'): string => line(a[0], a[1], b[0], b[1], cls);

function shaftOutline(a: Ax, prof: P[], edges: P[]): string {
  let s = '';
  for (const sg of [1, -1]) s += polyline(prof.map(([sx, r]) => at(a, sx, sg * r)));
  for (const [sx, r] of edges) s += seg(at(a, sx, r), at(a, sx, -r));
  return s;
}

function bearing(a: Ax, sx: number, b: { d: number; D: number; B: number }): string {
  let s = '';
  for (const sg of [1, -1]) {
    const r0 = sg * (b.d / 2);
    const r1 = sg * (b.D / 2);
    const rect: P[] = [at(a, sx - b.B / 2, r0), at(a, sx + b.B / 2, r0), at(a, sx + b.B / 2, r1), at(a, sx - b.B / 2, r1)];
    s += `<path d="${pd(rect)}" style="fill:#f7f5ef"/>` + polyline(rect, 'thick', true);
    const rm = (r0 + r1) / 2;
    s += seg(at(a, sx - b.B / 2 + 2, rm), at(a, sx + b.B / 2 - 2, rm), 'thin') + seg(at(a, sx, r0 + sg * 2), at(a, sx, r1 - sg * 2), 'thin');
  }
  return s;
}

function balloon(n: number, dot: P, pos: P, key: string): string {
  const [bx, by] = W(...pos);
  const [dx, dy] = W(...dot);
  const ang = Math.atan2(dy - by, dx - bx);
  const r = 4;
  let s = line(bx + r * Math.cos(ang), by + r * Math.sin(ang), dx, dy, 'thin') + circle(dx, dy, 0.7, 'thin').replace('class="thin"', 'class="arrow"');
  s += circle(bx, by, r, 'thin') + text(bx, by + 1.4, String(n), { size: 4 });
  return note(key, s, { x: bx - r - 1, y: by - r - 1, w: 2 * r + 2, h: 2 * r + 2 });
}

const BOM: { key: string; name: LText; qty: number; mat: string }[] = [
  { key: 'p1', name: L('Основа с опори', 'Base with supports'), qty: 1, mat: 'EN-GJL-250' },
  { key: 'p2', name: L(`Вал-зъбно колело z₁ = ${Z1}`, `Pinion shaft z₁ = ${Z1}`), qty: 1, mat: '18CrNiMo7-6 · EL-BG-002' },
  { key: 'p3', name: L('Вал 2 (изходящ)', 'Shaft 2 (output)'), qty: 1, mat: '42CrMo4' },
  { key: 'p4', name: L(`Конично колело z₂ = ${Z2}`, `Bevel gear z₂ = ${Z2}`), qty: 1, mat: '18CrNiMo7-6 · EL-BG-003' },
  { key: 'p5', name: L('Лагер 6005', 'Bearing 6005'), qty: 2, mat: 'ISO 15' },
  { key: 'p6', name: L('Лагер 6004', 'Bearing 6004'), qty: 1, mat: 'ISO 15' },
  { key: 'p7', name: L('Лагер 6006', 'Bearing 6006'), qty: 1, mat: 'ISO 15' },
  { key: 'p8', name: L(`Шпонка ${KEY2.b}×${KEY2.h}×${KEY2.L}`, `Key ${KEY2.b}×${KEY2.h}×${KEY2.L}`), qty: 1, mat: 'C45 · ISO 773' },
  { key: 'p9', name: L('Капак на лагер', 'Bearing cap'), qty: 4, mat: 'EN-GJL-200' },
  { key: 'p10', name: L('Подложки (комплект)', 'Shims (set)'), qty: 2, mat: 'DC01, 0,05…0,5' },
];

export const assemblyNotes: Record<string, DrawingNote> = {
  // Balloons and parts-list rows share a key so both open the same specification.
  ...Object.fromEntries(BOM.map(({ key, name, qty, mat }) => [
    key,
    N(name, L(`Количество — ${qty} бр. Материал или стандарт — ${mat}.`, `Quantity — ${qty}. Material or standard — ${mat}.`)),
  ])),
  title: COMMON_NOTES.title,
  section: N(
    L('Разрез през осите', 'Section through the axes'),
    L(
      'Двете оси лежат в една хоризонтална равнина, затова един разрез показва валовете, колелата, лагерите и опорите. Валовете не се срязват надлъжно – рисуват се в изглед; колелото и опорите са щриховани.',
      'The two axes lie in one horizontal plane, so a single section shows the shafts, the gears, the bearings and the supports. Shafts are not cut lengthwise – they are drawn in view; the gear and the supports are hatched.',
    ),
  ),
  bearings: N(
    L('Опростено изобразяване на лагерите', 'Simplified bearings'),
    L(
      'По ISO 8826-1 търкалящият лагер се рисува като правоъгълник с изправен кръст – без пръстените и телата.',
      'To ISO 8826-1 a rolling bearing is drawn as a rectangle with an upright cross – without the rings and balls.',
    ),
  ),
  mesh: N(
    L('Зацепване в разрез', 'Mesh in a section'),
    L(
      'В зоната на зацепване зъбите на колелото z₂ са в разрез, а върховете на малкото колело зад тях – с прекъсната линия, по ISO 2203.',
      'In the mesh zone the teeth of gear z₂ are cut and the tips of the pinion behind them are dashed, to ISO 2203.',
    ),
  ),
  apex: N(
    L('Общ връх на конусите', 'Common cone apex'),
    L(
      `Осите на двата вала се пресичат точно в общия връх на делителните конуси. Монтажните разстояния ${MOUNT_A1} и ${MOUNT_A2} mm от чертежите на колелата водят до тази точка.`,
      `The axes of the two shafts cross exactly at the common apex of the pitch cones. The mounting distances ${MOUNT_A1} and ${MOUNT_A2} mm from the gear drawings lead to this point.`,
    ),
  ),
  mount: N(
    L('Монтажни разстояния', 'Mounting distances'),
    L(
      'От върха на конусите до опорните чела на двете колела. Спазват се с подложки под капаците – така двата върха съвпадат и контактното петно е в средата на зъба.',
      'From the cone apex to the locating faces of the two gears. They are set with shims under the caps – so the two apexes meet and the contact pattern is in the middle of the tooth.',
    ),
  ),
  sigma: N(L('Ъгъл между осите 90°', 'Shaft angle 90°'), L('Опорите са обработени така, че осите сключват 90° ± 2′ и се пресичат (отклонение ≤ 0,02 mm).', 'The supports are machined so that the axes meet at 90° ± 2′ and intersect (offset ≤ 0.02 mm).')),
  bom: N(
    L('Спецификация', 'Parts list'),
    L(
      'Всяка позиция в балончетата на чертежа има ред тук: наименование, брой и материал или стандарт. Стандартните части (лагери, шпонки) нямат собствен чертеж.',
      'Every balloon on the drawing has a row here: name, quantity and material or standard. Standard parts (bearings, keys) have no drawing of their own.',
    ),
  ),
  contact: N(
    L('Контактно петно и хлабина', 'Contact pattern and backlash'),
    L(
      'Двойката се регулира с подложки, докато петното от боята застане по средата на зъба. Хлабината се мери с индикатор на обиколката на голямото колело.',
      'The pair is adjusted with shims until the paste pattern sits in the middle of the tooth. The backlash is measured with a dial gauge on the rim of the large gear.',
    ),
  ),
  fits: N(
    L('Сглобки', 'Fits'),
    L(
      'Колелото на вала: H7/k6. Вътрешните пръстени на лагерите се въртят – на вала k6 (натяг). Външните стоят – в опорите H7 (може да се плъзгат осово).',
      'The gear on its shaft: H7/k6. The inner bearing rings rotate – k6 on the shaft (interference). The outer rings stand still – H7 in the supports (they can slide axially).',
    ),
  ),
  overall: N(
    L('Габаритни размери', 'Overall dimensions'),
    L('Външните размери на основата – нужни за мястото, където предавката се монтира.', 'The outside size of the base – needed for the place where the drive is mounted.'),
  ),
  connect: N(
    L('Присъединителни размери', 'Connecting dimensions'),
    L(
      'Краищата на входящия и изходящия вал: диаметър h9 и дължина. По тях се избират съединителите към двигателя и към работната машина.',
      'The ends of the input and output shafts: diameter h9 and length. The couplings to the motor and to the driven machine are chosen from them.',
    ),
  ),
};

function assemblySvg(): string {
  let s = sheetStart();
  s += `<defs><pattern id="hatchx" patternUnits="userSpaceOnUse" width="2.4" height="2.4" patternTransform="rotate(-45)">
    <rect width="2.4" height="2.4" fill="#e8e2d6"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#1d232b" stroke-width="0.22"/></pattern></defs>
    <style>.tdraw .hatchx{fill:url(#hatchx);stroke:none}</style>`;

  // Base plate (below the section plane, seen from above).
  const plate: P[] = [W(-138, -62), W(62, -62), W(62, 130), W(-138, 130)];
  s += note('p1', polyline(plate, 'thick', true), { x: W(-138, 118)[0], y: W(-138, 118)[1], w: 30, h: 12 });

  // Supports cut at the axis height: the wall on each side of the bearing bore, and its cap.
  let sup = '';
  const support = (a: Ax, sc: number, D: number, dir: 1 | -1, hole: number): void => {
    const w = D / 2 + 9;
    for (const sg of [1, -1]) {
      sup += hatched([at(a, sc - WALL_T / 2, sg * (D / 2)), at(a, sc + WALL_T / 2, sg * (D / 2)), at(a, sc + WALL_T / 2, sg * w), at(a, sc - WALL_T / 2, sg * w)]);
      const c0 = sc + dir * (WALL_T / 2);
      const c1 = c0 + dir * 5;
      sup += hatched([at(a, c0, sg * hole), at(a, c1, sg * hole), at(a, c1, sg * (D / 2 + 8)), at(a, c0, sg * (D / 2 + 8))], 'hatchx');
    }
  };
  support(AX1, S1_BRG_B, BRG_6005.D, -1, 16.5);
  support(AX1, S1_BRG_A, BRG_6004.D, 1, BRG_6004.d / 2 + 1.2);
  support(AX2, S2_BRG_A, BRG_6006.D, -1, 19);
  support(AX2, S2_BRG_B, BRG_6005.D, 1, BRG_6005.d / 2 + 1.2);
  s += note('section', sup, { x: W(-121, -32)[0], y: W(-121, -32)[1], w: 10, h: 64 });

  // Pinion shaft in view: the pinion (tip cone dashed on the mesh side, hidden by the gear teeth), then the steps.
  {
    const p = BP1;
    const pin: P[] = [[30, 10.5], [30.5, 11], [p.rootToe[0], 11], p.tipToe, p.tipHeel, p.rootHeel, [p.rootHeel[0], 18], [PINION_END, 18]];
    const rest = stepProfile(SH1, 1, true);
    const prof = [...pin, ...rest.prof];
    let g = polyline(prof.map(([sx, r]) => at(AX1, sx, -r)));
    g += polyline(prof.slice(0, 4).map(([sx, r]) => at(AX1, sx, r))) + polyline(prof.slice(4).map(([sx, r]) => at(AX1, sx, r)));
    g += seg(at(AX1, p.tipToe[0], p.tipToe[1]), at(AX1, p.tipHeel[0], p.tipHeel[1]), 'hidden-line');
    for (const [sx, r] of [[p.tipHeel[0], p.tipHeel[1]], [p.rootHeel[0], 18], [PINION_END, 18], ...rest.edges] as P[]) g += seg(at(AX1, sx, r), at(AX1, sx, -r));
    g += seg(at(AX1, p.tipToe[0], p.tipToe[1]), at(AX1, p.tipToe[0], -p.tipToe[1]), 'thin');
    s += note('p2', g, { x: W(-150, -10)[0], y: W(-150, -10)[1], w: 26, h: 20 });
  }
  // Shaft 2 in view.
  {
    const steps = [
      { s0: 12, s1: 44, d: 28 },
      { s0: 44, s1: 49, d: 35 },
      { s0: 49, s1: 62, d: 30 },
      { s0: 62, s1: 104, d: 28 },
      { s0: 104, s1: 116, d: 25 },
      { s0: 116, s1: 168, d: 22 },
    ];
    const { prof, edges } = stepProfile(steps, 1);
    s += note('p3', shaftOutline(AX2, prof, edges), { x: W(-11, 120)[0], y: W(-11, 120)[1], w: 22, h: 40 });
  }
  // Bevel gear z₂ in section (both sides), drawn over the pinion in the mesh zone.
  {
    const p = BP2;
    const zb = backFaceZ(Z2, DELTA2);
    const webR = DE2 / 2 - 5;
    let g = '';
    for (const sg of [1, -1]) {
      const poly: P[] = [
        [p.rootToe[0], 14],
        p.rootToe,
        p.tipToe,
        p.tipHeel,
        p.rootHeel,
        [zb, webR],
        [zb + 4, webR],
        [zb + 4, GEAR2_HUB.r],
        [GEAR2_HUB.z1, GEAR2_HUB.r],
        [GEAR2_HUB.z1, 14],
      ];
      g += hatched(poly.map(([a, r]) => at(AX2, a, sg * r)));
    }
    g += polyline([at(AX2, 18, 14), at(AX2, 40, 14), at(AX2, 40, 14 + KEY2.t2), at(AX2, 18, 14 + KEY2.t2)], 'hidden-line', true);
    s += note('p4', g, { x: W(26, 14)[0], y: W(26, 14)[1], w: 22, h: 30 });
    s += note('mesh', '', { x: W(-52, 10)[0], y: W(-52, 10)[1], w: 18, h: 14 });
  }
  // Bearings.
  const brg = bearing(AX1, S1_BRG_B, BRG_6005) + bearing(AX1, S1_BRG_A, BRG_6004) + bearing(AX2, S2_BRG_A, BRG_6006) + bearing(AX2, S2_BRG_B, BRG_6005);
  s += note('bearings', brg, { x: W(-122, -23)[0], y: W(-122, -23)[1], w: 12, h: 46 });

  // Axes.
  s += line(Xo + 8, Yo, Xo - 176, Yo, 'center') + line(Xo, Yo - 8, Xo, Yo + 176, 'center');
  s += note('apex', circle(Xo, Yo, 1.4, 'thin'), { x: Xo - 5, y: Yo - 5, w: 10, h: 10 });
  {
    const [kx, ky] = W(14, -30);
    s += note(
      'apex',
      line(Xo + 1, Yo - 1, kx, ky, 'thin') + line(kx, ky, kx + 44, ky, 'thin') + T(kx + 1, ky - 1, L('общ връх на конусите', 'common cone apex'), { anchor: 'start', size: 3 }),
      { x: kx, y: ky - 5, w: 46, h: 7 },
    );
  }
  // 90° between the axes.
  {
    const r = 14;
    const [ax, ay] = W(-r, 0);
    const [bx, by] = W(0, r);
    s += note('sigma', `<path class="thin" d="M${f(ax)} ${f(ay)}A${r} ${r} 0 0 0 ${f(bx)} ${f(by)}"/>` + text(Xo - 13, Yo + 13, '90°', { size: 3 }), { x: Xo - 18, y: Yo + 4, w: 14, h: 12 });
  }

  // Dimensions: overall size of the base, mounting distances, connecting dimensions of the shaft ends.
  s += hd(W(-138, 130)[0], W(-138, 130)[1], W(62, 130)[0], W(62, 130)[1], W(0, 130)[1] + 10, '200', { note: 'overall' });
  s += vd(W(62, -62)[0], W(62, -62)[1], W(62, 130)[0], W(62, 130)[1], W(62, 0)[0] + 10, '192', { note: 'overall' });
  {
    const a = at(AX1, 0, 0);
    const b = at(AX1, MOUNT_A1, 15);
    s += hd(a[0], a[1], b[0], b[1], Yo - 44, String(MOUNT_A1), { note: 'mount', size: 3 });
    const c = at(AX2, MOUNT_A2, 17.5);
    s += vd(Xo, Yo, c[0], c[1], Xo + 30, String(MOUNT_A2), { note: 'mount', size: 3 });
  }
  {
    const i0 = at(AX1, 122, -9);
    const i1 = at(AX1, 168, -9);
    s += hd(i0[0], i0[1], i1[0], i1[1], i0[1] - 12, '46', { note: 'connect' });
    const ic = at(AX1, 150, 0);
    s += diaInside(ic[0], ic[1], 9, 'ø18h9', { note: 'connect', size: 3 });
    const o0 = at(AX2, 116, 11);
    const o1 = at(AX2, 168, 11);
    s += vd(o0[0], o0[1], o1[0], o1[1], o0[0] + 10, '52', { note: 'connect' });
    const oc = at(AX2, 150, 0);
    s += dim(oc[0] - 11, oc[1], oc[0] + 11, oc[1], 0, 'ø22h9', { note: 'connect', size: 3 });
  }

  // Balloons.
  s += balloon(1, [-128, 120], [-160, 140], 'p1');
  s += balloon(2, [-90, 12], [-96, 52], 'p2');
  s += balloon(3, [8, 88], [36, 96], 'p3');
  s += balloon(4, [30, 34], [56, 40], 'p4');
  s += balloon(5, [-66, -20], [-66, -52], 'p5');
  s += balloon(6, [-116, -16], [-116, -52], 'p6');
  s += balloon(7, [20, 55.5], [56, 62], 'p7');
  s += balloon(8, [16, 30], [56, 22], 'p8');
  s += balloon(9, [-123.5, 24], [-150, 30], 'p9');
  s += balloon(10, [-58.5, -26], [-40, -52], 'p10');

  // Parts list, top right.
  const tx = 280;
  const TW = 128;
  const rh = 7;
  const ty = 16;
  const cw = [9, 56, 9, 54];
  const head = [L('Поз.', 'Item'), L('Наименование', 'Name'), L('Бр.', 'Qty'), L('Материал / стандарт', 'Material / standard')];
  let bom = `<rect class="thick" x="${tx}" y="${f(ty)}" width="${TW}" height="${f(rh * (BOM.length + 1))}"/>`;
  let headRow = '';
  let x = tx;
  head.forEach((hh, i) => {
    headRow += text(x + (i === 1 || i === 3 ? 1.5 : cw[i] / 2), ty + 4.8, lt(hh), { size: 2.4, cls: 'label', anchor: i === 1 || i === 3 ? 'start' : 'middle' });
    x += cw[i];
  });
  BOM.forEach((row, i) => {
    const y = ty + rh * (i + 1);
    let r = line(tx, y, tx + TW, y, i === 0 ? 'thick' : 'thin');
    r += text(tx + cw[0] / 2, y + 4.8, String(i + 1), { size: 2.8 });
    r += text(tx + cw[0] + 1.5, y + 4.8, lt(row.name), { anchor: 'start', size: 2.4 });
    r += text(tx + cw[0] + cw[1] + cw[2] / 2, y + 4.8, String(row.qty), { size: 2.8 });
    r += text(tx + cw[0] + cw[1] + cw[2] + 1.5, y + 4.8, row.mat, { anchor: 'start', size: 2.3 });
    bom += note(row.key, r, { x: tx, y, w: TW, h: rh });
  });
  x = tx;
  for (let i = 0; i < 3; i++) {
    x += cw[i];
    bom += line(x, ty, x, ty + rh * (BOM.length + 1), 'thin');
  }
  s += bom + note('bom', headRow, { x: tx, y: ty, w: TW, h: rh });

  s += requirements(
    26,
    240,
    [
      { t: L('Контактно петно по средата на зъба, ≥ 60 % от дължината.', 'Contact pattern in the middle of the tooth, ≥ 60 % of its length.'), key: 'contact' },
      { t: L(`Монтажни разстояния ${MOUNT_A1} и ${MOUNT_A2} – с подложки под капаците.`, `Mounting distances ${MOUNT_A1} and ${MOUNT_A2} – with shims under the caps.`), key: 'mount' },
      { t: L('Сглобки: колело H7/k6, лагери k6 / H7.', 'Fits: gear H7/k6, bearings k6 / H7.'), key: 'fits' },
      { t: L('Ъгъл между осите 90° ± 2′.', 'Shaft angle 90° ± 2′.'), key: 'sigma' },
    ],
    150,
  );
  s += titleBlock(410, 287, {
    name: lt(L('Конична зъбна предавка', 'Bevel gear pair')),
    material: lt(L('Сборен чертеж – разрез', 'Assembly – section')),
    scale: '1:1',
    number: 'EL-BG-001',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '1/5',
    mass: '≈ 6 kg',
  });
  return s + sheetEnd();
}

export const assemblySheet = { id: 'assembly', title: L('Сборен чертеж', 'Assembly'), render: assemblySvg, notes: assemblyNotes };
