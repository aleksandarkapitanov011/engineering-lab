/**
 * The selection sheet of the coupling: the torque from the motor raised by the operating and the temperature factor
 * against the rated and the maximum torque of the size, a leg of the spider between two jaws with its force and
 * pressure, and tables of the checks (spider, keys) and of the allowed misalignment. Every number comes from
 * params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { ALLOW, BORE, COUPLING, C_RADIAL, J0, JAW_H, KA_PUMP, KEY_MOTOR, KEY_PUMP, LEG_W, OVERLAP, POWER_KW, P_ALLOW_KEY, RM, RPM, START_RATIO, TEMP_C } from '../params';

export const selectionNotes: Record<string, DrawingNote> = {
  chain: N(
    LT('От момента на двигателя до размера', 'From the motor torque to the size'),
    LT('Моментът на двигателя се умножава по коефициента на режима и по температурния коефициент. Резултатът трябва да е под номиналния момент T_KN на размера.', 'The motor torque is multiplied by the operating factor and the temperature factor. The result must stay below the rated torque T_KN of the size.'),
  ),
  cT: N(LT('Момент на двигателя', 'Motor torque'), LT(`T = 9550·P/n = 9550·${comma(POWER_KW, 1)}/${RPM} = ${comma(J0.T, 1)} N·m.`, `T = 9550·P/n = 9550·${POWER_KW.toFixed(1)}/${RPM} = ${J0.T.toFixed(1)} N·m.`)),
  cKA: N(LT(`KA = ${comma(KA_PUMP, 2)}`, `KA = ${KA_PUMP.toFixed(2)}`), LT('Центробежна помпа с електродвигател: равномерен товар, малко пускания. Бутална помпа или трошачка биха искали 1,5–2.', 'A centrifugal pump with an electric motor: an even load, few starts. A piston pump or a crusher would need 1.5–2.')),
  cSt: N(LT(`St = ${comma(J0.St, 1)} при ${TEMP_C} °C`, `St = ${J0.St.toFixed(1)} at ${TEMP_C} °C`), LT('Под предпазителя до двигателя е по-топло от цеха. Полиуретанът омеква: 1,0 до 30 °C, 1,4 при 60 °C, 1,8 при 80 °C.', 'Under the guard beside the motor it is warmer than the shop. Polyurethane softens: 1.0 up to 30 °C, 1.4 at 60 °C, 1.8 at 80 °C.')),
  cTKN: N(LT(`T_KN = ${COUPLING.TKN} N·m`, `T_KN = ${COUPLING.TKN} N·m`), LT(`Номиналният момент на размера с ø${COUPLING.D}. Резервът ${comma(J0.safety, 1)} идва от отвора ø${BORE.motor}: по-малкият размер има най-голям отвор под 38.`, `The rated torque of the ø${COUPLING.D} size. The margin of ${J0.safety.toFixed(1)} comes from the ø${BORE.motor} bore: the smaller size has a largest bore below 38.`)),
  cStart: N(LT('Пускане', 'Start'), LT(`Асинхронният двигател дава до ${comma(START_RATIO, 1)}·T при пускане. Този връх се сравнява с T_Kmax = ${COUPLING.TKmax} N·m.`, `An induction motor gives up to ${START_RATIO.toFixed(1)}·T at start. That peak is compared with T_Kmax = ${COUPLING.TKmax} N·m.`)),
  leg: N(
    LT('Един крак между две гърбици', 'One leg between two jaws'),
    LT(`F = T/(z·Rm) = ${comma(J0.T * 1000, 0)}/(3·${RM}) = ${comma(J0.legF, 0)} N; лицето е h × l = ${JAW_H} × ${OVERLAP} mm.`, `F = T/(z·Rm) = ${Math.round(J0.T * 1000)}/(3·${RM}) = ${Math.round(J0.legF)} N; the face is h × l = ${JAW_H} × ${OVERLAP} mm.`),
  ),
  sp: N(LT('Натиск по крака', 'Pressure on a leg'), LT('Средният натиск по лицето, което гърбицата бута. При T_KN се стига до стойността, за която е оразмерена звездата.', 'The mean pressure on the face the jaw pushes. At T_KN it reaches the value the spider is rated for.')),
  sCT: N(LT('Торсионна коравина', 'Torsional stiffness'), LT(`Всеки крак е пружина k = E·h·l/w с w = ${comma(LEG_W, 1)} mm; три крака на радиус Rm дават C_T = z·k·Rm².`, `Each leg is a spring k = E·h·l/w with w = ${LEG_W.toFixed(1)} mm; three legs on a radius Rm give C_T = z·k·Rm².`)),
  sTwist: N(LT('Усукване', 'Twist'), LT('φ = T/C_T. Оценка с линеен модул; истинският полиуретан се втвърдява с натиска, така че при пускане ъгълът расте по-бавно.', 'φ = T/C_T. An estimate with a linear modulus; real polyurethane stiffens as it is squeezed, so at start the angle grows more slowly.')),
  keys: N(LT('Шпонки', 'Keys'), LT(`p = 2T/(d·(h − t1)·lw), lw = L − b за форма A. Допустимо ${P_ALLOW_KEY} MPa за стоманена главина при спокоен товар.`, `p = 2T/(d·(h − t1)·lw), lw = L − b for form A. ${P_ALLOW_KEY} MPa allowed for a steel hub with a steady load.`)),
  speed: N(LT('Обиколна скорост', 'Peripheral speed'), LT(`v = π·D·n/60 000 = ${comma(J0.v, 1)} m/s – далеч под границата на размера (${COUPLING.nMax} min⁻¹).`, `v = π·D·n/60,000 = ${J0.v.toFixed(1)} m/s – far below the limit of the size (${COUPLING.nMax} min⁻¹).`)),
  misalign: N(LT('Допустима несъосност', 'Allowed misalignment'), LT('Стойностите са за 1500 min⁻¹ и важат поотделно: ако има и радиално, и ъглово разминаване, сборът на дяловете им трябва да е под 1.', 'The values are for 1500 min⁻¹ and hold one at a time: with both a radial and an angular offset the sum of their shares must stay below 1.')),
  mFr: N(LT('Сила в лагерите', 'Force on the bearings'), LT(`Fr = C_r·ΔKr с C_r ≈ ${C_RADIAL} N/mm. Тя се върти с вала и натоварва лагерите на двигателя и помпата.`, `Fr = C_r·ΔKr with C_r ≈ ${C_RADIAL} N/mm. It turns with the shaft and loads the bearings of the motor and the pump.`)),
  estimate: N(LT('Ориентировъчни стойности', 'Estimated values'), LT('Размерите и номиналните моменти са представителни за този клас съединители, не на определен производител. За истински избор – каталогът на доставчика.', 'The sizes and rated torques are representative of this class of coupling, not of a particular maker. For a real choice – the supplier’s catalogue.')),
  units: N(LT('Единици', 'Units'), LT('Моменти в N·m, сили в N, натиск в MPa, размери в mm.', 'Torques in N·m, forces in N, pressures in MPa, sizes in mm.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Лист за избор на съединителя, лист 3 от 3.', 'The selection sheet of the coupling, sheet 3 of 3.')),
};

export function selectionSvg(): string {
  let s = sheetStart() + moreHatches();
  // Torque bars: one row per step, the limits as thick vertical lines.
  const x0 = 70;
  const k = 0.36; // mm per N·m
  const X = (v: number): number => x0 + v * k;
  const rows: [string, number, string, number?][] = [
    ['T', J0.T, 'cT'],
    [`× KA ${comma(KA_PUMP, 2)}`, J0.T * KA_PUMP, 'cKA'],
    [`× St ${comma(J0.St, 1)}`, J0.Treq, 'cSt', COUPLING.TKN],
    [T(`пускане ×${comma(START_RATIO, 1)} × St`, `start ×${START_RATIO.toFixed(1)} × St`), J0.Tstart * J0.St, 'cStart', COUPLING.TKmax],
  ];
  let bars = line(x0, 34, x0, 112, 'thick');
  for (let v = 0; v <= 400; v += 100) bars += line(X(v), 112, X(v), 114, 'thin') + text(X(v), 119, String(v), { size: 2.8 });
  bars += text(X(400) + 4, 119, 'N·m', { size: 2.8, anchor: 'start' });
  rows.forEach(([name, v, key, limit], i) => {
    const y = 40 + i * 18;
    let r = `<rect class="hatch" x="${x0}" y="${y}" width="${(v * k).toFixed(2)}" height="8"/>` + polyline([[x0, y], [X(v), y], [X(v), y + 8], [x0, y + 8]], 'thin', true);
    r += text(x0 - 3, y + 5.6, name, { size: 3, anchor: 'end' }) + text(X(v) + 2, y + 5.6, `${comma(v, 0)}`, { size: 3, anchor: 'start' });
    s += note(key, r, { x: 20, y: y - 2, w: X(v) - 10, h: 12 });
    if (limit) {
      const lab = limit === COUPLING.TKN ? `T_KN = ${limit}` : `T_Kmax = ${limit}`;
      s += note(limit === COUPLING.TKN ? 'cTKN' : 'cStart', line(X(limit), y - 4, X(limit), y + 12, 'thick') + text(X(limit), y - 5.5, lab, { size: 2.9 }), { x: X(limit) - 16, y: y - 10, w: 32, h: 22 });
    }
  });
  s += note('chain', bars + text(x0 + 70, 28, T('избор по момента', 'choosing by torque'), { size: 3.4, cls: 'label' }), { x: x0, y: 23, w: 140, h: 7 });

  // One leg between two jaws, 4:1.
  const lx = 70;
  const ly = 150;
  const m = 4;
  const w = LEG_W * m;
  const hh = JAW_H * m;
  let lg = polyline([[lx - 30, ly], [lx, ly], [lx, ly + hh], [lx - 30, ly + hh]], 'thick');
  lg += `<rect class="hatch2" x="${lx}" y="${ly}" width="${w.toFixed(2)}" height="${hh}"/>` + polyline([[lx, ly], [lx + w, ly], [lx + w, ly + hh], [lx, ly + hh]], 'thick', true);
  lg += polyline([[lx + w + 30, ly], [lx + w, ly], [lx + w, ly + hh], [lx + w + 30, ly + hh]], 'thick');
  lg += text(lx - 15, ly - 3, T('гърбица A', 'jaw A'), { size: 2.9 }) + text(lx + w + 15, ly - 3, T('гърбица B', 'jaw B'), { size: 2.9 });
  for (let i = 0; i < 5; i++) {
    const y = ly + 6 + i * ((hh - 12) / 4);
    lg += line(lx - 14, y, lx - 1, y, 'thin') + arrowHead(lx - 0.5, y, 0, 2.6);
  }
  lg += text(lx - 18, ly + hh / 2 + 1, `F = ${comma(J0.legF, 0)} N`, { size: 3, anchor: 'end' });
  lg += text(lx + w / 2, ly + hh + 6, `h = ${JAW_H}, l = ${OVERLAP}`, { size: 2.9 });
  lg += text(lx + w / 2, ly + hh + 12, `p = ${comma(J0.p, 2)} MPa`, { size: 3.2 });
  s += note('leg', lg + text(lx + w / 2, ly - 12, T('един крак, 4:1', 'one leg, 4:1'), { size: 3.4, cls: 'label' }), { x: lx - 40, y: ly - 16, w: w + 80, h: hh + 30 });

  // Tables.
  s += dataTable(250, 30, T('ЗВЕЗДА', 'SPIDER'), [
    [T('нужен момент T·KA·St', 'torque needed T·KA·St'), `${comma(J0.Treq, 1)} N·m`, 'cSt'],
    [T('резерв T_KN / нужен', 'margin T_KN / needed'), comma(J0.safety, 2), 'cTKN'],
    [T('резерв при пускане', 'margin at start'), comma(J0.startSafety, 2), 'cStart'],
    [T('сила на крак F', 'force per leg F'), `${comma(J0.legF, 0)} N`, 'leg'],
    [T('натиск p / при T_KN', 'pressure p / at T_KN'), `${comma(J0.p, 2)} / ${comma(J0.pRated, 1)} MPa`, 'sp'],
    [T('коравина C_T', 'stiffness C_T'), `${comma(J0.CT, 0)} N·m/rad`, 'sCT'],
    [T('усукване φ', 'twist φ'), `${comma(J0.twist * (180 / Math.PI), 2)}°`, 'sTwist'],
    [T('обиколна скорост v', 'peripheral speed v'), `${comma(J0.v, 1)} m/s`, 'speed'],
  ], [90, 46]);
  s += dataTable(250, 98, T('ШПОНКИ', 'KEYS'), [
    [T(`двигател ø${BORE.motor}, ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L}`, `motor ø${BORE.motor}, ${KEY_MOTOR.b} × ${KEY_MOTOR.h} × ${KEY_MOTOR.L}`), `${comma(J0.keyMotorP, 1)} MPa`, 'keys'],
    [T(`помпа ø${BORE.pump}, ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L}`, `pump ø${BORE.pump}, ${KEY_PUMP.b} × ${KEY_PUMP.h} × ${KEY_PUMP.L}`), `${comma(J0.keyPumpP, 1)} MPa`, 'keys'],
    [T('допустимо', 'allowed'), `${P_ALLOW_KEY} MPa`, 'keys'],
  ], [90, 46]);
  s += dataTable(250, 132, T('НЕСЪОСНОСТ', 'MISALIGNMENT'), [
    [T('радиална ΔKr', 'radial ΔKr'), `${comma(ALLOW.radial, 2)} mm`, 'misalign'],
    [T('ъглова ΔKw', 'angular ΔKw'), `${comma(ALLOW.angularDeg, 1)}°`, 'misalign'],
    [T('осова ΔKa', 'axial ΔKa'), `${comma(ALLOW.axial, 1)} mm`, 'misalign'],
    [T('сила при ΔKr допустимо', 'force at ΔKr allowed'), `${comma(C_RADIAL * ALLOW.radial, 0)} N`, 'mFr'],
  ], [90, 46]);
  s += notesBlock(250, 180, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Размерите – ориентировъчни, без производител.', '1. The sizes – estimated, no maker.'), key: 'estimate' },
    { t: T('2. N·m, N, MPa, mm.', '2. N·m, N, MPa, mm.'), key: 'units' },
  ], 136);
  s += titleBlock(410, 287, {
    name: T('Съединител – избор', 'Coupling – selection'),
    material: '—',
    scale: '—',
    number: 'MD-JC-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
