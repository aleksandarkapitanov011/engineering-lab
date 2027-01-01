/**
 * Strength panel of the fighter jet: twelve parts that carry its biggest loads, one shown at a time, worked out with finite
 * elements (plane stress, linear elastic) and each checked against a known solution. The parts are in stressWing.ts,
 * stressGear.ts and stressEngine.ts, the tools in stressKit.ts, the four meshes' peaks in stressStudy.ts.
 *
 * Nothing is worked out before the panel is opened; then the chosen part at once, the others while the page is idle.
 */
import type { StressDef, StressResult } from '../../core/types';
import { lt } from '../../i18n';
import { stepOf } from '../superbike/fea';
import { compressorDisc, fanBlade, gearTooth, mount, turbineDisc } from './stressEngine';
import { axle, barrelFem, jackRod, leg, torqueLink } from './stressGear';
import { L, nb, type FemPart, type JetCase } from './stressKit';
import { lug, spar, stabShaft } from './stressWing';

/** In the order of the panel (`part` counts from 1). */
export const PARTS: Record<string, FemPart> = { spar, lug, stabShaft, leg, torqueLink, axle, jackRod, fanBlade, compressorDisc, turbineDisc, mount, gearTooth };
const LIST = Object.values(PARTS);

/** The other models, a few milliseconds at a time, so that the next part opens at once. */
let begun = false;
function prepare(): void {
  if (begun || typeof document === 'undefined') return;
  begun = true;
  const queue = [...LIST.map((p) => p.steps), barrelFem.steps];
  const turn = (): void => {
    const from = performance.now();
    while (performance.now() - from < 5) if (!queue.some(stepOf)) return;
    setTimeout(turn, 20);
  };
  setTimeout(turn, 1200);
}

export function createStress(): StressDef {
  return {
    title: L('Якост – FEA', 'Strength – FEA'),
    intro: L(
      'Дванадесет детайла, през които минават най-големите сили – изберете един. Цветовете върху модела са напрежението, сметнато с крайни елементи (FEA). Оборотите на двигателя идват от плъзгача на модела.',
      'Twelve parts that carry the biggest forces – choose one. The colours on the model are the stress, worked out with finite elements (FEA). The engine’s speed comes from the model slider.',
    ),
    note: L(
      'Равнинно напрегнато състояние, линейно-еластичен материал. Моделите са разделени на триъгълни елементи; цветовете са на ивици, всяка с една дванадесета от скалата вдясно. Белите стрелки са силите, кръгчето е най-голямото напрежение. Деформацията е увеличена, за да се види; пунктирът е формата без натоварване. Редът „Сверка“ сравнява крайните елементи с известно решение на същото място. „Сходимост на мрежата“: същият модел с четири все по-фини мрежи; синята точка е мрежата в изгледите, а Δ е разликата на нейния пик от този на най-фината. Силите са сметнати от нашия модел на самолета, не са данни за истински самолет.',
      'Plane stress, linear elastic material. The models are divided into triangular elements; the colours come in bands, each a twelfth of the scale on the right. White arrows are the forces, the circle is the highest stress. The deformation is magnified to be seen; the dashed line is the shape without load. The line “Check” compares the finite elements with a known solution at the same place. “Mesh convergence”: the same model on four ever finer meshes; the blue point is the mesh of the views, Δ how far its peak is from that of the finest. The forces are worked out from our model of the jet; they are not data of a real aircraft.',
    ),
    params: [
      { id: 'part', label: L('Детайл', 'Part'), kind: 'choice', options: LIST.map((_, i) => i + 1), default: 1, format: (v) => lt(LIST[v - 1].name) },
      { id: 'n', label: L('Претоварване в завой', 'Load factor in a turn'), kind: 'range', min: 1, max: 9, step: 0.5, default: 6, format: (v) => `n = ${nb(v, 1)}`, hint: L('За лонжерона, ухото, оста на стабилизатора и окачването на двигателя.', 'For the spar, the lug, the stabiliser shaft and the engine mount.') },
      { id: 'sink', label: L('Кацане – скорост надолу', 'Landing – speed downwards'), kind: 'range', min: 0.6, max: 3, step: 0.1, default: 1.8, format: (v) => `${nb(v, 1)} m/s`, hint: L('За крака, ножицата, оста на колелото и пръта на цилиндъра. 3 m/s е много твърдо кацане.', 'For the leg, the torque link, the wheel axle and the actuator rod. 3 m/s is a very hard landing.') },
      { id: 'mu', label: L('Кацане – съпротивление на гумите', 'Landing – drag of the tyres'), kind: 'range', min: 0, max: 0.8, step: 0.05, default: 0.5, format: (v) => `${nb(v, 2)}`, hint: L('Каква част от силата нагоре, докато колелата се завъртят.', 'What part of the push upwards, while the wheels spin up.') },
    ],
    evaluate(values, rpm, angles): StressResult {
      const val = (id: string, d: number, lo: number, hi: number): number => (Number.isFinite(values[id]) ? Math.min(hi, Math.max(lo, values[id])) : d);
      const part = LIST[Math.round(val('part', 1, 1, LIST.length)) - 1];
      const c: JetCase = { n: val('n', 6, 0.1, 9), sink: val('sink', 1.8, 0.3, 3), mu: val('mu', 0.5, 0, 0.8), rpm: Number.isFinite(rpm) ? Math.abs(rpm) : 0, angles };
      const r = part.of(c);
      prepare();
      // (A part at rest has nothing to check: its warning says why.)
      r.checks = r.checks.filter((q) => q.stress > 0);
      for (const q of r.checks)
        if (q.safety < q.required)
          r.warnings.push({ level: q.safety < 1 ? 'error' : 'warn', text: { bg: `${q.label.bg}: сигурността ${nb(q.safety, 2)} е под ${nb(q.required, 1)}.`, en: `${q.label.en}: the safety ${q.safety.toFixed(2)} is below ${q.required.toFixed(1)}.` } });
      return r;
    },
  };
}
