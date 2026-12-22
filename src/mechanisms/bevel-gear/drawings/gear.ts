/** Part drawing of the bevel gear z₂ (axial section 2:1 and the view from the hub 1:1). */
import type { DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { circle, dim, f, leader, line, note, part3d, path, polyline, roughness, sheetEnd, sheetStart, titleBlock } from '../../../ui/svgdraw';
import { datum, fcf } from '../../../ui/gdt';
import { BEVEL_NOTES } from '../../helical-bevel/drawings/gearNotes';
import { HUB_NOTES } from '../../helical-bevel/drawings/gears';
import { COMMON_NOTES, L, N, T, dataTable, diaInside, dms, generalRoughness, hd, nb, requirements, vd } from '../../helical-bevel/drawings/kit';
import { B, DE2, DELTA2, GEAR2_HUB, KEY2, M, MOUNT_A2, RE, Z1, Z2 } from '../params';
import { backFaceZ } from '../parts';
import { bevelProfile, bevelTolerances, chordal } from './derived';

type P = [number, number];
const pd = (pts: P[]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z';
const hatched = (pts: P[]): string => path(pd(pts), 'hatch') + polyline(pts, 'thick', true);

/** Bore with a hub keyway on the top, seen along the axis, centre (x, y), scale k. */
function keyedBore(x: number, y: number, r: number, b: number, t2: number, k: number): string {
  const R = r * k;
  const kb = (b / 2) * k;
  const kT = (r + t2) * k;
  const kE = Math.sqrt(R * R - kb * kb);
  return path(
    `M${f(x - kb)} ${f(y - kE)}L${f(x - kb)} ${f(y - kT)}L${f(x + kb)} ${f(y - kT)}L${f(x + kb)} ${f(y - kE)}A${f(R)} ${f(R)} 0 1 1 ${f(x - kb)} ${f(y - kE)}Z`,
    'thick',
  );
}

export const BP2 = bevelProfile(Z2, DELTA2);
const BORE = 14;
const WEB_R = DE2 / 2 - 5;
const HUB_R = GEAR2_HUB.r;
const REAR = GEAR2_HUB.z1; // rear (locating) face, = shoulder of shaft 2
const Z_BACK = backFaceZ(Z2, DELTA2);
/** Lightening holes of the web: pitch radius and radius (two of them lie in the section plane). */
const HOLE = { R: 34, r: 5.5 };

export const gearNotes: Record<string, DrawingNote> = {
  ...COMMON_NOTES,
  ...BEVEL_NOTES,
  ...HUB_NOTES,
  fit: N(
    L('Сглобка ø28 H7/k6', 'Fit ø28 H7/k6'),
    L('Отвор H7 (0…+0,021) и вал k6 (+0,002…+0,015): от хлабина 0,019 до натяг 0,015 mm.', 'Bore H7 (0…+0.021) and shaft k6 (+0.002…+0.015): from 0.019 mm clearance to 0.015 mm interference.'),
  ),
  section: N(
    L('Осов разрез', 'Axial section'),
    L(
      'Разрезът минава през оста. Линиите на върховете и на петите сочат към върха на конуса; челото на широкия край е по допълнителния конус – перпендикулярно на делителния. Два от олекотяващите отвори на диска попадат в равнината на разреза.',
      'The section passes through the axis. The tip and root lines point to the cone apex; the face at the wide end lies on the back cone – perpendicular to the pitch cone. Two of the lightening holes of the web lie in the section plane.',
    ),
  ),
  heel: N(
    L('От ръба до опорното чело', 'From the edge to the locating face'),
    L(
      'Разстоянието от ръба на върховете при широкия край до опорното чело. По него се стругова заготовката и се проверява монтажното разстояние.',
      'The distance from the tip edge at the wide end to the locating face. The blank is turned to it and the mounting distance is checked with it.',
    ),
  ),
  contact: N(
    L('Контактно петно', 'Contact pattern'),
    L(
      'Двойката се проверява с боя: петното трябва да е по средата на зъба и да заема поне 60 % от дължината му. Ако е в края – монтажното разстояние се коригира с подложки.',
      'The pair is checked with marking paste: the pattern must be in the middle of the tooth over at least 60 % of its length. If it is at an end, the mounting distance is corrected with shims.',
    ),
  ),
  disk: N(
    L('Диск с олекотяващи отвори', 'Web with lightening holes'),
    L(
      'Дискът зад зъбите прави колелото твърдо срещу осовата сила; шестте отвора намаляват масата и инерцията.',
      'The web behind the teeth makes the gear stiff against the axial force; the six holes reduce the mass and the inertia.',
    ),
  ),
  endview: N(L('Изглед откъм главината (1:1)', 'View from the hub (1:1)'), L('Показва отвора с шпонковия канал и отворите в диска.', 'Shows the bore with the keyway and the holes in the web.')),
  chordal: N(
    L('Хордална дебелина на зъба', 'Chordal tooth thickness'),
    L(
      'Дебелината на зъба на външния край, измерена по хорда с шублер за зъби на хордалната височина h̄ₐₑ. Смята се по еквивалентното колело zᵥ = z/cos δ. Отклоненията са в минус – така се получава хлабината.',
      'The tooth thickness at the outer end, measured along a chord with a gear tooth caliper at the chordal height h̄ₐₑ. It is calculated on the virtual gear zᵥ = z/cos δ. The deviations are negative – that gives the backlash.',
    ),
  ),
};

function gearSvg(): string {
  const k = 2;
  const X0 = 52; // apex
  const Ym = 128;
  const X = (sx: number): number => X0 + k * sx;
  const Y = (r: number, sg: 1 | -1 = 1): number => Ym - sg * k * r;
  const p = BP2;

  let s = sheetStart();
  let sec = '';
  for (const sg of [1, -1] as const) {
    const inner = sg === 1 ? BORE + KEY2.t2 : BORE;
    const poly: P[] = [
      [p.rootToe[0], inner],
      p.rootToe,
      p.tipToe,
      p.tipHeel,
      p.rootHeel,
      [Z_BACK, WEB_R],
      [Z_BACK + 4, WEB_R],
      [Z_BACK + 4, HUB_R],
      [REAR, HUB_R],
      [REAR, inner],
    ];
    sec += hatched(poly.map(([a, r]) => [X(a), Y(r, sg)] as P));
    sec += line(X(p.rootToe[0]), Y(p.rootToe[1], sg), X(p.rootHeel[0]), Y(p.rootHeel[1], sg));
    // Lightening hole in the section plane: no material, its far wall seen through it.
    const h: P[] = [
      [Z_BACK, HOLE.R - HOLE.r],
      [Z_BACK + 4, HOLE.R - HOLE.r],
      [Z_BACK + 4, HOLE.R + HOLE.r],
      [Z_BACK, HOLE.R + HOLE.r],
    ];
    const hp = h.map(([a, r]) => [X(a), Y(r, sg)] as P);
    sec += `<path d="${pd(hp)}" style="fill:#fcfbf7"/>` + line(hp[0][0], hp[0][1], hp[1][0], hp[1][1]) + line(hp[2][0], hp[2][1], hp[3][0], hp[3][1]);
  }
  // Edge of the bore below the keyway (seen through the cut).
  const yb = Math.sqrt(BORE * BORE - (KEY2.b / 2) ** 2);
  sec += line(X(p.rootToe[0]), Y(yb), X(REAR), Y(yb));
  s += note('section', sec, { x: X(p.tipToe[0]), y: Y(p.tipHeel[1]), w: (REAR - p.tipToe[0]) * k, h: 2 * k * p.tipHeel[1] });
  let cones = '';
  const pe = (RE + 5) / RE;
  for (const sg of [1, -1] as const) cones += line(X(0), Ym, X(p.pitchHeel[0] * pe), Y(p.pitchHeel[1] * pe, sg), 'center');
  s += cones + line(X(0) - 6, Ym, X(REAR) + 8, Ym, 'center');
  s += note('apex', circle(X(0), Ym, 1.2, 'thin'), { x: X(0) - 5, y: Ym - 5, w: 10, h: 10 });
  s += leader(X(0) - 0.8, Ym + 0.8, X(0) - 8, Ym + 22, lt(L('връх', 'apex')), 'apex', false);
  s += T(X(-4), 22, L('Осов разрез (2:1)', 'Axial section (2:1)'), { size: 3.4, cls: 'label' });
  s += note('disk', '', { x: X(Z_BACK), y: Y(WEB_R), w: 4 * k, h: (WEB_R - HUB_R) * k });

  // Dimensions.
  s += vd(X(p.tipHeel[0]), Y(p.tipHeel[1], -1), X(p.tipHeel[0]), Y(p.tipHeel[1]), X(REAR) + 50, `ø${nb(p.dae, 2)}h11`, { note: 'dae', tol: ['0', '−0,220'] });
  s += vd(X(REAR), Y(BORE, -1), X(REAR), Y(BORE), X(REAR) + 10, 'ø28H7', { note: 'bore', tol: ['+0,021', '0'], size: 3 });
  s += vd(X(REAR), Y(HUB_R, -1), X(REAR), Y(HUB_R), X(REAR) + 24, `ø${2 * HUB_R}`, { note: 'hub' });
  s += vd(X(Z_BACK + 4), Y(WEB_R, -1), X(Z_BACK + 4), Y(WEB_R), X(REAR) + 37, `ø${nb(2 * WEB_R, 0)}`, { note: 'disk' });
  s += hd(X(p.tipHeel[0]), Y(p.tipHeel[1]), X(REAR), Y(HUB_R), Y(p.tipHeel[1]) - 8, nb(REAR - p.tipHeel[0], 2), { note: 'heel', size: 3 });
  s += hd(X(0), Ym + 2, X(REAR), Y(HUB_R, -1), Y(p.tipHeel[1], -1) + 12, String(MOUNT_A2), { note: 'mount', tol: ['0', '−0,05'] });
  const ph = p.pitchHeel;
  const pt = p.pitchToe;
  s += dim(X(pt[0]), Y(pt[1]), X(ph[0]), Y(ph[1]), 12, String(B), { note: 'b', size: 3 });
  s += dim(X(0), Ym, X(ph[0]), Y(ph[1], -1), -12, `Rₑ ${nb(RE, 2)}`, { note: 'Re', size: 3 });
  s += leader(X(p.tipToe[0]) - 0.5, Y(p.tipToe[1]) + 0.3, X(p.tipToe[0]) - 12, Y(p.tipToe[1]) + 14, '0,5×45°', 'chamfer', false);
  s += roughness(X(REAR) - 14, Y(BORE, -1), '1,6', 'ra16', true);

  // View from the hub, 1:1.
  const Xe = 262;
  const Ye = 150;
  let ev = circle(Xe, Ye, p.dae / 2) + circle(Xe, Ye, DE2 / 2, 'center') + circle(Xe, Ye, WEB_R) + circle(Xe, Ye, HUB_R);
  ev += circle(Xe, Ye, HOLE.R, 'center');
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    ev += circle(Xe + HOLE.R * Math.cos(a), Ye - HOLE.R * Math.sin(a), HOLE.r);
  }
  ev += keyedBore(Xe, Ye, BORE, KEY2.b, KEY2.t2, 1);
  s += note('endview', ev, { x: Xe - 18, y: Ye + p.dae / 2 + 2, w: 36, h: 10 });
  s += line(Xe - p.dae / 2 - 5, Ye, Xe + p.dae / 2 + 5, Ye, 'center') + line(Xe, Ye - p.dae / 2 - 5, Xe, Ye + p.dae / 2 + 5, 'center');
  s += T(Xe, Ye + p.dae / 2 + 11, L('Изглед откъм главината (1:1)', 'View from the hub (1:1)'), { size: 3.4, cls: 'label' });
  s += leader(Xe + KEY2.b / 2, Ye - BORE - KEY2.t2 + 0.4, Xe + 22, Ye - 66, '8JS9 (±0,018)', 'hubkey');
  s += diaInside(Xe + 2.2, Ye - KEY2.t2 / 2, BORE + KEY2.t2 / 2, nb(2 * BORE + KEY2.t2, 1), { note: 'hubdepth', tol: ['+0,2', '0'], size: 2.4 });
  s += leader(Xe + HOLE.R * Math.cos(Math.PI / 6) + 3, Ye + HOLE.R * Math.sin(Math.PI / 6) + 3, Xe + 40, Ye + 48, `6× ø${2 * HOLE.r}`, 'disk');

  // Tolerancing: the bore is datum A, the locating (rear) face datum B.
  s += datum(X(REAR) + 10, Y(BORE, -1) + 0.4, 'A', 'down', 12, 'bore');
  s += datum(X(REAR) + 0.4, Y(18), 'B', 'right', 3, 'datum');
  const mid: P = [(p.tipToe[0] + p.tipHeel[0]) / 2, (p.tipToe[1] + p.tipHeel[1]) / 2];
  const tol = bevelTolerances(DE2, M);
  const um = (v: number): string => nb(Math.round(v) / 1000, 3);
  s += fcf(26, 34, 'runout', um(tol.Fr), ['A'], { from: 'right', to: [X(mid[0]) - 0.4, Y(mid[1]) - 0.4], note: 'runout' });
  s += fcf(X(REAR) + 4, Y(p.tipHeel[1], -1) + 22, 'perp', '0,015', ['A'], {
    from: 'top',
    knee: [X(REAR) + 7.8, Y(18, -1)],
    to: [X(REAR) + 0.6, Y(18, -1)],
    arrowAngle: Math.PI,
    note: 'perp',
  });
  s += part3d(318, 142, 88, 50, 'gear2', lt(L('изглед за справка', 'reference view')));

  const ch = chordal(Z2, DELTA2, M);
  s += dataTable(318, 16, L('ДАННИ ЗА КОНИЧНОТО КОЛЕЛО', 'BEVEL GEAR DATA'), [
    [L('Модул (външен)', 'Outer module'), 'mₑ', nb(M, 1), 'me'],
    [L('Брой зъби', 'Number of teeth'), 'z', String(Z2), 'z'],
    [L('Форма на зъба', 'Tooth form'), '—', lt(L('прави', 'straight')), 'form'],
    [L('Изходен контур', 'Basic rack'), 'αₙ', '20°', 'alpha'],
    [L('Делителен конус', 'Pitch cone'), 'δ', dms(DELTA2), 'delta'],
    [L('Конус на върховете', 'Face cone'), 'δa', dms(DELTA2 + p.thetaA), 'deltaA'],
    [L('Външно конусно разст.', 'Outer cone dist.'), 'Rₑ', nb(RE, 2), 'Re'],
    [L('Ширина', 'Face width'), 'b', String(B), 'b'],
    [L('Външен делит. диаметър', 'Outer pitch dia.'), 'dₑ', nb(DE2, 1), 'de'],
    [L('Коеф. на изместване', 'Profile shift'), 'x', '0', 'x'],
    [L('Монтажно разстояние', 'Mounting distance'), '—', String(MOUNT_A2), 'mount'],
    [L('Степен на точност', 'Accuracy grade'), '—', '8 (ISO 17485)', 'grade'],
    [L('Спрегнато колело', 'Mating gear'), 'z₁', `${Z1} (EL-BG-002)`, 'mate'],
    [L('Ъгъл между осите', 'Shaft angle'), 'Σ', '90°', 'sigma'],
    [L('Хордална дебелина', 'Chordal thickness'), 's̄ₑ', `${nb(ch.s, 3)} −0,05/−0,10`, 'chordal'],
    [L('Хордална височина', 'Chordal height'), 'h̄ₐₑ', nb(ch.h, 3), 'chordal'],
    [L('Единична стъпка', 'Single pitch'), 'fpt', `±${um(tol.fpt)}`, 'iso1328'],
    [L('Радиално биене', 'Radial runout'), 'Fr', um(tol.Fr), 'iso1328'],
  ], [44, 12, 34]);

  s += generalRoughness(372, 240);
  s += requirements(26, 252, [
    { t: L('Общи допуски ISO 2768-mK.', 'General tolerances ISO 2768-mK.'), key: 'iso2768' },
    { t: L('Зъбите: циментиране и закаляване 58…62 HRC.', 'Teeth: case-hardened 58…62 HRC.'), key: 'case' },
    { t: L('Контактно петно по средата на зъба, ≥ 60 % от дължината.', 'Contact pattern in the middle of the tooth, ≥ 60 % of its length.'), key: 'contact' },
    { t: L(`Сглобка с вала: ø28 H7/k6, шпонка ${KEY2.b}×${KEY2.h}×${KEY2.L}.`, `Fit on the shaft: ø28 H7/k6, key ${KEY2.b}×${KEY2.h}×${KEY2.L}.`), key: 'fit' },
  ], 196);
  // Mass: teeth ring + web + hub, minus the bore and the holes (steel).
  const vol =
    Math.PI * ((p.rp + 0.3) ** 2 - BORE ** 2) * B * 0.55 +
    Math.PI * (WEB_R ** 2 - HUB_R ** 2) * 4 -
    6 * Math.PI * HOLE.r ** 2 * 4 +
    Math.PI * (HUB_R ** 2 - BORE ** 2) * (REAR - RE * Math.cos(DELTA2));
  s += titleBlock(410, 287, {
    name: lt(L(`Конично колело z = ${Z2}`, `Bevel gear z = ${Z2}`)),
    material: '18CrNiMo7-6 (EN 10084)',
    scale: '2:1 (1:1)',
    number: 'EL-BG-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/5',
    mass: `${nb(vol * 7.85e-6, 2)} kg`,
  });
  return s + sheetEnd();
}

export const gearSheet = { id: 'gear2', title: L(`Конично колело z₂`, 'Bevel gear z₂'), render: gearSvg, notes: gearNotes };
