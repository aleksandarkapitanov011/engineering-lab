/**
 * Part drawing of the small pulley SPA ø140 × 2 at 1:1: the upper half in section through the axis – the rim with
 * its two grooves, the web, the hub with the tapered bore for the bush – the lower half in view; and a detail of one
 * groove at 4:1 with the belt in it, showing that the belt bears on the flanks and stands clear of the groove bottom.
 */
import type { DrawingNote } from '../../../core/types';
import { f, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { BORE, BUSH, D1, PULLEY_W, SPA } from '../params';

const deg = Math.PI / 180;

export const pulleyNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез през оста', 'Section through the axis'), LT('Горе – в разрез, долу – в изглед. Шайбата е отлята от сив чугун и обработена: каналите, челата и конусът на отвора.', 'Above in section, below in view. The pulley is cast in grey iron and machined: the grooves, the faces and the taper of the bore.')),
  dd: N(LT(`Изчислителен диаметър ø${D1}`, `Datum diameter ø${D1}`), LT('Диаметърът, на който ширината на канала е bd = 11 mm. По него се смятат предавателното отношение, скоростта и дължината на ремъка – не по външния диаметър.', 'The diameter at which the groove is bd = 11 mm wide. The ratio, the speed and the belt length are worked out from it – not from the outside diameter.')),
  de: N(LT('Външен диаметър', 'Outside diameter'), LT(`de = dd + 2b = ${D1} + 2·${comma(SPA.b, 2)} = ${comma(D1 + 2 * SPA.b, 1)} mm.`, `de = dd + 2b = ${D1} + 2·${SPA.b} = ${(D1 + 2 * SPA.b).toFixed(1)} mm.`)),
  width: N(LT('Ширина на венеца', 'Face width'), LT(`B = (z − 1)·e + 2f = 1·${SPA.e} + 2·${SPA.f} = ${PULLEY_W} mm за два канала.`, `B = (z − 1)·e + 2f = 1·${SPA.e} + 2·${SPA.f} = ${PULLEY_W} mm for two grooves.`)),
  e: N(LT(`Стъпка на каналите e = ${SPA.e} ± 0,3`, `Groove pitch e = ${SPA.e} ± 0.3`), LT('Сборът от отклоненията по всички канали не бива да надхвърля ±0,6 mm, иначе ремъците не работят в една равнина.', 'The sum of the deviations over all grooves must not exceed ±0.6 mm, else the belts do not run in one plane.')),
  f: N(LT(`Разстояние до челото f = ${SPA.f}`, `Edge distance f = ${SPA.f}`), LT('От средата на крайния канал до челото на шайбата.', 'From the middle of the outer groove to the face of the pulley.')),
  angle: N(LT(`Ъгъл на канала ${SPA.angle(D1)}°`, `Groove angle ${SPA.angle(D1)}°`), LT('Над dd = 118 mm каналът на SPA е 38°, под него 34°: на малка шайба ремъкът се огъва силно, страните му се разширяват и каналът трябва да е по-тесен.', 'Above dd = 118 mm an SPA groove is 38°, below it 34°: on a small pulley the belt bends sharply, its sides spread and the groove must be narrower.')),
  bd: N(LT('Изчислителна ширина bd = 11', 'Datum width bd = 11'), LT('Ширината на канала на изчислителния диаметър. При ремъка тя е на неутралния слой, където кордът не се разтяга при огъване.', 'The groove width at the datum diameter. On the belt it lies on the neutral layer, where the cord does not stretch as it bends.')),
  bh: N(LT('Дълбочини b и h', 'Depths b and h'), LT(`b = ${comma(SPA.b, 2)} mm над изчислителната линия, h = ${SPA.h} mm под нея – най-малко. Ремъкът не стига до дъното: ако стигне, каналът или ремъкът е износен и ремъкът започва да приплъзва.`, `b = ${SPA.b} mm above the datum line, h = ${SPA.h} mm below it – at least. The belt does not reach the bottom: if it does, the groove or the belt is worn and the belt begins to slip.`)),
  flanks: N(LT('Страните на канала', 'Flanks of the groove'), LT('Ремъкът носи само по страните – тук е триенето. Шероховатост Ra 3,2; лъскав канал е знак за приплъзване.', 'The belt bears only on the flanks – this is where the friction is. Roughness Ra 3.2; a polished groove is a sign of slip.')),
  taper: N(LT('Конусен отвор за втулката', 'Taper bore for the bush'), LT(`Конус 8° (по ${BUSH.halfAngleDeg}° на страна), ø${BUSH.D} на голямото чело. Втулката влиза отпред; двата винта я вкарват и тя стиска вала ø${BORE.motor}.`, `Taper 8° (${BUSH.halfAngleDeg}° a side), ø${BUSH.D} at the large end. The bush goes in from the front; the two screws draw it in and it grips the ø${BORE.motor} shaft.`)),
  balance: N(LT('Балансиране', 'Balancing'), LT('Статично, клас G 16 за скорост на венеца до 30 m/s. Тук венецът върви с 10,6 m/s.', 'Static, grade G 16 for rim speeds up to 30 m/s. Here the rim runs at 10.6 m/s.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Чертеж на детайл в мащаб 1:1, лист 2 от 3.', 'A part drawing at 1:1, sheet 2 of 3.')),
};

export function pulleySvg(): string {
  let s = sheetStart() + moreHatches();
  const t = Math.tan((SPA.angle(D1) / 2) * deg);
  const r = D1 / 2;
  const ro = r + SPA.b;
  const rb = r - SPA.h;
  const rimIn = rb - 7;
  const half = PULLEY_W / 2;
  const hubR = 40;
  const bz = BUSH.L / 2;
  const bushR = (z: number): number => BUSH.D / 2 - (bz - z) * Math.tan(BUSH.halfAngleDeg * deg);
  // Main view at 1:1, axis horizontal (z to the right), radius up.
  const cx = 120;
  const cy = 178;
  const Xz = (z: number): number => cx + z;
  const Yr = (rr: number): number => cy - rr;
  const outline: [number, number][] = [[-half, rimIn], [-half, ro - 1], [-half + 1, ro]];
  for (const c of [-SPA.e / 2, SPA.e / 2]) {
    const top = SPA.bd / 2 + SPA.b * t;
    const bot = SPA.bd / 2 - SPA.h * t;
    outline.push([c - top, ro], [c - bot, rb], [c + bot, rb], [c + top, ro]);
  }
  outline.push([half - 1, ro], [half, ro - 1], [half, rimIn]);
  // Upper half: rim, web, hub in section.
  const sec = (pts: [number, number][]): string => {
    const q = pts.map(([z, rr]) => [Xz(z), Yr(rr)] as [number, number]);
    return path(pd(q), 'hatch') + polyline(q, 'thick', true);
  };
  const cut = sec([...outline, [6, rimIn], [6, hubR], [bz, hubR], [bz, bushR(bz)], [-bz, bushR(-bz)], [-bz, hubR], [-6, hubR], [-6, rimIn]]);
  s += note('section', cut, { x: Xz(-half), y: Yr(ro), w: PULLEY_W, h: ro - bushR(-bz) });
  // Lower half in view: the stepped outline of rim, web and hub; the groove edges show as lines on the rim.
  const Yl = (rr: number): number => cy + rr;
  const sil: [number, number][] = [
    [-half, ro - 1], [-half, rimIn], [-6, rimIn], [-6, hubR], [-bz, hubR], [-bz, BORE.motor / 2],
    [bz, BORE.motor / 2], [bz, hubR], [6, hubR], [6, rimIn], [half, rimIn], [half, ro - 1],
  ];
  let view = polyline(sil.map(([z, rr]) => [Xz(z), Yl(rr)] as [number, number]), 'thick');
  view += line(Xz(-half), Yl(ro - 1), Xz(-half + 1), Yl(ro), 'thick') + line(Xz(half), Yl(ro - 1), Xz(half - 1), Yl(ro), 'thick');
  view += line(Xz(-half + 1), Yl(ro), Xz(half - 1), Yl(ro), 'thick');
  for (const c of [-SPA.e / 2, SPA.e / 2]) for (const w of [-1, 1]) view += line(Xz(c + w * (SPA.bd / 2 + SPA.b * t)), Yl(ro), Xz(c + w * (SPA.bd / 2 - SPA.h * t)), Yl(rb), 'thin');
  view += line(Xz(-half), Yl(rb), Xz(half), Yl(rb), 'hidden-line');
  s += view;
  s += line(Xz(-half - 12), cy, Xz(half + 12), cy, 'center');
  s += note('dd', line(Xz(-half - 6), Yr(r), Xz(half + 6), Yr(r), 'center') + line(Xz(-half - 6), Yl(r), Xz(half + 6), Yl(r), 'center'), { x: Xz(half), y: Yr(r) - 2, w: 8, h: 4 });
  // Dimensions.
  s += vd(Xz(-half), Yr(ro), Xz(-half), Yl(ro), Xz(-half) - 22, `ø${T(comma(D1 + 2 * SPA.b, 1), (D1 + 2 * SPA.b).toFixed(1))}`, { note: 'de' });
  s += vd(Xz(half), Yr(r), Xz(half), Yl(r), Xz(half) + 14, `ø${D1}`, { note: 'dd' });
  s += vd(Xz(bz), Yr(BUSH.D / 2), Xz(bz), Yl(BUSH.D / 2), Xz(half) + 28, `ø${BUSH.D}`, { note: 'taper' });
  s += vd(Xz(-bz), Yr(hubR), Xz(-bz), Yl(hubR), Xz(-half) - 10, `ø${2 * hubR}`);
  s += hd(Xz(-half), Yr(ro), Xz(half), Yr(ro), Yr(ro) - 16, `${PULLEY_W}`, { note: 'width' });
  s += hd(Xz(-SPA.e / 2), Yr(ro), Xz(SPA.e / 2), Yr(ro), Yr(ro) - 8, `${SPA.e} ±${T('0,3', '0.3')}`, { note: 'e' });
  s += hd(Xz(-half), Yl(ro - 1), Xz(-SPA.e / 2), Yl(ro - 1), Yl(ro) + 10, `${SPA.f}`, { note: 'f', outside: true });
  s += note('taper', text(Xz(bz) + 4, Yr(bushR(bz)) + 12, T('конус 8°', 'taper 8°'), { size: 3, anchor: 'start' }), { x: Xz(bz) + 2, y: Yr(bushR(bz)) + 7, w: 22, h: 7 });
  s += text(cx, cy + ro + 30, T('Шайба SPA ø140-2, M 1:1', 'Pulley SPA ø140-2, scale 1:1'), { size: 3.6, cls: 'label' });

  // Groove detail at 4:1 with the belt in it.
  const gk = 4;
  const gx = 300;
  const gy = 64;
  const GX = (w: number): number => gx + gk * w;
  const GY = (h: number): number => gy - gk * h; // h measured up from the datum line
  const top = SPA.bd / 2 + SPA.b * t;
  const bot = SPA.bd / 2 - SPA.h * t;
  let groove = polyline([[GX(-13), GY(SPA.b)], [GX(-top), GY(SPA.b)], [GX(-bot), GY(-SPA.h)], [GX(bot), GY(-SPA.h)], [GX(top), GY(SPA.b)], [GX(13), GY(SPA.b)]], 'thick');
  groove += path(pd([[GX(-13), GY(SPA.b)], [GX(-top), GY(SPA.b)], [GX(-bot), GY(-SPA.h)], [GX(bot), GY(-SPA.h)], [GX(top), GY(SPA.b)], [GX(13), GY(SPA.b)], [GX(13), GY(-SPA.h - 4)], [GX(-13), GY(-SPA.h - 4)]]), 'hatch');
  s += note('flanks', groove, { x: GX(-13), y: GY(SPA.b), w: gk * 26, h: gk * (SPA.b + SPA.h + 4) });
  // The belt: top at datumBelow above the datum line, flanks on the groove.
  const bt = SPA.datumBelow;
  const bb = bt - SPA.height;
  const hw = (h: number): number => SPA.bd / 2 + h * t;
  const belt: [number, number][] = [[GX(-hw(bt)), GY(bt)], [GX(hw(bt)), GY(bt)], [GX(hw(bb)), GY(bb)], [GX(-hw(bb)), GY(bb)]];
  s += note('bh', path(pd(belt), 'hatch3') + polyline(belt, 'thick', true), { x: GX(-hw(bt)), y: GY(bt), w: gk * 2 * hw(bt), h: gk * SPA.height });
  // Cords in the belt on the neutral (datum) line.
  for (let c = -4; c <= 4; c++) s += `<circle cx="${f(GX(c * 1.05))}" cy="${f(GY(0))}" r="1.6" class="thin" style="fill:#1d232b"/>`;
  s += note('bd', line(GX(-SPA.bd / 2), GY(0), GX(SPA.bd / 2), GY(0), 'center') + text(GX(0), GY(0) - 3, 'bd = 11', { size: 3 }), { x: GX(-6), y: GY(0) - 7, w: gk * 12, h: 9 });
  s += vd(GX(top), GY(SPA.b), GX(bot), GY(-SPA.h), GX(13) + 10, `h ≥ ${SPA.h}`, { note: 'bh' });
  s += vd(GX(top), GY(SPA.b), GX(SPA.bd / 2), GY(0), GX(13) + 24, `b ${T(comma(SPA.b, 2), SPA.b.toFixed(2))}`, { note: 'bh', outside: true });
  // The groove angle: the flanks extended down to where they meet.
  const apex = SPA.bd / 2 / t;
  s += note(
    'angle',
    line(GX(-bot), GY(-SPA.h), GX(0), GY(-apex), 'thin') + line(GX(bot), GY(-SPA.h), GX(0), GY(-apex), 'thin') + text(GX(0), GY(-apex) + 11, `${SPA.angle(D1)}°`, { size: 3.4 }),
    { x: GX(-8), y: GY(-SPA.h), w: gk * 16, h: gk * (apex - SPA.h) + 14 },
  );
  s += text(gx, gy + gk * (apex + 2) + 16, T('Канал SPA с ремъка, M 4:1', 'SPA groove with the belt, scale 4:1'), { size: 3.6, cls: 'label' });

  s += notesBlock(230, 174, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Канали по ISO 4183, Ra 3,2 по страните.', '1. Grooves to ISO 4183, Ra 3.2 on the flanks.'), key: 'flanks' },
    { t: T('2. Конус 8° за втулка 1610, проверка с калибър.', '2. Taper 8° for a 1610 bush, checked with a gauge.'), key: 'taper' },
    { t: T('3. Статично балансирана, G 16.', '3. Statically balanced, G 16.'), key: 'balance' },
  ], 170);
  s += titleBlock(410, 287, {
    name: T('Шайба SPA ø140-2', 'Pulley SPA ø140-2'),
    material: 'EN-GJL-250',
    scale: '1:1',
    number: 'MD-VB-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('2,1 kg', '2.1 kg'),
  });
  return s + sheetEnd();
}
