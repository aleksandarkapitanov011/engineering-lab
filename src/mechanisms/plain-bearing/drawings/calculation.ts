/**
 * The calculation sheet of the plain bearing (DIN 31652 / ISO 7902 method, the film solved from the Reynolds
 * equation): the heat balance – the friction power against the heat the housing gives off – which fixes the working
 * temperature; the thinnest film against speed with the limit h_lim and the transition speed; the pressure round the
 * journal in the middle of the width; and tables of the geometry, the oil, the working point and the checks.
 * Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { bearingAt, heatBalance, solveFilm } from '../../../core/engineering';
import { arrowHead, circle, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { chart, comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { ALPHA, AREA, B, CLEARANCE, D, J0, LIMITS, OIL, analyse, DEFAULT_CONFIG } from '../params';

type Pt = [number, number];
const nb = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const cfg = J0.cfg;
const env = { area: AREA, alpha: ALPHA, ambient: cfg.ambient };

/** The friction power at a fixed oil temperature T, W (the working speed and load). */
export const frictionAt = (T: number): number => bearingAt(cfg.load, cfg.width, D, cfg.psi, cfg.vg, cfg.rpm, T).Pf;
/** The thinnest film at speed n, µm: with the temperature from the heat balance, and with the oil held at the working temperature. */
export function filmAtSpeed(n: number): { balanced: number; fixed: number; T: number } {
  const p = heatBalance(cfg.load, cfg.width, D, cfg.psi, cfg.vg, n, env);
  return { balanced: p.h0, fixed: bearingAt(cfg.load, cfg.width, D, cfg.psi, cfg.vg, n, J0.point.T).h0, T: p.T };
}

export const calculationNotes: Record<string, DrawingNote> = {
  heat: N(
    LT('Топлинен баланс', 'Heat balance'),
    LT(
      `Триенето в масления слой загрява лагера: P_f = μ·F·v. Корпусът отдава P = α·A·(T − T_въздух). С топлото масло вискозитетът пада и триенето намалява – двете линии се срещат при ${nb(J0.point.T, 0)} °C. Там лагерът работи сам, без охлаждане.`,
      `Friction in the oil film heats the bearing: P_f = μ·F·v. The housing gives off P = α·A·(T − T_air). As the oil warms its viscosity falls and so does the friction – the two lines meet at ${J0.point.T.toFixed(0)} °C. There the bearing runs by itself, with no cooling.`,
    ),
  ),
  area: N(LT('Повърхнина и α', 'Area and α'), LT(`A = π·H·(B_H + H/2) = ${nb(AREA, 3)} m² (DIN 31652-1); α = ${ALPHA} W/(m²·K) в спокоен въздух – ориентировъчно.`, `A = π·H·(B_H + H/2) = ${AREA.toFixed(3)} m² (DIN 31652-1); α = ${ALPHA} W/(m²·K) in still air – estimated.`)),
  film: N(
    LT('Най-тънкият слой', 'The thinnest film'),
    LT(
      `h₀ = c·(1 − ε). С топлинния баланс той почти не зависи от оборотите: по-бързо – по-горещо масло – по-рядко. С маслото задържано при ${nb(J0.point.T, 0)} °C (прекъснатата линия) слоят изтънява под h_lim при ${nb(J0.nTransition, 0)} min⁻¹: под тези обороти започва смесено триене.`,
      `h₀ = c·(1 − ε). With the heat balance it hardly depends on the speed: faster – hotter oil – thinner oil. With the oil held at ${J0.point.T.toFixed(0)} °C (the dashed line) the film falls below h_lim at ${J0.nTransition.toFixed(0)} min⁻¹: below that speed mixed friction begins.`,
    ),
  ),
  hlim: N(LT(`h_lim = ${LIMITS.hLim} µm`, `h_lim = ${LIMITS.hLim} µm`), LT('Най-малкият позволен слой за шлифован вал и разстъргана вложка (ориентировъчно, по ISO 7902-3): неравностите, огъването и наклонът на вала трябва да се съберат в него.', 'The smallest film allowed for a ground shaft and a bored shell (estimated, after ISO 7902-3): the roughness, the bending and the tilt of the shaft must all fit inside it.')),
  pressure: N(
    LT('Натиск по обиколката', 'Pressure round the journal'),
    LT(
      `В средата на ширината, от решението на уравнението на Рейнолдс. Слоят носи само в стесняващата се част; върхът ${nb(J0.pMax, 1)} MPa е ${nb(J0.point.film.peakRatio, 1)} пъти над средния натиск ${nb(J0.pMean, 2)} MPa. Валът е отместен на ${nb(J0.point.film.beta, 0)}° от посоката на товара, по посоката на въртене.`,
      `In the middle of the width, from the solution of the Reynolds equation. The film carries only in the narrowing part; the peak ${J0.pMax.toFixed(1)} MPa is ${J0.point.film.peakRatio.toFixed(1)} times the mean pressure ${J0.pMean.toFixed(2)} MPa. The shaft is displaced ${J0.point.film.beta.toFixed(0)}° from the line of the load, in the direction of rotation.`,
    ),
  ),
  so: N(
    LT('Число на Зомерфелд', 'Sommerfeld number'),
    LT(
      `So = p̄·ψ² / (η·ω) = ${nb(J0.point.So, 2)}. Едно число събира товара, хлабината, маслото и оборотите: от него идват ε, μ/ψ и дебитът. So > 1 – тежко натоварен лагер (ε голямо).`,
      `So = p̄·ψ² / (η·ω) = ${J0.point.So.toFixed(2)}. One number gathers the load, the clearance, the oil and the speed: ε, μ/ψ and the flow follow from it. So > 1 – a heavily loaded bearing (large ε).`,
    ),
  ),
  checks: N(
    LT('Проверки', 'Checks'),
    LT(
      `h₀ ≥ h_lim, p̄ ≤ p_lim = ${LIMITS.pLim} MPa, T ≤ T_lim = ${LIMITS.TLim} °C (за бабит и минерално масло, ориентировъчно).`,
      `h₀ ≥ h_lim, p̄ ≤ p_lim = ${LIMITS.pLim} MPa, T ≤ T_lim = ${LIMITS.TLim} °C (for white metal and mineral oil, estimated).`,
    ),
  ),
  oil: N(LT(`ISO VG ${OIL.vg}`, `ISO VG ${OIL.vg}`), LT(`${OIL.vg} mm²/s при 40 °C. Вискозитетът при друга температура – по Убелоде–Валтер, с индекс около 100 (ориентировъчно).`, `${OIL.vg} mm²/s at 40 °C. The viscosity at other temperatures – by Ubbelohde–Walther, with an index of about 100 (estimated).`)),
  cold: N(
    LT('При студен старт', 'At a cold start'),
    LT(
      `При ${cfg.ambient} °C маслото е ${nb(J0.cold.eta / J0.point.eta, 1)} пъти по-гъсто: слоят е ${nb(J0.cold.h0, 1)} µm, но триенето е ${nb(J0.cold.Pf, 0)} W – лагерът се загрява, докато стигне баланса.`,
      `At ${cfg.ambient} °C the oil is ${(J0.cold.eta / J0.point.eta).toFixed(1)} times as thick: the film is ${J0.cold.h0.toFixed(1)} µm, but the friction is ${J0.cold.Pf.toFixed(0)} W – the bearing warms until it reaches the balance.`,
    ),
  ),
  assume: N(LT('Допускания', 'Assumptions'), LT('Неподвижен товар, 360° вложка, слой без разкъсване в носещата част (условие на Рейнолдс), вискозитет при една средна температура; α, h_lim, p_lim, T_lim и VI на маслото – ориентировъчни.', 'A steady load, a 360° shell, a film that does not break in the carrying part (the Reynolds condition), the viscosity at one mean temperature; α, h_lim, p_lim, T_lim and the VI of the oil – estimated.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Изчислителен лист на плъзгащия лагер, лист 3 от 3.', 'The calculation sheet of the plain bearing, sheet 3 of 3.')),
};

export function calculationSvg(): string {
  let s = sheetStart() + moreHatches();
  // 1. The heat balance at the working speed.
  const c1 = chart(36, 34, 160, 84, [30, 110], [0, 600], [30, 50, 70, 90, 110], [0, 100, 200, 300, 400, 500, 600], T('температура на маслото T, °C', 'oil temperature T, °C'), 'P, W');
  s += c1.s;
  const ts = Array.from({ length: 33 }, (_, i) => 30 + 2.5 * i);
  let h1 = polyline(ts.map((t) => [c1.X(t), c1.Y(Math.min(600, frictionAt(t)))] as Pt), 'thick');
  h1 += polyline([[c1.X(30), c1.Y(0)], [c1.X(110), c1.Y(ALPHA * AREA * (110 - cfg.ambient))]], 'hidden-line');
  h1 += `<circle cx="${c1.X(J0.point.T)}" cy="${c1.Y(J0.point.Pf)}" r="1.4" class="thick" style="fill:#222"/>`;
  h1 += text(c1.X(J0.point.T) + 2.5, c1.Y(J0.point.Pf) - 3, `${nb(J0.point.T, 0)} °C · ${nb(J0.point.Pf, 0)} W`, { size: 2.7, anchor: 'start' });
  h1 += text(c1.X(41), c1.Y(Math.min(600, frictionAt(41))) - 2, T('триене P_f', 'friction P_f'), { size: 2.6, anchor: 'start' });
  h1 += text(c1.X(100), c1.Y(ALPHA * AREA * 70) - 2, T('отдадена α·A·ΔT', 'given off α·A·ΔT'), { size: 2.6, anchor: 'end' });
  h1 += line(c1.X(LIMITS.TLim), c1.Y(0), c1.X(LIMITS.TLim), c1.Y(600), 'thin') + text(c1.X(LIMITS.TLim) + 1, c1.Y(570), `T_lim ${LIMITS.TLim}`, { size: 2.5, anchor: 'start' });
  s += note('heat', h1, { x: c1.X(30), y: c1.Y(600), w: 160, h: 84 });
  s += text(116, 24, T(`топлинен баланс при ${cfg.rpm} min⁻¹`, `heat balance at ${cfg.rpm} min⁻¹`), { size: 3.4, cls: 'label' });

  // 2. The thinnest film against speed.
  const c2 = chart(36, 152, 160, 86, [0, 1600], [0, 25], [0, 400, 800, 1200, 1600], [0, 5, 10, 15, 20, 25], T('обороти n, min⁻¹', 'speed n, min⁻¹'), 'h₀, µm');
  s += c2.s;
  const ns = Array.from({ length: 32 }, (_, i) => 50 * (i + 1));
  const films = ns.map((n) => ({ n, ...filmAtSpeed(n) }));
  let h2 = polyline(films.map((p) => [c2.X(p.n), c2.Y(Math.min(25, p.balanced))] as Pt), 'thick');
  h2 += polyline(films.map((p) => [c2.X(p.n), c2.Y(Math.min(25, p.fixed))] as Pt), 'hidden-line');
  h2 += `<circle cx="${c2.X(cfg.rpm)}" cy="${c2.Y(J0.point.h0)}" r="1.4" class="thick" style="fill:#222"/>`;
  h2 += text(c2.X(cfg.rpm), c2.Y(J0.point.h0) - 3, `${nb(J0.point.h0, 1)} µm`, { size: 2.7 });
  h2 += text(c2.X(1560), c2.Y(Math.min(25, films[films.length - 1].fixed)) - 2, T(`масло при ${comma(J0.point.T, 0)} °C`, `oil at ${J0.point.T.toFixed(0)} °C`), { size: 2.5, anchor: 'end' });
  h2 += text(c2.X(1560), c2.Y(films[films.length - 1].balanced) + 4.5, T('с баланса', 'with the balance'), { size: 2.5, anchor: 'end' });
  s += note('film', h2, { x: c2.X(0), y: c2.Y(25), w: 160, h: 86 });
  let h3 = line(c2.X(0), c2.Y(LIMITS.hLim), c2.X(1600), c2.Y(LIMITS.hLim), 'thick').replace('class="thick"', 'class="thick" style="stroke:#b03a2e"');
  h3 += text(c2.X(1590), c2.Y(LIMITS.hLim) + 4, `h_lim ${LIMITS.hLim} µm`, { size: 2.6, anchor: 'end' });
  h3 += line(c2.X(J0.nTransition), c2.Y(0), c2.X(J0.nTransition), c2.Y(LIMITS.hLim), 'thin') + text(c2.X(J0.nTransition) + 1, c2.Y(1.5), `n_tr ${nb(J0.nTransition, 0)}`, { size: 2.5, anchor: 'start' });
  s += note('hlim', h3, { x: c2.X(0), y: c2.Y(LIMITS.hLim) - 3, w: 160, h: 8 });
  s += text(116, 144, T('най-тънкият маслен слой', 'the thinnest oil film'), { size: 3.4, cls: 'label' });

  // 3. The pressure round the journal at mid-width (shaft turning counter-clockwise, the load downwards).
  const fs = solveFilm(J0.point.film.eps, B / D);
  const nt = fs.field.length / 11;
  const cx = 332;
  const cy = 206;
  const r = 14;
  const kp = 2.2;
  const beta = (J0.point.film.beta * Math.PI) / 180;
  const pts: Pt[] = [];
  for (let i = 0; i <= nt; i++) {
    const th = (2 * Math.PI * i) / nt;
    const p = (J0.pMean * fs.field[i % nt]) / fs.So;
    const a = Math.PI / 2 + beta + th;
    pts.push([cx + (r + kp * p) * Math.cos(a), cy - (r + kp * p) * Math.sin(a)]);
  }
  let pp = circle(cx, cy, r, 'thick') + polyline(pts, 'thick');
  for (let i = 0; i < nt; i += 3) {
    const th = (2 * Math.PI * i) / nt;
    const p = (J0.pMean * fs.field[i]) / fs.So;
    if (p < 0.15) continue;
    const a = Math.PI / 2 + beta + th;
    pp += line(cx + r * Math.cos(a), cy - r * Math.sin(a), cx + (r + kp * p) * Math.cos(a), cy - (r + kp * p) * Math.sin(a), 'thin');
  }
  // The load, the line of centres, the direction of rotation.
  pp += line(cx, cy - r - 24, cx, cy - r - 4, 'thick') + arrowHead(cx, cy - r - 4, Math.PI / 2, 3) + text(cx + 2, cy - r - 20, 'F', { size: 3.2, anchor: 'start' });
  const lc = -Math.PI / 2 + beta;
  pp += line(cx, cy, cx + (r + 26) * Math.cos(lc), cy - (r + 26) * Math.sin(lc), 'center');
  pp += line(cx, cy + r + 30, cx, cy - r - 30, 'center');
  pp += polyline(Array.from({ length: 12 }, (_, i) => { const a = (200 + 8 * i) * Math.PI / 180; return [cx + 8 * Math.cos(a), cy - 8 * Math.sin(a)] as Pt; }), 'thin');
  pp += arrowHead(cx + 8 * Math.cos((288 * Math.PI) / 180), cy - 8 * Math.sin((288 * Math.PI) / 180), Math.PI * 0.1, 2.2);
  pp += text(cx + 26, cy + r + 14, `β ${nb(J0.point.film.beta, 0)}°`, { size: 2.8, anchor: 'start' });
  pp += text(cx - 12, cy + r + kp * J0.pMax + 4, `p_max ${nb(J0.pMax, 1)} MPa`, { size: 2.8, anchor: 'end' });
  s += note('pressure', pp, { x: cx - 50, y: cy - 40, w: 100, h: 80 });
  s += text(cx, 166, T('натиск в средата на ширината', 'pressure at mid-width'), { size: 3.2, cls: 'label' });

  // Tables.
  const fast = analyse({ ...DEFAULT_CONFIG, rpm: 1500 });
  s += dataTable(232, 24, T('ГЕОМЕТРИЯ И МАСЛО', 'GEOMETRY AND OIL'), [
    [T('D × B, B / D', 'D × B, B / D'), `${D} × ${B}, ${nb(B / D, 2)}`, 'so'],
    [T('хлабина, ψ', 'clearance, ψ'), `${CLEARANCE.min} … ${CLEARANCE.max} µm, ${nb(cfg.psi * 1000, 2)} ‰`, 'so'],
    [T(`масло, η при ${comma(J0.point.T, 0)} °C`, `oil, η at ${J0.point.T.toFixed(0)} °C`), `VG ${OIL.vg}, ${nb(J0.point.eta * 1000, 1)} mPa·s`, 'oil'],
    [T('A, α', 'A, α'), `${nb(AREA, 3)} m², ${ALPHA} W/(m²K)`, 'area'],
  ], [74, 70]);
  s += dataTable(232, 62, T('РАБОТНА ТОЧКА', 'WORKING POINT'), [
    [T(`F, n`, `F, n`), `${nb(cfg.load / 1000, 0)} kN, ${cfg.rpm} min⁻¹`, 'so'],
    [T('p̄, v', 'p̄, v'), `${nb(J0.pMean, 2)} MPa, ${nb(J0.v, 2)} m/s`, 'so'],
    [T('So, ε, β', 'So, ε, β'), `${nb(J0.point.So, 2)}, ${nb(J0.point.film.eps, 3)}, ${nb(J0.point.film.beta, 0)}°`, 'so'],
    [T('μ, P_f, T', 'μ, P_f, T'), `${nb(J0.point.mu, 4)}, ${nb(J0.point.Pf, 0)} W, ${nb(J0.point.T, 0)} °C`, 'heat'],
    [T('h₀, дебит Q', 'h₀, flow Q'), `${nb(J0.point.h0, 1)} µm, ${nb(J0.point.Q, 2)} l/min`, 'film'],
  ], [74, 70]);
  s += dataTable(232, 107, T('ПРОВЕРКИ', 'CHECKS'), [
    [T(`h₀ / h_lim (${LIMITS.hLim} µm)`, `h₀ / h_lim (${LIMITS.hLim} µm)`), nb(J0.Sh, 2), 'checks'],
    [T(`p̄ / p_lim (${LIMITS.pLim} MPa)`, `p̄ / p_lim (${LIMITS.pLim} MPa)`), nb(J0.pMean / LIMITS.pLim, 2), 'checks'],
    [T(`T / T_lim (${LIMITS.TLim} °C)`, `T / T_lim (${LIMITS.TLim} °C)`), `${nb(J0.point.T, 0)} / ${LIMITS.TLim}`, 'checks'],
    [T('n_tr (смесено триене)', 'n_tr (mixed friction)'), `${nb(J0.nTransition, 0)} min⁻¹`, 'film'],
    [T(`студен старт (${cfg.ambient} °C)`, `cold start (${cfg.ambient} °C)`), `${nb(J0.cold.h0, 1)} µm, ${nb(J0.cold.Pf, 0)} W`, 'cold'],
    [T('при 1500 min⁻¹', 'at 1500 min⁻¹'), `${nb(fast.point.T, 0)} °C > T_lim`, 'checks'],
  ], [74, 70]);
  s += notesBlock(36, 254, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Методът е на DIN 31652 / ISO 7902; слоят е решен от уравнението на Рейнолдс и сверен с таблиците на Raimondi–Boyd.', '1. The method of DIN 31652 / ISO 7902; the film solved from the Reynolds equation and checked against the Raimondi–Boyd tables.'), key: 'so' },
    { t: T('2. α, h_lim, p_lim, T_lim и индексът на вискозитета – ориентировъчни.', '2. α, h_lim, p_lim, T_lim and the viscosity index – estimated.'), key: 'assume' },
  ], 175);
  s += titleBlock(410, 287, {
    name: T('Плъзгащ лагер – изчисление', 'Plain bearing – calculation'),
    material: '—',
    scale: '—',
    number: 'MD-PB-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
