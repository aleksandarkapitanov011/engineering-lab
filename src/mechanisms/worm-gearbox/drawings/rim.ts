/**
 * Part drawing of the bronze rim of the worm wheel: the section through the axis at 1:1 with the throat that wraps the
 * worm, a front view at 1:2 with the teeth and the bolt holes, and the mesh in the mid-plane at 2:1 – the axial
 * profile of the worm, a straight-sided rack, in the tooth spaces of the wheel. The gear data table of the wheel.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, moreHatches, N, notesBlock, pd, T, vd } from '../../common/drafting';
import { gearOutline } from '../../../core/involute';
import { A, HUB, PAIR, R1, WHEEL_B } from '../params';

const c = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const deg = 180 / Math.PI;
type P2 = [number, number];
const tipT = A - PAIR.da2 / 2;
const rootT = A - PAIR.df2 / 2;

export const rimNotes: Record<string, DrawingNote> = {
  section: N(LT('Разрез през оста, M 1:1', 'Section through the axis, scale 1:1'), LT('Върхът и дъното на зъбите са дъги около оста на червяка: колелото обхваща червяка и контактът е линия, а не точка, като при косозъбо колело.', 'The tips and roots of the teeth are arcs about the worm axis: the wheel wraps the worm and the contact is a line, not a point as with a crossed helical gear.')),
  throat: N(LT(`Радиус на гърлото r_k = ${tipT}`, `Throat radius r_k = ${tipT}`), LT(`r_k = a − dₐ₂/2 = ${A} − ${PAIR.da2 / 2}: окръжност с център на оста на червяка. Между върха на зъба и дъното на нарезката остава 0,2·m = 1 mm.`, `r_k = a − dₐ₂/2 = ${A} − ${PAIR.da2 / 2}: a circle centred on the worm axis. Between the tooth tip and the thread root 0.2·m = 1 mm is left.`)),
  dae: N(LT(`Външен диаметър ø${PAIR.dae2}`, `Outside diameter ø${PAIR.dae2}`), LT('Ъглите над гърлото са отрязани: те не носят, а тънките върхове биха се отчупили.', 'The corners above the throat are cut off: they carry nothing and the thin tips would break off.')),
  da: N(LT(`Диаметър на гърлото ø${PAIR.da2}`, `Throat diameter ø${PAIR.da2}`), LT(`dₐ₂ = d₂ + 2m = ${PAIR.d2} + ${2 * PAIR.m}, мерено в средната равнина.`, `dₐ₂ = d₂ + 2m = ${PAIR.d2} + ${2 * PAIR.m}, measured in the mid-plane.`)),
  d2: N(LT(`Делителен диаметър ø${PAIR.d2}`, `Reference diameter ø${PAIR.d2}`), LT(`d₂ = m·z₂ = ${PAIR.m}·${PAIR.z2}. Модулът на колелото е челният – равен на осовия модул на червяка.`, `d₂ = m·z₂ = ${PAIR.m}·${PAIR.z2}. The module of the wheel is the transverse one – equal to the axial module of the worm.`)),
  df: N(LT(`Диаметър на дъната ø${PAIR.df2}`, `Root diameter ø${PAIR.df2}`), LT(`d_f2 = d₂ − 2,4·m: височина на крака 1,2·m.`, `d_f2 = d₂ − 2.4·m: a dedendum of 1.2·m.`)),
  bore: N(LT(`Отвор ø${HUB.spigot} H7`, `Bore ø${HUB.spigot} H7`), LT('Венецът ляга на центриращия бурт на главината с преход H7/k6 и се притиска с болтовете към фланеца.', 'The rim sits on the spigot of the hub with a transition fit H7/k6 and is pulled against the flange by the bolts.')),
  b2: N(LT(`Ширина b₂ = ${WHEEL_B}`, `Face width b₂ = ${WHEEL_B}`), LT(`b₂ ≈ 2m·√(q + 1) = ${comma(PAIR.b2, 1)} mm.`, `b₂ ≈ 2m·√(q + 1) = ${PAIR.b2.toFixed(1)} mm.`)),
  bolts: N(LT(`${HUB.bolts} отвора ø8,4 на ø${2 * HUB.boltR}`, `${HUB.bolts} holes ø8.4 on ø${2 * HUB.boltR}`), LT('Пробиват се заедно с фланеца на главината и се райберуват за калибровани болтове – болтовете носят момента на срязване.', 'Drilled together with the hub flange and reamed for fitted bolts – the bolts carry the torque in shear.')),
  front: N(LT('Изглед отпред, M 1:2', 'Front view, scale 1:2'), LT(`${PAIR.z2} зъба в челното сечение на средната равнина – там профилът им е еволвентен.`, `${PAIR.z2} teeth in the transverse section of the mid-plane – there their profile is involute.`)),
  mesh: N(LT('Зацепване в средната равнина, M 2:1', 'The mesh in the mid-plane, scale 2:1'), LT('Срязан по оста си, червякът е зъбна рейка с прави страни, а колелото – обикновено зъбно колело. Затова в тази равнина двойката работи като рейка и колело.', 'Cut along its axis the worm is a rack with straight sides and the wheel an ordinary gear. So in this plane the pair works like a rack and pinion.')),
  px: N(LT(`Осова стъпка p_x = ${comma(PAIR.px, 3)}`, `Axial pitch p_x = ${PAIR.px.toFixed(3)}`), LT(`p_x = π·m. Ходът е z₁ пъти по-голям: p_z = ${comma(PAIR.pz, 3)} mm – толкова се премества нарезката за един оборот.`, `p_x = π·m. The lead is z₁ times larger: p_z = ${PAIR.pz.toFixed(3)} mm – the thread moves that far in one turn.`)),
  alpha: N(LT(`Осов ъгъл на профила ${comma(PAIR.alphaX * deg, 2)}°`, `Axial pressure angle ${(PAIR.alphaX * deg).toFixed(2)}°`), LT(`tan αₓ = tan αₙ / cos γ: нормалният ъгъл е 20°, в осовото сечение ъгълът е малко по-голям.`, `tan αₓ = tan αₙ / cos γ: the normal angle is 20°, in the axial section it is a little larger.`)),
  hob: N(LT('Нарязване с фреза-червяк', 'Cut with a hob'), LT('Зъбите се нарязват с фреза, която е копие на червяка (същите z₁, m, q и посока). Затова двойката се сменя заедно: колело от друг червяк не пасва.', 'The teeth are cut with a hob that is a copy of the worm (the same z₁, m, q and hand). So the pair is changed together: a wheel from another worm does not fit.')),
  material: N(LT('Материал', 'Material'), LT('CuSn12Ni2 центробежно лят: плътен, без шупли, твърдост ≥ 95 HB. Никелът прави зърното по-фино и бронза – по-якостен.', 'CuSn12Ni2 centrifugally cast: dense, free of porosity, hardness ≥ 95 HB. The nickel refines the grain and strengthens the bronze.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Чертеж на детайл, лист 2 от 3.', 'A part drawing, sheet 2 of 3.')),
};

export function rimSvg(): string {
  let s = sheetStart() + moreHatches();
  // ---------------------------------------------------------------- Section at 1:1: z to the right, radius up.
  const sx = 88;
  const sy = 140;
  const zf = WHEEL_B / 2;
  const rimP = (sg: number): P2[] => {
    const pts: P2[] = [[sx - zf, sy - sg * HUB.spigot]];
    for (let i = 0; i <= 24; i++) {
      const z = -zf + (2 * zf * i) / 24;
      pts.push([sx + z, sy - sg * Math.min(A - Math.sqrt(tipT * tipT - z * z), PAIR.dae2 / 2)]);
    }
    pts.push([sx + zf, sy - sg * HUB.spigot]);
    return pts;
  };
  let sec = '';
  for (const sg of [1, -1]) {
    sec += path(pd(rimP(sg)), 'hatch2') + polyline(rimP(sg), 'thick', true);
    // The roots of the teeth (seen beyond the cut, through the tooth spaces): thin.
    const root: P2[] = [];
    for (let i = 0; i <= 24; i++) {
      const z = -zf + (2 * zf * i) / 24;
      root.push([sx + z, sy - sg * (A - Math.sqrt(rootT * rootT - z * z))]);
    }
    sec += polyline(root, 'thin');
    sec += line(sx - zf - 5, sy - sg * (PAIR.d2 / 2), sx + zf + 5, sy - sg * (PAIR.d2 / 2), 'center');
    sec += line(sx - zf - 5, sy - sg * HUB.boltR, sx + zf + 5, sy - sg * HUB.boltR, 'center');
  }
  s += note('section', sec, { x: sx - zf, y: sy - PAIR.dae2 / 2, w: WHEEL_B, h: PAIR.dae2 });
  s += line(sx - zf - 12, sy, sx + zf + 12, sy, 'center') + line(sx, sy - PAIR.dae2 / 2 - 8, sx, sy + PAIR.dae2 / 2 + 8, 'center');
  s += vd(sx + zf, sy - PAIR.dae2 / 2, sx + zf, sy + PAIR.dae2 / 2, sx + zf + 40, `ø${PAIR.dae2}`, { note: 'dae' });
  s += vd(sx, sy - PAIR.da2 / 2, sx, sy + PAIR.da2 / 2, sx + zf + 28, `ø${PAIR.da2}`, { note: 'da' });
  s += vd(sx - zf, sy - PAIR.d2 / 2, sx - zf, sy + PAIR.d2 / 2, sx - zf - 30, `ø${PAIR.d2}`, { note: 'd2' });
  s += vd(sx - zf, sy - PAIR.df2 / 2, sx - zf, sy + PAIR.df2 / 2, sx - zf - 20, `ø${PAIR.df2}`, { note: 'df' });
  s += vd(sx - zf, sy - HUB.spigot, sx - zf, sy + HUB.spigot, sx - zf - 10, `ø${HUB.spigot}`, { note: 'bore', tol: ['+0,030', '0'] });
  s += hd(sx - zf, sy + PAIR.dae2 / 2, sx + zf, sy + PAIR.dae2 / 2, sy + PAIR.dae2 / 2 + 8, `${WHEEL_B}`, { note: 'b2' });
  // The throat radius from its centre on the worm axis.
  const wc: P2 = [sx, sy - A];
  let th = line(wc[0] - 2, wc[1], wc[0] + 2, wc[1], 'thin') + line(wc[0], wc[1] - 2, wc[0], wc[1] + 2, 'thin');
  th += line(wc[0], wc[1], sx + tipT * Math.sin(0.5), wc[1] + tipT * Math.cos(0.5), 'thin');
  th += text(wc[0] + 7, wc[1] + 9, `R${tipT}`, { size: 3.2, anchor: 'start' });
  s += note('throat', th, { x: wc[0] - 3, y: wc[1] - 3, w: 22, h: 16 });
  s += note('bolts', text(sx + zf + 3, sy - HUB.boltR - 2, `${HUB.bolts}× ø8,4`, { size: 3, anchor: 'start' }), { x: sx + zf + 2, y: sy - HUB.boltR - 6, w: 20, h: 6 });
  s += text(sx, sy + PAIR.dae2 / 2 + 22, T('Разрез А–А, M 1:1', 'Section A–A, scale 1:1'), { size: 3.6, cls: 'label' });

  // ---------------------------------------------------------------- Front view at 1:2
  const fx = 212;
  const fy = 96;
  const kf = 0.5;
  const teeth = gearOutline({ m: PAIR.m, z: PAIR.z2, alphaDeg: 20, phase: Math.PI / 2, flankSegments: 5 }).map(([x, y]) => [fx + kf * x, fy - kf * y] as P2);
  let fv = polyline(teeth, 'thick', true) + circle(fx, fy, (kf * PAIR.d2) / 2, 'center') + circle(fx, fy, kf * HUB.spigot, 'thick') + circle(fx, fy, kf * HUB.boltR, 'center');
  for (let i = 0; i < HUB.bolts; i++) {
    const a = ((i + 0.5) / HUB.bolts) * Math.PI * 2;
    fv += circle(fx + kf * HUB.boltR * Math.cos(a), fy - kf * HUB.boltR * Math.sin(a), kf * 4.2, 'thick');
  }
  s += note('front', fv, { x: fx - (kf * PAIR.dae2) / 2, y: fy - (kf * PAIR.dae2) / 2, w: kf * PAIR.dae2, h: kf * PAIR.dae2 });
  s += line(fx - 60, fy, fx + 60, fy, 'center') + line(fx, fy - 60, fx, fy + 60, 'center');
  s += line(fx, fy - 66, fx, fy - 60, 'thick') + line(fx, fy + 60, fx, fy + 66, 'thick');
  s += text(fx + 3, fy - 62, 'A', { size: 4.4, cls: 'label', anchor: 'start' }) + text(fx + 3, fy + 66, 'A', { size: 4.4, cls: 'label', anchor: 'start' });
  s += text(fx, fy + 76, T('Изглед отпред, M 1:2', 'Front view, scale 1:2'), { size: 3.6, cls: 'label' });

  // ---------------------------------------------------------------- The mesh in the mid-plane at 2:1
  const gx = 212;
  const gy = 212;
  const kg = 2;
  const W = 22;
  // The wheel: its outline about the bottom tooth, rotated so the run near the mesh is unbroken.
  const ol = gearOutline({ m: PAIR.m, z: PAIR.z2, alphaDeg: 20, backlash: 0.3, phase: -Math.PI / 2, flankSegments: 8 });
  const top = ol.reduce((b, p, i) => (p[1] > ol[b][1] ? i : b), 0);
  const run = [...ol.slice(top), ...ol.slice(0, top)].map(([x, y]) => [x, y + A] as P2).filter(([x, y]) => Math.abs(x) < W && y < R1 + 16);
  const P = ([x, y]: P2): P2 => [gx + kg * x, gy - kg * (y - R1)];
  let mesh = polyline(run.map(P), 'thick');
  // The worm in its axial section: trapezoids, the thread centres at x = p_x/2 + k·p_x.
  const ta = Math.tan(PAIR.alphaX);
  const ra = PAIR.da1 / 2;
  const rf = PAIR.df1 / 2;
  const hT = PAIR.px / 4 - (ra - R1) * ta;
  const hR = PAIR.px / 4 + (R1 - rf) * ta;
  const rack: P2[] = [];
  for (let kk = -3; kk <= 2; kk++) {
    const xc = PAIR.px / 2 + kk * PAIR.px;
    rack.push([xc - hR, rf], [xc - hT, ra], [xc + hT, ra], [xc + hR, rf]);
  }
  const clip = rack.filter(([x]) => Math.abs(x) <= W + 6);
  mesh += polyline(clip.map(P), 'thick');
  mesh += line(gx - kg * W, gy, gx + kg * W, gy, 'center') + line(gx, gy - kg * 16, gx, gy + kg * 7, 'center');
  s += note('mesh', mesh, { x: gx - kg * W, y: gy - kg * 16, w: 2 * kg * W, h: kg * 23 });
  const yRoot = P([0, rf])[1];
  s += hd(P([-PAIR.px / 2, rf])[0], yRoot, P([PAIR.px / 2, rf])[0], yRoot, yRoot + 9, `p_x ${c(PAIR.px, 2)}`, { note: 'px' });
  // The axial pressure angle at the right flank of the thread at x = p_x/2: from the normal to the axis.
  const fl0 = P([PAIR.px / 2 + hR, rf]);
  const fl1 = P([PAIR.px / 2 + hT, ra]);
  const ext: P2 = [fl1[0] + (fl1[0] - fl0[0]) * 0.6, fl1[1] + (fl1[1] - fl0[1]) * 0.6];
  s += note('alpha', line(fl0[0], fl0[1], fl0[0], ext[1], 'thin') + line(fl1[0], fl1[1], ext[0], ext[1], 'thin') + text(ext[0] + 1.5, ext[1] + 2, `αₓ ${c(PAIR.alphaX * deg, 1)}°`, { size: 3, anchor: 'start' }), { x: fl0[0] - 2, y: ext[1] - 3, w: 26, h: fl0[1] - ext[1] + 4 });
  s += text(gx, gy + 24, T('Зацепване в средната равнина, M 2:1', 'The mesh in the mid-plane, scale 2:1'), { size: 3.6, cls: 'label' });

  // ---------------------------------------------------------------- Gear data
  s += dataTable(286, 24, T('ДАННИ ЗА ЗАЦЕПВАНЕТО', 'GEAR DATA'), [
    [T('модул m', 'module m'), `${PAIR.m}`],
    [T('брой зъби z₂', 'number of teeth z₂'), `${PAIR.z2}`],
    [T('посока, ъгъл γ', 'hand, angle γ'), T(`дясна, ${comma(PAIR.gamma * deg, 2)}°`, `right, ${(PAIR.gamma * deg).toFixed(2)}°`), 'hob'],
    [T('нормален ъгъл αₙ', 'normal angle αₙ'), '20°', 'alpha'],
    [T('изместване x₂', 'profile shift x₂'), '0'],
    [T('делителен d₂', 'reference d₂'), `ø${PAIR.d2}`, 'd2'],
    [T('гърло dₐ₂', 'throat dₐ₂'), `ø${PAIR.da2}`, 'da'],
    [T('външен d_ae2', 'outside d_ae2'), `ø${PAIR.dae2}`, 'dae'],
    [T('дъна d_f2', 'root d_f2'), `ø${PAIR.df2}`, 'df'],
    [T('радиус на гърлото r_k', 'throat radius r_k'), `${tipT}`, 'throat'],
    [T('ширина b₂', 'face width b₂'), `${WHEEL_B}`, 'b2'],
    [T('междуосие a', 'centre distance a'), `${PAIR.a} ± 0,05`],
    [T('червяк z₁ / q / d₁', 'worm z₁ / q / d₁'), `${PAIR.z1} / ${PAIR.q} / ${PAIR.d1}`, 'hob'],
    [T('степен на точност', 'accuracy grade'), 'DIN 3974 – 7'],
  ], [62, 50]);
  s += notesBlock(286, 140, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Центробежно лят, твърдост ≥ 95 HB, без шупли в зъбите.', '1. Centrifugally cast, hardness ≥ 95 HB, no porosity in the teeth.'), key: 'material' },
    { t: T('2. Зъбите – с фреза-червяк по червяка поз. 2, нарязани след монтажа на главината.', '2. Teeth hobbed to the worm (item 2), cut after the rim is fitted on the hub.'), key: 'hob' },
    { t: T('3. Отворите ø8,4 – райберувани заедно с фланеца на главината.', '3. Holes ø8.4 reamed together with the hub flange.'), key: 'bolts' },
  ], 112);
  s += titleBlock(410, 287, {
    name: T(`Венец на червячно колело z = ${PAIR.z2}`, `Worm wheel rim z = ${PAIR.z2}`),
    material: 'CuSn12Ni2-C-GZ',
    scale: '1:1',
    number: 'MD-WG-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('4,5 kg', '4.5 kg'),
  });
  return s + sheetEnd();
}
