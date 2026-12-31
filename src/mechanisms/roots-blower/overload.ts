/**
 * Overload of the supercharger: the torque at the pulley grows with the pressure (a smaller pulley, a bypass that stays
 * shut) or all at once when something jams the rotors. The engine complains first, then the toothed belt jumps – it is
 * the fuse that saves the shaft and the gears.
 */
import type { LText, StudyDef } from '../../core/types';
import { failureLoad, overloadStudy } from '../common/study';
import { DISPLACEMENT, ETA_MECH, INPUT, LIMIT, type Blower } from './params';
import { BELT_JUMP, C0_6205, inputStress, perNm, pinStress, STEEL, TOOTH, toothStress, Z } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });

/** Torques at the pulley (N·m) at which the parts give way. */
export function failureTorques(b: Blower) {
  const k = perNm(b);
  const top = 5000;
  return {
    // T = V·Δp / (2π·ηm): 1 bar is 0.1 N/mm², 1 litre 10⁶ mm³
    knock: (DISPLACEMENT * LIMIT.boostBar * 100) / (2 * Math.PI * ETA_MECH),
    jump: BELT_JUMP / k.Fu,
    dents: C0_6205 / k.brg,
    shaft: failureLoad((T) => inputStress({ T, Fbelt: k.Fbelt * T }, Z.b).v / STEEL.Re, top),
    pins: failureLoad((T) => pinStress(T) / (0.6 * STEEL.Rm), top),
    // The feet of the teeth break at about 2.5 times the stress allowed for endless running.
    tooth: failureLoad((T) => toothStress(k.Ft * T) / (2.5 * TOOTH.allow), top),
  };
}

export function createOverload(b: Blower): StudyDef {
  const f = failureTorques(b);
  return overloadStudy({
    title: L('Когато натоварването расте', 'When the load grows'),
    intro: L(
      'По-малка шайба вдига налягането, а с него и момента. Ако пък нещо заклини роторите, моментът скача изведнъж. Вдигай го и виж кой отказва първи.',
      'A smaller pulley raises the pressure and the torque with it. And if something jams the rotors, the torque jumps at once. Raise it and see who gives way first.',
    ),
    note: L(
      `Зъбният ремък е предпазителят: прескача при около ${BELT_JUMP} N (приета граница), много преди валът, щифтовете и зъбите да пострадат. Сменя се за половин час, роторите – не.`,
      `The toothed belt is the fuse: it jumps at about ${BELT_JUMP} N (an assumed limit), long before the shaft, the pins and the teeth suffer. It is replaced in half an hour, the rotors are not.`,
    ),
    load: { label: L('Момент на шайбата', 'Torque at the pulley'), unit: 'N·m', nominal: Math.max(1, Math.round(b.T)), max: 200, step: 1, decimals: 0 },
    parts: ['pulley', 'inputShaft', 'bearingSnout2', 'gearDrive', 'gearDriven', 'rotorDrive', 'rotorDriven'],
    view: { target: [15, 0, 150], dir: [1, 0.45, 0.9], radius: 170 },
    modes: [
      { id: 'knock', label: L('Двигателят започва да чука', 'The engine starts to knock'), kind: 'function', parts: ['rotorDrive', 'rotorDriven'], at: f.knock, formula: `Δp = 2π·ηm·T / V = ${LIMIT.boostBar} bar`, explain: L('налягането минава границата без охладител, въздухът е твърде горещ и горивото се пали само.', 'the pressure passes the limit without an intercooler, the air is too hot and the fuel fires by itself.') },
      { id: 'jump', label: L('Ремъкът прескача зъби', 'The belt jumps teeth'), kind: 'function', parts: ['pulley'], at: f.jump, formula: 'Fu = 2·T / d', explain: L('ремъкът се качва върху зъбите на шайбата и се къса, но пази всичко след себе си.', 'the belt climbs over the teeth of the pulley and tears, but it protects all that comes after it.') },
      { id: 'dents', label: L('Сачмите вдлъбват пътеките', 'The balls dent the raceways'), kind: 'yield', parts: ['bearingSnout2'], at: f.dents, formula: 'P₀ = C₀', explain: L('лагерът зад шайбата остава с ямки и почва да шуми.', 'the bearing behind the pulley is left with dents and starts to rumble.') },
      { id: 'shaft', label: L('Входящият вал се огъва', 'The input shaft stays bent'), kind: 'yield', parts: ['inputShaft'], at: f.shaft, formula: 'σv = Re', explain: L('валът не се връща прав и шайбата бие.', 'the shaft does not come back straight and the pulley wobbles.') },
      { id: 'tooth', label: L('Зъб на колелата се чупи', 'A gear tooth breaks'), kind: 'fracture', parts: ['gearDrive', 'gearDriven'], at: f.tooth, formula: 'σF = Ft / (b·m) · YF·YS', explain: L('роторите губят взаимното си положение и се удрят един в друг.', 'the rotors lose their places and strike each other.') },
      { id: 'pins', label: L('Щифтовете се срязват', 'The pins shear off'), kind: 'fracture', parts: ['inputShaft'], at: f.pins, formula: `τ = T / (${INPUT.pins}·r·A) = 0,6·Rm`, explain: L('шайбата се върти, роторите стоят.', 'the pulley turns, the rotors stand still.') },
    ],
  });
}
