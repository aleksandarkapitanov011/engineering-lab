/**
 * Fatigue and wear in the roller chain drive – the chain and the drum shaft side by side. A link is pulled to F₁
 * every time it runs along the tight side and let go to F₂ on the slack one, so its plates tire round their holes:
 * the rating of the chain is the power at which they last 15 000 h, and the life grows steeply below it (here as the
 * 6th power of the peak plate stress, the order of a notched steel part; an estimate of the trend). Long before the
 * plates crack, most chains wear out: every time a joint enters or leaves a sprocket the pin turns in its bush under
 * the pull, and the chain grows longer until it reaches the 3 % limit. That wear life follows the joint pressure and
 * above all the lubrication: an oiled chain lasts, a dry or dusty one wears out in weeks. The drum shaft turns
 * through the standing pull of the chain, so at the front bearing every fibre goes from tension to compression once
 * a turn (rotating bending, DIN 743).
 */
import { axialSectionModulus, goodmanAmplitude, partEnduranceLimit, polarSectionModulus, sizeFactor, surfaceFactor, wohlerLife } from '../../core/engineering';
import type { LabWarning, LText, StressPlot, StudyDef, StudyMark } from '../../core/types';
import { lt } from '../../i18n';
import { FAILURE_COLORS, NEAR_COLOR, SAFE_COLOR, cyclesText, wohlerPlot } from '../common/study';
import { L10H_REQUIRED, chainState, jointAllowed } from './loads';
import { PLATES, chainAllow, plateStress, stressModel } from './stress';
import { BORE, CHAIN, CHAIN_Z, DRUM, LINKS, PILLOW_Z, SAG_RATIO, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** The rating of a chain: its link plates last this long at the rated power, h. */
export const RATED_HOURS = 15000;
/** Exponent of the plate life on the peak plate stress (a notched steel part; estimated). */
export const PLATE_K = 6;
/** Wear life to 3 % elongation at the allowed joint pressure with the right lubrication, h. */
export const WEAR_HOURS = 15000;
/** The lubrication and the share of the wear life it gives. */
export const LUBES = [
  { id: 1, factor: 1, name: L('Капково, редовно', 'Drip, regularly') },
  { id: 2, factor: 0.3, name: L('С четка от време на време', 'By brush now and then') },
  { id: 3, factor: 0.06, name: L('Сухо и прашно', 'Dry and dusty') },
];
/** The life a chain is expected to last on a conveyor, h (about two and a half years in two shifts). */
export const CHAIN_REQUIRED = 10000;
/** The drum shaft: C45+N – tensile strength, rotating bending endurance limit of a polished specimen, MPa. */
export const DRUM_STEEL = { Rm: 600, sigmaBW: 280 };
/** The edge of the inner ring of the insert bearing (held by set screws, fretting): estimated notch factor. */
export const BETA_SEAT = 2.0;
/** The turned surface of the drum shaft, Rz. */
export const RZ_DRUM = 10;
/** Knee and slope of the Wöhler curve of a notched steel part (FKM), the required safety. */
export const SHAFT_ND = 1e6;
export const SHAFT_K = 5;
export const S_REQUIRED = 1.5;

/** The chain and the drum shaft at the power P (kW), the lubrication and the sag (share of the span). */
export function fatigueOf(d: Drive, power: number, lube: number, sag = SAG_RATIO) {
  const s = chainState(d, power, sag);
  const lub = LUBES.find((x) => x.id === lube) ?? LUBES[0];
  /** Times a link runs round the loop in an hour: once along the tight side each time. */
  const rounds = (3600 * s.v * 1000) / (LINKS * CHAIN.p);
  // The plates: the peak stress at the hole against the stress at which they last the rated hours.
  const sigma = Math.max(plateStress(s.F1, PLATES.inner), plateStress(s.F1, PLATES.outer));
  const sigmaR = chainAllow(d);
  const plateHours = power > 0 ? RATED_HOURS * (sigmaR / sigma) ** PLATE_K : Infinity;
  // The wear: the joints turn under the pull of the tight side as they enter the small sprocket and leave the large.
  const pa = jointAllowed(s.v);
  const wearHours = WEAR_HOURS * (pa / Math.max(s.jointP, 1e-6)) * lub.factor;
  const hours = Math.min(plateHours, wearHours);
  // The drum shaft at the front bearing: the moment of the chain, the steady torque.
  const m = stressModel(d, power, sag);
  const M = m.drumShaft.momentAt(PILLOW_Z[0] + 1e-6);
  const sigmaA = Math.hypot(M[0], M[1]) / axialSectionModulus(BORE.drum);
  const tauM = (s.T2 * 1000) / polarSectionModulus(BORE.drum);
  const K2 = sizeFactor(BORE.drum);
  const KF = surfaceFactor(RZ_DRUM, DRUM_STEEL.Rm);
  const sigmaD = goodmanAmplitude(partEnduranceLimit(DRUM_STEEL.sigmaBW, BETA_SEAT, K2, KF), Math.sqrt(3) * tauM, DRUM_STEEL.Rm);
  const N = wohlerLife(sigmaA, sigmaD, SHAFT_ND, SHAFT_K);
  return {
    s,
    lub,
    chain: { rounds, sigma, sigmaR, plateHours, pa, wearHours, hours, wears: wearHours <= plateHours, cycles: rounds * hours },
    shaft: { sigmaA, tauM, K2, KF, sigmaD, N, S: sigmaA > 1e-6 ? sigmaD / sigmaA : Infinity },
  };
}

type Fatigue = ReturnType<typeof fatigueOf>;

/** Plate life, wear life and the bearing life against the power, log hours; the working point on them. */
function powerPlot(d: Drive, f: Fatigue, lube: number, sag: number): StressPlot {
  return {
    label: L('Живот на веригата и на лагерите според мощността', 'Life of the chain and of the bearings against the power'),
    draw(ctx, w, h) {
      const pad = { l: 50, r: 14, t: 26, b: 34 };
      const p0 = 1;
      const p1 = 15;
      const h0 = 100;
      const h1 = 1e7;
      const X = (p: number): number => pad.l + ((p - p0) / (p1 - p0)) * (w - pad.l - pad.r);
      const Y = (H: number): number => h - pad.b - ((Math.log10(Math.min(h1, Math.max(h0, H))) - 2) / 5) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(154,166,178,0.25)';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (let e = 2; e <= 7; e++) {
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(10 ** e));
        ctx.lineTo(w - pad.r, Y(10 ** e));
        ctx.stroke();
        ctx.fillText(`10${'⁰¹²³⁴⁵⁶⁷'[e]}`, pad.l - 4, Y(10 ** e) + 4);
      }
      ctx.textAlign = 'center';
      for (let p = 2; p <= 14; p += 2) {
        ctx.beginPath();
        ctx.moveTo(X(p), pad.t);
        ctx.lineTo(X(p), h - pad.b);
        ctx.stroke();
        ctx.fillText(nb(p, 0), X(p), h - pad.b + 14);
      }
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('живот, h', 'life, h')), pad.l + 4, pad.t - 10);
      ctx.textAlign = 'right';
      ctx.fillText('P, kW', w - pad.r, h - pad.b + 28);
      const req = (H: number, text: string): void => {
        ctx.strokeStyle = 'rgba(154,166,178,0.6)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.l, Y(H));
        ctx.lineTo(w - pad.r, Y(H));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'right';
        ctx.fillText(text, w - pad.r - 2, Y(H) - 4);
      };
      req(CHAIN_REQUIRED, lt(L(`верига ${nb(CHAIN_REQUIRED / 1000, 0)}k h`, `chain ${(CHAIN_REQUIRED / 1000).toFixed(0)}k h`)));
      req(L10H_REQUIRED, lt(L(`лагери ${nb(L10H_REQUIRED / 1000, 0)}k h`, `bearings ${(L10H_REQUIRED / 1000).toFixed(0)}k h`)));
      const curve = (life: (p: number) => number, color: string, text: string, at: number): void => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 150; i++) {
          const p = p0 + ((p1 - p0) * i) / 150;
          const y = Y(life(p));
          if (i) ctx.lineTo(X(p), y);
          else ctx.moveTo(X(p), y);
        }
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.fillText(text, X(at) + 4, Y(life(at)) - 6);
      };
      curve((p) => fatigueOf(d, p, lube, sag).chain.plateHours, '#ff9a3c', lt(L('пластини', 'plates')), 11);
      curve((p) => fatigueOf(d, p, lube, sag).chain.wearHours, '#d66bff', lt(L('износване', 'wear')), 2);
      curve((p) => {
        const s = chainState(d, p, sag);
        return Math.min(s.lifeFront, s.lifeRear);
      }, '#3c9dff', lt(L('лагери', 'bearings')), 6);
      // The working point: the shorter of the two lives of the chain.
      const P = f.s.power;
      const H = f.chain.hours;
      const color = H < CHAIN_REQUIRED ? FAILURE_COLORS.fracture : H < 1.5 * CHAIN_REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(X(P), Y(H), 5, 0, Math.PI * 2);
      ctx.fill();
      const right = X(P) > w * 0.7;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(`${nb(H, 0)} h`, X(P) + (right ? -8 : 8), Y(H) + 16);
    },
  };
}

export function createFatigue(d: Drive): StudyDef {
  return {
    title: L('Умора и износване на веригата и вала', 'Fatigue and wear of the chain and the shaft'),
    intro: L(
      'Веригата има два живота. Пластините ѝ се уморяват: всяко звено се опъва до F₁ по опънатия клон и се отпуска до F₂ по отпуснатия, и около отворите се появяват пукнатини. Мощността на веригата е тази, при която пластините издържат 15 000 h, а под нея животът расте стръмно. Шарнирите ѝ се износват: всеки път, когато звено влезе в колело или излезе от него, щифтът се завърта във втулката под товар и веригата се удължава, докато стигне 3 %. Този живот зависи от натиска и най-вече от смазването. Валът на барабана се върти през неподвижната сила на веригата и при предния лагер се огъва с въртене.',
      'A chain has two lives. Its plates tire: every link is pulled to F₁ along the tight side and let go to F₂ along the slack one, and cracks start round the holes. The rating of the chain is the power at which the plates last 15,000 h, and below it the life grows steeply. Its joints wear: each time a link enters or leaves a sprocket the pin turns in its bush under load and the chain grows longer until it reaches 3 %. That life follows the pressure and above all the lubrication. The drum shaft turns through the standing pull of the chain and at the front bearing it is bent as it rotates.',
    ),
    view: { target: [DRUM.x / 2, DRUM.y / 2, CHAIN_Z - 120], dir: [0.35, 0.35, 1], radius: 520 },
    plotsTitle: L('Животът според мощността и кривата на Вьолер на вала', 'The life against the power and the Wöhler curve of the shaft'),
    note: L(
      `Животът на пластините е от пиковото напрежение при отвора, на ${PLATE_K}-та степен, нагласен към 15 000 h при мощността на веригата – оценка за тенденцията. Животът до 3 % износване е ${nb(WEAR_HOURS / 1000, 0)} 000 h при допустимия натиск и капково смазване, обратно на натиска и по дела от смазването (с четка ×${nb(LUBES[1].factor, 1)}, сухо и прашно ×${nb(LUBES[2].factor, 2)}). Затова на практика веригите почти винаги излизат от строя от износване, а не от умора. Валът на барабана е C45+N, струган: ръбът на вътрешния пръстен на лагера (βk ≈ ${nb(BETA_SEAT, 1)}), ø${BORE.drum} и повърхността свалят σbW = ${DRUM_STEEL.sigmaBW} MPa по DIN 743.`,
      `The plate life is from the peak stress at the hole, to the ${PLATE_K}th power, set to 15,000 h at the rating of the chain – an estimate of the trend. The life to 3 % wear is ${(WEAR_HOURS / 1000).toFixed(0)},000 h at the allowed pressure with drip lubrication, inversely with the pressure and by the share the lubrication gives (by brush ×${LUBES[1].factor.toFixed(1)}, dry and dusty ×${LUBES[2].factor.toFixed(2)}). That is why chains in practice almost always fail by wear, not by fatigue. The drum shaft is C45+N, turned: the edge of the inner ring of the bearing (βk ≈ ${BETA_SEAT.toFixed(1)}), ø${BORE.drum} and the surface lower σbW = ${DRUM_STEEL.sigmaBW} MPa after DIN 743.`,
    ),
    params: [
      { id: 'power', label: L('Предавана мощност P', 'Power carried P'), kind: 'range', min: 0.5, max: 15, step: 0.5, default: d.cfg.power, format: (v) => `${nb(v, 1)} kW` },
      { id: 'lube', label: L('Смазване', 'Lubrication'), kind: 'choice', options: LUBES.map((x) => x.id), default: 1, format: (v) => lt(LUBES.find((x) => x.id === v)?.name ?? LUBES[0].name) },
      { id: 'sag', label: L('Провисване на долния клон', 'Sag of the lower side'), kind: 'range', min: 0.2, max: 6, step: 0.1, default: 100 * SAG_RATIO, format: (v) => `${nb(v, 1)} %` },
    ],
    presets: [
      { label: L('Моделът', 'The model'), values: { power: d.cfg.power, lube: 1, sag: 2 } },
      { label: L('Смазвана от време на време', 'Oiled now and then'), values: { power: d.cfg.power, lube: 2, sag: 2 } },
      { label: L('Суха и прашна', 'Dry and dusty'), values: { power: d.cfg.power, lube: 3, sag: 2 } },
      { label: L('Опъната като струна', 'Pulled tight as a string'), values: { power: d.cfg.power, lube: 1, sag: 0.2 } },
      { label: L('Претоварена 11 kW', 'Overloaded 11 kW'), values: { power: 11, lube: 1, sag: 2 } },
    ],
    evaluate(v) {
      const power = v.power ?? d.cfg.power;
      const lube = v.lube ?? 1;
      const sag = Math.max(0.002, (v.sag ?? 100 * SAG_RATIO) / 100);
      const f = fatigueOf(d, power, lube, sag);
      const { s, chain, shaft } = f;
      const worst = Math.min(s.lifeFront, s.lifeRear);
      const warnings: LabWarning[] = [];
      if (chain.hours < CHAIN_REQUIRED)
        warnings.push({
          level: 'error',
          text: chain.wears
            ? L(
                `Веригата ще се износи до 3 % за около ${nb(chain.wearHours, 0)} h – под ${nb(CHAIN_REQUIRED, 0)} h. ${f.lub.id === 3 ? 'Суха, с прах в шарнирите, веригата се смила отвътре: прахът и маслото правят паста, която изяжда щифтовете и втулките. Нужен е затворен предпазител и редовно капково смазване.' : f.lub.id === 2 ? 'Маслото от четката не стига до щифтовете: смазва се отвън, по долния клон, с капки в процепите между пластините, и то редовно.' : 'Натискът в шарнирите е голям.'}`,
                `The chain will wear to 3 % in about ${chain.wearHours.toFixed(0)} h – under ${CHAIN_REQUIRED.toFixed(0)} h. ${f.lub.id === 3 ? 'Dry, with dust in the joints, the chain grinds itself from inside: the dust and the oil make a paste that eats the pins and the bushes. A closed guard and regular drip lubrication are needed.' : f.lub.id === 2 ? 'Oil from a brush does not reach the pins: the chain is oiled on the lower side, by drops into the gaps between the plates, and regularly.' : 'The pressure in the joints is high.'}`,
              )
            : L(
                `Пластините ще се уморят за около ${nb(chain.plateHours, 0)} h – под ${nb(CHAIN_REQUIRED, 0)} h: пукнатините тръгват от отворите и веригата се къса без предупреждение. Предавката е претоварена – нужна е по-голяма стъпка или двуредова верига.`,
                `The plates will tire in about ${chain.plateHours.toFixed(0)} h – under ${CHAIN_REQUIRED.toFixed(0)} h: the cracks start at the holes and the chain breaks without warning. The drive is overloaded – a larger pitch or a duplex chain is needed.`,
              ),
        });
      else if (chain.hours < 1.5 * CHAIN_REQUIRED)
        warnings.push({
          level: 'warn',
          text: L(`Веригата ще издържи около ${nb(chain.hours, 0)} h – малък резерв.`, `The chain will last about ${chain.hours.toFixed(0)} h – a small margin.`),
        });
      if (worst < L10H_REQUIRED)
        warnings.push({
          level: worst < L10H_REQUIRED / 2 ? 'error' : 'warn',
          text: L(
            `Лагер 211 на барабана ще издържи L10h ≈ ${nb(worst, 0)} h – под ${nb(L10H_REQUIRED, 0)} h.`,
            `A drum bearing 211 will last L10h ≈ ${worst.toFixed(0)} h – under ${L10H_REQUIRED.toFixed(0)} h.`,
          ),
        });
      if (Number.isFinite(shaft.N))
        warnings.push({
          level: 'error',
          text: L(
            `Валът на барабана ще се скъса от умора при предния лагер след около ${nb(shaft.N / 1e6, 1)} млн. оборота.`,
            `The drum shaft will break from fatigue at the front bearing after about ${(shaft.N / 1e6).toFixed(1)} million turns.`,
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Веригата ще се ${chain.wears ? 'износи до 3 %' : 'умори'} за около ${nb(chain.hours, 0)} h (${lt(cyclesText(chain.cycles))} обиколки на звено) – ${chain.wears ? `пластините биха издържали ${nb(chain.plateHours, 0)} h` : `износването би стигнало 3 % за ${nb(chain.wearHours, 0)} h`}. Валът на барабана е ${nb(shaft.S, 1)} пъти под трайната си якост. Веригата е консуматив: удължението се мери по план и тя се сменя, преди да прескочи.`,
            `The chain will ${chain.wears ? 'wear to 3 %' : 'tire'} in about ${chain.hours.toFixed(0)} h (${lt(cyclesText(chain.cycles))} rounds of a link) – ${chain.wears ? `the plates would last ${chain.plateHours.toFixed(0)} h` : `the wear would reach 3 % in ${chain.wearHours.toFixed(0)} h`}. The drum shaft is ${shaft.S.toFixed(1)} times below its endurance limit. The chain is a consumable: its elongation is measured on schedule and it is replaced before it jumps.`,
          ),
        });
      const chainColour = chain.hours < CHAIN_REQUIRED ? FAILURE_COLORS.fracture : chain.hours < 1.5 * CHAIN_REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      const shaftColour = Number.isFinite(shaft.N) ? FAILURE_COLORS.fracture : shaft.S >= S_REQUIRED ? SAFE_COLOR : NEAR_COLOR;
      const bearingColour = worst < L10H_REQUIRED / 2 ? FAILURE_COLORS.fracture : worst < L10H_REQUIRED ? NEAR_COLOR : SAFE_COLOR;
      const marks: StudyMark[] = [
        { partId: 'chain', color: chainColour },
        { partId: 'drumShaft', color: shaftColour },
        { partId: 'pillows', color: bearingColour },
      ];
      return {
        warnings,
        checks: [
          {
            label: L('Пластините срещу умора', 'The plates against fatigue'),
            formula: `H = 15 000·(σ_R / σ)^${PLATE_K}`,
            stress: CHAIN_REQUIRED,
            limit: chain.plateHours,
            unit: 'h',
            safety: chain.plateHours / CHAIN_REQUIRED,
            required: 1,
            note: L(`σ = ${nb(chain.sigma, 0)} MPa, σ_R = ${nb(chain.sigmaR, 0)} MPa`, `σ = ${chain.sigma.toFixed(0)} MPa, σ_R = ${chain.sigmaR.toFixed(0)} MPa`),
          },
          {
            label: L('Шарнирите срещу износване', 'The joints against wear'),
            formula: 'H = 15 000·(p_a / p)·k_l',
            stress: CHAIN_REQUIRED,
            limit: chain.wearHours,
            unit: 'h',
            safety: chain.wearHours / CHAIN_REQUIRED,
            required: 1,
            note: L(`p = ${nb(s.jointP, 1)} / ${nb(chain.pa, 0)} MPa; ${f.lub.name.bg.toLowerCase()}`, `p = ${s.jointP.toFixed(1)} / ${chain.pa.toFixed(0)} MPa; ${(f.lub.name.en ?? '').toLowerCase()}`),
          },
          {
            label: L('Лагерите 211 на барабана', 'The drum bearings 211'),
            formula: 'L10h = 10⁶/(60·n)·(C/P)³',
            stress: L10H_REQUIRED,
            limit: worst,
            unit: 'h',
            safety: worst / L10H_REQUIRED,
            required: 1,
          },
          {
            label: L('Валът на барабана срещу умора', 'The drum shaft against fatigue'),
            formula: 'σa = M / W ≤ σD',
            stress: shaft.sigmaA,
            limit: shaft.sigmaD,
            unit: 'MPa',
            safety: shaft.S,
            required: S_REQUIRED,
          },
        ],
        values: [
          { label: L('Пластини: σ при отвора / σ при мощността на веригата', 'Plates: σ at the hole / σ at the rating'), value: `${nb(chain.sigma, 0)} / ${nb(chain.sigmaR, 0)} MPa` },
          { label: L('Обиколки на звено в час', 'Rounds of a link per hour'), value: nb(chain.rounds, 0) },
          { label: L('Живот: пластини / износване до 3 %', 'Life: plates / wear to 3 %'), value: `${nb(chain.plateHours, 0)} / ${nb(chain.wearHours, 0)} h` },
          { label: L('Натиск в шарнира / допустим', 'Joint pressure / allowed'), value: `${nb(s.jointP, 1)} / ${nb(chain.pa, 0)} MPa` },
          { label: L('Лагери на барабана L10h', 'Drum bearings L10h'), value: `${nb(worst, 0)} h` },
          { label: L('Валът при лагера: σa / τm / σD', 'The shaft at the bearing: σa / τm / σD'), value: `${nb(shaft.sigmaA, 1)} / ${nb(shaft.tauM, 1)} / ${nb(shaft.sigmaD, 0)} MPa` },
        ],
        plots: [
          powerPlot(d, f, lube, sag),
          wohlerPlot(
            L(`Валът ø${BORE.drum} на барабана при предния лагер: σa – N`, `The ø${BORE.drum} drum shaft at the front bearing: σa – N`),
            [{ label: L('ръбът на лагерния пръстен', 'the edge of the bearing ring'), sigmaD: shaft.sigmaD, ND: SHAFT_ND, k: SHAFT_K, sigmaMax: 340, color: '#3c9dff' }],
            [{ label: L('от веригата', 'from the chain'), sigmaA: Math.max(shaft.sigmaA, 0.5), color: shaftColour, curve: 0 }],
          ),
        ],
        marks,
      };
    },
  };
}
