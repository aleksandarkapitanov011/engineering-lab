/**
 * Catalogue: folders and the entries in them, in the two parts of the home screen – the complex models (whole
 * machines and vehicles) and the basics (gear drives, mechanisms, fluids, motors, structures). To add a mechanism: create a folder next to `spur-gear/`
 * that exports a `Mechanism` (with its `category`), import it here and register it (replacing its
 * teaser if it had one). The app shell never needs to change.
 */
import type { Preview3D } from '../core/types';
import { registerCategory, registerEntry } from '../core/registry';
import { spurGear } from './spur-gear';
import { helicalBevel } from './helical-bevel';
import { bevelGearPair } from './bevel-gear';
import { superbike } from './superbike';
import { planetaryPreview, wormPreview } from './previews';
import { gearLibraryPreview, mechanismLibraryPreview } from './libraryPreviews';
import * as dp from './domainPreviews';
import * as vp from './vehiclePreviews';
import * as mp from './morePreviews';
import * as bp from './basicsPreviews';

const line = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const thin = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"';

/** A gear outline (polygon of teeth) for the small schematic thumbnails. */
function gear(cx: number, cy: number, r: number, z: number, attrs = line): string {
  const pts: string[] = [];
  const h = Math.max(2.2, r * 0.16);
  for (let i = 0; i < z; i++) {
    for (const [f, rr] of [
      [0, r - h / 2],
      [0.18, r + h / 2],
      [0.5, r + h / 2],
      [0.68, r - h / 2],
    ] as [number, number][]) {
      const a = ((i + f) / z) * Math.PI * 2;
      pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
    }
  }
  return `<polygon ${attrs} points="${pts.join(' ')}"/>`;
}

// ---------------------------------------------------------------- Folders

registerCategory({
  id: 'vehicles',
  section: 'complex',
  title: { bg: 'Машини и превозни средства', en: 'Machines and vehicles' },
  subtitle: {
    bg: 'Цели машини от стотици детайли: мотори, коли, самолети и двигателите им',
    en: 'Whole machines of hundreds of parts: bikes, cars, aircraft and their engines',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <circle ${line} cx="26" cy="54" r="16"/><circle ${line} cx="94" cy="54" r="16"/>
    <path ${line} d="M26 54 L48 30 H74 L94 54 M48 30 L58 50 H74 L80 30 M74 30 L84 18 H96"/>
    <path ${thin} d="M52 26 Q62 16 76 22"/>
  </svg>`,
  // The track bike, the folder's flagship (its studio picture is shipped as the folder's picture too).
  preview: superbike.preview,
});

registerCategory({
  id: 'gears',
  title: { bg: 'Предавки', en: 'Gear drives' },
  subtitle: {
    bg: 'Двойки елементи, които предават въртене: зъбни, конични, червячни',
    en: 'Pairs of elements that transmit rotation: spur, bevel, worm',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">${gear(44, 40, 20, 14)}${gear(81, 40, 13, 9)}
    <circle ${line} cx="44" cy="40" r="5"/><circle ${line} cx="81" cy="40" r="4"/></svg>`,
  // A small library of gear drive types, not one of the models inside.
  preview: gearLibraryPreview,
});

registerCategory({
  id: 'mechanisms',
  title: { bg: 'Механизми', en: 'Mechanisms' },
  subtitle: {
    bg: 'Цели възли от много детайли: редуктори с корпус, валове и лагери',
    en: 'Complete assemblies: gearboxes with housing, shafts and bearings',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <path ${line} d="M22 18 H92 a6 6 0 0 1 6 6 V58 a6 6 0 0 1 -6 6 H22 a6 6 0 0 1 -6 -6 V24 a6 6 0 0 1 6 -6 Z"/>
    <path ${line} d="M30 64 V72 H44 V64 M74 64 V72 H88 V64"/>
    ${gear(42, 38, 9, 9, thin)}${gear(66, 38, 15, 14, thin)}
    <path ${line} d="M4 38 H33 M66 38 H116" stroke-dasharray="5 3 1.5 3"/>
  </svg>`,
  // The classic machine mechanisms, not one of the models inside.
  preview: mechanismLibraryPreview,
});

// ---------------------------------------------------------------- Gear drives

const wormThumb = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <circle ${line} cx="60" cy="30" r="22"/><circle ${line} cx="60" cy="30" r="6"/>
  <rect ${line} x="18" y="56" width="84" height="16" rx="3"/>
  <path ${line} d="M28 56 L36 72 M40 56 L48 72 M52 56 L60 72 M64 56 L72 72 M76 56 L84 72 M88 56 L96 72"/>
</svg>`;

registerEntry(spurGear);
registerEntry(bevelGearPair);
registerEntry({
  kind: 'teaser',
  id: 'worm-gear',
  category: 'gears',
  title: { bg: 'Червячна предавка', en: 'Worm gear' },
  subtitle: { bg: 'Голямо предавателно отношение в едно стъпало', en: 'High ratio in one stage' },
  thumbnail: wormThumb,
  preview: wormPreview,
  pro: true,
});

// ---------------------------------------------------------------- Mechanisms

const planetThumb = `<svg viewBox="0 0 120 80" aria-hidden="true">
  <circle ${line} cx="60" cy="40" r="34"/><circle ${line} cx="60" cy="40" r="10"/>
  <circle ${line} cx="60" cy="18" r="10"/><circle ${line} cx="79" cy="51" r="10"/><circle ${line} cx="41" cy="51" r="10"/>
  <path ${line} stroke-dasharray="4 3" d="M60 18 L79 51 L41 51 Z"/>
</svg>`;

registerEntry(helicalBevel);
registerEntry(superbike);
registerEntry({
  kind: 'teaser',
  id: 'planetary',
  category: 'mechanisms',
  title: { bg: 'Планетарен редуктор', en: 'Planetary gearbox' },
  subtitle: { bg: 'Слънчево колело, сателити и венец', en: 'Sun, planets and ring' },
  thumbnail: planetThumb,
  preview: planetaryPreview,
  pro: true,
});

// ---------------------------------------------------------------- Other engineering fields (models to come)

/** A planned model of a folder: shown with its picture and "Soon" until the model is built. */
const planned = (category: string, id: string, title: [string, string], subtitle: [string, string], thumbnail: string, preview: Preview3D): void =>
  registerEntry({
    kind: 'teaser',
    id,
    category,
    title: { bg: title[0], en: title[1] },
    subtitle: { bg: subtitle[0], en: subtitle[1] },
    thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">${thumbnail}</svg>`,
    preview,
    pro: true,
  });

const airfoil = (x: number, y: number, c: number, attrs = line): string =>
  `<path ${attrs} d="M${x} ${y} C${x + c * 0.1} ${y - c * 0.16} ${x + c * 0.45} ${y - c * 0.16} ${x + c} ${y + c * 0.04} C${x + c * 0.5} ${y + c * 0.03} ${x + c * 0.1} ${y + c * 0.08} ${x} ${y} Z"/>`;

registerCategory({
  id: 'fluids',
  title: { bg: 'Динамика на флуидите', en: 'Fluid dynamics' },
  subtitle: {
    bg: 'Обтичане на крила и лопатки, турбини и помпи: налягане, скорост и сили от потока',
    en: 'Flow past wings and blades, turbines and pumps: pressure, velocity and the forces of the flow',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">${airfoil(28, 42, 64)}
    <path ${thin} d="M6 26 C40 22 70 18 114 26 M6 34 C40 30 70 26 114 36 M6 52 C40 54 70 54 114 50 M6 60 C40 62 70 62 114 58"/></svg>`,
  preview: dp.fluidLibraryPreview,
});
planned('fluids', 'airfoil', ['Обтичане на крило', 'Flow past a wing'], ['Профил NACA, подемна сила и съпротивление', 'NACA profile, lift and drag'],
  `${airfoil(26, 42, 70)}<path ${thin} d="M4 30 C40 24 74 20 116 30 M4 54 C40 58 74 58 116 52"/><path ${line} d="M60 34 V12 M56 16 L60 12 L64 16"/>`, dp.airfoilPreview);
planned('fluids', 'wind-turbine', ['Вятърна турбина', 'Wind turbine'], ['Лопатки, ъгъл на атака и мощност от вятъра', 'Blades, angle of attack and power from the wind'],
  `<path ${line} d="M60 34 L58 76 H62 Z"/><circle ${line} cx="60" cy="32" r="4"/><path ${line} d="M60 28 L64 4 M63 34 L84 46 M57 34 L36 46"/><path ${thin} d="M6 20 H30 M4 30 H28 M8 40 H30"/>`, dp.windTurbinePreview);
planned('fluids', 'pipe-flow', ['Течение в тръба', 'Pipe flow'], ['Ламинарно и турбулентно, загуби на налягане', 'Laminar and turbulent, pressure losses'],
  `<path ${line} d="M6 24 H114 M6 56 H114"/><path ${thin} d="M30 26 Q52 40 30 54 M60 26 Q90 40 60 54 M90 26 Q112 40 90 54"/><path ${thin} d="M10 40 H24 M20 36 L24 40 L20 44"/>`, dp.pipeFlowPreview);

registerCategory({
  id: 'motors',
  title: { bg: 'Електродвигатели', en: 'Electric motors' },
  subtitle: {
    bg: 'Постояннотокови, асинхронни, синхронни и стъпкови двигатели: как полето върти ротора',
    en: 'DC, induction, synchronous and stepper motors: how the field turns the rotor',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true"><rect ${line} x="20" y="20" width="60" height="38" rx="6"/>
    <path ${thin} d="M30 20 V58 M40 20 V58 M50 20 V58 M60 20 V58 M70 20 V58"/><path ${line} d="M80 39 H104 M26 58 V66 H40 V58 M60 58 V66 H74 V58"/><rect ${line} x="40" y="12" width="20" height="8"/></svg>`,
  preview: dp.motorLibraryPreview,
});
planned('motors', 'dc-motor', ['Постояннотоков двигател', 'DC motor'], ['Котва, колектор и четки, магнити', 'Armature, commutator and brushes, magnets'],
  `<circle ${line} cx="60" cy="40" r="30"/><circle ${line} cx="60" cy="40" r="14"/><path ${line} d="M30 28 A32 32 0 0 1 42 14 M90 52 A32 32 0 0 1 78 66"/><text x="22" y="44" font-size="11" fill="currentColor">N</text><text x="92" y="44" font-size="11" fill="currentColor">S</text>`, dp.dcMotorPreview);
planned('motors', 'induction-motor', ['Асинхронен двигател', 'Induction motor'], ['Въртящо се поле, ротор тип „катерица“, хлъзгане', 'Rotating field, squirrel cage rotor, slip'],
  `<ellipse ${line} cx="34" cy="40" rx="10" ry="22"/><ellipse ${line} cx="86" cy="40" rx="10" ry="22"/><path ${thin} d="M34 18 H86 M34 62 H86 M34 26 L86 30 M34 40 L86 44 M34 54 L86 58"/>`, dp.inductionMotorPreview);
planned('motors', 'stepper-motor', ['Стъпков двигател', 'Stepper motor'], ['Стъпки, полюси и задържащ момент', 'Steps, poles and holding torque'],
  `<circle ${line} cx="60" cy="40" r="30"/>${Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return `<path ${thin} d="M${(60 + 18 * Math.cos(a)).toFixed(1)} ${(40 + 18 * Math.sin(a)).toFixed(1)} L${(60 + 28 * Math.cos(a)).toFixed(1)} ${(40 + 28 * Math.sin(a)).toFixed(1)}"/>`;
  }).join('')}<circle ${line} cx="60" cy="40" r="10"/>`, dp.stepperPreview);

registerCategory({
  id: 'structures',
  title: { bg: 'Метални конструкции', en: 'Steel structures' },
  subtitle: {
    bg: 'Ферми, рамки, кранове и мостове – напрежения и деформации с метода на крайните елементи',
    en: 'Trusses, frames, cranes and bridges – stresses and deflections with the finite element method',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true"><path ${line} d="M6 56 H114 M20 30 H100 M6 56 L20 30 L34 56 L48 30 L62 56 L76 30 L90 56 L100 30 L114 56"/>
    <path ${thin} d="M2 64 H18 M102 64 H118"/></svg>`,
  preview: dp.structureLibraryPreview,
});
planned('structures', 'truss-bridge', ['Ферма на мост', 'Truss bridge'], ['Усилия в прътите и провисване (FEM)', 'Member forces and deflection (FEM)'],
  `<path ${line} d="M6 56 H114 M20 30 H100 M6 56 L20 30 L34 56 L48 30 L62 56 L76 30 L90 56 L100 30 L114 56"/>`, dp.trussBridgePreview);
planned('structures', 'jib-crane', ['Конзолен кран', 'Jib crane'], ['Огъване, устойчивост и заваръчни шевове', 'Bending, buckling and welds'],
  `<path ${line} d="M30 74 V8 M30 14 H108 M30 40 L60 14"/><path ${thin} d="M90 14 V40 M84 40 H96 L90 50 Z"/><path ${line} d="M20 74 H40"/>`, dp.jibCranePreview);
planned('structures', 'portal-frame', ['Рамка на хале', 'Portal frame'], ['Колони и ригели, натоварване от сняг и вятър', 'Columns and rafters, snow and wind loads'],
  `<path ${line} d="M16 72 V30 L60 10 L104 30 V72"/><path ${thin} d="M24 4 V14 M40 2 V12 M80 2 V12 M96 4 V14"/><path ${thin} d="M2 40 H12 M8 36 L12 40 L8 44"/>`, dp.portalFramePreview);

// ---------------------------------------------------------------- Vehicles (models to come)
planned('mechanisms', 'differential', ['Диференциал', 'Differential'], ['Как колелата в завой се въртят с различни обороти', 'How the wheels turn at different speeds in a bend'],
  `<circle ${line} cx="60" cy="40" r="26"/><circle ${line} cx="60" cy="40" r="11"/><path ${line} d="M4 40 H34 M86 40 H116 M60 14 V4"/><path ${thin} d="M49 40 H71 M60 29 V51"/>`, vp.differentialPreview);
planned('vehicles', 'car-engine', ['Автомобилен двигател', 'Car engine'], ['Четиритактов редови двигател: бутала, колянов вал, газоразпределение', 'Four-stroke inline engine: pistons, crankshaft, valve train'],
  `<rect ${line} x="20" y="10" width="80" height="40" rx="3"/><path ${thin} d="M30 10 V50 M50 10 V50 M70 10 V50 M90 10 V50"/><path ${line} d="M14 64 H106 M30 64 L36 50 M50 64 L44 50 M70 64 L76 50 M90 64 L84 50"/>`, vp.carEnginePreview);
planned('mechanisms', 'manual-gearbox', ['Скоростна кутия', 'Manual gearbox'], ['Пет предавки, синхронизатори и превключване', 'Five gears, synchronisers and shifting'],
  `<path ${line} d="M4 30 H116 M4 58 H116"/><rect ${line} x="14" y="20" width="8" height="20"/><rect ${line} x="34" y="22" width="8" height="16"/><rect ${line} x="54" y="24" width="8" height="12"/><rect ${line} x="74" y="25" width="8" height="10"/><rect ${line} x="14" y="50" width="8" height="16"/><rect ${line} x="34" y="48" width="8" height="20"/><path ${line} d="M60 8 V2 M56 2 H64"/>`, vp.manualGearboxPreview);
planned('vehicles', 'jet-engine', ['Самолетен двигател', 'Jet engine'], ['Турбовентилаторен двигател: вентилатор, компресор, горивна камера, турбина', 'Turbofan: fan, compressor, combustor, turbine'],
  `<path ${line} d="M10 16 L96 22 L110 34 L96 46 L10 52 Z"/><path ${thin} d="M24 18 V50 M30 18 V50 M50 26 V42 M56 26 V42 M62 26 V42 M80 28 V40"/><path ${line} d="M68 30 H76 V38 H68 Z"/>`, vp.jetEnginePreview);
planned('vehicles', 'airplane', ['Самолет', 'Airplane'], ['Подемна сила, съпротивление, стабилност и управление', 'Lift, drag, stability and control'],
  `<path ${line} d="M8 40 Q14 34 26 34 H96 L112 22 L110 36 Q114 40 106 42 H26 Q14 44 8 40 Z"/><path ${line} d="M50 38 L76 64 H86 L68 38 M50 36 L72 16 H80 L66 36"/>`, vp.airplanePreview);
planned('vehicles', 'f1-car', ['Болид от Формула 1', 'Formula 1 car'], ['Притискаща сила, крила и съпротивление на въздуха', 'Downforce, wings and air drag'],
  `<path ${line} d="M8 50 H112 M14 50 L20 40 H48 L58 30 H70 L78 40 H104 L110 50"/><circle ${line} cx="30" cy="54" r="9"/><circle ${line} cx="92" cy="54" r="10"/><path ${line} d="M96 26 H116 M106 26 V38 M4 56 H22"/><path ${thin} d="M10 20 C40 14 80 14 116 18"/>`, vp.f1Preview);

// ---------------------------------------------------------------- Six models in every folder (models to come)
planned('gears', 'helical-gear', ['Косозъба предавка', 'Helical gear pair'], ['Наклонени зъби: по-тиха работа и осова сила', 'Inclined teeth: quieter running and an axial force'],
  `${gear(44, 40, 20, 14)}${gear(81, 40, 13, 9)}<path ${thin} d="M30 26 L58 54 M36 22 L62 48 M72 32 L90 50 M70 40 L84 54"/>`, mp.helicalPairPreview);
planned('gears', 'rack-pinion', ['Зъбна рейка', 'Rack and pinion'], ['Въртене в праволинейно движение – като кормилото на кола', 'Rotation into straight motion – like a car steering'],
  `${gear(60, 30, 16, 12)}<path ${line} d="M6 56 H114 M6 66 H114"/><path ${thin} d="M12 56 L15 50 H19 L22 56 M30 56 L33 50 H37 L40 56 M48 56 L51 50 H55 L58 56 M66 56 L69 50 H73 L76 56 M84 56 L87 50 H91 L94 56 M102 56 L105 50 H109 L112 56"/>`, mp.rackPinionPreview);
planned('gears', 'chain-drive', ['Верижна предавка', 'Chain drive'], ['Звездни колела и ролкова верига – като при велосипеда', 'Sprockets and a roller chain – like on a bicycle'],
  `<circle ${line} cx="30" cy="40" r="14"/><circle ${line} cx="88" cy="40" r="24"/><path ${line} d="M30 26 L88 16 M30 54 L88 64"/><circle ${thin} cx="30" cy="40" r="4"/><circle ${thin} cx="88" cy="40" r="6"/>`, mp.chainDrivePreview);
planned('mechanisms', 'cam-mechanism', ['Гърбичен механизъм', 'Cam mechanism'], ['Гърбица и повдигач: закон на движение, скорост и ускорение', 'Cam and follower: motion law, velocity and acceleration'],
  `<path ${line} d="M60 70 C36 70 34 44 46 34 C54 26 66 26 74 34 C86 44 84 70 60 70 Z"/><circle ${line} cx="60" cy="54" r="5"/><circle ${line} cx="60" cy="22" r="6"/><path ${line} d="M60 16 V2 M52 8 H68"/>`, mp.camPreview);
planned('motors', 'pmsm', ['Синхронен двигател с постоянни магнити', 'Permanent-magnet synchronous motor'], ['Магнити на ротора, синхронни обороти, висок КПД', 'Rotor magnets, synchronous speed, high efficiency'],
  `<circle ${line} cx="60" cy="40" r="30"/><circle ${line} cx="60" cy="40" r="17"/><path ${thin} d="M60 23 V57 M43 40 H77 M48 28 L72 52 M72 28 L48 52"/><text x="56" y="20" font-size="9" fill="currentColor">N</text><text x="56" y="68" font-size="9" fill="currentColor">S</text>`, mp.pmsmPreview);
planned('vehicles', 'ev-drive', ['Двигател на електромобил', 'Electric car drive'], ['Двигател, редуктор и инвертор в един блок', 'Motor, reduction gear and inverter in one unit'],
  `<rect ${line} x="10" y="30" width="50" height="30" rx="8"/><rect ${line} x="60" y="22" width="22" height="44" rx="3"/><rect ${line} x="14" y="14" width="42" height="12"/><path ${line} d="M82 50 H114"/><path ${thin} d="M8 20 C2 30 2 40 8 46"/>`, mp.evDrivePreview);
planned('motors', 'alternator', ['Генератор (алтернатор)', 'Alternator'], ['Как въртенето става електричество – индукция и токоизправяне', 'How rotation becomes electricity – induction and rectification'],
  `<circle ${line} cx="52" cy="40" r="28"/><path ${thin} d="M52 12 V68 M24 40 H80 M32 20 L72 60 M72 20 L32 60"/><rect ${line} x="80" y="30" width="10" height="20"/><path ${line} d="M90 40 H114"/>`, mp.alternatorPreview);
planned('structures', 'transmission-tower', ['Кула на далекопровод', 'Transmission tower'], ['Пространствена ферма под вятър и тежестта на проводниците', 'Space truss under wind and the weight of the conductors'],
  `<path ${line} d="M40 76 L54 6 H66 L80 76 M44 56 H76 M48 36 H72 M51 20 H69 M44 56 L72 36 M76 56 L48 36"/><path ${line} d="M20 20 H100 M28 34 H92"/><path ${thin} d="M20 20 V28 M100 20 V28 M28 34 V42 M92 34 V42"/>`, mp.towerPreview);
planned('structures', 'overhead-crane', ['Мостов кран', 'Overhead crane'], ['Главна греда, количка и провисване под товар', 'Main girder, trolley and deflection under load'],
  `<path ${line} d="M10 76 V20 M110 76 V20 M6 18 H114 M6 26 H114"/><rect ${line} x="52" y="12" width="16" height="8"/><path ${thin} d="M60 26 V52"/><path ${line} d="M54 52 H66 L60 60 Z"/>`, mp.overheadCranePreview);
// ---------------------------------------------------------------- Basics kept at six per folder (models to come)
planned('fluids', 'centrifugal-pump', ['Центробежна помпа', 'Centrifugal pump'], ['Работно колело и спирален корпус: дебит, напор и КПД', 'Impeller and volute: flow, head and efficiency'],
  `<path ${line} d="M60 14 C82 14 96 30 96 46 C96 62 82 72 60 72 C40 72 26 60 26 44 C26 28 40 18 60 18"/><circle ${thin} cx="60" cy="44" r="8"/><path ${thin} d="M60 36 C56 28 52 26 46 26 M68 44 C76 40 78 36 78 30 M60 52 C64 60 68 62 74 62 M52 44 C44 48 42 52 42 58"/><path ${line} d="M96 46 V6 M88 6 H104"/>`, bp.centrifugalPumpPreview);
planned('fluids', 'venturi', ['Разходомер на Вентури', 'Venturi meter'], ['Стеснение в тръбата: по-голяма скорост и по-ниско налягане', 'A narrowing in the pipe: higher speed and lower pressure'],
  `<path ${line} d="M4 30 H36 L52 38 H62 L100 30 H116 M4 62 H36 L52 54 H62 L100 62 H116"/><path ${thin} d="M24 30 V8 M57 38 V8 M24 8 H57"/><path ${line} d="M24 30 V14 M57 38 V24"/>`, bp.venturiPreview);
planned('fluids', 'propeller', ['Корабно витло', 'Ship propeller'], ['Тяга от въртящи се лопатки: стъпка, приплъзване и кавитация', 'Thrust from turning blades: pitch, slip and cavitation'],
  `<circle ${line} cx="60" cy="40" r="7"/><path ${line} d="M60 33 C50 20 52 8 64 6 C74 6 72 22 63 33 M67 42 C80 34 92 36 94 48 C94 58 78 56 67 46 M60 47 C70 60 68 72 56 74 C46 74 48 58 57 47 M53 38 C40 46 28 44 26 32 C26 22 42 24 53 34"/>`, bp.propellerPreview);
planned('mechanisms', 'slider-crank', ['Колянно-мотовилков механизъм', 'Slider-crank'], ['Въртене в праволинейно движение: ход, скорост и ускорение на буталото', 'Rotation into straight motion: stroke, speed and acceleration of the piston'],
  `<circle ${line} cx="30" cy="44" r="20"/><circle ${thin} cx="30" cy="44" r="4"/><circle ${line} cx="42" cy="30" r="4"/><path ${line} d="M42 30 L82 44"/><rect ${line} x="80" y="34" width="20" height="20"/><path ${thin} d="M74 30 H116 M74 58 H116"/>`, bp.sliderCrankPreview);
planned('motors', 'servo-motor', ['Серводвигател', 'Servo motor'], ['Енкодер и обратна връзка: точно положение и момент', 'Encoder and feedback: precise position and torque'],
  `<rect ${line} x="18" y="22" width="56" height="36" rx="3"/><rect ${line} x="74" y="18" width="8" height="44"/><rect ${line} x="82" y="28" width="18" height="24"/><path ${line} d="M100 40 H116"/><rect ${thin} x="8" y="28" width="10" height="24"/><path ${thin} d="M30 22 V58 M42 22 V58 M54 22 V58"/>`, bp.servoPreview);
planned('structures', 'pressure-vessel', ['Резервоар под налягане', 'Pressure vessel'], ['Обвивка, дъна и щуцер: напрежения от налягането (FEM)', 'Shell, heads and nozzle: stresses from the pressure (FEM)'],
  `<path ${line} d="M24 24 H96 C112 24 112 56 96 56 H24 C8 56 8 24 24 24 Z"/><path ${line} d="M64 24 V12 M58 12 H70 M34 56 L28 70 H48 L42 56 M86 56 L80 70 H100 L94 56"/>`, mp.pressureVesselPreview);
