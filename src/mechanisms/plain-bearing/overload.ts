/**
 * Overload of the plain bearing: the load grows from its nominal 10 kN – a belt pulled too tight, a rotor out of
 * balance. Every load finds its working temperature again (the heat balance), so the film thins both under the load
 * and as the oil warms. The bearing stops working long before anything breaks: the film falls under h_lim (mixed
 * friction, wear), the mean pressure passes what white metal takes at a start, the oil passes its temperature limit;
 * then the peak pressure of the film squeezes the warm white metal past its yield, and at last the journal wipes
 * through the film and the lining welds to it – the bearing seizes.
 *
 * h_lim, the yield of the white metal and the film at seizure are estimated (see params).
 */
import type { LText, StudyDef } from '../../core/types';
import { failureLoad, overloadStudy } from '../common/study';
import { B, D, LIMITS, SEIZE_H, analyse, liningYield, type PlainBearing } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

/** The loads (N) at which the bearing gives way, each with its working temperature found again. */
export function failureLoads(j: PlainBearing) {
  const at = (F: number): PlainBearing => analyse({ ...j.cfg, load: Math.max(100, F) });
  const max = 200000;
  return {
    mixed: failureLoad((F) => LIMITS.hLim / at(F).point.h0, max),
    pressure: LIMITS.pLim * j.cfg.width * D,
    temperature: failureLoad((F) => (at(F).point.T - j.cfg.ambient) / (LIMITS.TLim - j.cfg.ambient), max),
    lining: failureLoad((F) => {
      const b = at(F);
      return b.pMax / liningYield(b.point.T);
    }, max),
    seizure: failureLoad((F) => SEIZE_H / at(F).point.h0, max),
  };
}

export function createOverload(j: PlainBearing): StudyDef {
  const f = failureLoads(j);
  const F0 = j.cfg.load / 1000;
  const k = (F: number): string => nb(F / j.cfg.load, 1);
  const ke = (F: number): string => ne(F / j.cfg.load, 1);
  const kN = (F: number): number => F / 1000;
  const max = Math.ceil((1.15 * kN(Number.isFinite(f.seizure) ? f.seizure : 5 * j.cfg.load)) / 5) * 5;
  return overloadStudy({
    title: L('Претоварване на лагера', 'Overloading the bearing'),
    intro: L(
      `Товарът расте от номиналните ${nb(F0, 0)} kN – ремъкът е обтегнат твърде силно, роторът е разбалансиран. За всеки товар лагерът намира наново температурата си, затова слоят изтънява и от товара, и от по-топлото масло.`,
      `The load grows from its nominal ${ne(F0, 0)} kN – the belt is pulled too tight, the rotor is out of balance. For every load the bearing finds its temperature again, so the film thins both under the load and as the oil warms.`,
    ),
    note: L(
      `Лагерът спира да работи много преди да се счупи нещо: при ${k(f.mixed)}·F слоят пада под h_lim ${LIMITS.hLim} µm и започва смесено триене, при ${k(f.pressure)}·F средният натиск минава ${LIMITS.pLim} MPa, при ${k(f.temperature)}·F маслото минава ${LIMITS.TLim} °C. Бабитът се провлича под върха на налягането при ${k(f.lining)}·F, а при ${k(f.seizure)}·F слоят е ${SEIZE_H} µm – колкото неравностите – и лагерът заяжда. h_lim, σ0,2 на бабита и ${SEIZE_H} µm са ориентировъчни.`,
      `The bearing stops working long before anything breaks: at ${ke(f.mixed)}·F the film falls under h_lim ${LIMITS.hLim} µm and mixed friction begins, at ${ke(f.pressure)}·F the mean pressure passes ${LIMITS.pLim} MPa, at ${ke(f.temperature)}·F the oil passes ${LIMITS.TLim} °C. The white metal yields under the peak of the pressure at ${ke(f.lining)}·F, and at ${ke(f.seizure)}·F the film is ${SEIZE_H} µm – as high as the roughness – and the bearing seizes. h_lim, σ0.2 of the white metal and the ${SEIZE_H} µm are estimated.`,
    ),
    load: { label: L('Товар F', 'Load F'), unit: 'kN', nominal: F0, max, step: 0.5, decimals: 1 },
    view: { target: [0, -20, 0], dir: [0.55, 0.35, 1], radius: 150 },
    section: true,
    parts: ['shellLower', 'shaft', 'oil', 'base'],
    modes: [
      {
        id: 'mixed',
        label: L('Смесено триене', 'Mixed friction'),
        kind: 'function',
        parts: ['shellLower', 'shaft'],
        at: kN(f.mixed),
        formula: `h₀ = h_lim = ${LIMITS.hLim} µm`,
        explain: L(
          'неравностите на шлифования вал и на бабита започват да се допират през маслото: триенето расте, бабитът се износва и в маслото се появяват частици.',
          'the peaks of the ground shaft and of the white metal begin to touch through the oil: the friction grows, the white metal wears and particles appear in the oil.',
        ),
      },
      {
        id: 'pressure',
        label: L('Средният натиск е над границата', 'The mean pressure is over its limit'),
        kind: 'function',
        parts: ['shellLower'],
        at: kN(f.pressure),
        formula: `F / (B·D) = ${LIMITS.pLim} MPa, B·D = ${B} × ${D}`,
        explain: L(
          'при пускане и спиране маслен слой няма и валът се влачи направо по бабита – под този натиск той се изтърква и надира.',
          'at a start and a stop there is no film and the shaft drags straight over the white metal – under this pressure it is worn and scored.',
        ),
      },
      {
        id: 'temperature',
        label: L('Маслото прегрява', 'The oil overheats'),
        kind: 'function',
        parts: ['oil', 'base'],
        at: kN(f.temperature),
        formula: `T = T_lim = ${LIMITS.TLim} °C`,
        explain: L(
          'корпусът не смогва да отдаде топлината на въздуха: маслото старее и оксидира, а по-рядкото масло прави слоя още по-тънък.',
          'the housing cannot give the heat off to the air: the oil ages and oxidises, and the thinner oil makes the film thinner still.',
        ),
      },
      {
        id: 'lining',
        label: L('Бабитът се провлича', 'The white metal yields'),
        kind: 'yield',
        parts: ['shellLower'],
        at: kN(f.lining),
        formula: 'p_max = σ0,2(T)',
        explain: L(
          'върхът на налягането под вала смачква топлия бабит: той пълзи встрани, отворът губи формата си и се напуква от умора.',
          'the peak of the pressure under the shaft squeezes the warm white metal: it creeps aside, the bore loses its shape and cracks by fatigue.',
        ),
      },
      {
        id: 'seizure',
        label: L('Лагерът заяжда', 'The bearing seizes'),
        kind: 'fracture',
        parts: ['shellLower', 'shaft'],
        at: kN(f.seizure),
        formula: `h₀ = ${SEIZE_H} µm ≈ Rz`,
        explain: L(
          'слоят е колкото неравностите: валът минава през него, бабитът се разтапя от триенето, размазва се и залепва по вала.',
          'the film is as high as the roughness: the shaft wipes through it, the white metal melts from the rubbing, smears and welds to the shaft.',
        ),
      },
    ],
  });
}
