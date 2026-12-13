/**
 * Sheet 3 of the superbike: working drawing of the rear sprocket (ISO 606, chain 520, z = 41). Front view at
 * 1:2 with the tooth outline computed from the ISO 606 tooth form, half section A–A at 1:1 through a window,
 * detail B of the tooth gap at 3:1 with the seating and flank radii, the chain data and the chain length for
 * the model's centre distance.
 */
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { datum, detailMark, fcf } from '../../../ui/gdt';
import { circle, dim, f, hatchDefs, leader, line, note, part3d, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { Z_F, Z_R } from '../params';
import { CENTRE, CHAIN, SPROCKET_R, boltAngle, chainLinks, sprocketDims, sprocketOutline, toothForm, windowAngle } from '../sprocketData';
import { dataTable, requirements, requirementsHeight } from '../../helical-bevel/drawings/kit';
import { L, N, T, angleDim, nb } from './kit';
import { SHEETS } from './scheme';

const dm = sprocketDims(Z_R);
const tf = toothForm(Z_R);
const links = chainLinks(CENTRE);

const notes: Record<string, DrawingNote> = {

  front: N(
    L('Изглед отпред', 'Front view'),
    L(
      `Мащаб 1:2. Профилът на зъбите е изчислен по ISO 606 за ролка ø${nb(CHAIN.d1, 2)}: дъга на седлото ri, обхващаща ъгъл α, и дъги на фланговете re до върховата окръжност. Шест прозореца олекотяват колелото между рамената с болтовете.`,
      `Scale 1:2. The tooth outline is computed to ISO 606 for a roller ø${CHAIN.d1.toFixed(2)}: a seating arc ri over the angle α and flank arcs re up to the tip circle. Six windows lighten the sprocket between the arms with the bolts.`,
    ),
  ),
  d: N(
    L('Делителна окръжност d', 'Pitch circle d'),
    L(
      `Окръжността, по която лягат центровете на ролките: d = p / sin(180°/z) = ${nb(CHAIN.p, 3)} / sin(180°/${Z_R}) = ${nb(dm.d, 2)} mm. Не се измерва директно – контролира се през размера над ролки.`,
      `The circle the roller centres lie on: d = p / sin(180°/z) = ${CHAIN.p.toFixed(3)} / sin(180°/${Z_R}) = ${dm.d.toFixed(2)} mm. It is not measured directly – it is checked through the measurement over rollers.`,
    ),
  ),
  da: N(
    L('Върхова окръжност da', 'Tip circle da'),
    L(
      `ISO 606 дава граници: da min = d + p(1 − 1,6/z) − d1 = ${nb(dm.daMin, 1)}, da max = d + 1,25p − d1 = ${nb(dm.daMax, 1)}. Избран е среден размер.`,
      `ISO 606 gives limits: da min = d + p(1 − 1.6/z) − d1 = ${dm.daMin.toFixed(1)}, da max = d + 1.25p − d1 = ${dm.daMax.toFixed(1)}. A middle size is chosen.`,
    ),
  ),
  df: N(
    L('Окръжност на дъната df', 'Root circle df'),
    L(`df = d − d1 = ${nb(dm.df, 2)} mm: ролката ляга на дъното на седлото. Отклонението е само отрицателно (h11), за да не се притиска ролката.`, `df = d − d1 = ${dm.df.toFixed(2)} mm: the roller sits at the bottom of the seat. The deviation is negative only (h11) so the roller is never pinched.`),
  ),
  bore: N(
    L('Централен отвор ø92 H8', 'Centre bore ø92 H8'),
    L('Центрира колелото върху носача на главината. С него е свързана базата A – всички биения се отчитат от нея.', 'Centres the sprocket on the hub carrier. Datum A is this bore – all runouts are measured from it.'),
  ),
  bolts: N(
    L(`${SPROCKET_R.bolts} отвора ø${nb(SPROCKET_R.hole, 1)}`, `${SPROCKET_R.bolts} holes ø${SPROCKET_R.hole}`),
    L(`За болтове M8 към носача, равномерно на окръжност ø${SPROCKET_R.pcd}. Позицията им спрямо A е с допуск ø0,2, за да влизат всички болтове без натягане.`, `For M8 bolts to the carrier, equally spaced on a ø${SPROCKET_R.pcd} circle. Their position to A has a ø0.2 tolerance so that all bolts go in without forcing.`),
  ),
  windows: N(
    L('Прозорци за олекотяване', 'Lightening windows'),
    L(`Шест прозореца между рамената – между R${SPROCKET_R.winIn} и R${SPROCKET_R.winOut}. Сваля се около една трета от масата на диска без да се отслаби венецът със зъбите.`, `Six windows between the arms – between R${SPROCKET_R.winIn} and R${SPROCKET_R.winOut}. About a third of the plate mass goes without weakening the toothed rim.`),
  ),
  section: N(
    L('Разрез A–A', 'Section A–A'),
    L('Половин разрез в мащаб 1:1 през средата на прозорец: главината около отвора, празното място на прозореца и венецът със зъбите. Страните на зъба са скосени, за да влиза веригата лесно.', 'A half section at 1:1 through the middle of a window: the hub round the bore, the gap of the window and the toothed rim. The sides of the teeth are chamfered so the chain runs on easily.'),
  ),
  b: N(
    L('Дебелина b', 'Thickness b'),
    L(`Ширина на зъба bf = 0,93·b1 = ${nb(SPROCKET_R.bf, 1)} mm за вътрешна ширина на веригата b1 = 6,35 mm (1/4″). Плочата е ${SPROCKET_R.b} mm.`, `Tooth width bf = 0.93·b1 = ${SPROCKET_R.bf.toFixed(1)} mm for the chain inner width b1 = 6.35 mm (1/4″). The plate is ${SPROCKET_R.b} mm.`),
  ),
  chamfer: N(
    L('Скосяване на зъба', 'Tooth side chamfer'),
    L('Около 0,13·p от всяка страна към върха: зъбът влиза между плочките на веригата дори когато тя е малко изместена встрани.', 'About 0.13·p on each side towards the tip: the tooth enters between the chain plates even when the chain is slightly off-line.'),
  ),
  tooth: N(
    L('Детайл B: профил на зъба', 'Detail B: tooth form'),
    L(
      `Мащаб 3:1. Седлото ri = ${nb(tf.ri, 2)} (ISO 606: ${nb(tf.riMin, 2)}…${nb(tf.riMax, 2)}) обхваща ролката под ъгъл α = ${nb(tf.alpha, 0)}° (${nb(tf.aMin, 0)}…${nb(tf.aMax, 0)}°). Фланговете са с радиус re = ${nb(tf.re, 0)} (${nb(tf.reMin, 0)}…${nb(tf.reMax, 0)}).`,
      `Scale 3:1. The seat ri = ${tf.ri.toFixed(2)} (ISO 606: ${tf.riMin.toFixed(2)}…${tf.riMax.toFixed(2)}) wraps the roller over an angle α = ${tf.alpha.toFixed(0)}° (${tf.aMin.toFixed(0)}…${tf.aMax.toFixed(0)}°). The flanks have the radius re = ${tf.re.toFixed(0)} (${tf.reMin.toFixed(0)}…${tf.reMax.toFixed(0)}).`,
    ),
  ),
  roller: N(L('Ролка на веригата', 'Chain roller'), L(`ø${nb(CHAIN.d1, 2)} – показана с тънка линия в седлото си.`, `ø${CHAIN.d1.toFixed(2)} – shown with a thin line in its seat.`)),
  data: N(L('Данни за зъбното колело', 'Sprocket data'), L('Размерите на ISO 606, по които се прави и проверява колелото.', 'The ISO 606 data the sprocket is made and checked by.')),
  links: N(
    L('Дължина на веригата', 'Chain length'),
    L(
      `X = 2a/p + (z1 + z2)/2 + ((z2 − z1)/2π)²·p/a = ${nb(links.X, 1)} при a = ${Math.round(CENTRE)} mm. Закръгля се до четен брой звена – ${links.links}, за да няма преходно звено; оста на колелото се премества, за да се опъне веригата.`,
      `X = 2a/p + (z1 + z2)/2 + ((z2 − z1)/2π)²·p/a = ${links.X.toFixed(1)} for a = ${Math.round(CENTRE)} mm. It is rounded to an even number of links – ${links.links}, so no offset link is needed; the axle is moved back to tension the chain.`,
    ),
  ),
  position: N(
    L('Позиционен допуск', 'Position tolerance'),
    L('Осите на шестте отвора трябва да лежат в кръгче ø0,2 около теоретичното си място (ø110, през 60°) спрямо базата A.', 'The axes of the six holes must lie within a ø0.2 circle about their true position (ø110, every 60°) relative to datum A.'),
  ),
  req: N(L('Технически изисквания', 'Technical requirements'), L('Указанията, които не се виждат в изгледите.', 'Instructions the views cannot show.')),
  title: N(L('Основен надпис', 'Title block'), L('Наименование, материал, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, material, drawing number, scale and author, to ISO 7200.')),
};

function render(): string {
  let s = sheetStart() + hatchDefs();
  // ---- Front view, 1:2.
  const cx = 102;
  const cy = 128;
  const k = 0.5;
  const P = (x: number, y: number): string => `${f(cx + k * x)} ${f(cy - k * y)}`;
  const out = sprocketOutline(Z_R, 4);
  let v = `<path class="thick" style="fill:#f3f5f8" d="M${out.map(([x, y]) => P(x, y)).join('L')}Z`;
  v += `M${P(SPROCKET_R.bore / 2, 0)}A${f((k * SPROCKET_R.bore) / 2)} ${f((k * SPROCKET_R.bore) / 2)} 0 1 0 ${P(-SPROCKET_R.bore / 2, 0)}A${f((k * SPROCKET_R.bore) / 2)} ${f((k * SPROCKET_R.bore) / 2)} 0 1 0 ${P(SPROCKET_R.bore / 2, 0)}Z`;
  for (let i = 0; i < SPROCKET_R.windows; i++) {
    const a = windowAngle(i);
    const pts: string[] = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      const ang = a - SPROCKET_R.winHalf + 2 * SPROCKET_R.winHalf * t;
      const rr = SPROCKET_R.winIn + (SPROCKET_R.winOut - SPROCKET_R.winIn) * Math.sin(Math.PI * t) ** 0.6;
      pts.push(P(rr * Math.cos(ang), rr * Math.sin(ang)));
    }
    v += `M${pts.join('L')}Z`;
  }
  v += '" fill-rule="evenodd"/>';
  let bolts = '';
  for (let i = 0; i < SPROCKET_R.bolts; i++) {
    const a = boltAngle(i);
    const x = (SPROCKET_R.pcd / 2) * Math.cos(a);
    const y = (SPROCKET_R.pcd / 2) * Math.sin(a);
    bolts += `<circle class="thick" cx="${f(cx + k * x)}" cy="${f(cy - k * y)}" r="${f((k * SPROCKET_R.hole) / 2)}" style="fill:#fff"/>`;
  }
  // Centre lines, pitch circle and bolt circle.
  const R = (k * dm.da) / 2 + 5;
  v += line(cx - R, cy, cx + R, cy, 'center') + line(cx, cy - R, cx, cy + R, 'center');
  v += circle(cx, cy, (k * dm.d) / 2, 'center');
  s += note('front', v, { x: cx - 20, y: cy + 30, w: 40, h: 12 });
  s += note('bolts', bolts + circle(cx, cy, (k * SPROCKET_R.pcd) / 2, 'center'), { x: cx + k * 40, y: cy - k * 40, w: 10, h: 10 });
  // Section line A–A (vertical, through a window: the windows sit at 0.5 + i·60°, one is 1.6° from the vertical).
  const yA = cy - R - 3;
  const yB = cy + R + 3;
  s += line(cx, yA, cx, yA + 5) + line(cx, yB - 5, cx, yB);
  s += line(cx, yA, cx + 6, yA, 'thin') + line(cx, yB, cx + 6, yB, 'thin');
  s += `<path style="fill:#1d232b" d="M${f(cx + 7)} ${f(yA)}l-2.6 -1.1v2.2z M${f(cx + 7)} ${f(yB)}l-2.6 -1.1v2.2z"/>`;
  s += note('section', text(cx + 3, yA - 2, 'A', { size: 3.4, cls: 'label' }) + text(cx + 3, yB + 5, 'A', { size: 3.4, cls: 'label' }), { x: cx, y: yA - 7, w: 8, h: 8 });
  s += datum(cx - (k * SPROCKET_R.bore) / 2 * 0.71, cy + (k * SPROCKET_R.bore) / 2 * 0.71, 'A', 'down', 6, 'datum');
  // Detail mark B at the top tooth gap (rotated so a gap sits on the vertical: gaps at 2πk/z from +x; k = 10 is 87.8°).
  const gapA = (2 * Math.PI * 10) / Z_R;
  const gx = cx + (k * dm.d * Math.cos(gapA)) / 2;
  const gy = cy - (k * dm.d * Math.sin(gapA)) / 2;
  s += detailMark(gx, gy, 6, 'B', 'detail');
  // Diameters on the front view.
  const dd = (r: number, ang: number, label: string, key: string, ext: number): string => {
    const a = (ang * Math.PI) / 180;
    const x0 = cx - r * k * Math.cos(a);
    const y0 = cy + r * k * Math.sin(a);
    const x1 = cx + r * k * Math.cos(a);
    const y1 = cy - r * k * Math.sin(a);
    return note(key, dim(x0, y0, x1, y1, 0, label, { at: ext }), { x: x1 - 3, y: y1 - 3, w: 6, h: 6 });
  };
  s += dd(dm.da / 2, 205, `ø${nb(dm.da, 0)} h11`, 'da', 0.9);
  s += dd(SPROCKET_R.bore / 2, 135, `ø${SPROCKET_R.bore} H8`, 'bore', 0.5);
  s += leader(cx + (k * dm.d) / 2 * Math.cos(0.9), cy - (k * dm.d) / 2 * Math.sin(0.9), cx + 62, cy - 62, `ø${nb(dm.d, 2)}`, 'd');
  {
    const a = boltAngle(1);
    const hx = cx + (k * SPROCKET_R.pcd * Math.cos(a)) / 2;
    const hy = cy - (k * SPROCKET_R.pcd * Math.sin(a)) / 2;
    s += leader(hx - 1.5, hy - 1.5, cx - 40, cy - 66, `${SPROCKET_R.bolts}× ø${nb(SPROCKET_R.hole, 1)} / ø${SPROCKET_R.pcd}`, 'bolts', false);
    s += fcf(cx - 76, cy - 64, 'position', `ø0,2`, ['A'], { note: 'position' });
  }
  {
    const a = windowAngle(4);
    const wx = cx + k * 70 * Math.cos(a);
    const wy = cy - k * 70 * Math.sin(a);
    s += leader(wx, wy, cx - 66, cy + 66, `R${SPROCKET_R.winIn}…R${SPROCKET_R.winOut}`, 'windows', false);
  }
  s += T(cx - 34, cy + R + 4, L('мащаб 1:2', 'scale 1:2'), { size: 3, cls: 'label' });
  // Runout of the teeth to datum A.
  s += fcf(cx + 40, cy + 62, 'runout', '0,15', ['A'], { note: 'runout', from: 'top', to: [cx + (k * dm.da) / 2 * 0.62, cy + (k * dm.da) / 2 * 0.785] });

  // ---- Half section A–A at 1:1 (upper half), axis at y = yc.
  const sx = 196;
  const syc = 140;
  const b = SPROCKET_R.b;
  const ch = 0.13 * CHAIN.p;
  const rIn = SPROCKET_R.bore / 2;
  const rWin = SPROCKET_R.winIn * Math.cos(SPROCKET_R.winHalf);
  const rOut = SPROCKET_R.winOut;
  const ra = dm.da / 2;
  const rCh = dm.d / 2 - 2;
  const Y = (r: number): number => syc - r;
  let sec = `<path class="thick" style="fill:url(#hatch)" d="M${f(sx - b / 2)} ${f(Y(rIn))}H${f(sx + b / 2)}V${f(Y(rWin))}H${f(sx - b / 2)}Z"/>`;
  sec += `<path class="thick" style="fill:url(#hatch)" d="M${f(sx - b / 2)} ${f(Y(rOut))}H${f(sx + b / 2)}V${f(Y(rCh))}L${f(sx + b / 2 - ch / 2)} ${f(Y(ra))}H${f(sx - b / 2 + ch / 2)}L${f(sx - b / 2)} ${f(Y(rCh))}Z"/>`;
  // Edges of the window seen beyond the section (the window is a rounded triangle).
  sec += line(sx - b / 2, Y(rWin), sx - b / 2, Y(rOut), 'thin') + line(sx + b / 2, Y(rWin), sx + b / 2, Y(rOut), 'thin');
  sec += line(sx - 8, syc, sx + 8, syc, 'center');
  sec += line(sx - 6, Y(dm.d / 2), sx + 6, Y(dm.d / 2), 'center');
  s += note('section', sec + text(sx, Y(ra) - 9, 'A–A (1:1)', { size: 3.4, cls: 'label' }), { x: sx - 10, y: Y(ra) - 14, w: 20, h: 8 });
  s += note('b', dim(sx - b / 2, Y(rOut + 6), sx + b / 2, Y(rOut + 6), 0, `${b}`, { outside: true, size: 3 }), { x: sx - 8, y: Y(rOut + 6) - 4, w: 16, h: 8 });
  s += leader(sx + b / 2 - ch / 4, Y(ra - 1.5), sx + 18, Y(ra) - 2, `${nb(ch, 1)}×${nb(SPROCKET_R.bf, 1)}`, 'chamfer');
  s += leader(sx - b / 2, Y((rWin + rOut) / 2), sx - 22, Y((rWin + rOut) / 2) + 8, lt(L('прозорец', 'window')), 'windows', false);
  s += note('bore', dim(sx + b / 2 + 2, syc, sx + b / 2 + 2, Y(rIn), -9, `R${rIn}`, { size: 3 }), { x: sx + 6, y: Y(rIn), w: 12, h: rIn });
  s += datum(sx - b / 2, Y(rIn) + 8, 'A', 'left', 6, 'datum');
  s += fcf(sx + 12, Y(rOut) + 4, 'runout', '0,2', ['A'], { note: 'axrunout', from: 'left', to: [sx + b / 2, Y(rOut) + 6] });

  // ---- Detail B, 3:1: one tooth gap and the two half teeth beside it.
  const kx = 3;
  const bx = 120;
  const by = 248;
  const pitchA = (2 * Math.PI) / Z_R;
  const rot = Math.PI / 2 - pitchA; // gap 1 (the outline starts at gap 0, so it wraps there) turned to the top
  const DX = (x: number, y: number): [number, number] => {
    const xr = x * Math.cos(rot) - y * Math.sin(rot);
    const yr = x * Math.sin(rot) + y * Math.cos(rot);
    return [bx + kx * xr, by - kx * (yr - dm.d / 2)];
  };
  const part = out.filter(([x, y]) => Math.abs(Math.atan2(y, x) - pitchA) < pitchA * 0.82);
  const pts = part.map(([x, y]) => DX(x, y));
  // Close below the root on a short cut: a free-hand break line.
  const yCut = by + kx * 9.5;
  const outline = `M${f(pts[0][0])} ${f(yCut)}L${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}L${f(pts[pts.length - 1][0])} ${f(yCut)}`;
  let det = `<path class="thick" style="fill:#f3f5f8" d="${outline}"/>`;
  det += `<path class="thin" d="M${f(pts[pts.length - 1][0])} ${f(yCut)}Q${f(bx + 15)} ${f(yCut - 3)} ${f(bx)} ${f(yCut)}T${f(pts[0][0])} ${f(yCut)}"/>`;
  // Roller and the circles.
  const [rcx, rcy] = DX((dm.d / 2) * Math.cos(pitchA), (dm.d / 2) * Math.sin(pitchA));
  det += `<circle class="thin" cx="${f(rcx)}" cy="${f(rcy)}" r="${f((kx * CHAIN.d1) / 2)}" style="stroke-dasharray:2 1"/>`;
  det += line(rcx - 22, rcy, rcx + 22, rcy, 'center') + line(rcx, rcy - 22, rcx, rcy + 18, 'center');
  s += note('tooth', det + T(bx, by - 36, L('B (3:1)', 'B (3:1)'), { size: 3.4, cls: 'label' }), { x: bx - 12, y: by - 41, w: 24, h: 8 });
  s += note('roller', `<rect class="hit" x="${f(rcx - 3)}" y="${f(rcy - 3)}" width="6" height="6"/>`, { x: rcx - 3, y: rcy - 3, w: 6, h: 6 });
  // α: the seat arc spans ±α/2 about the downward direction from the roller centre.
  const a2 = tf.alpha / 2;
  const ex = (sg: number): [number, number] => [rcx + sg * kx * tf.ri * Math.sin((a2 * Math.PI) / 180), rcy + kx * tf.ri * Math.cos((a2 * Math.PI) / 180)];
  for (const sg of [-1, 1]) {
    const [x, y] = ex(sg);
    det = line(rcx, rcy, rcx + (x - rcx) * 1.9, rcy + (y - rcy) * 1.9, 'thin');
    s += det;
  }
  s += note('tooth', angleDim(rcx, rcy, kx * tf.ri * 1.75, 90 - a2, 90 + a2, `α = ${nb(tf.alpha, 0)}°`), { x: rcx - 12, y: rcy + 22, w: 24, h: 8 });
  s += leader(rcx + kx * tf.ri * 0.5, rcy + kx * tf.ri * 0.866, rcx + 30, rcy + 34, `ri = ${nb(tf.ri, 2)}`, 'tooth');
  {
    const p = pts[Math.round(pts.length * 0.82)];
    s += leader(p[0], p[1], p[0] + 16, p[1] - 14, `re = ${nb(tf.re, 0)}`, 'tooth');
  }

  // ---- Chain length.
  const lx = 26;
  const ly = 22;
  let ln = T(lx, ly, L('ДЪЛЖИНА НА ВЕРИГАТА', 'CHAIN LENGTH'), { size: 3.2, anchor: 'start', cls: 'label' });
  ln += text(lx, ly + 7, `a = ${Math.round(CENTRE)} mm, z₁ = ${Z_F}, z₂ = ${Z_R}`, { size: 2.9, anchor: 'start' });
  ln += text(lx, ly + 13.5, `X = 2a/p + (z₁+z₂)/2 + ((z₂−z₁)/2π)²·p/a = ${nb(links.X, 1)}`, { size: 2.9, anchor: 'start' });
  ln += T(lx, ly + 21, L(`→ ${links.links} звена, a = ${nb(links.a, 0)} mm`, `→ ${links.links} links, a = ${links.a.toFixed(0)} mm`), { size: 3.2, anchor: 'start', cls: 'label' });
  s += note('links', ln, { x: lx - 2, y: ly - 5, w: 92, h: 30 });

  // ---- Data table, requirements, 3D picture.
  const tx = 284;
  const rows: [ReturnType<typeof L> | string, string, string, string?][] = [
    [L('Верига', 'Chain'), '', `${CHAIN.name} (ISO 606)`, 'data'],
    [L('Брой зъби', 'Number of teeth'), 'z', `${Z_R}`, 'data'],
    [L('Стъпка', 'Pitch'), 'p', `${nb(CHAIN.p, 3)}`, 'data'],
    [L('Диаметър на ролката', 'Roller diameter'), 'd1', `${nb(CHAIN.d1, 2)}`, 'roller'],
    [L('Делителен диаметър', 'Pitch diameter'), 'd', `${nb(dm.d, 2)}`, 'd'],
    [L('Върхов диаметър', 'Tip diameter'), 'da', `${nb(dm.da, 0)} h11`, 'da'],
    [L('Диаметър на дъната', 'Root diameter'), 'df', `${nb(dm.df, 2)} h11`, 'df'],
    [L('Радиус на седлото', 'Seating radius'), 'ri', `${nb(tf.ri, 2)}`, 'tooth'],
    [L('Ъгъл на седлото', 'Seating angle'), 'α', `${nb(tf.alpha, 0)}°`, 'tooth'],
    [L('Радиус на фланга', 'Flank radius'), 're', `${nb(tf.re, 0)}`, 'tooth'],
    [L('Ширина на зъба', 'Tooth width'), 'bf', `${nb(SPROCKET_R.bf, 1)}`, 'b'],
    [L('Спрегнато колело', 'Mating sprocket'), 'z₁', `${Z_F}`, 'links'],
    [L('Брой звена', 'Number of links'), 'X', `${links.links}`, 'links'],
  ];
  s += note('data', dataTable(tx, 16, L('ДАННИ ЗА ЗЪБНОТО КОЛЕЛО', 'SPROCKET DATA'), rows, [58, 12, 52]), { x: tx, y: 16, w: 122, h: 6.2 });
  const reqs = [
    { t: L('Материал: алуминиева сплав 7075-T6 (Ergal), твърдо анодизирана, 25 µm.', 'Material: aluminium alloy 7075-T6 (Ergal), hard anodised, 25 µm.'), key: 'req' },
    { t: L('Профил на зъбите по ISO 606, проверка с размер над ролки.', 'Tooth form to ISO 606, checked by the measurement over rollers.'), key: 'tooth' },
    { t: L('Неуказани радиуси R0,5; остри ръбове – притъпени.', 'Unspecified radii R0.5; sharp edges broken.'), key: 'req' },
    { t: L('Общи допуски ISO 2768-mK.', 'General tolerances ISO 2768-mK.'), key: 'req' },
  ];
  const ry = 287 - 36 - 6 - requirementsHeight(reqs, 120);
  s += requirements(tx, ry, reqs, 120);
  s += part3d(tx + 20, 110, 82, 70, 'sprocketR', lt(L('задно зъбно колело', 'rear sprocket')));

  s += titleBlock(410, 287, {
    name: lt(L('Задно зъбно колело z41', 'Rear sprocket z41')),
    material: '7075-T6',
    scale: '1:2',
    number: 'EL-SB-002',
    author: 'Engineering Lab',
    date: '2026',
    sheet: `3/${SHEETS}`,
  });
  return s + sheetEnd();
}

export const sprocketSheet: DrawingDef = { id: 'sprocket', title: L('Задно зъбно колело', 'Rear sprocket'), render, notes };
