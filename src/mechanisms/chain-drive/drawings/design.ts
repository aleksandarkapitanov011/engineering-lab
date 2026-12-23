/**
 * The design sheet of the roller chain drive: the method step by step – power and speed at the small sprocket,
 * design power, the chain from its rating curve, sprockets, links and centre distance, sag – then the forces: the
 * pull, the centrifugal part, the load on the shafts, the static safety and the joint pressure, the polygon effect and
 * the wear limit, with the rating curves of the A series and the working point. Every number comes from params.ts.
 */
import type { DrawingNote } from '../../../core/types';
import { circle, line, note, path, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { comma, dataTable, LT, moreHatches, N, notesBlock, T } from '../../common/drafting';
import { chainRating } from '../../../core/engineering';
import { BETA1_DEG, CHAIN, D0, GEAR_ETA, GEAR_I, JOINT_AREA, KS, LINKS, POWER_KW, RPM, SAG, Z1, Z2 } from '../params';

const c = (v: number, d = 1): string => T(comma(v, d), v.toFixed(d));

export const designNotes: Record<string, DrawingNote> = {
  input: N(LT('На малкото колело', 'At the small sprocket'), LT(`n₁ = ${RPM} / ${GEAR_I} = ${comma(D0.n1, 1)} min⁻¹, P₁ = ${comma(POWER_KW, 1)} · ${comma(GEAR_ETA, 2)} = ${comma(D0.P1, 1)} kW, T₁ = ${comma(D0.T1, 0)} N·m.`, `n₁ = ${RPM} / ${GEAR_I} = ${D0.n1.toFixed(1)} min⁻¹, P₁ = ${POWER_KW.toFixed(1)} · ${GEAR_ETA.toFixed(2)} = ${D0.P1.toFixed(1)} kW, T₁ = ${D0.T1.toFixed(0)} N·m.`)),
  pd: N(LT('Изчислителна мощност', 'Design power'), LT(`P·Ks = ${comma(D0.P1, 1)} · ${comma(KS, 1)} = ${comma(D0.Pd, 1)} kW. Ks = 1,0: равномерно натоварен конвейер, електродвигател, до 10 часа на ден. С удари (трошачка) Ks стига 1,5–1,8.`, `P·Ks = ${D0.P1.toFixed(1)} · ${KS.toFixed(1)} = ${D0.Pd.toFixed(1)} kW. Ks = 1.0: an evenly loaded conveyor, an electric motor, up to 10 hours a day. With shocks (a crusher) Ks reaches 1.5–1.8.`)),
  teeth: N(LT('Брой зъби', 'Number of teeth'), LT(`z₁ = ${Z1}: най-малко 17–19 при средни обороти, нечетен. z₂ = z₁·i = ${Z2} – под 120, иначе удължената верига бързо се качва по зъбите.`, `z₁ = ${Z1}: at least 17–19 at moderate speed, odd. z₂ = z₁·i = ${Z2} – below 120, or a lengthened chain soon rides up the teeth.`)),
  rating: N(LT('Избор на стъпката', 'Choosing the pitch'), LT(`От кривата: ${CHAIN.name} носи ${comma(D0.rating.rated, 2)} kW при ${comma(D0.n1, 0)} min⁻¹ на ${Z1} зъба (пластините управляват; ролките – ${comma(D0.rating.rollerBush, 0)} kW). Запас ${comma(D0.ratingSafety, 2)}. По-малката 12A носи ${comma(chainRating(19.05, Z1, D0.n1).rated, 1)} kW – не стига.`, `From the curve: ${CHAIN.name} carries ${D0.rating.rated.toFixed(2)} kW at ${D0.n1.toFixed(0)} min⁻¹ on ${Z1} teeth (the plates govern; the rollers allow ${D0.rating.rollerBush.toFixed(0)} kW). A reserve of ${D0.ratingSafety.toFixed(2)}. The smaller 12A carries ${chainRating(19.05, Z1, D0.n1).rated.toFixed(1)} kW – not enough.`)),
  v: N(LT('Скорост на веригата', 'Chain speed'), LT(`v = z₁·p·n₁ / 60 000 = ${comma(D0.v, 2)} m/s. Под 2 m/s – бавна верига, смазва се ръчно или капково.`, `v = z₁·p·n₁ / 60,000 = ${D0.v.toFixed(2)} m/s. Below 2 m/s – a slow chain, lubricated by hand or by drip.`)),
  links: N(LT('Звена и междуосие', 'Links and centre distance'), LT(`Желаното a₀ = 750 mm (≈ 30p) дава X = 87,9 → ${LINKS} звена; те връщат a = ${comma(D0.aTaut, 1)} mm. Звената са четен брой – без прехвърлено звено.`, `The wanted a₀ = 750 mm (≈ 30p) gives X = 87.9 → ${LINKS} links; they give back a = ${D0.aTaut.toFixed(1)} mm. The links are even in number – no offset link.`)),
  sag: N(LT('Провисване', 'Sag'), LT(`2 % от клона: ${comma(SAG, 0)} mm; за това мотор-редукторът стои с ${comma(D0.aTaut - D0.a, 1)} mm по-близо от опънатото междуосие.`, `2 % of the span: ${SAG.toFixed(0)} mm; for it the gearmotor stands ${(D0.aTaut - D0.a).toFixed(1)} mm closer than the taut centre distance.`)),
  f: N(LT('Сила в опънатия клон', 'Pull of the tight side'), LT(`F = 1000·P/v = ${comma(D0.forces.F, 0)} N; центробежната F_c = q·v² = ${comma(D0.forces.Fc, 1)} N е нищожна при тази скорост.`, `F = 1000·P/v = ${D0.forces.F.toFixed(0)} N; the centrifugal F_c = q·v² = ${D0.forces.Fc.toFixed(1)} N is negligible at this speed.`)),
  shaft: N(LT('Сила върху валовете', 'Load on the shafts'), LT(`≈ 1,15·F = ${comma(D0.forces.shaft, 0)} N – опънатият клон и теглото на отпуснатия. Ремък за същия момент би дърпал вала 2–3 пъти повече.`, `≈ 1.15·F = ${D0.forces.shaft.toFixed(0)} N – the tight side and the weight of the slack one. A belt for the same torque would pull the shaft 2–3 times harder.`)),
  safety: N(LT('Статичен запас', 'Static safety'), LT(`F_u / F₁ = ${comma(CHAIN.Fu, 0)} / ${comma(D0.forces.F1, 0)} = ${comma(D0.staticSafety, 1)}; при пускане (${comma(2.3, 1)}·T) – ${comma(D0.startSafety, 1)}. Изискват се поне 7–8.`, `F_u / F₁ = ${CHAIN.Fu.toFixed(0)} / ${D0.forces.F1.toFixed(0)} = ${D0.staticSafety.toFixed(1)}; at start-up (2.3·T) – ${D0.startSafety.toFixed(1)}. At least 7–8 is required.`)),
  joint: N(LT('Натиск в шарнира', 'Pressure in the joint'), LT(`p = F / (d₂·b₂) = ${comma(D0.forces.F, 0)} / ${comma(JOINT_AREA, 1)} = ${comma(D0.jointP, 1)} MPa. За бавни вериги се допуска около 30–35 MPa – тук износването ще е бавно.`, `p = F / (d₂·b₂) = ${D0.forces.F.toFixed(0)} / ${JOINT_AREA.toFixed(1)} = ${D0.jointP.toFixed(1)} MPa. For slow chains about 30–35 MPa is allowed – here the wear will be slow.`)),
  polygon: N(LT('Полигонен ефект', 'Polygon effect'), LT(`Δv/v = 1 − cos(180°/${Z1}) = ${comma(100 * D0.polygon, 2)} %, хордата се вдига с ${comma(D0.rise, 2)} mm. При 9 зъба би било 6 %.`, `Δv/v = 1 − cos(180°/${Z1}) = ${(100 * D0.polygon).toFixed(2)} %, the chord rises by ${D0.rise.toFixed(2)} mm. With 9 teeth it would be 6 %.`)),
  wear: N(LT('Граница на износване', 'Wear limit'), LT(`min(3 %, 200/z₂ %) = 3 %: ${LINKS} звена × ${CHAIN.p} = ${comma(D0.length, 1)} mm растат най-много с ${comma(D0.wearLimit, 0)} mm.`, `min(3 %, 200/z₂ %) = 3 %: ${LINKS} links × ${CHAIN.p} = ${D0.length.toFixed(1)} mm may grow by ${D0.wearLimit.toFixed(0)} mm at most.`)),
  curve: N(LT('Криви на мощността', 'Rating curves'), LT('По уравненията на American Chain Association – основата на ISO 10823. Лявата част: умора на пластините; дясната (стръмно надолу): удари по ролките и втулките. Важат при правилно смазване и 15 000 часа живот.', 'By the American Chain Association equations – the basis of ISO 10823. The left part: fatigue of the plates; the right part (falling steeply): impacts on rollers and bushes. They hold with proper lubrication and a 15,000-hour life.')),
  source: N(LT('Откъде са данните', 'Where the data come from'), LT('Размерите и якостта на веригата – ISO 606 за 16A-1. Мощността – уравненията на ACA (Shigley, гл. 17). Каталозите на производителите дават свои криви – за истински избор се ползва каталогът на доставчика.', 'The chain dimensions and strength – ISO 606 for 16A-1. The rating – the ACA equations (Shigley, ch. 17). Makers’ catalogues give their own curves – for a real choice the supplier’s catalogue is used.')),
  title: N(LT('Основен надпис', 'Title block'), LT('Лист с изчислението на предавката, лист 3 от 3.', 'The design sheet of the drive, sheet 3 of 3.')),
};

export function designSvg(): string {
  let s = sheetStart() + moreHatches();
  s += dataTable(20, 24, T('1. ИЗБОР', '1. SELECTION'), [
    [T('двигател, редуктор', 'motor, gear unit'), `${c(POWER_KW)} kW, ${RPM} min⁻¹, i = ${GEAR_I}`],
    [T('малко колело n₁, P₁', 'small sprocket n₁, P₁'), `${c(D0.n1, 1)} min⁻¹, ${c(D0.P1, 1)} kW`, 'input'],
    [T('изчислителна мощност P·Ks', 'design power P·Ks'), `${c(D0.Pd, 1)} kW`, 'pd'],
    [T('зъби z₁ / z₂', 'teeth z₁ / z₂'), `${Z1} / ${Z2}, i = ${c(D0.i, 0)}`, 'teeth'],
    [T('верига', 'chain'), `ISO 606 ${CHAIN.name}, p = ${c(CHAIN.p, 1)}`, 'rating'],
    [T('мощност на веригата', 'rated power'), `${c(D0.rating.rated, 2)} kW (${c(D0.ratingSafety, 2)})`, 'rating'],
    [T('скорост v', 'speed v'), `${c(D0.v, 2)} m/s`, 'v'],
    [T('делителни d₁ / d₂', 'pitch d₁ / d₂'), `ø${c(D0.d1, 2)} / ø${c(D0.d2, 2)}`],
    [T('звена, междуосие', 'links, centre distance'), `${LINKS}, ${c(D0.aTaut, 1)} mm`, 'links'],
    [T('обхват β₁', 'arc β₁'), `${c(BETA1_DEG, 1)}°`],
    [T('провисване f', 'sag f'), `${c(SAG, 0)} mm (2 %)`, 'sag'],
  ], [74, 58]);
  s += dataTable(20, 112, T('2. СИЛИ И ПРОВЕРКИ', '2. FORCES AND CHECKS'), [
    [T('сила F', 'pull F'), `${c(D0.forces.F, 0)} N`, 'f'],
    [T('центробежна F_c', 'centrifugal F_c'), `${c(D0.forces.Fc, 1)} N`, 'f'],
    [T('върху валовете', 'on the shafts'), `${c(D0.forces.shaft, 0)} N`, 'shaft'],
    [T('статичен запас', 'static safety'), `${c(D0.staticSafety, 1)} (${c(D0.startSafety, 1)})`, 'safety'],
    [T('натиск в шарнира', 'joint pressure'), `${c(D0.jointP, 1)} MPa`, 'joint'],
    [T('полигонен ефект', 'polygon effect'), `${c(100 * D0.polygon, 2)} %`, 'polygon'],
    [T('износване до', 'wear up to'), `+${c(D0.wearLimit, 0)} mm (3 %)`, 'wear'],
  ], [74, 58]);

  // Rating curves of the A series on 19 teeth, log–log, with the working point.
  const box = { l: 200, r: 400, t: 34, b: 190 };
  const nMin = 10;
  const nMax = 3000;
  const pMin = 0.5;
  const pMax = 200;
  const X = (n: number): number => box.l + (Math.log10(n / nMin) / Math.log10(nMax / nMin)) * (box.r - box.l);
  const Y = (p: number): number => box.b - (Math.log10(p / pMin) / Math.log10(pMax / pMin)) * (box.b - box.t);
  let ch = text(box.l, box.t - 8, T(`МОЩНОСТ НА ВЕРИГИТЕ, z₁ = ${Z1}`, `RATED POWER OF THE CHAINS, z₁ = ${Z1}`), { size: 3.4, anchor: 'start', cls: 'label' });
  for (const n of [10, 30, 100, 300, 1000, 3000]) ch += line(X(n), box.t, X(n), box.b, 'thin') + text(X(n), box.b + 5, String(n), { size: 2.8 });
  for (const p of [1, 3, 10, 30, 100]) ch += line(box.l, Y(p), box.r, Y(p), 'thin') + text(box.l - 2, Y(p) + 1, String(p), { size: 2.8, anchor: 'end' });
  ch += polyline([[box.l, box.t], [box.r, box.t], [box.r, box.b], [box.l, box.b]], 'thick', true);
  ch += text(box.r, box.b + 11, 'n₁, min⁻¹', { size: 3, anchor: 'end' }) + text(box.l - 2, box.t - 2, 'kW', { size: 3, anchor: 'end' });
  for (const [name, p] of [['10A', 15.875], ['12A', 19.05], [CHAIN.name, CHAIN.p], ['20A', 31.75]] as [string, number][]) {
    // Only the part inside the chart; the label just left of the peak, where the two limits meet.
    const pts: [number, number][] = [];
    let peak = nMin;
    for (let i = 0; i <= 80; i++) {
      const n = nMin * (nMax / nMin) ** (i / 80);
      const P = chainRating(p, Z1, n).rated;
      if (P > chainRating(p, Z1, peak).rated) peak = n;
      if (P >= pMin && P <= pMax) pts.push([X(n), Y(P)]);
    }
    ch += polyline(pts, name === CHAIN.name ? 'thick' : 'thin');
    ch += text(X(peak) - 3, Y(chainRating(p, Z1, peak).rated) - 0.5, name, { size: 2.8, anchor: 'end' });
  }
  s += note('curve', ch, { x: box.l, y: box.t, w: box.r - box.l, h: box.b - box.t });
  const wp = circle(X(D0.n1), Y(D0.Pd), 1.6, 'thick') + line(X(D0.n1), Y(D0.Pd), X(D0.n1), Y(D0.rating.rated), 'center');
  s += note('rating', wp + text(X(D0.n1) + 3, Y(D0.Pd) + 5, T(`P·Ks = ${comma(D0.Pd, 1)} kW`, `P·Ks = ${D0.Pd.toFixed(1)} kW`), { size: 3, anchor: 'start' }) + text(X(D0.n1) - 3, Y(D0.rating.rated) - 2.5, `${c(D0.rating.rated, 2)} kW`, { size: 3, anchor: 'end' }), { x: X(D0.n1) - 20, y: Y(D0.rating.rated) - 6, w: 50, h: Y(D0.Pd) - Y(D0.rating.rated) + 14 });
  // The polygon effect as a little sketch: a pulse per tooth.
  const px = 200;
  const py = 214;
  let pg = text(px, py - 6, T('ПУЛСАЦИЯ НА СКОРОСТТА', 'PULSE OF THE SPEED'), { size: 3.2, anchor: 'start', cls: 'label' });
  const pw = 90;
  const amp = 250;
  const curve = (z: number): string => {
    let d = '';
    for (let i = 0; i <= 90; i++) {
      const u = i / 90;
      const phi = (((u * 3) % 1) * 2 * Math.PI) / z - Math.PI / z;
      d += `${i ? 'L' : 'M'}${(px + u * pw).toFixed(2)} ${(py + amp * (1 - Math.cos(phi))).toFixed(2)}`;
    }
    return d;
  };
  pg += line(px, py, px + pw, py, 'center') + path(curve(Z1), 'thick') + path(curve(9), 'thin');
  pg += text(px + pw + 3, py + amp * (1 - Math.cos(Math.PI / Z1)) + 1, `z = ${Z1}: ${c(100 * D0.polygon, 2)} %`, { size: 2.8, anchor: 'start' });
  pg += text(px + pw + 3, py + amp * (1 - Math.cos(Math.PI / 9)), `z = 9: ${c(100 * (1 - Math.cos(Math.PI / 9)), 1)} %`, { size: 2.8, anchor: 'start' });
  s += note('polygon', pg, { x: px, y: py - 10, w: pw + 30, h: 24 });

  s += notesBlock(20, 176, T('БЕЛЕЖКИ', 'NOTES'), [
    { t: T('1. Веригата – по ISO 606, мощността – по уравненията на ACA (основа на ISO 10823).', '1. The chain – to ISO 606, the rating – by the ACA equations (the basis of ISO 10823).'), key: 'source' },
    { t: T('2. Сили в N, мощности в kW.', '2. Forces in N, powers in kW.') },
  ], 165);
  s += titleBlock(410, 287, {
    name: T('Верижна предавка – изчисление', 'Roller chain drive – design'),
    material: '—',
    scale: '—',
    number: 'MD-CD-003',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '3/3',
    mass: '—',
  });
  return s + sheetEnd();
}
