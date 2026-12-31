/**
 * Overload of the turbocharger is overspeed: when the wastegate sticks shut (or its rod or hose falls off), the turbine
 * keeps all the gas and nothing holds the speed – the shaft runs up until something gives way. The rubber goes first,
 * from the heat of the air; then the compressor wheel yields at its bore, slips under the nut and bursts.
 */
import { speedAtStress } from '../../core/engineering/discs';
import type { LText, StudyDef } from '../../core/types';
import { failureLoad, overloadStudy } from '../common/study';
import { celsius, heatingAt, INLET, LIMIT, type Turbo } from './params';
import { ALU, burstSpeed, BURST, clamped, COLD, HOT, NICKEL, NUT, peakStress, bladeRoot, torqueAt } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });

/** Speeds (min⁻¹) at which the parts give way. */
export function failureSpeeds(b: Turbo) {
  return {
    hose: failureLoad((n) => celsius(INLET.K + heatingAt(n)) / LIMIT.outletC, 4e5),
    bore: speedAtStress(1e5, peakStress(COLD, 1e5), ALU.Re),
    slips: failureLoad((n) => (n < 1000 ? 0 : torqueAt(n, b.cfg) / clamped(NUT.T).holds), 4e5),
    blades: speedAtStress(1e5, bladeRoot(HOT, 1e5), NICKEL.Re),
    burstCold: burstSpeed(COLD),
    burstHot: burstSpeed(HOT),
  };
}

export function createOverload(b: Turbo): StudyDef {
  const f = failureSpeeds(b);
  const k = (v: number): number => v / 1000;
  return overloadStudy({
    title: L('Когато валът се развърти', 'When the shaft runs away'),
    intro: L(
      'Клапанът е заял затворен или пръчката му е паднала. Целият газ минава през турбината, повече въздух дава повече газ и нищо не спира вала. Вдигай оборотите и виж какво отказва първо.',
      'The wastegate has stuck shut or its rod has fallen off. All the gas goes through the turbine, more air makes more gas, and nothing stops the shaft. Raise the speed and see what gives way first.',
    ),
    note: L(
      `Напрежението расте с квадрата на оборотите. Колелото се пръска, когато средното напрежение в сечението му стигне ${Math.round(100 * BURST)} % от якостта (приета граница). Затова всеки компресорен корпус се прави така, че да задържи парчетата вътре.`,
      `The stress grows with the square of the speed. A wheel bursts when the average stress over its section comes to ${Math.round(100 * BURST)} % of the strength (an assumed limit). So every compressor housing is made to keep the pieces inside.`,
    ),
    load: { label: L('Обороти на вала', 'Shaft speed'), unit: '·10³ min⁻¹', nominal: Math.round(k(b.rpm)), max: Math.ceil((1.06 * k(Math.max(...Object.values(f).filter(Number.isFinite)))) / 10) * 10, step: 1, decimals: 0 },
    parts: ['compressorWheel', 'shaft', 'nut', 'hose'],
    view: { target: [0, -20, 0], dir: [0.85, 0.45, 1], radius: 95 },
    modes: [
      { id: 'hose', label: L('Гумените маркучи омекват', 'The rubber hoses go soft'), kind: 'function', parts: ['hose'], at: k(f.hose), formula: `t = t₀ + ψ·U² / cp = ${LIMIT.outletC} °C`, explain: L('въздухът излиза твърде горещ за гумата; маркучите омекват и се изхлузват.', 'the air leaves too hot for rubber; the hoses soften and slip off.') },
      { id: 'bore', label: L('Компресорното колело се разтяга при отвора', 'The compressor wheel yields at its bore'), kind: 'yield', parts: ['compressorWheel'], at: k(f.bore), formula: 'σ = 0,6 · 0,825 · ρ · U² = Re', explain: L('отворът остава по-голям, колелото губи мястото си върху вала и балансът изчезва.', 'the bore stays larger, the wheel loses its seat on the shaft and the balance is gone.') },
      { id: 'slips', label: L('Колелото се плъзва под гайката', 'The wheel slips under the nut'), kind: 'function', parts: ['nut'], at: k(f.slips), formula: 'T = μ · F · (r₁ + r₂)', explain: L('моментът надвива триенето, което го предава: колелото изостава от вала.', 'the torque beats the friction that carries it: the wheel lags behind the shaft.') },
      { id: 'blades', label: L('Турбинните лопатки се източват', 'The turbine blades stretch'), kind: 'yield', parts: ['shaft'], at: k(f.blades), formula: 'σ = ρ · ω² · ∫t·r·dr / t = Re', explain: L('горещият метал поддава, лопатките се удължават и опират в корпуса.', 'the hot metal gives, the blades grow longer and touch the housing.') },
      { id: 'burstCold', label: L('Компресорното колело се пръска', 'The compressor wheel bursts'), kind: 'fracture', parts: ['compressorWheel'], at: k(f.burstCold), formula: 'σ̄ = ρ · ω² · ∫r²·dA / A = 0,85 · Rm', explain: L('цялото сечение е изчерпано и колелото се разкъсва на две-три парчета.', 'the whole section is used up and the wheel tears into two or three pieces.') },
      { id: 'burstHot', label: L('Турбинното колело се пръска', 'The turbine wheel bursts'), kind: 'fracture', parts: ['shaft'], at: k(f.burstHot), formula: 'σ̄ = ρ · ω² · ∫r²·dA / A = 0,85 · Rm', explain: L('няма отвор, но е по-тежко и горещо – стига почти толкова далеч.', 'it has no bore, but it is heavier and hot – it gets nearly as far.') },
    ],
  });
}
