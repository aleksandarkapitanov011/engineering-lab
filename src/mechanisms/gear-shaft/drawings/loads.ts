/**
 * The design sheet of the shaft: the shaft as a beam on two supports with the tooth force and the reactions, the
 * shear force, bending moment and torque diagrams under it, and a table of the results (the strength check, the
 * deflection, the critical speed and the keys). Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, hd, LT, N, notesBlock, pd, T } from '../../common/drafting';
import { A, BEAM, COUPLING_KEY_P, D_MIN, DEFLECTION, DEFLECTION_ADM, F, GEAR_KEY_P, N_CRIT, SAFETY, SIGMA_ADM, SIGMA_V, SPAN, TAU_COUPLING, TOOTH, TORQUE, Z } from '../params';

/** Whole numbers with a thousands separator: a narrow no-break space in Bulgarian (svg text turns it into a comma in English), a comma in English notes. */
const n0 = (v: number): string => Math.round(v).toLocaleString('en-US').replace(/,/g, '\u202f');
const ne = (v: number): string => Math.round(v).toLocaleString('en-US');

export const loadsNotes: Record<string, DrawingNote> = {
  scheme: N(
    LT('Изчислителна схема', 'Design model'),
    LT('Валът е заменен с греда на две шарнирни опори в средите на лагерите. Силата от зъбите е приложена в средата на колелото.', 'The shaft is replaced by a beam on two pinned supports at the middles of the bearings. The tooth force acts at the middle of the gear.'),
  ),
  force: N(
    LT('Сила от зъбите F', 'Tooth force F'),
    LT(`Ft = 2·T/d = ${n0(TOOTH.Ft)} N и Fr = Ft·tan 20° = ${n0(TOOTH.Fr)} N лежат в различни равнини; общата им стойност огъва вала: F = √(Ft² + Fr²) = ${n0(F)} N.`, `Ft = 2·T/d = ${ne(TOOTH.Ft)} N and Fr = Ft·tan 20° = ${ne(TOOTH.Fr)} N lie in different planes; together they bend the shaft: F = √(Ft² + Fr²) = ${ne(F)} N.`),
  ),
  reactions: N(LT('Реакции', 'Reactions'), LT(`RA = F·b/L = ${n0(BEAM.RA)} N, RB = F·a/L = ${n0(BEAM.RB)} N. Проверка: RA + RB = F.`, `RA = F·b/L = ${ne(BEAM.RA)} N, RB = F·a/L = ${ne(BEAM.RB)} N. Check: RA + RB = F.`)),
  shear: N(LT('Диаграма на напречната сила Q', 'Shear force diagram Q'), LT('Постоянна между опора и сила; скача със стойността на силата под колелото.', 'Constant between a support and the force; it jumps by the force under the gear.')),
  moment: N(LT('Диаграма на огъващия момент M', 'Bending moment diagram M'), LT('Нула в опорите, най-голям под силата: M = RA·a = F·a·b/L. Чертае се откъм опънатите влакна.', 'Zero at the supports, largest under the force: M = RA·a = F·a·b/L. Drawn on the side of the fibres in tension.')),
  torque: N(LT('Диаграма на въртящия момент T', 'Torque diagram T'), LT('Моментът влиза от съединителя и излиза през колелото – само между тях валът е усукан.', 'The torque comes in at the coupling and leaves through the gear – only between them is the shaft twisted.')),
  critical: N(LT('Опасно сечение', 'Critical section'), LT('Под колелото: там M е най-голям, а и усукването действа. Каналът за шпонката отслабва сечението допълнително.', 'Under the gear: M is largest there, and the torque acts too. The keyway weakens the section further.')),
  results: N(LT('Резултати', 'Results'), LT('Всички стойности са изчислени от размерите на модела – същите числа има в урока.', 'Every value is computed from the sizes of the model – the lesson has the same numbers.')),
  rSigma: N(LT('Еквивалентно напрежение', 'Equivalent stress'), LT('σv = √(σ² + 3·τ²) под колелото, ø40.', 'σv = √(σ² + 3·τ²) under the gear, ø40.')),
  rDmin: N(LT('Минимален диаметър', 'Smallest diameter'), LT('d = ∛(32·√(M² + 0,75·T²) / (π·σadm)).', 'd = ∛(32·√(M² + 0.75·T²) / (π·σadm)).')),
  rDefl: N(LT('Провисване', 'Deflection'), LT('y = F·a²·b² / (3·E·I·L) при ø40; допуска се около 0,01·m.', 'y = F·a²·b² / (3·E·I·L) for ø40; about 0.01·m is allowed.')),
  rCrit: N(LT('Критични обороти', 'Critical speed'), LT('От провисването под теглото на колелото; масата на вала е пренебрегната.', 'From the sag under the gear’s weight; the mass of the shaft is left out.')),
  rKeys: N(LT('Натиск върху шпонките', 'Key bearing pressure'), LT('p = 2·T / (d·(h − t1)·lw) ≤ 100 MPa за стоманени главини.', 'p = 2·T / (d·(h − t1)·lw) ≤ 100 MPa for steel hubs.')),
  rTau: N(LT('Усукване в края', 'Torsion at the end'), LT('τ = 16·T/(π·d³) на ø30 – там няма огъване.', 'τ = 16·T/(π·d³) on ø30 – there is no bending there.')),
  steady: N(LT('Предпоставки', 'Assumptions'), LT('Постоянен товар, без удари; концентрацията на напрежения е покрита от ниското допустимо напрежение 60 MPa.', 'A steady load without shocks; the stress raisers are covered by the low allowed stress of 60 MPa.')),
  units: N(LT('Единици', 'Units'), LT('Сили в N, моменти в N·m, разстояния в mm, напрежения в MPa.', 'Forces in N, moments in N·m, distances in mm, stresses in MPa.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист към вала, лист 3 от 3.', 'The design sheet of the shaft, sheet 3 of 3.')),
};

export function loadsSvg(): string {
  const k = 0.92;
  const x0 = 62; // the coupling end
  const X = (z: number): number => x0 + (z - Z.shaftStart) * k;
  const xA = X(0);
  const xB = X(SPAN);
  const xG = X(A);
  const xC = X((Z.couplingKey0 + Z.couplingKey1) / 2);
  let s = sheetStart();

  // Beam on two supports with the force and the reactions.
  const yb = 50;
  let sc = line(X(Z.shaftStart), yb, X(Z.shaftEnd), yb, 'thick');
  for (const x of [xA, xB]) sc += polyline([[x, yb], [x - 4, yb + 7], [x + 4, yb + 7]], 'thin', true) + line(x - 6, yb + 7, x + 6, yb + 7, 'thin');
  s += note('scheme', sc, { x: X(Z.shaftStart), y: yb - 3, w: (Z.shaftEnd - Z.shaftStart) * k, h: 12 });
  s += note('force', line(xG, yb - 22, xG, yb - 1, 'thick') + arrowHead(xG, yb - 0.5, Math.PI / 2, 4) + text(xG + 3, yb - 16, `F = ${n0(F)} N`, { size: 3.2, anchor: 'start' }), { x: xG - 3, y: yb - 24, w: 40, h: 24 });
  let rc = '';
  for (const [x, v, l] of [[xA, BEAM.RA, 'RA'], [xB, BEAM.RB, 'RB']] as [number, number, string][]) {
    rc += line(x, yb + 26, x, yb + 9, 'thick') + arrowHead(x, yb + 8.5, -Math.PI / 2, 4) + text(x + 2.5, yb + 24, `${l} = ${n0(v)} N`, { size: 3, anchor: 'start' });
  }
  s += note('reactions', rc, { x: xA - 3, y: yb + 8, w: xB - xA + 40, h: 20 });
  s += hd(xA, yb, xG, yb, yb - 28, String(A), {});
  s += hd(xG, yb, xB, yb, yb - 28, String(SPAN - A), {});
  s += hd(xA, yb + 30, xB, yb + 30, yb + 36, `L = ${SPAN}`, {});

  // Diagrams: Q, M, T on their own base lines.
  const diagram = (y: number, name: string, poly: [number, number][], key: string, labels: string): string => {
    const g = path(pd(poly), 'hatch') + polyline(poly, 'thick', true) + line(X(Z.shaftStart), y, X(Z.shaftEnd), y, 'thin') + text(X(Z.shaftStart) - 4, y + 1.2, name, { size: 3.6, anchor: 'end' }) + labels;
    return note(key, g, { x: X(Z.shaftStart), y: y - 26, w: (Z.shaftEnd - Z.shaftStart) * k, h: 46 });
  };
  const qk = 14 / BEAM.RA;
  const yq = 116;
  s += diagram(yq, 'Q', [[xA, yq], [xA, yq - BEAM.RA * qk], [xG, yq - BEAM.RA * qk], [xG, yq + BEAM.RB * qk], [xB, yq + BEAM.RB * qk], [xB, yq]], 'shear',
    text(xA + 3, yq - BEAM.RA * qk - 1.5, `${n0(BEAM.RA)} N`, { size: 2.8, anchor: 'start' }) + text(xB - 3, yq + BEAM.RB * qk + 4, `−${n0(BEAM.RB)} N`, { size: 2.8, anchor: 'end' }));
  const mk = 22 / BEAM.Mmax;
  const ym = 152;
  s += diagram(ym, 'M', [[xA, ym], [xG, ym + BEAM.Mmax * mk], [xB, ym]], 'moment', text(xG + 3, ym + BEAM.Mmax * mk + 1, `${comma(BEAM.Mmax, 1)} N·m`, { size: 3, anchor: 'start' }));
  const tk = 12 / TORQUE;
  const yt = 194;
  s += diagram(yt, 'T', [[xC, yt], [xC, yt - TORQUE * tk], [xG, yt - TORQUE * tk], [xG, yt]], 'torque', text((xC + xG) / 2, yt - TORQUE * tk - 1.5, `${comma(TORQUE, 1)} N·m`, { size: 3 }));
  // The critical section under the gear, through all the diagrams.
  s += note('critical', line(xG, yb + 2, xG, yt + 8, 'hidden-line') + text(xG, yt + 13, T('опасно сечение', 'critical section'), { size: 2.8 }), { x: xG - 14, y: yt + 6, w: 28, h: 9 });

  s += dataTable(268, 40, T('РЕЗУЛТАТИ', 'RESULTS'), [
    [T('σv под колелото', 'σv under the gear'), `${comma(SIGMA_V, 1)} MPa`, 'rSigma'],
    [T('допустимо σadm', 'allowed σadm'), `${SIGMA_ADM} MPa`, 'rSigma'],
    [T('коефициент на сигурност', 'safety factor'), comma(SAFETY, 1), 'rSigma'],
    [T('минимален d', 'smallest d'), `${comma(D_MIN, 1)} mm`, 'rDmin'],
    [T('τ на ø30', 'τ on ø30'), `${comma(TAU_COUPLING, 1)} MPa`, 'rTau'],
    [T('провисване под колелото', 'sag under the gear'), `${comma(DEFLECTION * 1000, 1)} µm`, 'rDefl'],
    [T('допустимо 0,01·m', 'allowed 0.01·m'), `${comma(DEFLECTION_ADM * 1000, 0)} µm`, 'rDefl'],
    [T('критични обороти', 'critical speed'), `${n0(N_CRIT)} min⁻¹`, 'rCrit'],
    [T('натиск, шпонка 8 × 7', 'pressure, key 8 × 7'), `${comma(COUPLING_KEY_P, 0)} MPa`, 'rKeys'],
    [T('натиск, шпонка 12 × 8', 'pressure, key 12 × 8'), `${comma(GEAR_KEY_P, 0)} MPa`, 'rKeys'],
  ], [86, 46]);
  s += note('results', text(334, 36, T('по размерите на модела', 'from the sizes of the model'), { size: 2.8 }), { x: 300, y: 31, w: 68, h: 7 });
  s += notesBlock(268, 150, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Постоянен товар, без удари.', '1. A steady load, no shocks.'), key: 'steady' },
    { t: T('2. N, N·m, mm, MPa.', '2. N, N·m, mm, MPa.'), key: 'units' },
  ], 132);
  s += titleBlock(410, 287, {
    name: T('Вал – натоварване', 'Shaft – loads'),
    material: 'C45 +QT',
    scale: '—',
    number: 'MD-GS-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
