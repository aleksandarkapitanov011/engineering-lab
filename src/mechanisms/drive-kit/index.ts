/** Build a bilingual teaching rig from the same millimetre dimensions sent to the STEP exporter. */
import * as T from 'three';
import { buildDisc, buildGear, buildShaft } from '../../components3d';
import type { Mechanism, LText, PartDef, AssemblyStep, QuizQuestion } from '../../core/types';
import { gearRatio, outputSpeed, rpmToRadS, mmToM } from '../../core/engineering';
import { fmt } from '../../i18n';
import { circlePath, extrudeCentered } from '../../three/geom';
import { design, type Drive } from './design';

const text = (bg: string, en: string): LText => ({ bg, en });
const steel = text('Стомана', 'Steel');

export function makeDrive(id: string, spec: Drive): Mechanism {
  const { axes, span, plate, bore, shaft, width, backlash } = design(spec);
  const pair = spec.type === 'gear-pair';
  const ratio = pair ? gearRatio(spec.driver, spec.driven) : 1;
  const title = pair ? text('Външно зацепване', 'External gearing') : text('Вал с диск', 'Shaft and disc');
  const fit = text('Съосност', 'Alignment');
  const fitNote = text('При наклонен вал триенето в опората нараства.', 'A tilted shaft increases friction in the support.');
  const parts: PartDef[] = [{
    id: 'support', fixed: true, position: [span / 2, 0, plate.z],
    meta: {
      name: text('Лагерна плоча', 'Journal plate'), material: steel,
      func: text('Води вала в отвора.', 'Guides the shaft in the bore.'),
      dims: [{ label: text('Отвор', 'Bore'), value: 'Ø' + plate.bore + ' mm' }],
    },
    build: ({ materials }) => {
      const w = plate.width / 2, h = plate.height / 2;
      const shape = new T.Shape([[-w,-h],[w,-h],[w,h],[-w,h]].map(([x,y]) => new T.Vector2(x,y)));
      for (const axis of axes) shape.holes.push(circlePath(plate.bore / 2, axis.x - span / 2));
      return new T.Mesh(extrudeCentered(shape, plate.depth), materials.paint('#46647a'));
    },
    explode: { offset: [0, 0, -30], order: 0 },
  }];
  const steps: AssemblyStep[] = [];
  const bodies: Mechanism['kinematics']['bodies'] = [];
  axes.forEach(({ x, gear, phase, D }, i) => {
    const body = 's' + (i + 1), wheel = 'wheel' + (i + 1);
    const label = i ? text('Изходен вал', 'Output shaft') : text('Входен вал', 'Input shaft');
    bodies.push({ id: body, label, origin: [x, 0, 0], axis: [0, 0, 1], arrow: { z: 60, radius: 14 } });
    parts.push({
      id: body, body, position: [0, 0, 0],
      meta: { name: label, material: steel, func: text('Предава въртящ момент.', 'Transmits torque.'),
        dims: [{ label: text('Диаметър', 'Diameter'), value: 'Ø' + bore + ' mm' }] },
      build: ({ materials }) => buildShaft(shaft, materials),
      explode: { offset: [0, 0, -120], order: 2 },
    }, {
      id: wheel, body, position: [0, 0, 0],
      meta: {
        name: pair ? text('Колело ' + (i + 1), 'Gear ' + (i + 1)) : text('Диск', 'Disc'),
        material: steel, func: pair ? text('Предава движение през зъбите.', 'Transfers motion through its teeth.')
          : text('Съхранява кинетична енергия.', 'Stores kinetic energy.'),
        dims: [{ label: pair ? text('Делителен диаметър', 'Pitch diameter') : text('Диаметър', 'Diameter'), value: 'Ø' + D + ' mm' },
          { label: text('Широчина', 'Width'), value: width + ' mm' }],
      },
      build: ({ materials }) => pair ? buildGear(gear, materials, phase, backlash) : buildDisc(D, bore, width, materials),
      explode: { offset: [0, 0, 90 + 40 * i], order: 1 },
    });
    steps.push({ partId: body, requires: [], hint: text('Вкарай вала по оста на отвора.', 'Insert the shaft along the bore axis.') },
      { partId: wheel, requires: [body], hint: text('Първо монтирай вала.', 'Fit the shaft first.') });
  });

  // Front view with dashed pitch circles and the shaft seats visible through the bores.
  // The drawing tab reads numeric dimensions for pinch zoom. The notebook and card size their own SVG.
  const svg = (sheet = false) => '<svg ' + (sheet ? 'width="' + (span + 116) + '" height="158" ' : '') +
    'viewBox="-58 -69 ' + (span + 116) + ' 158" color="' + (sheet ? '#14273e' : 'inherit') + '" xmlns="http://www.w3.org/2000/svg">' +
    '<g fill="none" stroke="currentColor" stroke-width="0.65">' + axes.map(({ x, D, profile }) =>
      '<g transform="translate(' + x + ' 0)">' +
      (profile ? '<polygon points="' + profile.map(([a,b]) => a.toFixed(2) + ',' + (-b).toFixed(2)).join(' ') + '"/>' : '') +
      '<circle r="' + D / 2 + '" stroke-dasharray="' + (pair ? '3 1' : 'none') + '"/>' +
      '<g data-note="fit"><circle r="' + bore / 2 + '" fill="transparent"/><path d="M-14 0H14 M0 -14V14"/></g>' +
      '<text y="60" font-size="5" text-anchor="middle" fill="currentColor" stroke="none">Ø' + D + ' × ' + width + '</text></g>'
    ).join('') + '</g><text x="' + span / 2 + '" y="-56" font-size="5" text-anchor="middle" fill="currentColor">' +
    (pair ? 'a = ' + span + ' mm · ' : '') + 'Ø' + bore + ' mm</text></svg>';
  const principle = pair ? text('Външните колела се въртят в противоположни посоки.', 'External gears turn in opposite directions.')
    : text('Дискът и валът се въртят заедно без приплъзване.', 'The disc turns with the shaft without slip.');
  const speed = pair ? outputSpeed(600, ratio) : rpmToRadS(600) * mmToM(spec.diameter) / 2;
  const result = speed.toFixed(pair ? 1 : 2);
  const bgResult = result.replace('.', ',');
  const example = pair ? text(
    `При +600 об/мин получаваме −600 × ${spec.driver} / ${spec.driven} = −${bgResult} об/мин. Минусът показва обратната посока.`,
    `At +600 rpm the output is −600 × ${spec.driver} / ${spec.driven} = −${result} rpm. The minus sign indicates reverse rotation.`)
    : text(`При 600 об/мин периферната скорост е ${bgResult} м/с. Радиусът е половината от диаметъра.`,
      `At 600 rpm the rim speed is ${result} m/s. The radius is half the diameter.`);
  const answer = (value: string) => text(value.replace('.', ',') + (pair ? ' об/мин' : ' м/с'),
    value + (pair ? ' rpm' : ' m/s'));
  const question: QuizQuestion = pair ? {
    q: text(`Входът е +600 об/мин. Колелата имат ${spec.driver} и ${spec.driven} зъба. Колко е n₂ със знак?`,
      `Input is +600 rpm. The driver has ${spec.driver} teeth and the driven gear has ${spec.driven}. What is the signed output speed?`),
    options: [answer('+' + result), answer('−' + result)],
    correct: 1, explain: example,
  } : {
    q: text(`Каква е периферната скорост на диск Ø${String(spec.diameter).replace('.', ',')} mm при 600 об/мин?`,
      `What is the rim speed of a Ø${spec.diameter} mm disc at 600 rpm?`),
    options: [answer((speed * 2).toFixed(2)), answer(result), answer((speed / 2).toFixed(2))],
    correct: 1, explain: example,
  };
  // Inverting a 1:1 ratio would duplicate the correct answer.
  if (pair && spec.driver !== spec.driven) {
    const inverted = outputSpeed(600, gearRatio(spec.driven, spec.driver));
    question.options.push(answer('−' + inverted.toFixed(1)));
  }
  return {
    kind: 'mechanism', id, category: pair ? 'gears' : 'mechanisms', title, subtitle: pair
      ? text('Зъби ' + spec.driver + ' / ' + spec.driven, 'Teeth ' + spec.driver + ' / ' + spec.driven)
      : text('Диаметър ' + spec.diameter + ' mm', 'Diameter ' + spec.diameter + ' mm'),
    thumbnail: svg(), parts, assembly: { steps, parTimeSec: 45 },
    kinematics: { input: 's1', output: pair ? 's2' : 's1', bodies, links: pair
      ? [{ kind: 'external-gear', from: 's1', to: 's2', zFrom: spec.driver, zTo: spec.driven }] : [] },
    readouts: bodies.map(b => ({ label: b.label, value: s => fmt(Math.abs(s.get(b.id) ?? 0)), sign: s => Math.sign(s.get(b.id) ?? 0) })),
    drawings: [{ id: 'front', title: text('Изглед отпред', 'Front view'), render: () => svg(true), notes: { fit: { title: fit, body: fitNote } } }],
    theory: [{
      id: 'speed', title, sentences: [principle, example, fitNote],
      formula: pair ? 'n₂ = −n₁ · z₁ / z₂' : 'v = π · D · n / 60   (D [m])',
      illustration(host) {
        host.innerHTML = svg();
        return { start() {}, stop() {}, dispose() { host.replaceChildren(); } };
      },
    }],
    quiz: [
      { q: pair ? text('Как се въртят колелата?', 'How do the gears turn?') : text('Как се въртят валът и дискът?', 'How do the shaft and disc turn?'),
        options: [text('Заедно', 'Together'), text('Противоположно', 'In opposite directions')], correct: pair ? 1 : 0, explain: principle },
      { q: text('Какво причинява наклоненият вал?', 'What does shaft tilt cause?'),
        options: [text('Повече триене', 'More friction'), text('По-малко триене', 'Less friction')], correct: 0, explain: fitNote },
      question,
    ],
    camera: { target: [span / 2, 0, 0], views: { iso: [1, 0.8, 1.6], front: [0, 0, 1], top: [0, 1, 0.001], side: [1, 0, 0] } },
    section: { normal: [0, -1, 0], constant: 0 }, maxInputRpm: 1200,
  };
}
