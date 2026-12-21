/** Part drawing of the pinion shaft (bevel pinion z₁ made in one piece with shaft 1), scale 2:1. */
import type { DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { circle, dim, f, leader, line, part3d, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { centreHole, datum, detailMark, fcf, FH, undercutDetail } from '../../../ui/gdt';
import { BEVEL_NOTES } from '../../helical-bevel/drawings/gearNotes';
import {
  COMMON_NOTES,
  L,
  N,
  cutMarks,
  dataTable,
  dms,
  drawProfile,
  frame,
  generalRoughness,
  hd,
  keySection,
  keywayView,
  lengthChain,
  nb,
  requirements,
  stepDiameters,
  stepProfile,
  type ShaftStep,
} from '../../helical-bevel/drawings/kit';
import { B, DE1, DELTA1, M, MOUNT_A1, RE, SHAFT1_KEYWAY, Z1, Z2 } from '../params';
import { bevelProfile, bevelTolerances, chordal, steelMass } from './derived';

const S = 2;
const K6: [string, string] = ['+0,015', '+0,002']; // ø18…30
const H9_18: [string, string] = ['0', '−0,043'];
const N9_6: [string, string] = ['0', '−0,030'];

export const BP1 = bevelProfile(Z1, DELTA1);
/** Pinion blank up to the back face of the collar (s = 55); the steps of the shaft follow. */
export const PINION_END = 55;
export const SH1: ShaftStep[] = [
  { s0: 55, s1: 60, d: 30, label: 'ø30', key: 'shoulder' },
  { s0: 60, s1: 72, d: 25, label: 'ø25k6', tol: K6, key: 'k6', ra: '0,8' },
  { s0: 72, s1: 110, d: 24, label: 'ø24', key: 'free' },
  { s0: 110, s1: 122, d: 20, label: 'ø20k6', tol: K6, key: 'k6', ra: '0,8' },
  { s0: 122, s1: 168, d: 18, label: 'ø18h9', tol: H9_18, key: 'end', ra: '1,6', at: 126 },
];

export const pinionNotes: Record<string, DrawingNote> = {
  ...COMMON_NOTES,
  ...BEVEL_NOTES,
  pinion: N(
    L('Конично колело на вала', 'Bevel pinion on the shaft'),
    L(
      'Коничното колело z₁ е изработено заедно с вала: при тесния край зъбите стигат почти до оста и няма място за отвор с шпонка. Линиите на върховете и на петите сочат към върха на конуса (вляво).',
      'The bevel pinion z₁ is made in one piece with the shaft: at the narrow end the teeth come almost to the axis and there is no room for a bore with a key. The tip and root lines point to the cone apex (left).',
    ),
  ),
  mount: N(
    L(`Монтажно разстояние ${MOUNT_A1}`, `Mounting distance ${MOUNT_A1}`),
    L(
      `От върха на конуса до челото, в което опира лагер B. Двата върха трябва да съвпаднат в една точка – при монтажа разстоянието ${MOUNT_A1} mm се спазва с подложки между капака и опората.`,
      `From the cone apex to the face that bearing B rests against. The two apexes must meet in one point – at assembly the distance of ${MOUNT_A1} mm is set with shims between the cap and the support.`,
    ),
  ),
  chordal: N(
    L('Хордална дебелина на зъба', 'Chordal tooth thickness'),
    L(
      'Дебелината на зъба на външния край, измерена по хорда с шублер за зъби на хордалната височина h̄ₐₑ. Смята се по еквивалентното колело zᵥ = z/cos δ. Отклоненията са в минус – така се получава хлабината.',
      'The tooth thickness at the outer end, measured along a chord with a gear tooth caliper at the chordal height h̄ₐₑ. It is calculated on the virtual gear zᵥ = z/cos δ. The deviations are negative – that gives the backlash.',
    ),
  ),
};

function pinionSvg(): string {
  const F = frame(32, 0, 100, S);
  const c = 0.5;
  const p = BP1;
  // Pinion part (teeth and collar), then the stepped shaft from s = 55.
  const pin: [number, number][] = [
    [30, 11 - c],
    [30 + c, 11],
    [p.rootToe[0], 11],
    p.tipToe,
    p.tipHeel,
    p.rootHeel,
    [p.rootHeel[0], 18],
    [PINION_END, 18],
  ];
  const rest = stepProfile(SH1, 1, true);
  const prof = [...pin, ...rest.prof];
  const edges: [number, number][] = [
    [30, 11 - c],
    [30 + c, 11],
    [p.tipToe[0], p.tipToe[1]],
    [p.tipHeel[0], p.tipHeel[1]],
    [p.rootHeel[0], 18],
    [PINION_END, 18],
    ...rest.edges,
  ];
  let s = sheetStart();
  s += drawProfile(F, prof, edges);
  s += keywayView(F, SHAFT1_KEYWAY.z0, SHAFT1_KEYWAY.z1, SHAFT1_KEYWAY.b);
  s += line(F.X(0) - 6, F.Yc, F.X(168) + 6, F.Yc, 'center');
  // Cones: pitch (dash-dot to the apex), root (thin).
  let cones = '';
  const pe = (RE + 4) / RE;
  for (const sg of [1, -1] as const) {
    cones += line(F.X(0), F.Yc, F.X(p.pitchHeel[0] * pe), F.Y(p.pitchHeel[1] * pe, sg), 'center');
    cones += line(F.X(p.rootToe[0]), F.Y(p.rootToe[1], sg), F.X(p.rootHeel[0]), F.Y(p.rootHeel[1], sg), 'thin');
  }
  s += `<g data-note="pinion"><rect class="hit" x="${f(F.X(p.tipToe[0]))}" y="${f(F.Y(p.tipHeel[1]))}" width="${f((p.rootHeel[0] - p.tipToe[0]) * S)}" height="${f(
    (p.tipHeel[1] - 12) * S,
  )}" rx="1.5"/>${cones}</g>`;
  s += `<g data-note="apex"><rect class="hit" x="${f(F.X(0) - 5)}" y="${f(F.Yc - 5)}" width="10" height="10" rx="1.5"/>${circle(F.X(0), F.Yc, 1.2, 'thin')}</g>`;
  s += leader(F.X(0) + 0.8, F.Yc - 0.8, F.X(0) + 8, F.Yc - 30, lt(L('връх', 'apex')), 'apex', false);

  // Chain: the pinion part counts as one step [30, 55].
  const chainSteps: ShaftStep[] = [{ s0: 30, s1: PINION_END, d: p.dae }, ...SH1];
  s += lengthChain(F, chainSteps, 3, F.Yc - 56, F.Yc - 66, 'total', chainSteps.map(() => 'len'));
  s += stepDiameters(F, SH1);
  s += leader(F.X(53) + 0.4, F.Y(18) + 0.6, F.X(53) + 7, F.Y(18) - 10, 'ø36', 'shoulder');
  // Bevel dimensions: Rₑ and b along the lower pitch line, mounting distance, tip diameter.
  const ph = p.pitchHeel;
  const pt = p.pitchToe;
  s += dim(F.X(0), F.Yc, F.X(ph[0]), F.Y(ph[1], -1), -12, `Rₑ ${nb(RE, 2)}`, { note: 'Re', size: 3 });
  s += dim(F.X(pt[0]), F.Y(pt[1], -1), F.X(ph[0]), F.Y(ph[1], -1), -26, `${B}`, { note: 'b', size: 3 });
  s += hd(F.X(0), F.Yc + 2, F.X(60), F.Y(12.5, -1), F.Yc + 70, String(MOUNT_A1), { note: 'mount', tol: ['0', '−0,05'] });
  s += leader(F.X(p.tipHeel[0]) + 0.5, F.Y(p.tipHeel[1]) - 0.5, F.X(p.tipHeel[0]) - 10, F.Yc - 76, `ø${nb(p.dae, 2)}h11`, 'dae', false);
  // Keyway of the input end.
  // Above the shaft: below it are the data table and the section.
  const yk = F.Yc - 38;
  s += hd(F.X(122), F.Y(9), F.X(SHAFT1_KEYWAY.z0), F.Yc - 6, yk, '8', { note: 'keypos' });
  s += hd(F.X(SHAFT1_KEYWAY.z0), F.Yc - 6, F.X(SHAFT1_KEYWAY.z1), F.Yc - 6, yk, '30', { note: 'keypos' });
  s += cutMarks(F.X(145), F.Yc, 9 * S, 'A', -1);
  s += keySection(268, 186, S, 'A', { d: 18, b: 6, t1: 3.5, bTol: N9_6 }, { section: 'section', width: 'keyway', depth: 'depth' });
  s += leader(F.X(168) - 0.6, F.Y(9, -1) - 0.6, F.X(168) - 10, F.Y(9, -1) + 16, '1×45°', 'chamfer', false);

  // Tolerancing: A on the ø25 seat (bearing B), B on the ø20 seat (bearing A).
  s += datum(F.X(64), F.Y(12.5, -1), 'A', 'down', 5, 'datum') + datum(F.X(118), F.Y(10, -1), 'B', 'down', 5, 'datum');
  const mid: [number, number] = [(p.tipToe[0] + p.tipHeel[0]) / 2, (p.tipToe[1] + p.tipHeel[1]) / 2];
  const tol = bevelTolerances(DE1, M);
  const um = (v: number): string => nb(Math.round(v) / 1000, 3);
  s += fcf(F.X(0) + 14, F.Yc - 46, 'runout', um(tol.Fr), ['A-B'], { from: 'left', to: [F.X(mid[0]) - 0.4, F.Y(mid[1]) - 0.5], note: 'runout' });
  s += fcf(F.X(90) - FH / 2, F.Yc - 46, 'runout', '0,02', ['A-B'], { to: [F.X(90), F.Y(12) - 0.6], note: 'runout' });
  // The shoulder bearing B rests against (the locating face of the mounting distance).
  s += fcf(F.X(72) + 4, F.Yc - 46, 'runout', '0,015', ['A-B'], { knee: [F.X(62), F.Y(14)], to: [F.X(60) + 0.6, F.Y(14)], arrowAngle: Math.PI, note: 'axrunout' });
  s += fcf(290, 197, 'sym', '0,02', ['A-B'], { from: 'left', to: [282, 192.4], note: 'sym' });
  s += centreHole(F.X(30), F.Yc, S, -1, null, 'centre') + centreHole(F.X(168), F.Yc, S, 1, null, 'centre');
  s += detailMark(F.X(110), F.Y(10), 6, 'X', 'detail') + undercutDetail(206, 176, 8, 2, 'X', true);
  s += part3d(26, 14, 52, 30, 'shaft1', lt(L('изглед за справка', 'reference view')));

  const ch = chordal(Z1, DELTA1, M);
  s += dataTable(326, 132, L('ДАННИ ЗА КОНИЧНОТО КОЛЕЛО', 'BEVEL GEAR DATA'), [
    [L('Модул (външен)', 'Outer module'), 'mₑ', nb(M, 1), 'me'],
    [L('Брой зъби', 'Number of teeth'), 'z', String(Z1), 'z'],
    [L('Форма на зъба', 'Tooth form'), '—', lt(L('прави', 'straight')), 'form'],
    [L('Изходен контур', 'Basic rack'), 'αₙ', '20°', 'alpha'],
    [L('Делителен конус', 'Pitch cone'), 'δ', dms(DELTA1), 'delta'],
    [L('Конус на върховете', 'Face cone'), 'δa', dms(DELTA1 + p.thetaA), 'deltaA'],
    [L('Външно конусно разст.', 'Outer cone dist.'), 'Rₑ', nb(RE, 2), 'Re'],
    [L('Ширина', 'Face width'), 'b', String(B), 'b'],
    [L('Външен делит. диаметър', 'Outer pitch dia.'), 'dₑ', nb(DE1, 1), 'de'],
    [L('Монтажно разстояние', 'Mounting distance'), '—', String(MOUNT_A1), 'mount'],
    [L('Хордална дебелина', 'Chordal thickness'), 's̄ₑ', `${nb(ch.s, 3)} −0,05/−0,10`, 'chordal'],
    [L('Хордална височина', 'Chordal height'), 'h̄ₐₑ', nb(ch.h, 3), 'chordal'],
    [L('Степен на точност', 'Accuracy grade'), '—', '8 (ISO 17485)', 'grade'],
    [L('Спрегнато колело', 'Mating gear'), 'z₂', `${Z2} (EL-BG-003)`, 'mate'],
  ], [40, 10, 32]);

  s += generalRoughness(372, 246);
  s += requirements(26, 214, [
    { t: L('Зъбите: циментиране и закаляване 58…62 HRC, дълбочина 0,5…0,8 mm.', 'Teeth: case-hardened 58…62 HRC, depth 0.5…0.8 mm.'), key: 'case' },
    { t: L(`Монтажното разстояние ${MOUNT_A1} се спазва с подложки при сглобяване.`, `The mounting distance ${MOUNT_A1} is set with shims at assembly.`), key: 'mount' },
    { t: L('Неуказани фаски 0,5×45°, радиуси R0,5.', 'Chamfers not shown 0.5×45°, radii R0.5.'), key: 'chamfer' },
    { t: L('Общи допуски ISO 2768-mK.', 'General tolerances ISO 2768-mK.'), key: 'iso2768' },
    { t: L('Центрови отвори ISO 6411-A2/4,25 в двата края.', 'Centre holes ISO 6411-A2/4.25 at both ends.'), key: 'centre' },
  ], 168);
  s += titleBlock(410, 287, {
    name: lt(L(`Вал-зъбно колело z = ${Z1}`, `Pinion shaft z = ${Z1}`)),
    material: '18CrNiMo7-6 (EN 10084)',
    scale: '2:1',
    number: 'EL-BG-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/5',
    mass: `${nb(steelMass([{ s0: 30, s1: 55, d: 36 }, ...SH1]), 2)} kg`,
  });
  return s + sheetEnd();
}

export const pinionSheet = { id: 'shaft1', title: L(`Вал-зъбно колело z₁`, 'Pinion shaft z₁'), render: pinionSvg, notes: pinionNotes };
