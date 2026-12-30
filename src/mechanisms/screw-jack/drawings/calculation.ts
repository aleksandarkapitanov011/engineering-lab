/**
 * The calculation sheet of the screw jack: the efficiency of a thread against its lead angle with the self-locking
 * limit, the hand force against the load with the plain collar and with a thrust bearing, and tables of the thread,
 * the torques, the nut, the screw and its buckling and the lever. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { arrowHead, circle, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { screwEfficiency } from '../../../core/engineering';
import { ARM, CFG0, D0, HAND_MAX, LOAD, MU_BEARING, MU_COLLAR, NUT_Z, P_NUT, SCREW_STEEL, SK_REQUIRED, THREAD, TETMAJER_LINE, screwJack } from '../params';

const BRG = screwJack({ ...CFG0, collar: 'bearing' });
const TWO = screwJack({ ...CFG0, starts: 2 });

export const calculationNotes: Record<string, DrawingNote> = {
  eta: N(LT('КПД на резбата', 'Efficiency of the thread'), LT('η = tan φ / tan(φ + ρ′). Расте с ъгъла на подема до около 45° − ρ′/2, после пада.', 'η = tan φ / tan(φ + ρ′). It grows with the lead angle up to about 45° − ρ′/2, then falls.')),
  locking: N(LT('Самоспиране', 'Self-locking'), LT(`Вляво от φ = ρ′ = ${comma(D0.rho, 2)}° товарът не може да завърти винта обратно. Затова самоспиращата резба винаги има η < 50 %.`, `Left of φ = ρ′ = ${D0.rho.toFixed(2)}° the load cannot turn the screw back. That is why a self-locking thread always has η < 50 %.`)),
  one: N(LT('Една заходка', 'One start'), LT(`φ = ${comma(D0.phi, 2)}°, η = ${comma(100 * D0.eff.eta, 1)} %: самоспиращ се.`, `φ = ${D0.phi.toFixed(2)}°, η = ${(100 * D0.eff.eta).toFixed(1)} %: self-locking.`)),
  two: N(LT('Две заходки', 'Two starts'), LT(`φ = ${comma(TWO.phi, 2)}°, η = ${comma(100 * TWO.eff.eta, 1)} %: по-бърз и по-ефективен, но товарът го развива сам.`, `φ = ${TWO.phi.toFixed(2)}°, η = ${(100 * TWO.eff.eta).toFixed(1)} %: faster and more efficient, but the load winds it down by itself.`)),
  hand: N(LT('Сила на ръката', 'Hand force'), LT(`F_h = (T_р + T_п) / ${ARM} mm. Двете прави растат с товара; лагерът под капачката маха почти целия T_п.`, `F_h = (T_t + T_c) / ${ARM} mm. Both lines grow with the load; a bearing under the cap removes nearly all of T_c.`)),
  handMax: N(LT(`${HAND_MAX} N`, `${HAND_MAX} N`), LT('Колкото човек бута продължително с една ръка. Над нея лостът трябва да е по-дълъг.', 'About what a man can keep pushing with one hand. Above it the lever has to be longer.')),
  thread: N(LT('Резба', 'Thread'), LT('Размерите по ISO 2904 и двата ъгъла, които решават всичко: подемът φ и триенето ρ′ = atan(μ / cos 15°).', 'The sizes to ISO 2904 and the two angles that decide everything: the lead φ and the friction ρ′ = atan(μ / cos 15°).')),
  torque: N(LT('Моменти', 'Torques'), LT('T_р = F·d₂/2·tan(φ + ρ′) в резбата, T_п = μ·F·r_μ в пръстена под капачката. Надолу резбата иска tan(ρ′ − φ).', 'T_t = F·d₂/2·tan(φ + ρ′) in the thread, T_c = μ·F·r_μ in the ring under the cap. Down, the thread needs tan(ρ′ − φ).')),
  nut: N(LT('Гайка', 'Nut'), LT('p = F / (z·π·d₂·H₁): средното налягане по фланковете. От него зависи износването на бронза.', 'p = F / (z·π·d₂·H₁): the mean pressure on the flanks. The wear of the bronze depends on it.')),
  screw: N(LT('Якост на винта', 'Strength of the screw'), LT('Между гайката и главата: натиск F/A₃ и усукване от момента в резбата; σv = √(σ² + 3τ²).', 'Between the nut and the head: compression F/A₃ and torsion from the torque in the thread; σv = √(σ² + 3τ²).')),
  buckling: N(LT('Изкълчване', 'Buckling'), LT(`Винтът е запънат в гайката и свободен при капачката: L_k = 2·L. λ = L_k / (d₃/4). В обхвата на Тетмайер σ_k = ${TETMAJER_LINE.a} − ${comma(TETMAJER_LINE.b, 2)}·λ.`, `The screw is fixed in the nut and free at the cap: L_k = 2·L. λ = L_k / (d₃/4). In the Tetmajer range σ_k = ${TETMAJER_LINE.a} − ${TETMAJER_LINE.b.toFixed(2)}·λ.`)),
  lever: N(LT('Лост', 'Lever'), LT('Огъване в лоста до главата: M = F_h·(L − R_гл), σ = 32M / (π·d³).', 'Bending in the lever at the head: M = F_h·(L − R_head), σ = 32M / (π·d³).')),
  assume: N(LT('Допускания', 'Assumptions'), LT('Триенето е постоянно, товарът е по оста; ударите и наклонът на товара са в изискваната сигурност срещу изкълчване.', 'The friction is constant, the load is on the axis; knocks and a tilted load are in the safety asked against buckling.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист на крика, лист 3 от 3.', 'The calculation sheet of the jack, sheet 3 of 3.')),
};

interface Chart {
  X(v: number): number;
  Y(v: number): number;
  s: string;
}

/** Axes with ticks for a small chart on the sheet (mm). */
function chart(x: number, y: number, w: number, h: number, xr: [number, number], yr: [number, number], xt: number[], yt: number[], xn: string, yn: string): Chart {
  const X = (v: number): number => x + ((v - xr[0]) / (xr[1] - xr[0])) * w;
  const Y = (v: number): number => y + h - ((v - yr[0]) / (yr[1] - yr[0])) * h;
  let s = line(x, y + h, x + w + 4, y + h, 'thick') + arrowHead(x + w + 4, y + h, 0, 3);
  s += line(x, y + h, x, y - 4, 'thick') + arrowHead(x, y - 4, -Math.PI / 2, 3);
  for (const v of xt) s += line(X(v), y + h, X(v), y + h + 1.5, 'thin') + text(X(v), y + h + 5, comma(v, 0), { size: 2.6 });
  for (const v of yt) s += line(x - 1.5, Y(v), x, Y(v), 'thin') + line(x, Y(v), x + w, Y(v), 'hidden-line') + text(x - 2.5, Y(v) + 1, comma(v, 0), { size: 2.6, anchor: 'end' });
  s += text(x + w + 4, y + h + 9, xn, { size: 2.9, anchor: 'end' }) + text(x + 2, y - 5, yn, { size: 2.9, anchor: 'start' });
  return { X, Y, s };
}

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  // 1. Efficiency of the thread against the lead angle.
  const c1 = chart(34, 36, 150, 80, [0, 40], [0, 100], [0, 10, 20, 30, 40], [0, 25, 50, 75, 100], T('ъгъл на подема φ, °', 'lead angle φ, °'), 'η, %');
  s += c1.s;
  const etaAt = (phi: number): number => 100 * screwEfficiency(Math.max(0.05, phi), D0.rho).eta;
  const curve: [number, number][] = Array.from({ length: 81 }, (_, i) => i / 2).map((p) => [c1.X(p), c1.Y(etaAt(p))]);
  s += note('eta', polyline(curve, 'thick'), { x: c1.X(0), y: c1.Y(80), w: 150, h: c1.Y(0) - c1.Y(80) });
  s += note('locking', `<rect x="${c1.X(0)}" y="${c1.Y(100)}" width="${c1.X(D0.rho) - c1.X(0)}" height="${c1.Y(0) - c1.Y(100)}" class="hatch3" style="opacity:0.55"/>` + line(c1.X(D0.rho), c1.Y(0), c1.X(D0.rho), c1.Y(100), 'thin') + text(c1.X(D0.rho) + 1.5, c1.Y(92), T(`φ = ρ′ = ${comma(D0.rho, 2)}°`, `φ = ρ′ = ${D0.rho.toFixed(2)}°`), { size: 2.7, anchor: 'start' }) + text(c1.X(D0.rho / 2), c1.Y(60), T('самоспира', 'locks'), { size: 2.6, rotate: -90 }), { x: c1.X(0), y: c1.Y(100), w: c1.X(D0.rho + 14) - c1.X(0), h: c1.Y(0) - c1.Y(100) });
  s += note('one', circle(c1.X(D0.phi), c1.Y(100 * D0.eff.eta), 1.1, 'thick') + text(c1.X(D0.phi) + 2, c1.Y(100 * D0.eff.eta) + 4.5, `${comma(100 * D0.eff.eta, 1)} %`, { size: 2.7, anchor: 'start' }), { x: c1.X(D0.phi) - 2, y: c1.Y(100 * D0.eff.eta) - 3, w: 18, h: 9 });
  s += note('two', circle(c1.X(TWO.phi), c1.Y(100 * TWO.eff.eta), 1.1, 'thick') + text(c1.X(TWO.phi) + 2, c1.Y(100 * TWO.eff.eta) - 2, T(`2 заходки: ${comma(100 * TWO.eff.eta, 1)} %`, `2 starts: ${(100 * TWO.eff.eta).toFixed(1)} %`), { size: 2.7, anchor: 'start' }), { x: c1.X(TWO.phi) - 2, y: c1.Y(100 * TWO.eff.eta) - 7, w: 36, h: 9 });
  s += text(109, 26, T('КПД на резбата при μ = 0,10', 'efficiency of the thread at μ = 0.10'), { size: 3.4, cls: 'label' });

  // 2. Hand force against the load.
  const c2 = chart(34, 150, 150, 80, [0, 40], [0, 400], [0, 10, 20, 30, 40], [0, 100, 200, 300, 400], T('товар F, kN', 'load F, kN'), T('F_h, N', 'F_h, N'));
  s += c2.s;
  const handOf = (kN: number, collar: 'plain' | 'bearing'): number => screwJack({ ...CFG0, load: Math.max(1, kN * 1000), collar }).hand;
  const lineOf = (collar: 'plain' | 'bearing'): [number, number][] => [0, 40].map((v) => [c2.X(v), c2.Y(handOf(v, collar))]);
  s += note('hand', polyline(lineOf('plain'), 'thick') + polyline(lineOf('bearing'), 'thick') + text(c2.X(40) - 1, c2.Y(handOf(40, 'plain')) - 3, T(`пръстен μ = ${comma(MU_COLLAR, 2)}`, `ring μ = ${MU_COLLAR.toFixed(2)}`), { size: 2.6, anchor: 'end' }) + text(c2.X(40) - 1, c2.Y(handOf(40, 'bearing')) - 3, T(`лагер μ = ${comma(MU_BEARING, 3)}`, `bearing μ = ${MU_BEARING.toFixed(3)}`), { size: 2.6, anchor: 'end' }), { x: c2.X(0), y: c2.Y(400), w: 150, h: c2.Y(0) - c2.Y(400) });
  s += note('handMax', line(c2.X(0), c2.Y(HAND_MAX), c2.X(40), c2.Y(HAND_MAX), 'thin') + text(c2.X(1), c2.Y(HAND_MAX) - 1.5, `${HAND_MAX} N`, { size: 2.7, anchor: 'start' }), { x: c2.X(0), y: c2.Y(HAND_MAX) - 6, w: 30, h: 7 });
  s += circle(c2.X(LOAD / 1000), c2.Y(D0.hand), 1.1, 'thick') + text(c2.X(LOAD / 1000) - 2, c2.Y(D0.hand) - 2.5, `${comma(D0.hand, 0)} N`, { size: 2.7, anchor: 'end' });
  s += circle(c2.X(LOAD / 1000), c2.Y(BRG.hand), 1.1, 'thick') + text(c2.X(LOAD / 1000) + 2, c2.Y(BRG.hand) + 4.5, `${comma(BRG.hand, 0)} N`, { size: 2.7, anchor: 'start' });
  s += text(109, 140, T(`сила на ръката на ${ARM} mm`, `hand force at ${ARM} mm`), { size: 3.4, cls: 'label' });

  // Tables.
  s += dataTable(232, 24, T('РЕЗБА', 'THREAD'), [
    [`Tr ${THREAD.d}×${THREAD.P}: d₂ / d₃ / H₁`, `${THREAD.d2} / ${THREAD.d3} / ${THREAD.H1} mm`, 'thread'],
    [T('подем φ / триене ρ′', 'lead φ / friction ρ′'), `${comma(D0.phi, 2)}° / ${comma(D0.rho, 2)}°`, 'thread'],
    [T('КПД резба / крик', 'efficiency thread / jack'), `${comma(100 * D0.eff.eta, 1)} / ${comma(100 * D0.eta, 1)} %`, 'eta'],
  ], [74, 70]);
  s += dataTable(232, 56, T('МОМЕНТИ И РЪКА', 'TORQUES AND HAND'), [
    [T('T_р / T_п (нагоре)', 'T_t / T_c (up)'), `${comma(D0.thread.raise, 1)} / ${comma(D0.Tcollar, 1)} N·m`, 'torque'],
    [T('общо нагоре / надолу', 'in all up / down'), `${comma(D0.Traise, 1)} / ${comma(D0.Tlower, 1)} N·m`, 'torque'],
    [T(`ръка на ${ARM} mm`, `hand at ${ARM} mm`), `${comma(D0.hand, 0)} N (${T('лагер', 'bearing')}: ${comma(BRG.hand, 0)})`, 'hand'],
  ], [74, 70]);
  s += dataTable(232, 88, T('ГАЙКА', 'NUT'), [
    [T('навивки z / нужни', 'threads z / needed'), `${NUT_Z} / ${D0.zNeeded}`, 'nut'],
    [T('налягане p / допустимо', 'pressure p / allowed'), `${comma(D0.pNut, 1)} / ${P_NUT} MPa`, 'nut'],
  ], [74, 70]);
  s += dataTable(232, 113, T('ВИНТ', 'SCREW'), [
    [T('σ натиск / τ усукване', 'σ compression / τ torsion'), `${comma(D0.sigma, 1)} / ${comma(D0.tau, 1)} MPa`, 'screw'],
    [T(`σv / сигурност (Re ${SCREW_STEEL.Re})`, `σv / safety (Re ${SCREW_STEEL.Re})`), `${comma(D0.sigmaV, 1)} MPa / ${comma(D0.S, 2)}`, 'screw'],
    [T('L / λ (при пълен ход)', 'L / λ (at full lift)'), `${comma(D0.free, 0)} mm / ${comma(D0.column.lambda, 1)}`, 'buckling'],
    [T('σ_k / сигурност', 'σ_k / safety'), `${comma(D0.column.sigmaK, 0)} MPa / ${comma(D0.Sk, 2)} (≥ ${comma(SK_REQUIRED, 1)})`, 'buckling'],
  ], [74, 70]);
  s += dataTable(232, 152, T('ЛОСТ', 'LEVER'), [
    [T('огъващ момент / σ', 'bending moment / σ'), `${comma(D0.Mlever, 1)} N·m / ${comma(D0.sigmaLever, 0)} MPa`, 'lever'],
    [T('сигурност (Re 235)', 'safety (Re 235)'), comma(D0.Slever, 2), 'lever'],
  ], [74, 70]);
  s += notesBlock(34, 252, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T(`1. F = ${LOAD / 1000} kN по оста, μ резба ${comma(CFG0.muThread, 2)}, μ пръстен ${comma(MU_COLLAR, 2)} (ориентировъчно).`, `1. F = ${LOAD / 1000} kN on the axis, μ thread ${CFG0.muThread.toFixed(2)}, μ ring ${MU_COLLAR.toFixed(2)} (estimated).`), key: 'assume' },
  ], 150);
  s += titleBlock(410, 287, {
    name: T('Крик – изчисление', 'Jack – calculation'),
    material: '—',
    scale: '—',
    number: 'MD-SJ-005',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
