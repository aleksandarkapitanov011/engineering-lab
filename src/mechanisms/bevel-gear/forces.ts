/**
 * Forces and a simplified strength check of the bevel gear pair.
 * Units: N, mm, MPa (N/mm²), N·mm internally; N·m for display.
 *
 * Forces act at the mean point of the mesh (mean cone distance R_m) and are built as 3D vectors, so the
 * bearing reactions follow from the statics of each shaft (solveShaft, shared with the gearbox): radial
 * reactions from the moment balance, the axial force taken by the bearing next to the gear.
 * Teeth: the virtual spur gear on the back cone at R_m (zᵥ = z/cos δ, module m_m), with the usual 0.85
 * factor for the lower load capacity of straight bevel gears. Shafts: bending + torsion without stress
 * concentration (covered by the low allowable stress).
 */
import type { ForceArrow, ForcesDef, ForcesResult, LabValue, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { deg } from '../../core/involute';
import { lewisY, Z_E } from '../spur-gear/forces';
import { contactRatio, solveShaft, type ShaftDef, type ShaftResult } from '../helical-bevel/forces';
import { lt } from '../../i18n';
import { ALPHA, BRG_6004, BRG_6005, BRG_6006, KEY2, KEY_IN, KEY_OUT } from './params';
import { DEFAULT_LAYOUT, type BevelLayout } from './layout';

export const ETA = 0.97;

export const MATERIALS = {
  caseHardened: { name: { bg: '18CrNiMo7-6, циментирана', en: '18CrNiMo7-6, case-hardened' } as LText, sHlim: 1500, sFlim: 500 },
  key: { sCrAllow: 100 },
  /** Allowable equivalent stress of the shafts in this preliminary check (no stress concentration). */
  shaft: { sAllow: 100 },
};

export const REQUIRED = { bending: 1.5, contact: 1.1, key: 1.0, shaft: 1.0 };

/** Standard IEC motor powers, kW. */
export const MOTOR_KW = [0.18, 0.25, 0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3];

// ------------------------------------------------------------------------------------------ vectors
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3): Vec3 => mul(a, 1 / (len(a) || 1));

/** Geometry of one design: mean pitch diameters, the mean point of the mesh and the two shafts. */
export function geometryOf(L: BevelLayout): { DM1: number; DM2: number; P_MESH: Vec3; SHAFTS: ShaftDef[] } {
  const DM1 = 2 * L.rm * Math.sin(L.delta1);
  const DM2 = 2 * L.rm * Math.sin(L.delta2);
  // Mean point on the pitch generator in the plane of the axes, on the gear side.
  const P_MESH: Vec3 = [-L.rm * Math.cos(L.delta1), L.axisY, L.rm * Math.sin(L.delta1)];
  // Shaft 1: the bearing next to the pinion (B) takes the axial force; shaft 2: A.
  const SHAFTS: ShaftDef[] = [
    {
      id: 's1',
      O: [0, L.axisY, 0],
      u: [-1, 0, 0],
      segs: L.shaft1,
      A: { s: L.brg1B, brg: BRG_6005 },
      B: { s: L.brg1A, brg: BRG_6004 },
      fixed: 'A',
      coupling: (L.key1.z0 + L.key1.z1) / 2,
    },
    {
      id: 's2',
      O: [0, L.axisY, 0],
      u: [0, 0, 1],
      segs: L.shaft2,
      A: { s: L.brg2A, brg: BRG_6006 },
      B: { s: L.brg2B, brg: BRG_6005 },
      fixed: 'A',
      coupling: (L.keyOut.z0 + L.keyOut.z1) / 2,
    },
  ];
  return { DM1, DM2, P_MESH, SHAFTS };
}
/** The default design. */
export const { DM1, DM2, P_MESH, SHAFTS } = geometryOf(DEFAULT_LAYOUT);
/** Names of the bearings in the order of SHAFTS[i].A / .B (solveShaft wants A at the smaller s). */
export const BRG_NAMES: [string, string][] = [
  ['B₁', 'A₁'],
  ['A₂', 'B₂'],
];

export interface BevelInputs {
  /** Input power, kW. */
  P: number;
  /** Input speed, min⁻¹ (signed: the direction of rotation sets the direction of Ft). */
  n1: number;
  KA: number;
}

export interface BevelForces {
  M1: number;
  M2: number;
  n2: number;
  Ft: number;
  Fr1: number;
  Fa1: number;
  v: number;
  Kv: number;
  K: number;
  /** Force on the pinion (world) and its parts. */
  onPinion: Vec3;
  parts: { t: Vec3; r: Vec3; a: Vec3 };
  zv1: number;
  zv2: number;
  sF1: number;
  sF2: number;
  sH: number;
  eps: number;
  keys: { key2: number; in: number; out: number };
  shafts: { s1: ShaftResult; s2: ShaftResult };
}

/** Pure calculation, independent of rendering (unit tested). */
export function computeBevel(inp: BevelInputs, Lay: BevelLayout = DEFAULT_LAYOUT): BevelForces {
  const { DM1, DM2, P_MESH, SHAFTS } = geometryOf(Lay);
  const { delta1: DELTA1, delta2: DELTA2, b: B, mm: MM, i: I, z1: Z1, z2: Z2 } = Lay;
  const a = deg(ALPHA);
  const n1 = inp.n1;
  const omega1 = (2 * Math.PI * Math.abs(n1)) / 60;
  const M1 = ((inp.P * 1000) / omega1) * 1000;
  const M2 = M1 * I * ETA;
  const n2 = -n1 / I;
  const Ft = (2 * M1) / DM1;
  const Fr1 = Ft * Math.tan(a) * Math.cos(DELTA1);
  const Fa1 = Ft * Math.tan(a) * Math.sin(DELTA1);
  const sh1 = SHAFTS[0];
  const w1 = mul(sh1.u, n1);
  const rel = sub(P_MESH, sh1.O);
  const radial = unit(sub(rel, mul(sh1.u, dot(rel, sh1.u))));
  const vel = unit(cross(w1, rel));
  const t = mul(vel, -Ft); // the gear resists the motion of the pinion
  const r = mul(radial, -Fr1); // towards the pinion axis
  const ax = mul(sh1.u, Fa1); // away from the apex
  const onPinion = add(add(t, r), ax);

  const v = (Math.PI * DM1 * Math.abs(n1)) / 60000;
  const Kv = (6.1 + v) / 6.1;
  const K = inp.KA * Kv;
  const zv1 = Z1 / Math.cos(DELTA1);
  const zv2 = Z2 / Math.cos(DELTA2);
  const sF1 = (K * Ft) / (0.85 * B * MM * lewisY(zv1));
  const sF2 = (K * Ft) / (0.85 * B * MM * lewisY(zv2));
  const eps = contactRatio(DM1 / (2 * Math.cos(DELTA1)), DM2 / (2 * Math.cos(DELTA2)), MM, MM, a);
  const zEps = Math.sqrt((4 - Math.min(eps, 2)) / 3);
  const ZH = Math.sqrt(2 / (Math.sin(a) * Math.cos(a)));
  const sH = Z_E * ZH * zEps * Math.sqrt((K * Ft * Math.sqrt(I * I + 1)) / (0.85 * B * DM1 * I));

  const keyStress = (M: number, d: number, k: { h: number; t1: number; L: number }): number => (2 * inp.KA * M) / (d * (k.h - k.t1) * k.L);
  const keys = { key2: keyStress(M2, 28, KEY2), in: keyStress(M1, KEY_IN.d, KEY_IN), out: keyStress(M2, KEY_OUT.d, KEY_OUT) };
  const shafts = {
    s1: solveShaft(sh1, [{ at: P_MESH, F: onPinion }], Math.abs(n1)),
    s2: solveShaft(SHAFTS[1], [{ at: P_MESH, F: mul(onPinion, -1) }], Math.abs(n2)),
  };
  return { M1, M2, n2, Ft, Fr1, Fa1, v, Kv, K, onPinion, parts: { t, r, a: ax }, zv1, zv2, sF1, sF2, sH, eps, keys, shafts };
}

// ------------------------------------------------------------------------------------------ panel
type Fmt = (v: number, d?: number) => string;
const nb: Fmt = (v, d = 0) => v.toLocaleString('bg-BG', { minimumFractionDigits: d, maximumFractionDigits: d });
const ne: Fmt = (v, d = 0) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
/** LText from one template written for both languages: `f(n, lang)` gets the number formatter. */
const LL = (f: (n: Fmt, en: boolean) => string): LText => ({ bg: f(nb, false), en: f(ne, true) });
const L = (bg: string, en: string): LText => ({ bg, en });
const life = (h: number): string => (h > 1e7 ? '> 10⁷' : nb(h));

const C_FT = '#ff5a3c';
const C_FR = '#3c9dff';
const C_FA = '#b072ff';
const C_R = '#2fbf71';

export function createForces(Lay: BevelLayout = DEFAULT_LAYOUT): ForcesDef {
  const { DM1, DM2, P_MESH, SHAFTS } = geometryOf(Lay);
  const { mm: MM, z1: Z1, z2: Z2 } = Lay;
  return {
    title: L('Сили и якостна проверка', 'Forces and strength check'),
    intro: L(
      'Избери двигател и коефициента на натоварване. Оборотите n₁ идват от плъзгача на модела. Силите се показват в 3D: на колелата и като реакции в лагерите. Проверката е опростена – за учебни цели.',
      'Choose the motor and the application factor. The speed n₁ comes from the model slider. The forces are shown in 3D: on the gears and as bearing reactions. The check is simplified – for teaching.',
    ),
    params: [
      {
        id: 'P',
        label: L('Мощност на двигателя P', 'Motor power P'),
        kind: 'choice',
        options: MOTOR_KW,
        default: 0.75,
        format: (v) => `${nb(v, 2)} kW`,
        hint: L('Стандартният ред мощности на електродвигателите (IEC).', 'The standard series of electric motor powers (IEC).'),
      },
      {
        id: 'KA',
        label: L('Коефициент на натоварване KA', 'Application factor KA'),
        kind: 'choice',
        options: [1, 1.25, 1.5, 1.75],
        default: 1.25,
        format: (v) => nb(v, 2),
        hint: L(
          '1,0 – равномерно (ел. двигател, вентилатор) · 1,25 – леки удари · 1,5 – средни · 1,75 – силни удари',
          '1.0 – uniform (electric motor, fan) · 1.25 – light shocks · 1.5 – moderate · 1.75 – heavy shocks',
        ),
      },
    ],
    groups: [
      {
        id: 'mesh',
        label: L('Зацепване', 'Mesh'),
        focus: ['shaft1', 'shaft2', 'gear2', 'key2'],
        view: { target: P_MESH, dir: [0.8, 0.75, -0.75], radius: 62 },
      },
      {
        id: 'brg',
        label: L('Реакции в лагерите', 'Bearing reactions'),
        focus: ['shaft1', 'shaft2', 'gear2', 'brg1A', 'brg1B', 'brg2A', 'brg2B'],
      },
      { id: 'all', label: L('Всички', 'All') },
    ],
    legend: [
      { color: C_FT, label: L('Ft – обиколна', 'Ft – tangential') },
      { color: C_FR, label: L('Fr – радиална', 'Fr – radial') },
      { color: C_FA, label: L('Fa – осова', 'Fa – axial') },
      { color: C_R, label: L('Реакции в лагерите', 'Bearing reactions') },
    ],
    evaluate(inputs, inputRpm): ForcesResult {
      if (inputRpm < 10) {
        return {
          values: [],
          checks: [],
          arrows: [],
          warnings: [
            {
              level: 'warn',
              text: L(
                'Задай входящи обороти n₁ > 0 с плъзгача на модела – при n = 0 моментът е неопределен.',
                'Set an input speed n₁ > 0 with the model slider – at n = 0 the torque is undefined.',
              ),
            },
          ],
        };
      }
      const r = computeBevel({ P: inputs.P, n1: inputRpm, KA: inputs.KA }, Lay);
      const CH = MATERIALS.caseHardened;
      const check = (label: LText, formula: LText, stress: number, limit: number, required: number, note?: LText): StrengthCheck => ({
        label,
        formula: lt(formula),
        stress,
        limit,
        unit: 'MPa',
        safety: limit / stress,
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(
          LL((_n, en) => (en ? `Tooth bending z₁ = ${Z1} (${CH.name.en})` : `Огъване на зъба z₁ = ${Z1} (${CH.name.bg})`)),
          LL((n) => `σF = K·Ft / (${n(0.85, 2)}·b·mₘ·Y) , zv = ${n(r.zv1, 1)}`),
          r.sF1,
          CH.sFlim,
          REQUIRED.bending,
          L(
            'Коничното колело се смята като цилиндрично на допълнителния конус (zv = z/cos δ) при средното конусно разстояние; 0,85 отчита по-малката му товароносимост.',
            'A bevel gear is checked as a spur gear on the back cone (zv = z/cos δ) at the mean cone distance; 0.85 accounts for its lower load capacity.',
          ),
        ),
        check(
          LL((_n, en) => (en ? `Tooth bending z₂ = ${Z2} (${CH.name.en})` : `Огъване на зъба z₂ = ${Z2} (${CH.name.bg})`)),
          LL((n) => `σF = K·Ft / (${n(0.85, 2)}·b·mₘ·Y) , zv = ${n(r.zv2, 1)}`),
          r.sF2,
          CH.sFlim,
          REQUIRED.bending,
        ),
        check(
          L(`Контактно напрежение (${CH.name.bg})`, `Contact stress (${CH.name.en})`),
          LL((n) => `σH = ZE·ZH·Zε·√(K·Ft·√(u²+1) / (${n(0.85, 2)}·b·dₘ₁·u))`),
          r.sH,
          CH.sHlim,
          REQUIRED.contact,
        ),
        check(
          L(`Смачкване на шпонка ${KEY2.b}×${KEY2.h}×${KEY2.L} (колело z₂)`, `Key ${KEY2.b}×${KEY2.h}×${KEY2.L} crushing (gear z₂)`),
          L('σсм = 2·KA·M₂ / (d·(h − t₁)·l)', 'σc = 2·KA·M₂ / (d·(h − t₁)·l)'),
          r.keys.key2,
          MATERIALS.key.sCrAllow,
          REQUIRED.key,
        ),
        check(
          L(`Смачкване на шпонка ${KEY_IN.b}×${KEY_IN.h}×${KEY_IN.L} (входящ край)`, `Key ${KEY_IN.b}×${KEY_IN.h}×${KEY_IN.L} crushing (input end)`),
          L('σсм = 2·KA·M₁ / (d·(h − t₁)·l)', 'σc = 2·KA·M₁ / (d·(h − t₁)·l)'),
          r.keys.in,
          MATERIALS.key.sCrAllow,
          REQUIRED.key,
        ),
        check(
          L(`Смачкване на шпонка ${KEY_OUT.b}×${KEY_OUT.h}×${KEY_OUT.L} (изходящ край)`, `Key ${KEY_OUT.b}×${KEY_OUT.h}×${KEY_OUT.L} crushing (output end)`),
          L('σсм = 2·KA·M₂ / (d·(h − t₁)·l)', 'σc = 2·KA·M₂ / (d·(h − t₁)·l)'),
          r.keys.out,
          MATERIALS.key.sCrAllow,
          REQUIRED.key,
        ),
      ];
      const shaftName = [L('Вал 1', 'Shaft 1'), L('Вал 2', 'Shaft 2')];
      (['s1', 's2'] as const).forEach((id, i) => {
        const c = r.shafts[id].crit;
        checks.push(
          check(
            LL((n, en) =>
              en ? `${shaftName[i].en} – bending + torsion, ø${c.d} at z = ${n(c.s)} mm` : `${shaftName[i].bg} – огъване + усукване, ø${c.d} при z = ${n(c.s)} mm`,
            ),
            LL((n) => `σeq = KA·32·√(M² + ${n(0.75, 2)}·T²) / (π·d³) , M = ${n(c.M / 1000, 1)}, T = ${n(c.T / 1000, 1)} N·m`),
            inputs.KA * c.sEq,
            MATERIALS.shaft.sAllow,
            REQUIRED.shaft,
            i === 0
              ? L(
                  'z е разстоянието от върха на конусите по оста на вала. Концентрацията на напрежения при стъпалата и каналите не е отчетена – затова допустимото е ниско.',
                  'z is the distance from the cone apex along the shaft axis. Stress concentration at steps and keyways is not included – hence the low allowable stress.',
                )
              : undefined,
          ),
        );
      });

      // ----- warnings
      const warnings: LabWarning[] = [];
      const failed = checks.filter((c) => c.safety < c.required);
      if (failed.length === 0) {
        warnings.push({ level: 'ok', text: L('Всички проверки минават при тези мощност и обороти.', 'All checks pass at this power and speed.') });
      } else {
        for (const c of failed) {
          warnings.push({ level: 'error', text: LL((n, en) => `${en ? c.label.en : c.label.bg}: S = ${n(c.safety, 2)} < ${n(c.required, 1)}.`) });
        }
        warnings.push({
          level: 'info',
          text: L(
            'Как да се поправи: по-слаб двигател, по-високи обороти при същата мощност (по-малък момент), по-голям модул или ширина, по-дълга шпонка.',
            'How to fix it: a smaller motor, a higher speed at the same power (less torque), a larger module or face width, a longer key.',
          ),
        });
      }
      const s = r.shafts;
      const minLife = Math.min(s.s1.A.L10h, s.s1.B.L10h, s.s2.A.L10h, s.s2.B.L10h);
      if (minLife < 10000) {
        warnings.push({
          level: 'warn',
          text: LL((n, en) => (en ? `The life of a bearing is below 10,000 h (${n(minLife)} h).` : `Ресурсът на лагер е под 10 000 h (${n(minLife)} h).`)),
        });
      }
      warnings.push({
        level: 'info',
        text: LL((n, en) =>
          en
            ? `The pinion is overhung: bearing B₁ next to it takes ${n(s.s1.A.Fr)} N – more than the whole tooth force (${n(len(r.onPinion))} N), while A₁ is pulled the other way.`
            : `Колелото z₁ е конзолно: лагер B₁ до него поема ${n(s.s1.A.Fr)} N – повече от цялата сила в зъба (${n(len(r.onPinion))} N), а A₁ е натоварен в обратна посока.`,
        ),
      });

      // ----- 3D arrows
      const fN = (v: number): string => `${nb(v)} N`;
      const comp = (v: Vec3, color: string, label: string): ForceArrow => ({ at: P_MESH, dir: v, magnitude: len(v), label, color, group: 'mesh' });
      const p = r.parts;
      const arrows: ForceArrow[] = [
        comp(mul(p.t, -1), C_FT, `Ft₂ = ${fN(r.Ft)}`),
        comp(mul(p.r, -1), C_FA, `Fa₂ = ${fN(r.Fr1)}`),
        comp(mul(p.a, -1), C_FR, `Fr₂ = ${fN(r.Fa1)}`),
        comp(p.t, C_FT, 'Ft₁'),
        comp(p.r, C_FR, 'Fr₁'),
        comp(p.a, C_FA, 'Fa₁'),
      ];
      SHAFTS.forEach((sh, i) => {
        const res = r.shafts[sh.id as 's1' | 's2'];
        (['A', 'B'] as const).forEach((key, k) => {
          const b = res[key];
          const D = sh[key].brg.D;
          const at = add(sh.O, mul(sh.u, b.s));
          arrows.push({ at, dir: b.R, magnitude: b.Fr, label: `R${BRG_NAMES[i][k]} = ${fN(b.Fr)}`, color: C_R, mode: 'to', gap: D / 2 + 1, labelAt: 0.45, group: 'brg' });
          if (b.Fa > 0) {
            const top = add(at, [0, D / 2 + 5, 0]);
            arrows.push({
              at: top,
              dir: mul(sh.u, Math.sign(res.axial)),
              magnitude: b.Fa,
              label: `Fa,${BRG_NAMES[i][k]} = ${fN(b.Fa)}`,
              color: C_R,
              mode: 'to',
              gap: sh[key].brg.B / 2 + 1,
              labelAt: 0.3,
              group: 'brg',
            });
          }
        });
      });

      const rows: LabValue[] = [
        { label: L('Моменти M₁ / M₂', 'Torques M₁ / M₂'), value: `${nb(r.M1 / 1000, 1)} / ${nb(r.M2 / 1000, 1)} N·m` },
        { label: L('Обороти n₁ / n₂', 'Speeds n₁ / n₂'), value: `${nb(inputRpm)} / ${nb(Math.abs(r.n2))} min⁻¹` },
        { label: L('Обиколна сила Ft = 2M₁/dₘ₁', 'Tangential force Ft = 2M₁/dₘ₁'), value: fN(r.Ft) },
        { label: L('Fr₁ = Ft·tg α·cos δ₁ = Fa₂', 'Fr₁ = Ft·tan α·cos δ₁ = Fa₂'), value: fN(r.Fr1) },
        { label: L('Fa₁ = Ft·tg α·sin δ₁ = Fr₂', 'Fa₁ = Ft·tan α·sin δ₁ = Fr₂'), value: fN(r.Fa1) },
        { label: L('Средни диаметри dₘ₁ / dₘ₂, модул mₘ', 'Mean diameters dₘ₁ / dₘ₂, module mₘ'), value: `${nb(DM1, 1)} / ${nb(DM2, 1)} mm, ${nb(MM, 2)} mm` },
        { label: L('Скорост v / Kv', 'Speed v / Kv'), value: `${nb(r.v, 2)} m/s / ${nb(r.Kv, 2)}` },
        { label: L('Вал 1: RB₁ / RA₁ / осова', 'Shaft 1: RB₁ / RA₁ / axial'), value: `${nb(s.s1.A.Fr)} / ${nb(s.s1.B.Fr)} / ${nb(Math.abs(s.s1.axial))} N` },
        { label: L('Вал 2: RA₂ / RB₂ / осова', 'Shaft 2: RA₂ / RB₂ / axial'), value: `${nb(s.s2.A.Fr)} / ${nb(s.s2.B.Fr)} / ${nb(Math.abs(s.s2.axial))} N` },
        {
          label: LL((_n, en) => `${en ? 'Life L10h' : 'Ресурс L10h'}: ${s.s1.A.code} / ${s.s1.B.code} / ${s.s2.A.code} / ${s.s2.B.code}`),
          value: `${life(s.s1.A.L10h)} / ${life(s.s1.B.L10h)} / ${life(s.s2.A.L10h)} / ${life(s.s2.B.L10h)} h`,
        },
        { label: L('Препокриване εα (еквивалентни колела), η', 'Contact ratio εα (virtual gears), η'), value: `${nb(r.eps, 2)}, ${nb(ETA, 2)}` },
      ];
      return { values: rows, checks, arrows, warnings };
    },
  };
}
