/**
 * The design sheet of the bearings: the shaft as a beam on two supports with the overhung pinion, its forces in
 * the tangential and the radial plane with the reactions, and tables of the bearing checks (the equivalent load,
 * the life, the static safety) and of the fits. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, N, notesBlock, pd, T } from '../../common/drafting';
import { BEARING_A, BEARING_B, J0, LIFE_TARGET, OVERHANG, PINION_D, RPM, SPAN, analyse, DEFAULT_CONFIG } from '../params';

/** Whole numbers with a thousands separator: a narrow no-break space in Bulgarian (svg text turns it into a comma in English), a comma in English notes. */
const n0 = (v: number): string => Math.round(v).toLocaleString('en-US').replace(/,/g, '\u202f');
const ne = (v: number): string => Math.round(v).toLocaleString('en-US');
const BALL_B = analyse({ ...DEFAULT_CONFIG, bearingB: 'ball' });

export const loadsNotes: Record<string, DrawingNote> = {
  scheme: N(
    LT('Изчислителна схема', 'Design model'),
    LT('Валът е греда на две шарнирни опори в средите на лагерите; колелото е на конзола зад опора B. Силите на зъбите лежат в две перпендикулярни равнини и се решават поотделно.', 'The shaft is a beam on two pinned supports at the middles of the bearings; the pinion is on an overhang beyond support B. The tooth forces lie in two perpendicular planes and are solved one at a time.'),
  ),
  tPlane: N(
    LT('Тангенциална равнина', 'Tangential plane'),
    LT(`Само Ft = ${n0(J0.Ft)} N. RB = Ft·(L + c)/L = ${n0(J0.RBt)} N, RA = Ft·c/L = ${n0(J0.RAt)} N в обратна посока.`, `Ft = ${ne(J0.Ft)} N alone. RB = Ft·(L + c)/L = ${ne(J0.RBt)} N, RA = Ft·c/L = ${ne(J0.RAt)} N the other way.`),
  ),
  rPlane: N(
    LT('Радиална равнина', 'Radial plane'),
    LT(`Fr = ${n0(J0.Fr)} N и двойката от осовата сила Fa·d/2 = ${comma((J0.Fa * PINION_D) / 2000, 1)} N·m, която я намалява. RB = ${n0(J0.RBr)} N, RA = ${n0(J0.RAr)} N.`, `Fr = ${ne(J0.Fr)} N and the couple of the axial force Fa·d/2 = ${((J0.Fa * PINION_D) / 2000).toFixed(1)} N·m, which reduces it. RB = ${ne(J0.RBr)} N, RA = ${ne(J0.RAr)} N.`),
  ),
  axial: N(LT('Осова сила', 'Axial force'), LT(`Fa = Ft·tan β = ${n0(J0.Fa)} N отива цялата в неподвижния лагер A.`, `Fa = Ft·tan β = ${ne(J0.Fa)} N goes wholly into the locating bearing A.`)),
  results: N(LT('Проверка на лагерите', 'Bearing checks'), LT('Радиалният товар на всеки лагер е сборът на реакциите от двете равнини: Fr = √(Rt² + Rr²).', 'The radial load of each bearing is the sum of the reactions of both planes: Fr = √(Rt² + Rr²).')),
  rFr: N(LT('Радиален товар', 'Radial load'), LT('√(Rt² + Rr²) от двете равнини.', '√(Rt² + Rr²) from both planes.')),
  rE: N(LT('Граница e и фактор Y', 'Limit e and factor Y'), LT('От таблицата на ISO 281 за Fa/C0; при Fa/Fr > e осовата сила се брои.', 'From the ISO 281 table for Fa/C0; with Fa/Fr > e the axial force counts.')),
  rP: N(LT('Еквивалентен товар', 'Equivalent load'), LT('P = X·Fr + Y·Fa; за плаващия ролков лагер P = Fr.', 'P = X·Fr + Y·Fa; for the floating roller bearing P = Fr.')),
  rL: N(LT('Номинален живот', 'Basic rating life'), LT(`L10h = 10⁶/(60·n)·(C/P)^p при n = ${RPM} min⁻¹; p = 3 за сачми, 10/3 за ролки. Целта е ${ne(LIFE_TARGET)} h.`, `L10h = 10⁶/(60·n)·(C/P)^p at n = ${RPM} min⁻¹; p = 3 for balls, 10/3 for rollers. The target is ${ne(LIFE_TARGET)} h.`)),
  rS0: N(LT('Статична сигурност', 'Static safety'), LT('s0 = C0/P0; при спокойна работа се иска поне 1, тук с голям резерв.', 's0 = C0/P0; for quiet running at least 1 is asked, here with a big margin.')),
  rBall: N(LT('Сачмен лагер на място B', 'A ball bearing at B'), LT(`6208 под ${n0(J0.RB)} N живее само ${n0(BALL_B.B.L10h)} h – затова там стои ролков лагер.`, `A 6208 under ${ne(J0.RB)} N lasts only ${ne(BALL_B.B.L10h)} h – that is why a roller bearing sits there.`)),
  moment: N(
    LT('Огъващ момент M', 'Bending moment M'),
    LT('Моментите от двете равнини се събират геометрично: M = √(Mt² + Mr²). Нула в A, най-голям над лагер B, а под колелото остава само двойката Fa·d/2.', 'The moments of the two planes add up geometrically: M = √(Mt² + Mr²). Zero at A, largest over bearing B, and under the pinion only the couple Fa·d/2 is left.'),
  ),
  critical: N(LT('Опасно сечение', 'Critical section'), LT(`Над лагер B: там моментът е най-голям, а валът е ø40. σv = ${comma(J0.sigmaV, 1)} MPa – валът е здрав, лагерите решават размера.`, `Over bearing B: the moment is largest there and the shaft is ø40. σv = ${J0.sigmaV.toFixed(1)} MPa – the shaft is strong, the bearings decide the size.`)),
  fits: N(LT('Сглобки на лагерите', 'Bearing fits'), LT('Пръстенът, който обикаля спрямо товара (вътрешният), е стегнат; пръстенът с неподвижен товар (външният) е свободен.', 'The ring that runs round relative to the load (the inner one) is tight; the ring with a stationary load (the outer one) is free.')),
  basic: N(LT('Основен живот', 'Basic life'), LT('Без коефициентите a1 и aISO: чиста грес, нормална температура, 90 % надеждност.', 'Without the factors a1 and aISO: clean grease, normal temperature, 90 % reliability.')),
  units: N(LT('Единици', 'Units'), LT('Сили в N, разстояния в mm, живот в часове.', 'Forces in N, distances in mm, life in hours.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист на лагерите, лист 3 от 3.', 'The design sheet of the bearings, sheet 3 of 3.')),
};

export function loadsSvg(): string {
  const k = 1.1;
  const x0 = 46;
  const X = (z: number): number => x0 + z * k;
  const xA = X(0);
  const xB = X(SPAN);
  const xG = X(SPAN + OVERHANG);
  let s = sheetStart();

  // One plane: the beam, the supports, the force on the pinion and the two reactions (signed: up is +).
  const plane = (yb: number, name: string, F: number, RA: number, RB: number, key: string, extra = ''): string => {
    let g = line(X(-12), yb, xG + 8, yb, 'thick');
    for (const x of [xA, xB]) g += polyline([[x, yb], [x - 4, yb + 7], [x + 4, yb + 7]], 'thin', true) + line(x - 6, yb + 7, x + 6, yb + 7, 'thin');
    g += text(X(-16), yb + 1.2, name, { size: 3.6, anchor: 'end' });
    const arrow = (x: number, v: number, l: string): string => {
      const len = 6 + (Math.abs(v) / J0.RB) * 18;
      const up = v > 0;
      const tip = up ? yb + 1 : yb - 1;
      const tail = up ? yb + 1 + len : yb - 1 - len;
      return line(x, tail, x, tip, 'thick') + arrowHead(x, tip, up ? -Math.PI / 2 : Math.PI / 2, 3.6) + text(x + 2.5, up ? tail - 1 : tail + 3, `${l} = ${n0(Math.abs(v))} N`, { size: 2.9, anchor: 'start' });
    };
    g += arrow(xG, -F, key === 'tPlane' ? 'Ft' : 'Fr') + arrow(xA, RA, 'RA') + arrow(xB, RB, 'RB') + extra;
    return note(key, g, { x: X(-12), y: yb - 28, w: xG - X(-12) + 30, h: 56 });
  };
  s += plane(60, 't', J0.Ft, -J0.RAt, J0.RBt, 'tPlane');
  // The radial plane also has the couple of the axial force, and the axial force going into bearing A.
  const yr = 132;
  const ax = line(xG - 4, yr - 3, xA + 40, yr - 3, 'thin') + arrowHead(xA + 40, yr - 3, Math.PI, 3.4);
  s += plane(yr, 'r', J0.Fr, -J0.RAr, J0.RBr, 'rPlane');
  s += note('axial', ax + text((xA + 40 + xG) / 2, yr - 5, `Fa = ${n0(J0.Fa)} N`, { size: 2.9 }), { x: xA + 38, y: yr - 10, w: xG - xA - 42, h: 9 });
  s += note('scheme', text(X(SPAN / 2), 26, T('вал на две опори, колело на конзола', 'shaft on two supports, overhung pinion'), { size: 3.2 }), { x: xA, y: 21, w: xB - xA, h: 7 });
  s += hd(xA, 166, xB, 166, 170, `L = ${SPAN}`, {});
  s += hd(xB, 166, xG, 166, 170, `c = ${OVERHANG}`, {});

  // Bending moment, both planes together: M = √(Mt² + Mr²) along the shaft, largest over bearing B.
  const Ma = (J0.Fa * PINION_D) / 2; // N·mm, the couple of the axial force at the pinion
  const mAt = (z: number): number => {
    const mt = z <= SPAN ? J0.RAt * z : J0.Ft * (SPAN + OVERHANG - z);
    const mr = z <= SPAN ? J0.RAr * z : J0.Fr * (SPAN + OVERHANG - z) - Ma;
    return Math.hypot(mt, mr) / 1000;
  };
  const ym = 196;
  const mk = 24 / J0.MB;
  const poly: [number, number][] = [[xA, ym]];
  for (let z = 0; z <= SPAN + OVERHANG; z += 4) poly.push([X(z), ym + mAt(z) * mk]);
  poly.push([xG, ym + mAt(SPAN + OVERHANG) * mk], [xG, ym]);
  let mg = path(pd(poly), 'hatch') + polyline(poly, 'thick', true) + line(X(-12), ym, xG + 8, ym, 'thin') + text(X(-16), ym + 1.2, 'M', { size: 3.6, anchor: 'end' });
  mg += text(xB + 3, ym + J0.MB * mk + 1, `${comma(J0.MB, 1)} N·m`, { size: 3, anchor: 'start' });
  mg += text(xG + 3, ym + mAt(SPAN + OVERHANG) * mk + 1, `Fa·d/2 = ${comma(Ma / 1000, 1)} N·m`, { size: 2.8, anchor: 'start' });
  s += note('moment', mg, { x: X(-12), y: ym - 4, w: xG - X(-12) + 40, h: 34 });
  s += note('critical', line(xB, ym - 6, xB, ym + 32, 'hidden-line') + text(xB, ym + 36, T('опасно сечение', 'critical section'), { size: 2.8 }), { x: xB - 14, y: ym + 31, w: 28, h: 8 });

  const h = (v: number): string => `${n0(Math.round(v / 100) * 100)} h`;
  s += dataTable(250, 30, T('ЛАГЕРИ', 'BEARINGS'), [
    [T(`A ${BEARING_A.designation}: Fr`, `A ${BEARING_A.designation}: Fr`), `${n0(J0.RA)} N`, 'rFr'],
    [T('A: Fa, Fa/Fr', 'A: Fa, Fa/Fr'), `${n0(J0.Fa)} N, ${comma(J0.Fa / J0.RA, 2)}`, 'rE'],
    [T('A: e, X, Y', 'A: e, X, Y'), `${comma(J0.A.e, 2)}; ${comma(J0.A.X, 2)}; ${comma(J0.A.Y, 2)}`, 'rE'],
    [T('A: P', 'A: P'), `${n0(J0.A.P)} N`, 'rP'],
    [T('A: L10h', 'A: L10h'), h(J0.A.L10h), 'rL'],
    [T('A: s0', 'A: s0'), comma(J0.A.s0, 1), 'rS0'],
    [T(`B ${BEARING_B.designation}: Fr = P`, `B ${BEARING_B.designation}: Fr = P`), `${n0(J0.RB)} N`, 'rP'],
    [T('B: L10h', 'B: L10h'), h(J0.B.L10h), 'rL'],
    [T('B: s0', 'B: s0'), comma(J0.B.s0, 1), 'rS0'],
    [T('6208 на място B: L10h', '6208 at B: L10h'), h(BALL_B.B.L10h), 'rBall'],
  ], [90, 46]);
  s += note('results', text(318, 26, T('от силите на модела', 'from the forces of the model'), { size: 2.8 }), { x: 285, y: 21, w: 68, h: 7 });
  s += dataTable(250, 118, T('СГЛОБКИ', 'FITS'), [
    [T('вътрешни пръстени на вала', 'inner rings on the shaft'), 'ø40 k5', 'fits'],
    [T('външни пръстени в корпуса', 'outer rings in the housing'), 'ø80 H7', 'fits'],
    [T('колело на вала', 'pinion on the shaft'), 'ø35 H7/k6', 'fits'],
  ], [90, 46]);
  s += notesBlock(250, 160, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Основен живот L10 по ISO 281, без a1 и aISO.', '1. Basic life L10 to ISO 281, without a1 and aISO.'), key: 'basic' },
    { t: T('2. N, mm, h.', '2. N, mm, h.'), key: 'units' },
  ], 136);
  s += titleBlock(410, 287, {
    name: T('Лагери – товари и живот', 'Bearings – loads and life'),
    material: '—',
    scale: '—',
    number: 'MD-BU-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
