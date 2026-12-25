/**
 * The design sheet of the worm gearbox: the drive (power, speeds, torques), the friction and the efficiency both ways
 * with the self-locking test, the strength and heat checks – and a chart of the efficiency against the lead angle for
 * a few friction coefficients, worm driving (solid) and wheel driving (dashed), with the starts of a q = 10 worm and
 * the working point. Every number comes from params.ts and core/engineering/worms.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, T } from '../../common/drafting';
import { wormEfficiency, wormFriction } from '../../../core/engineering';
import { CFG0, D0, E_RED, HOUSING_AREA, K_FAN, K_STILL, KS, LIFE_H, OIL_MAX, OTHER_LOSS, PAIR, PM_STAR, POWER_KW, RPM, SIGMA_HLIM, wormDrive } from '../params';

const c = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));
const deg = 180 / Math.PI;
const still = wormDrive({ ...CFG0, fan: false });
const one = wormDrive({ ...CFG0, z1: 1, z2: PAIR.z2 / 2 });

export const designNotes: Record<string, DrawingNote> = {
  drive: N(LT('Двигател и предавателно число', 'Motor and ratio'), LT(`T₁ = 9550·P/n₁ = ${c(D0.T1, 1)} N·m; i = z₂/z₁ = ${PAIR.i}; n₂ = ${c(D0.n2, 1)} min⁻¹; T₂ = T₁·i·η = ${c(D0.T2, 0)} N·m.`, `T₁ = 9550·P/n₁ = ${D0.T1.toFixed(1)} N·m; i = z₂/z₁ = ${PAIR.i}; n₂ = ${D0.n2.toFixed(1)} min⁻¹; T₂ = T₁·i·η = ${D0.T2.toFixed(0)} N·m.`)),
  vs: N(LT('Скорост на плъзгане', 'Sliding speed'), LT(`v_s = π·d₁·n₁ / (60 000·cos γ) = ${c(D0.vs, 2)} m/s. Червякът не се търкаля по зъбите, а се плъзга – почти като винт в гайка.`, `v_s = π·d₁·n₁ / (60,000·cos γ) = ${D0.vs.toFixed(2)} m/s. The worm does not roll on the teeth but slides – almost like a screw in a nut.`)),
  mu: N(LT('Коефициент на триене', 'Friction coefficient'), LT(`μ = ${c(D0.mu, 3)} при ${c(D0.vs, 1)} m/s; в покой ${c(wormFriction(0), 2)}. Колкото по-бързо се плъзга, толкова по-дебел е масленият слой и по-малко триенето. Стойностите са приблизителни – типични за шлифован червяк по бронз (по Niemann/Winter), не са по DIN 3996.`, `μ = ${D0.mu.toFixed(3)} at ${D0.vs.toFixed(1)} m/s; at rest ${wormFriction(0).toFixed(2)}. The faster it slides, the thicker the oil film and the lower the friction. The values are estimates – typical of a ground worm on bronze (after Niemann/Winter), not DIN 3996.`)),
  eta: N(LT('К.п.д. – червякът задвижва', 'Efficiency – worm driving'), LT(`η = tan γ / tan(γ + ρ′) = ${c(D0.mesh.eta, 3)} за зъбите; с лагерите, уплътненията и разбъркването на маслото (${c(OTHER_LOSS * 100, 0)} %) – ${c(D0.eta, 3)}.`, `η = tan γ / tan(γ + ρ′) = ${D0.mesh.eta.toFixed(3)} for the teeth; with the bearings, seals and oil churning (${(OTHER_LOSS * 100).toFixed(0)} %) – ${D0.eta.toFixed(3)}.`)),
  back: N(LT('К.п.д. – колелото задвижва', 'Efficiency – wheel driving'), LT(`η′ = tan(γ − ρ′) / tan γ. В покой (μ = ${c(wormFriction(0), 2)}, ρ′ = ${c(D0.atRest.rho * deg, 1)}°) двузаходният червяк дава η′ = ${c(D0.atRest.etaBack, 2)}: товар на изходящия вал го завърта обратно. Еднозаходният (γ = ${c(one.pair.gamma * deg, 1)}°) – η′ < 0: самозадържа се.`, `η′ = tan(γ − ρ′) / tan γ. At rest (μ = ${wormFriction(0).toFixed(2)}, ρ′ = ${(D0.atRest.rho * deg).toFixed(1)}°) the two-start worm gives η′ = ${D0.atRest.etaBack.toFixed(2)}: a load on the output shaft turns it back. The single-start one (γ = ${(one.pair.gamma * deg).toFixed(1)}°) – η′ < 0: it locks itself.`)),
  lock: N(LT('Самозадържане', 'Self-locking'), LT('Двойката се самозадържа, ако γ ≤ ρ′: никакъв момент на колелото не върти червяка. Но вибрациите намаляват триенето в покой – за повдигане на товари самозадържането не замества спирачката.', 'The pair locks itself if γ ≤ ρ′: no torque on the wheel turns the worm. But vibration lowers the friction at rest – for lifting loads self-locking does not replace a brake.')),
  forces: N(LT('Сили по зъбите', 'Tooth forces'), LT(`F_t1 = 2000·T₁/d₁ = ${c(D0.forces.Ft1, 0)} N = F_a2; F_t2 = F_t1 / tan(γ + ρ′) = ${c(D0.forces.Ft2, 0)} N = F_a1; F_r = ${c(D0.forces.Fr, 0)} N. Осовата сила на червяка е четири пъти обиколната – затова коничните лагери.`, `F_t1 = 2000·T₁/d₁ = ${D0.forces.Ft1.toFixed(0)} N = F_a2; F_t2 = F_t1 / tan(γ + ρ′) = ${D0.forces.Ft2.toFixed(0)} N = F_a1; F_r = ${D0.forces.Fr.toFixed(0)} N. The axial force on the worm is four times the tangential one – hence the tapered bearings.`)),
  sigma: N(LT('Контактно напрежение (DIN 3996)', 'Contact stress (DIN 3996)'), LT(`σ_Hm = (4/π)·√(p*ₘ·T₂·Ks·1000·E_red / a³) = ${c(D0.sigmaH, 0)} MPa, с p*ₘ = ${c(PM_STAR, 1)} (приблизително), E_red = ${c(E_RED, 0)} MPa, Ks = ${c(KS, 2)}.`, `σ_Hm = (4/π)·√(p*ₘ·T₂·Ks·1000·E_red / a³) = ${D0.sigmaH.toFixed(0)} MPa, with p*ₘ = ${PM_STAR.toFixed(1)} (an estimate), E_red = ${E_RED.toFixed(0)} MPa, Ks = ${KS.toFixed(2)}.`)),
  allow: N(LT('Допустимо за бронза', 'Allowed for the bronze'), LT(`σ_HG = σ_Hlim·Z_v·Z_s·Z_h = ${SIGMA_HLIM}·${c(D0.Zv, 2)}·${c(D0.Zs, 2)}·${c(D0.Zh, 2)} = ${c(D0.sigmaHG, 0)} MPa; запас S_H = ${c(D0.SH, 2)} (≥ 1). Z_v – от скоростта, Z_s – от размера, Z_h – от живота ${LIFE_H} h.`, `σ_HG = σ_Hlim·Z_v·Z_s·Z_h = ${SIGMA_HLIM}·${D0.Zv.toFixed(2)}·${D0.Zs.toFixed(2)}·${D0.Zh.toFixed(2)} = ${D0.sigmaHG.toFixed(0)} MPa; safety S_H = ${D0.SH.toFixed(2)} (≥ 1). Z_v – the speed, Z_s – the size, Z_h – the life of ${LIFE_H} h.`)),
  defl: N(LT('Огъване на червяка', 'Deflection of the worm'), LT(`δ = F·L³ / (48·E·I) = ${c(D0.deflection * 1000, 0)} µm при ø${PAIR.df1} (дъната); δ_lim = 0,04·√m = ${c(D0.deflectionLimit * 1000, 0)} µm.`, `δ = F·L³ / (48·E·I) = ${(D0.deflection * 1000).toFixed(0)} µm on ø${PAIR.df1} (the root); δ_lim = 0.04·√m = ${(D0.deflectionLimit * 1000).toFixed(0)} µm.`)),
  heat: N(LT('Температура на маслото', 'Oil temperature'), LT(`ϑ = 20 + P_загуби / (k·A): ${c(D0.lossW, 0)} W през ${c(HOUSING_AREA, 2)} m². С вентилатора k = ${K_FAN} W/m²K → ${c(D0.oil, 0)} °C; без него k = ${K_STILL} → ${c(still.oil, 0)} °C над границата ${OIL_MAX} °C. Коефициентите са приблизителни.`, `ϑ = 20 + P_loss / (k·A): ${D0.lossW.toFixed(0)} W through ${HOUSING_AREA.toFixed(2)} m². With the fan k = ${K_FAN} W/m²K → ${D0.oil.toFixed(0)} °C; without it k = ${K_STILL} → ${still.oil.toFixed(0)} °C, over the limit of ${OIL_MAX} °C. The coefficients are estimates.`)),
  chart: N(LT('К.п.д. и ъгъл на подема', 'Efficiency and lead angle'), LT('Плътните линии: червякът задвижва; пунктирните: колелото задвижва. Под ъгъла, където пунктирната стига нула, двойката се самозадържа. Повече заходи – по-голям ъгъл, по-висок к.п.д., но по-малко предавателно число.', 'Solid lines: the worm drives; dashed: the wheel drives. Below the angle where the dashed line reaches zero the pair locks itself. More starts – a larger angle, a higher efficiency, but a smaller ratio.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Лист с изчислението, лист 3 от 3.', 'The design sheet, sheet 3 of 3.')),
};

export function designSvg(): string {
  let s = sheetStart() + moreHatches();
  s += dataTable(20, 24, T('1. ЗАДВИЖВАНЕ', '1. DRIVE'), [
    [T('двигател', 'motor'), `${c(POWER_KW, 1)} kW, ${RPM} min⁻¹`, 'drive'],
    [T('червяк z₁, m, q', 'worm z₁, m, q'), `${PAIR.z1}, ${PAIR.m}, ${PAIR.q}`],
    [T('колело z₂, i', 'wheel z₂, i'), `${PAIR.z2}, ${PAIR.i}`],
    [T('ъгъл на подема γ', 'lead angle γ'), `${c(PAIR.gamma * deg, 2)}°`],
    [T('междуосие a', 'centre distance a'), `${PAIR.a} mm`],
    [T('моменти T₁ / T₂', 'torques T₁ / T₂'), `${c(D0.T1, 1)} / ${c(D0.T2, 0)} N·m`, 'drive'],
    [T('обороти n₂', 'speed n₂'), `${c(D0.n2, 1)} min⁻¹`, 'drive'],
  ], [70, 56]);
  s += dataTable(20, 82, T('2. ТРИЕНЕ И К.П.Д.', '2. FRICTION AND EFFICIENCY'), [
    [T('скорост на плъзгане v_s', 'sliding speed v_s'), `${c(D0.vs, 2)} m/s`, 'vs'],
    [T('триене μ / в покой', 'friction μ / at rest'), `${c(D0.mu, 3)} / ${c(wormFriction(0), 2)}`, 'mu'],
    [T('ъгъл на триене ρ′', 'friction angle ρ′'), `${c(D0.mesh.rho * deg, 2)}°`, 'mu'],
    [T('к.п.д. зъби / общ', 'efficiency mesh / total'), `${c(D0.mesh.eta, 3)} / ${c(D0.eta, 3)}`, 'eta'],
    [T('обратен к.п.д. в покой', 'back efficiency at rest'), `${c(D0.atRest.etaBack, 2)}`, 'back'],
    [T('самозадържане', 'self-locking'), D0.atRest.selfLocking ? T('да', 'yes') : T(`не (z₁ = 1: ${one.atRest.selfLocking ? 'да' : 'не'})`, `no (z₁ = 1: ${one.atRest.selfLocking ? 'yes' : 'no'})`), 'lock'],
    [T('загуби', 'losses'), `${c(D0.lossW, 0)} W`, 'heat'],
  ], [70, 56]);
  s += dataTable(20, 140, T('3. СИЛИ И ПРОВЕРКИ', '3. FORCES AND CHECKS'), [
    [T('F_t1 = F_a2', 'F_t1 = F_a2'), `${c(D0.forces.Ft1, 0)} N`, 'forces'],
    [T('F_t2 = F_a1', 'F_t2 = F_a1'), `${c(D0.forces.Ft2, 0)} N`, 'forces'],
    [T('F_r', 'F_r'), `${c(D0.forces.Fr, 0)} N`, 'forces'],
    [T('σ_Hm / σ_HG', 'σ_Hm / σ_HG'), `${c(D0.sigmaH, 0)} / ${c(D0.sigmaHG, 0)} MPa`, 'sigma'],
    [T('запас S_H', 'safety S_H'), c(D0.SH, 2), 'allow'],
    [T('огъване δ / δ_lim', 'deflection δ / δ_lim'), `${c(D0.deflection * 1000, 0)} / ${c(D0.deflectionLimit * 1000, 0)} µm`, 'defl'],
    [T('масло с / без вентилатор', 'oil with / without fan'), `${c(D0.oil, 0)} / ${c(still.oil, 0)} °C`, 'heat'],
  ], [70, 56]);

  // Efficiency against the lead angle, 0…40°, both ways.
  const box = { l: 200, r: 400, t: 34, b: 200 };
  const gMax = 40;
  const GX = (g: number): number => box.l + ((box.r - box.l) * g) / gMax;
  const EY = (e: number): number => box.b - (box.b - box.t) * e;
  let ch = polyline([[box.l, box.t], [box.l, box.b], [box.r, box.b]], 'thick');
  for (let g = 0; g <= gMax; g += 5) ch += line(GX(g), box.b, GX(g), box.b + 1.5, 'thin') + text(GX(g), box.b + 5.5, `${g}°`, { size: 2.8 });
  for (let e = 0; e <= 1.0001; e += 0.2) ch += line(box.l - 1.5, EY(e), box.l, EY(e), 'thin') + line(box.l, EY(e), box.r, EY(e), 'thin') + text(box.l - 3, EY(e) + 1, comma(e, 1), { size: 2.8, anchor: 'end' });
  ch += text((box.l + box.r) / 2, box.b + 11, T('ъгъл на подема γ', 'lead angle γ'), { size: 3.2 });
  ch += text(box.l - 12, box.t - 4, 'η, η′', { size: 3.2, anchor: 'start' });
  const mus = [0.02, D0.mu, 0.06, wormFriction(0)];
  const labels = ['0,02', T(`${comma(D0.mu, 3)} (${comma(D0.vs, 1)} m/s)`, `${D0.mu.toFixed(3)} (${D0.vs.toFixed(1)} m/s)`), '0,06', T(`${comma(wormFriction(0), 2)} (покой)`, `${wormFriction(0).toFixed(2)} (at rest)`)];
  mus.forEach((mu, i) => {
    const fwd: [number, number][] = [];
    const back: [number, number][] = [];
    for (let g = 0.5; g <= gMax; g += 0.5) {
      const r = wormEfficiency(g / deg, mu);
      fwd.push([GX(g), EY(r.eta)]);
      if (r.etaBack >= 0) back.push([GX(g), EY(r.etaBack)]);
    }
    ch += polyline(fwd, 'thick') + polyline(back, 'hidden-line');
    const last = fwd[fwd.length - 1];
    ch += text(last[0] - 1, last[1] + (i === 1 ? 4.2 : -1.5), `μ ${labels[i]}`, { size: 2.6, anchor: 'end' });
  });
  // The starts of a q = 10 worm and the working point.
  for (const z1 of [1, 2, 3, 4]) {
    const g = Math.atan(z1 / PAIR.q) * deg;
    ch += line(GX(g), box.b, GX(g), box.t + 8, 'center') + text(GX(g), box.t + 5, `z₁ = ${z1}`, { size: 2.6 });
  }
  ch += circle(GX(PAIR.gamma * deg), EY(D0.mesh.eta), 1.6, 'thick');
  ch += text(GX(PAIR.gamma * deg) + 3, EY(D0.mesh.eta) + 6, T(`η = ${comma(D0.mesh.eta, 2)}`, `η = ${D0.mesh.eta.toFixed(2)}`), { size: 3, anchor: 'start' });
  s += note('chart', ch, { x: box.l, y: box.t, w: box.r - box.l, h: box.b - box.t });
  s += text(box.l, box.b + 20, T('Плътно – червякът задвижва; пунктир – колелото задвижва (до самозадържане).', 'Solid – the worm drives; dashed – the wheel drives (down to self-locking).'), { size: 3, anchor: 'start' });
  s += text(box.l, box.b + 27, T('Триенето – приблизително, типично за шлифован червяк по бронз; DIN 3996 го уточнява за маслото и грапавостта.', 'The friction is an estimate typical of a ground worm on bronze; DIN 3996 refines it for the oil and the roughness.'), { size: 2.8, anchor: 'start' });
  s += titleBlock(410, 287, {
    name: T('Червячен редуктор – изчисление', 'Worm gearbox – design'),
    material: '—',
    scale: '—',
    number: 'MD-WG-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
