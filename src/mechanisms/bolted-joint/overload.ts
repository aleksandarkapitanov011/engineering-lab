/**
 * Overload of the bolted joint: the working load FA along the axis grows from its nominal 10 kN until the joint
 * gives way – first the plates part, then the bolt yields, at last it breaks in the thread. Each step is worked
 * out from the joint diagram (the bolt takes the share φ of FA until the plates part, then all of it).
 */
import { bearingPressure } from '../../core/engineering';
import type { LText, StudyDef } from '../../core/types';
import { failureLoad, overloadStudy } from '../common/study';
import { FA, gradeName, type Joint } from './params';
import { PG_S235 } from './forces';

const L = (bg: string, en: string): LText => ({ bg, en });

/** In service the torsion of the tightening relaxes: VDI 2230 keeps half of it. */
const K_TAU = 0.5;

/** Bolt force under FA (N): the preload plus its share until the plates part, then the whole of FA. */
export const boltForce = (j: Joint, FA: number): number => Math.max(j.preload + j.phi * FA, FA);

/** The loads (kN) at which the joint gives way, in order. */
export function failureLoads(j: Joint) {
  const max = (1.25 * j.strength.Rm * j.As) / 1000;
  const kN = (f: (F: number) => number) => failureLoad((x) => f(x * 1000), max);
  return {
    max,
    open: j.preload / (1 - j.phi) / 1000,
    yield: kN((F) => Math.hypot(boltForce(j, F) / j.As, Math.sqrt(3) * K_TAU * j.tau) / j.strength.Re),
    fracture: kN((F) => boltForce(j, F) / j.As / j.strength.Rm),
    crush: kN((F) => bearingPressure(boltForce(j, F), j.g.washer.D, j.g.hole) / PG_S235),
  };
}

export function createOverload(j: Joint): StudyDef {
  const f = failureLoads(j);
  const max = Math.ceil(f.max / 5) * 5;
  const name = `M${j.g.bolt.d} – ${gradeName(j.cfg.grade)}`;
  return overloadStudy({
    title: L('Претоварване на връзката', 'Overloading the joint'),
    intro: L(
      `Работната сила FA по оста расте от номиналните ${FA / 1000} kN нагоре. Докато плочите са стегнати, болтът поема само малка част от нея, затова връзката издържа много повече. Гледай в какъв ред отказва: първо плочите се разделят, после болтът се провлича, накрая се къса. Детайлите се оцветяват според това какво им се е случило.`,
      `The working load FA along the axis grows from its nominal ${FA / 1000} kN. While the plates are clamped, the bolt takes only a small share of it, so the joint holds far more. Watch the order in which it gives way: first the plates part, then the bolt yields, at last it breaks. The parts take the colour of what has happened to them.`,
    ),
    note: L(
      `Болт ${name}, предварително стягане ${(j.preload / 1000).toFixed(1).replace('.', ',')} kN. Гайката е от съответния клас и е по-здрава от болта, затова резбата ѝ не се изтръгва преди болтът да се скъса – стандартът го прави нарочно: скъсаният болт се вижда, изтръгнатата резба – не.`,
      `Bolt ${name}, preload ${(j.preload / 1000).toFixed(1)} kN. The nut is of the matching class and stronger than the bolt, so its thread does not strip before the bolt breaks – the standard does it on purpose: a broken bolt shows, a stripped thread does not.`,
    ),
    load: { label: L('Работна сила FA', 'Working load FA'), unit: 'kN', nominal: FA / 1000, max, step: 0.5, decimals: 1 },
    section: true,
    view: { target: [0, -14, 0], dir: [0.15, 0.12, 1], radius: 40 },
    parts: ['bolt', 'nut', 'washerTop', 'washerBottom', 'plateTop', 'plateBottom'],
    modes: [
      {
        id: 'open',
        label: L('Плочите се разделят', 'The plates part'),
        kind: 'function',
        parts: ['plateTop', 'plateBottom'],
        at: f.open,
        formula: 'FA = FV / (1 − φ)',
        explain: L(
          'стягането е изядено. Връзката вече не е плътна (уплътнение би протекло), а болтът поема целия товар и цялата му промяна – оттук нататък умората идва бързо.',
          'the clamping is used up. The joint is no longer tight (a gasket would leak) and the bolt takes the whole load and all its changes – from here on fatigue comes fast.',
        ),
      },
      {
        id: 'yield',
        label: L('Болтът се провлича', 'The bolt yields'),
        kind: 'yield',
        parts: ['bolt'],
        at: f.yield,
        formula: '√(σ² + 3·(0,5·τ)²) = Re',
        explain: L(
          'болтът се удължава трайно. Когато товарът падне, стягането е по-малко отпреди и връзката се разхлабва.',
          'the bolt stretches for good. When the load drops, the clamping is less than before and the joint works loose.',
        ),
      },
      {
        id: 'crush',
        label: L('Плочата под шайбата се смачква', 'The plate under the washer is crushed'),
        kind: 'yield',
        parts: ['plateTop', 'plateBottom', 'washerTop', 'washerBottom'],
        at: f.crush,
        formula: 'p = FS / A = pG',
        explain: L(
          'шайбата се врязва в плочата и стягането пада.',
          'the washer sinks into the plate and the clamping drops.',
        ),
      },
      {
        id: 'fracture',
        label: L('Болтът се къса', 'The bolt breaks'),
        kind: 'fracture',
        parts: ['bolt', 'nut'],
        at: f.fracture,
        formula: 'FS / As = Rm',
        explain: L(
          'скъсването е в резбата – в първата навивка, която носи, при гайката.',
          'it parts in the thread – at the first loaded turn, by the nut.',
        ),
      },
    ],
  });
}
