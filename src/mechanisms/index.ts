/**
 * Catalogue: folders and the entries in them, in the two parts of the home screen – the complex models (the
 * track bike, the fighter jet and the formula car) and the basics (the gear drives and the machine element library). Only models that can be opened are listed. To add a mechanism:
 * create a folder next to `spur-gear/` that exports a `Mechanism` (with its `category`), import it here and
 * register it. The app shell never needs to change.
 */
import { registerCategory, registerEntry } from '../core/registry';
import { spurGear } from './spur-gear';
import { helicalBevel } from './helical-bevel';
import { bevelGearPair } from './bevel-gear';
import { superbike } from './superbike';
import { fighterJet } from './fighter-jet';
import { formulaCar } from './formula-car';
import { gearLibraryPreview } from './libraryPreviews';
import { boltedJoint } from './bolted-joint';
import { fastenersPreview } from './bolted-joint/preview';
import { keyedHub } from './keyed-hub';
import { keysPreview } from './keyed-hub/preview';
import { gearShaft } from './gear-shaft';
import { shaftsPreview } from './gear-shaft/preview';
import { bearingUnit } from './bearing-unit';
import { bearingsPreview } from './bearing-unit/preview';
import { jawCoupling } from './jaw-coupling';
import { couplingsPreview } from './jaw-coupling/preview';
import { vBeltDrive } from './v-belt-drive';
import { beltChainPreview } from './v-belt-drive/preview';
import { chainDrive } from './chain-drive';
import { wormGearbox } from './worm-gearbox';
import { reliefValve } from './relief-valve';
import { screwJack } from './screw-jack';
import { pressFit } from './press-fit';
import { splinedHub } from './splined-hub';
import { plainBearing } from './plain-bearing';
import { springsPreview } from './relief-valve/preview';
import { rootsBlower } from './roots-blower';
import { carPartsPreview } from './roots-blower/preview';
import { turbocharger } from './turbocharger';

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
    bg: 'Зъбни предавки и редуктори: цилиндрични, конични, цилиндрично-конични и червячни',
    en: 'Gear drives and gearboxes: spur, bevel, helical-bevel and worm',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">${gear(44, 40, 20, 14)}${gear(81, 40, 13, 9)}
    <circle ${line} cx="44" cy="40" r="5"/><circle ${line} cx="81" cy="40" r="4"/></svg>`,
  // A small library of gear drive types, not one of the models inside.
  preview: gearLibraryPreview,
});

// The machine element library of Learn basics: one folder per element, each model with a lesson at three levels.
registerCategory({
  id: 'fasteners',
  title: { bg: 'Болтове и резби', en: 'Bolts and threads' },
  subtitle: {
    bg: 'Резба, затягане, предварителна сила, диаграмата на болтовото съединение и ходовият винт',
    en: 'Threads, tightening, preload, the joint diagram of a bolted joint and the power screw',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <path ${line} d="M30 22 H54 V32 H30 Z M36 32 V66 M48 32 V66"/>
    <path ${thin} d="M36 44 L48 41 M36 50 L48 47 M36 56 L48 53 M36 62 L48 59"/>
    <path ${line} d="M70 40 L78 30 H94 L102 40 L94 50 H78 Z"/><circle ${line} cx="86" cy="40" r="6"/>
  </svg>`,
  preview: fastenersPreview,
});

registerCategory({
  id: 'shaft-hub',
  title: { bg: 'Шпонки и шлицове', en: 'Keys and splines' },
  subtitle: {
    bg: 'Как главина предава момент на вал: шпонки, шлицове, натиск и пресови сглобки',
    en: 'How a hub passes torque to a shaft: keys, splines, bearing pressure and interference fits',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <circle ${line} cx="40" cy="42" r="24"/><circle ${line} cx="40" cy="42" r="12"/><path ${line} d="M36 31 V22 H44 V31"/>
    <path ${line} d="M74 30 H104 V54 H74 Z"/><path ${thin} d="M74 38 H104 M74 46 H104"/>
  </svg>`,
  preview: keysPreview,
});

registerCategory({
  id: 'shafts',
  title: { bg: 'Валове', en: 'Shafts' },
  subtitle: {
    bg: 'Вал на две опори: товари, реакции, огъване и усукване, диаметър, коравина',
    en: 'A shaft on two bearings: loads, reactions, bending and torsion, diameter, stiffness',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <path ${line} d="M10 36 H110 V44 H10 Z"/><path ${line} d="M44 20 H58 V60 H44 Z"/>
    <path ${line} d="M24 44 L18 56 H30 Z"/><path ${line} d="M96 44 L90 56 H102 Z"/>
  </svg>`,
  preview: shaftsPreview,
});

registerCategory({
  id: 'bearings',
  title: { bg: 'Лагери', en: 'Bearings' },
  subtitle: {
    bg: 'Неподвижна и плаваща опора: товари, еквивалентен товар, живот, топлинно удължение',
    en: 'Locating and floating supports: loads, equivalent load, life, thermal growth',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <circle ${line} cx="60" cy="40" r="30"/><circle ${line} cx="60" cy="40" r="14"/>
    <circle ${line} cx="60" cy="18" r="6"/><circle ${line} cx="60" cy="62" r="6"/><circle ${line} cx="38" cy="40" r="6"/><circle ${line} cx="82" cy="40" r="6"/>
  </svg>`,
  preview: bearingsPreview,
});

registerCategory({
  id: 'couplings',
  title: { bg: 'Съединители', en: 'Couplings' },
  subtitle: {
    bg: 'Еластичен съединител между двигател и помпа: момент, коефициент на режима, несъосност',
    en: 'A flexible coupling between a motor and a pump: torque, operating factor, misalignment',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <path ${line} d="M10 34 H32 V46 H10 M88 34 H110 V46 H88"/>
    <path ${line} d="M32 20 H54 V60 H32 Z M66 20 H88 V60 H66 Z"/><path ${line} d="M54 26 H60 V54 H54 M66 26 H60"/>
  </svg>`,
  preview: couplingsPreview,
});

registerCategory({
  id: 'belt-chain',
  title: { bg: 'Ремъчни и верижни предавки', en: 'Belt and chain drives' },
  subtitle: {
    bg: 'Клинови ремъци към вентилатор и ролкова верига към транспортьор: отношение, брой ремъци, опъване, стъпка, провисване',
    en: 'V-belts to a fan and a roller chain to a conveyor: ratio, number of belts, tension, pitch, sag',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <circle ${line} cx="34" cy="40" r="22"/><circle ${line} cx="92" cy="40" r="14"/>
    <circle ${thin} cx="34" cy="40" r="5"/><circle ${thin} cx="92" cy="40" r="4"/>
    <path ${line} d="M33 18 L92 26 M33 62 L92 54"/>
  </svg>`,
  preview: beltChainPreview,
});

registerCategory({
  id: 'springs',
  title: { bg: 'Пружини', en: 'Springs' },
  subtitle: {
    bg: 'Винтова натискна пружина в предпазен клапан: коравина, предварителна сила, напрежение, блокова дължина, изкълчване',
    en: 'A helical compression spring in a relief valve: rate, preload, stress, solid length, buckling',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <path ${line} d="M40 70 H80 M40 10 H80"/>
    <path ${line} d="M44 66 L76 60 M44 56 L76 50 M44 46 L76 40 M44 36 L76 30 M44 26 L76 20 M44 16 L76 12"/>
    <path ${thin} d="M44 66 L44 56 M76 60 L76 50 M44 56 L44 46 M76 50 L76 40 M44 46 L44 36 M76 40 L76 30 M44 36 L44 26 M76 30 L76 20 M44 26 L44 16"/>
  </svg>`,
  preview: springsPreview,
});

registerCategory({
  id: 'car-parts',
  title: { bg: 'Части за коли', en: 'Car parts' },
  subtitle: {
    bg: 'Компресор с ремък и турбокомпресор: как двигателят получава повече въздух, налягане, температура, мощност',
    en: 'A belt-driven supercharger and a turbocharger: how an engine gets more air, boost, temperature, power',
  },
  thumbnail: `<svg viewBox="0 0 120 80" aria-hidden="true">
    <path ${line} d="M12 50 V40 L30 36 L44 20 H76 L92 36 L108 40 V50 H98 M80 50 H40 M22 50 H12"/>
    <circle ${line} cx="31" cy="52" r="9"/><circle ${line} cx="89" cy="52" r="9"/><path ${thin} d="M34 36 H88 M60 20 V36"/>
  </svg>`,
  preview: carPartsPreview,
});


// ---------------------------------------------------------------- Models

registerEntry(spurGear);
registerEntry(bevelGearPair);
registerEntry(helicalBevel);
registerEntry(wormGearbox);
registerEntry(boltedJoint);
registerEntry(keyedHub);
registerEntry(gearShaft);
registerEntry(bearingUnit);
registerEntry(plainBearing);
registerEntry(jawCoupling);
registerEntry(vBeltDrive);
registerEntry(chainDrive);
registerEntry(reliefValve);
registerEntry(rootsBlower);
registerEntry(turbocharger);
registerEntry(screwJack);
registerEntry(pressFit);
registerEntry(splinedHub);
registerEntry(superbike);
registerEntry(fighterJet);
registerEntry(formulaCar);
