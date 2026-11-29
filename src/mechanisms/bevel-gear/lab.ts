/**
 * Parameter lab for the bevel gear pair: module, tooth counts and face width. Every change regenerates
 * the 3D model (the shafts slide so the gears stay at the common apex) and runs the design checks of a
 * straight bevel pair: undercut of the virtual gear, b ≤ Rₑ/3, contact ratio, room for the bore of z₂.
 */
import type { LabDef, LabWarning, LText, Mechanism } from '../../core/types';
import { contactRatio } from '../helical-bevel/forces';
import { DEFAULT_CONFIG, layoutFor, MODULES, type BevelLayout } from './layout';
import { SHAFT2 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
type Fmt = (v: number, d?: number) => string;
const nb: Fmt = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');
const ne: Fmt = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString();
/** LText from one template for both languages (gets the number formatter). */
const LL = (f: (n: Fmt) => string, g: (n: Fmt) => string): LText => ({ bg: f(nb), en: g(ne) });
const deg = (r: number): number => (r * 180) / Math.PI;
/** Smallest number of teeth of a spur gear without undercut (α = 20°): 2/sin²α. */
const Z_LIM = 2 / Math.sin((20 * Math.PI) / 180) ** 2;

export function createLab(build: (L: BevelLayout) => Mechanism): LabDef {
  return {
    title: L('Лаборатория: параметри', 'Lab: parameters'),
    intro: L(
      'Промени модула, броя на зъбите и ширината и виж как се променя коничната двойка. Валовете се плъзгат по осите си, така че върховете на конусите винаги съвпадат. Проверките отдолу показват кога проектът става неправилен.',
      'Change the module, the tooth counts and the face width and see how the bevel pair changes. The shafts slide along their axes so that the cone apexes always meet. The checks below show when the design goes wrong.',
    ),
    params: [
      {
        id: 'm',
        label: L('Модул mₑ (външен)', 'Outer module mₑ'),
        kind: 'choice',
        options: MODULES,
        default: DEFAULT_CONFIG.m,
        format: (v) => `${nb(v)} mm`,
        hint: L('Стандартен ред по ISO 54, на широкия край на зъба', 'ISO 54 standard series, at the wide end of the tooth'),
      },
      { id: 'z1', label: L('Зъби на малкото колело z₁', 'Pinion teeth z₁'), kind: 'range', min: 9, max: 30, step: 1, default: DEFAULT_CONFIG.z1, format: (v) => String(v) },
      { id: 'z2', label: L('Зъби на голямото колело z₂', 'Gear teeth z₂'), kind: 'range', min: 12, max: 60, step: 1, default: DEFAULT_CONFIG.z2, format: (v) => String(v) },
      {
        id: 'b',
        label: L('Ширина на зъба b', 'Face width b'),
        kind: 'range',
        min: 8,
        max: 28,
        step: 1,
        default: DEFAULT_CONFIG.b,
        format: (v) => `${v} mm`,
        hint: L('Обикновено b ≤ Rₑ/3 и b ≤ 10·m', 'Usually b ≤ Rₑ/3 and b ≤ 10·m'),
      },
    ],
    presets: [
      { label: L('Стандарт 16/40', 'Standard 16/40'), values: { m: 2.5, z1: 16, z2: 40, b: 16 } },
      { label: L('Подрязване z₁ = 10', 'Undercut z₁ = 10'), values: { m: 2.5, z1: 10, z2: 40, b: 16 } },
      { label: L('Твърде широк зъб', 'Face too wide'), values: { m: 2.5, z1: 16, z2: 40, b: 26 } },
      { label: L('Ъглова двойка i = 1', 'Mitre gears i = 1'), values: { m: 3, z1: 26, z2: 26, b: 18 } },
      { label: L('Голямо i = 4', 'Large i = 4'), values: { m: 2, z1: 14, z2: 56, b: 16 } },
      { label: L('Колелото не побира отвора', 'No room for the bore'), values: { m: 2, z1: 16, z2: 24, b: 12 } },
    ],
    evaluate(v) {
      const cfg = { m: v.m, z1: Math.round(v.z1), z2: Math.round(v.z2), b: Math.round(v.b) };
      const Lay = layoutFor(cfg);
      const { m, z1, z2, b } = cfg;
      const warnings: LabWarning[] = [];
      const a = (20 * Math.PI) / 180;
      const dm1 = 2 * Lay.rm * Math.sin(Lay.delta1);
      const dm2 = 2 * Lay.rm * Math.sin(Lay.delta2);
      const eps = contactRatio(dm1 / (2 * Math.cos(Lay.delta1)), dm2 / (2 * Math.cos(Lay.delta2)), Lay.mm, Lay.mm, a);

      // Undercut is judged on the virtual gear on the back cone.
      for (const [zv, z, name] of [
        [Lay.zv1, z1, 'z₁'],
        [Lay.zv2, z2, 'z₂'],
      ] as const) {
        if (zv < Z_LIM - 1e-6) {
          const strong = zv < 14;
          warnings.push({
            level: strong ? 'error' : 'warn',
            text: LL(
              (n) =>
                `${strong ? 'Подрязване' : 'Леко подрязване'} на ${name}: еквивалентното колело има zᵥ = z/cos δ = ${n(zv, 1)} зъба (без подрязване са нужни ≥ ${n(Z_LIM, 1)}${strong ? '' : ', на практика се допуска до ≈ 14'}). Истинските зъби са ${z}.`,
              (n) =>
                `${strong ? 'Undercut' : 'Slight undercut'} of ${name}: the virtual gear has zᵥ = z/cos δ = ${n(zv, 1)} teeth (≥ ${n(Z_LIM, 1)} are needed without undercut${strong ? '' : ', about 14 is accepted in practice'}). The real gear has ${z}.`,
            ),
          });
        }
      }
      // Face width: the teeth get too small at the toe.
      const bMax = Math.min(Lay.re / 3, 10 * m);
      if (b > bMax + 1e-6) {
        warnings.push({
          level: b > 0.4 * Lay.re ? 'error' : 'warn',
          text: LL(
            (n) => `Твърде широк зъб: b = ${b} mm > min(Rₑ/3, 10·m) = ${n(bMax, 1)} mm. При тесния край зъбите стават твърде малки, а натоварването се събира в единия край.`,
            (n) => `Face too wide: b = ${b} mm > min(Rₑ/3, 10·m) = ${n(bMax, 1)} mm. At the toe the teeth get too small and the load gathers at one end.`,
          ),
        });
      }
      // Contact ratio of the virtual gears.
      if (eps < 1) {
        warnings.push({ level: 'error', text: LL((n) => `εα = ${n(eps)} < 1: има моменти без зъби в контакт.`, (n) => `εα = ${n(eps)} < 1: there are moments with no teeth in contact.`) });
      } else if (eps < 1.2) {
        warnings.push({ level: 'warn', text: LL((n) => `εα = ${n(eps)} < 1,2: работата е шумна.`, (n) => `εα = ${n(eps)} < 1.2: the drive is noisy.`) });
      }
      // Bore of the gear z₂ (ø28 with the key 8×7).
      if (Lay.rim2 < 2 * m) {
        warnings.push({
          level: 'error',
          text: LL(
            (n) =>
              `Голямото колело е твърде малко за отвор ø${SHAFT2[0][2]} с шпонков канал: при тесния край под зъбите остават ${n(Math.max(Lay.rim2, 0), 1)} mm (< 2·m = ${n(2 * m, 1)}). Увеличи z₂ или модула.`,
            (n) =>
              `The gear is too small for a ø${SHAFT2[0][2]} bore with a keyway: at the toe only ${n(Math.max(Lay.rim2, 0), 1)} mm remain under the teeth (< 2·m = ${n(2 * m, 1)}). Increase z₂ or the module.`,
          ),
        });
      }
      if (Lay.core1 < 8) {
        warnings.push({
          level: 'warn',
          text: LL(
            (n) => `Сърцевината под зъбите на вал-колелото е само ø${n(2 * Lay.core1, 1)} mm: валът ще се огъва. Увеличи z₁ или модула.`,
            (n) => `The core under the pinion teeth is only ø${n(2 * Lay.core1, 1)} mm: the shaft will bend. Increase z₁ or the module.`,
          ),
        });
      }
      if (z2 < z1) {
        warnings.push({
          level: 'warn',
          text: L('z₂ < z₁: предавката ускорява. Обикновено коничната двойка намалява оборотите.', 'z₂ < z₁: the drive speeds up. Usually a bevel pair reduces the speed.'),
        });
      }
      if (z2 / z1 > 6) {
        warnings.push({
          level: 'warn',
          text: LL(
            (n) => `i = ${n(z2 / z1)} е много за конична двойка (обикновено до 5…6): голямото колело става огромно, а малкото – слабо.`,
            (n) => `i = ${n(z2 / z1)} is a lot for a bevel pair (usually up to 5…6): the gear becomes huge and the pinion weak.`,
          ),
        });
      }
      warnings.push({
        level: 'info',
        text: LL(
          (n) => `Малкото колело е вал-зъбно колело: при тесния край петите на зъбите са на ${n(Lay.rootToe1, 1)} mm от оста – няма място за отвор с шпонка.`,
          (n) => `The pinion is a pinion shaft: at the toe the tooth roots are ${n(Lay.rootToe1, 1)} mm from the axis – there is no room for a bore with a key.`,
        ),
      });
      if (!warnings.some((w) => w.level === 'error' || w.level === 'warn')) {
        warnings.unshift({ level: 'ok', text: L('Всички проверки минават – двойката е проектирана правилно.', 'All checks pass – the pair is designed correctly.') });
      }

      const values = [
        { label: L('Ъгли на конусите δ₁ / δ₂', 'Cone angles δ₁ / δ₂'), value: `${nb(deg(Lay.delta1), 2)}° / ${nb(deg(Lay.delta2), 2)}°` },
        { label: L('dₑ₁ / dₑ₂', 'dₑ₁ / dₑ₂'), value: `${nb(Lay.de1)} / ${nb(Lay.de2)} mm` },
        { label: L('dₐₑ₁ / dₐₑ₂', 'dₐₑ₁ / dₐₑ₂'), value: `${nb(Lay.dae1)} / ${nb(Lay.dae2)} mm` },
        { label: L('Конусно разстояние Rₑ / Rₑ/3', 'Cone distance Rₑ / Rₑ/3'), value: `${nb(Lay.re)} / ${nb(Lay.re / 3)} mm` },
        { label: L('Среден модул mₘ', 'Mean module mₘ'), value: `${nb(Lay.mm)} mm` },
        { label: L('Предавателно отношение i', 'Gear ratio i'), value: nb(z2 / z1) },
        { label: L('Еквивалентни зъби zᵥ₁ / zᵥ₂', 'Virtual teeth zᵥ₁ / zᵥ₂'), value: `${nb(Lay.zv1, 1)} / ${nb(Lay.zv2, 1)}` },
        { label: L('Препокриване εα', 'Contact ratio εα'), value: nb(eps) },
        { label: L('Монтажни разстояния', 'Mounting distances'), value: `${nb(Lay.mountA1, 1)} / ${nb(Lay.mountA2, 1)} mm` },
      ];
      return { values, warnings, mechanism: build(Lay) };
    },
  };
}

