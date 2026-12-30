/**
 * The calculation sheet of the splined joint: the flank pressure against the hub length with the allowable pressure
 * of a fixed hub, of one shifted at a standstill and of one shifted under load; the ISO 286 zones of d, D and B of the
 * sliding fit; the pressure of the spline next to one parallel key; and tables of the spline, the load, the stresses
 * and the mesh. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { chart, comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { CHAMFER, DEFAULT_CONFIG, DM, GEAR1, H_BEAR, HUB_L, J0, MU_FLANK, P_ALLOW, SHARE, SHAFT_STEEL, SPLINE, TOL } from '../params';

const nb = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));

export const calculationNotes: Record<string, DrawingNote> = {
  pressure: N(
    LT('Натиск по фланговете', 'Pressure on the flanks'),
    LT(
      `p = 2T / (dm·h′·L·z·φ): моментът минава през ${SPLINE.N}-те фланга на средния диаметър dm. Натискът пада с дължината на главината; при L = ${HUB_L} mm е ${nb(J0.p, 1)} MPa.`,
      `p = 2T / (dm·h′·L·z·φ): the torque passes through the ${SPLINE.N} flanks at the mean diameter dm. The pressure falls with the length of the hub; at L = ${HUB_L} mm it is ${nb(J0.p, 1)} MPa.`,
    ),
  ),
  allow: N(
    LT('Позволен натиск', 'Allowable pressure'),
    LT(
      `За закалени флангове и средни условия (ориентировъчно, от учебниците): неподвижна главина ${P_ALLOW.fixed.range[0]} … ${P_ALLOW.fixed.range[1]} MPa, превключвана на спряло ${P_ALLOW.idle.range[0]} … ${P_ALLOW.idle.range[1]}, превключвана под товар само ${P_ALLOW.load.range[0]} … ${P_ALLOW.load.range[1]} MPa. Плъзгането под натиск износва фланговете.`,
      `For hardened flanks and medium conditions (estimated, from the textbooks): a fixed hub ${P_ALLOW.fixed.range[0]} … ${P_ALLOW.fixed.range[1]} MPa, shifted at a standstill ${P_ALLOW.idle.range[0]} … ${P_ALLOW.idle.range[1]}, shifted under load only ${P_ALLOW.load.range[0]} … ${P_ALLOW.load.range[1]} MPa. Sliding under pressure wears the flanks.`,
    ),
  ),
  zones: N(
    LT('Полета на допуските', 'Tolerance zones'),
    LT(
      'Трите елемента на шлиците имат различна работа: d центрира (тясна хлабина), B носи момента (хлабина за плъзгане), D само не бива да опира (широка хлабина).',
      'The three elements of the spline do different jobs: d centres (a close clearance), B carries the torque (a clearance to slide), D must only not touch (a wide clearance).',
    ),
  ),
  key: N(
    LT('Една шпонка вместо шлици', 'One key instead of the spline'),
    LT(
      `Шпонка ${J0.key.b} × ${J0.key.h} в същата главина: p = 2T / (d·(h − t1)·lw) = ${nb(J0.keyP, 0)} MPa – ${nb(J0.keyP / J0.p, 0)} пъти повече, и то върху една повърхнина, която се плъзга. Шлиците делят момента на ${SPLINE.N}.`,
      `A key ${J0.key.b} × ${J0.key.h} in the same hub: p = 2T / (d·(h − t1)·lw) = ${nb(J0.keyP, 0)} MPa – ${nb(J0.keyP / J0.p, 0)} times as much, on one surface that slides. The spline shares the torque among ${SPLINE.N}.`,
    ),
  ),
  geometry: N(LT('Геометрия', 'Geometry'), LT(`dm = (D + d)/2, h′ = (D − d)/2 − 2c с фаска c = ${nb(CHAMFER, 1)} mm (ориентировъчно); φ = ${nb(SHARE, 2)} – не всички шлици носят поравно заради неточностите.`, `dm = (D + d)/2, h′ = (D − d)/2 − 2c with the chamfer c = ${nb(CHAMFER, 1)} mm (estimated); φ = ${nb(SHARE, 2)} – not every spline carries alike, because of the errors.`)),
  load: N(LT('Товар', 'Load'), LT(`T = 9549·P/n; сила на средния диаметър F = 2T/dm, на един носещ фланг F/(z·φ).`, `T = 9549·P/n; the force at the mean diameter F = 2T/dm, on one bearing flank F/(z·φ).`)),
  stress: N(
    LT('Срязване и усукване', 'Shear and torsion'),
    LT(
      `Срязването в основата на шлиците τ = 2T / (dm·B·L·z·φ) е само ${nb(J0.tau, 1)} MPa – шлиците не се срязват, а се смачкват и износват. Валът се усуква при d: τ = 16T / (π·d³) = ${nb(J0.tauShaft, 1)} MPa.`,
      `The shear at the root of the splines τ = 2T / (dm·B·L·z·φ) is only ${nb(J0.tau, 1)} MPa – splines are not sheared off, they are crushed and worn. The shaft twists at d: τ = 16T / (π·d³) = ${nb(J0.tauShaft, 1)} MPa.`,
    ),
  ),
  shift: N(
    LT('Сила за превключване', 'Force to shift'),
    LT(
      `Под пълния момент: F = μ·2T / dm = ${nb(MU_FLANK, 2)}·${nb(J0.Fm / 1000, 1)} kN = ${nb(J0.shiftForce / 1000, 1)} kN. На спрял вал фланговете не са натиснати и колелото се мести с ръка.`,
      `Under the full torque: F = μ·2T / dm = ${nb(MU_FLANK, 2)}·${nb(J0.Fm / 1000, 1)} kN = ${nb(J0.shiftForce / 1000, 1)} kN. With the shaft stopped the flanks are not pressed and the gear moves by hand.`,
    ),
  ),
  mesh: N(LT('Зацепване', 'Mesh'), LT(`Ft = 2T / d1 по обиколката, Fr = Ft·tan 20°. Те натоварват лагерите, а не шлиците – шлиците носят само момента.`, `Ft = 2T / d1 round the circle, Fr = Ft·tan 20°. They load the bearings, not the spline – the spline carries only the torque.`)),
  assume: N(LT('Допускания', 'Assumptions'), LT('Натискът е равномерен по височината h′ и по дължината L; фаската, делът φ, позволеният натиск и μ – ориентировъчни.', 'The pressure is even over the height h′ and the length L; the chamfer, the share φ, the allowable pressure and μ – estimated.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист на шлицовото съединение, лист 3 от 3.', 'The calculation sheet of the splined joint, sheet 3 of 3.')),
};

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  // 1. The flank pressure against the hub length, with the three allowable pressures.
  const c1 = chart(36, 34, 160, 84, [20, 100], [0, 120], [20, 40, 54, 80, 100], [0, 20, 40, 60, 80, 100, 120], T('дължина на главината L, mm', 'hub length L, mm'), 'p, MPa');
  s += c1.s;
  const pts = Array.from({ length: 41 }, (_, i) => 20 + 2 * i).map((L) => [c1.X(L), c1.Y(Math.min(120, (J0.p * HUB_L) / L))] as [number, number]);
  let p1 = polyline(pts, 'thick');
  p1 += `<circle cx="${c1.X(HUB_L)}" cy="${c1.Y(J0.p)}" r="1.4" class="thick" style="fill:#222"/>`;
  p1 += text(c1.X(HUB_L) + 2, c1.Y(J0.p) - 2.5, `${nb(J0.p, 1)} MPa`, { size: 2.7, anchor: 'start' });
  s += note('pressure', p1, { x: c1.X(20), y: c1.Y(120), w: 160, h: 84 });
  let p2 = '';
  const modes: [keyof typeof P_ALLOW, string][] = [['fixed', T('неподвижна', 'fixed')], ['idle', T('превкл. на спряло', 'shifted stopped')], ['load', T('превкл. под товар', 'shifted under load')]];
  for (const [m, label] of modes) {
    const a = P_ALLOW[m];
    p2 += `<rect x="${c1.X(20)}" y="${c1.Y(a.range[1])}" width="${c1.X(100) - c1.X(20)}" height="${c1.Y(a.range[0]) - c1.Y(a.range[1])}" class="hatch3" style="opacity:0.35"/>`;
    p2 += line(c1.X(20), c1.Y(a.p), c1.X(100), c1.Y(a.p), 'thin') + text(c1.X(99), c1.Y(a.p) - 1.2, `${label}: ${a.p}`, { size: 2.5, anchor: 'end' });
  }
  s += note('allow', p2, { x: c1.X(60), y: c1.Y(120), w: 80, h: 84 });
  s += text(116, 24, T(`натиск по фланговете при T = ${comma(J0.T, 0)} N·m`, `flank pressure at T = ${J0.T.toFixed(0)} N·m`), { size: 3.4, cls: 'label' });

  // 2. The zones of d, D and B (µm), hole and shaft side by side.
  const c2 = chart(36, 152, 160, 86, [0, 6], [-500, 125], [], [-500, -400, -300, -200, -100, 0, 100], '', T('отклонение, µm', 'deviation, µm'));
  s += c2.s;
  const box = (i: number, lo: number, hi: number, label: string, cls: string): string =>
    `<rect x="${c2.X(i + 0.2)}" y="${c2.Y(hi)}" width="${c2.X(i + 0.8) - c2.X(i + 0.2)}" height="${Math.max(0.8, c2.Y(lo) - c2.Y(hi))}" class="${cls}"/>` +
    `<rect x="${c2.X(i + 0.2)}" y="${c2.Y(hi)}" width="${c2.X(i + 0.8) - c2.X(i + 0.2)}" height="${Math.max(0.8, c2.Y(lo) - c2.Y(hi))}" class="thick" style="fill:none"/>` +
    text(c2.X(i + 0.5), (hi > 0 ? c2.Y(hi) : c2.Y(lo) + 4.5) - (hi > 0 ? 1.5 : 0), label, { size: 2.8 });
  let z2 = line(c2.X(0), c2.Y(0), c2.X(6), c2.Y(0), 'thin');
  (['d', 'B', 'D'] as const).forEach((k, i) => {
    const t = TOL[k];
    z2 += box(2 * i, t.hole.lower, t.hole.upper, `${k} ${t.hole.name}`, 'hatch');
    z2 += box(2 * i + 1, t.shaft.lower, t.shaft.upper, t.shaft.name, 'hatch2');
    const c = J0.clearance[k];
    z2 += text(c2.X(2 * i + 1), c2.Y(-500) - 3, `${c.min} … ${c.max} µm`, { size: 2.6 });
  });
  s += note('zones', z2, { x: c2.X(0), y: c2.Y(125), w: 160, h: 86 });
  s += text(116, 144, T(`сглобка ISO 14 – ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}, плъзгаща`, `ISO 14 fit – ${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}, sliding`), { size: 3.4, cls: 'label' });

  // 3. The spline next to one key: bars of the pressure.
  const bx = 250;
  const by = 196;
  const w = 118;
  const sc = w / 170;
  const bar = (y: number, v: number, label: string, cls: string): string => `<rect x="${bx}" y="${y}" width="${v * sc}" height="6" class="${cls}"/>` + `<rect x="${bx}" y="${y}" width="${v * sc}" height="6" class="thick" style="fill:none"/>` + text(bx + v * sc + 2, y + 4.6, `${label} ${nb(v, 0)}`, { size: 2.7, anchor: 'start' });
  let k3 = bar(by, J0.p, T('шлици', 'spline'), 'hatch2') + bar(by + 10, J0.keyP, T(`шпонка ${J0.key.b}×${J0.key.h}`, `key ${J0.key.b}×${J0.key.h}`), 'hatch');
  k3 += line(bx + P_ALLOW.idle.p * sc, by - 4, bx + P_ALLOW.idle.p * sc, by + 20, 'hidden-line') + text(bx + P_ALLOW.idle.p * sc, by - 5, `${P_ALLOW.idle.p}`, { size: 2.5 });
  k3 += line(bx, by - 4, bx, by + 20, 'thick');
  s += note('key', k3, { x: bx, y: by - 8, w: w + 20, h: 28 });
  s += text(bx + w / 2, by - 12, T('натиск, MPa – шлици срещу една шпонка', 'pressure, MPa – spline against one key'), { size: 3.2, cls: 'label' });

  // Tables.
  s += dataTable(232, 24, T('ШЛИЦИ ISO 14', 'SPLINE ISO 14'), [
    [T('N × d × D, B', 'N × d × D, B'), `${SPLINE.N} × ${SPLINE.d} × ${SPLINE.D}, ${SPLINE.B} mm`, 'geometry'],
    [T('dm, h′ (c)', 'dm, h′ (c)'), `${DM}, ${nb(H_BEAR, 1)} mm (${nb(CHAMFER, 1)})`, 'geometry'],
    [T('дължина L, дял φ', 'length L, share φ'), `${HUB_L} mm, ${nb(SHARE, 2)}`, 'geometry'],
  ], [80, 64]);
  s += dataTable(232, 55, T('ТОВАР И НАТИСК', 'LOAD AND PRESSURE'), [
    [T(`момент T (${DEFAULT_CONFIG.power} kW, ${DEFAULT_CONFIG.rpm} min⁻¹)`, `torque T (${DEFAULT_CONFIG.power} kW, ${DEFAULT_CONFIG.rpm} min⁻¹)`), `${nb(J0.T, 0)} N·m`, 'load'],
    [T('F = 2T/dm, на един фланг', 'F = 2T/dm, on one flank'), `${nb(J0.Fm / 1000, 1)} / ${nb(J0.Fflank / 1000, 2)} kN`, 'load'],
    [T('натиск p', 'pressure p'), `${nb(J0.p, 1)} MPa`, 'pressure'],
    [T('позволен (на спряло), S', 'allowed (stopped), S'), `${J0.pAllow} MPa, ${nb(J0.S, 2)}`, 'allow'],
    [T('нужна дължина / T позв.', 'length needed / T allowed'), `${nb(J0.Lneeded, 0)} mm / ${nb(J0.Tallow, 0)} N·m`, 'allow'],
  ], [80, 64]);
  s += dataTable(232, 100, T('НАПРЕЖЕНИЯ', 'STRESSES'), [
    [T('срязване на шлиците τ', 'shear of the splines τ'), `${nb(J0.tau, 1)} MPa`, 'stress'],
    [T(`усукване на вала при d (Re ${SHAFT_STEEL.Re})`, `torsion of the shaft at d (Re ${SHAFT_STEEL.Re})`), `${nb(J0.tauShaft, 1)} MPa`, 'stress'],
    [T('сила за превключване под товар', 'force to shift under load'), `${nb(J0.shiftForce / 1000, 1)} kN`, 'shift'],
  ], [80, 64]);
  s += dataTable(232, 131, T('ЗАЦЕПВАНЕ', 'MESH'), [
    [T(`Ft / Fr на ø${GEAR1.d}`, `Ft / Fr on ø${GEAR1.d}`), `${nb(J0.Ftooth / 1000, 2)} / ${nb(J0.Fradial / 1000, 2)} kN`, 'mesh'],
    [T('изход n2 / T2', 'output n2 / T2'), `${nb(J0.n2, 0)} min⁻¹ / ${nb(J0.T2, 0)} N·m`, 'mesh'],
    [T('завъртане от хлабината B', 'turning play from B'), `${nb((J0.play.min * 180) / Math.PI, 2)} … ${nb((J0.play.max * 180) / Math.PI, 2)}°`, 'zones'],
  ], [80, 64]);
  s += notesBlock(36, 252, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T(`1. Позволеният натиск, фаската c, делът φ и μ = ${nb(MU_FLANK, 2)} – ориентировъчни.`, `1. The allowable pressure, the chamfer c, the share φ and μ = ${nb(MU_FLANK, 2)} – estimated.`), key: 'assume' },
    { t: T('2. Размерите и допуските на шлиците – ISO 14 и ISO 286.', '2. The sizes and tolerances of the spline – ISO 14 and ISO 286.'), key: 'zones' },
  ], 175);
  s += titleBlock(410, 287, {
    name: T('Шлицово съединение – изчисление', 'Splined joint – calculation'),
    material: '—',
    scale: '—',
    number: 'MD-SP-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
