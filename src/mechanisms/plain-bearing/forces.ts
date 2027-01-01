/**
 * Forces in the plain bearing, drawn on the model at rest. The load pushes the journal down (or, turned round,
 * towards the cap); the oil film pushes back with its pressure round the loaded shell – the arrows stand for the
 * pressure at the middle of the width, the longest at its peak, and together they carry the load. The film is not
 * under the load but off it by the attitude angle, in the direction of rotation. The oil also drags on both faces
 * with the small friction force μ·F. The housing takes the load into its foot; the cap bolts only close it – unless
 * the load is towards the cap. The oil ring hangs on the top of the shaft with its weight alone.
 *
 * Angles and directions as in film.ts: ψ from straight up towards +z, the shaft turns about +x.
 */
import type { ForceArrow, ForcesDef, LabWarning, LText, StrengthCheck, Vec3 } from '../../core/types';
import { lt } from '../../i18n';
import { dirAt, filmOf, turnAt, type LoadDir } from './film';
import { CAP_BOLT, D, HOUSING, LIMITS, RING, RING_DROP, SHELL, analyse, liningYield, type PlainBearing } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const kN = (v: number, d = 1): string => nb(v / 1000, d);
const kNe = (v: number, d = 1): string => ne(v / 1000, d);

export const COLORS = { load: '#ff5a3c', film: '#3fb6ff', friction: '#ff8fb3', support: '#3ddc84', bolt: '#b48cff', ring: '#ffb020' };

/** The oil ring: brass 8.5 g/cm³ round its mean diameter, kg. */
export const RING_MASS = (Math.PI * (RING.innerD + RING.section) * RING.section * RING.width * 8.5e-6);

const R = D / 2;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]];
const at = (r: number, psi: number, x = 0): Vec3 => add([x, 0, 0], dirAt(psi), r);
/** Degrees of ψ from the bottom (or the top), with the side it lies to. */
const fromLoad = (psi: number, psiLoad: number): number => Math.abs(((psi - psiLoad) * 180) / Math.PI);

/** The film pressure arrows: every 10° where the pressure at mid-width is worth drawing, with their ψ and p. */
export function filmArrows(j: PlainBearing, dir: LoadDir): { psi: number; p: number }[] {
  const f = filmOf(j, dir);
  const out: { psi: number; p: number }[] = [];
  for (let k = 0; k < 36; k++) {
    const psi = f.psiWide + (k * Math.PI) / 18;
    const p = f.p(psi, 0);
    if (p > 0.04 * f.pMax) out.push({ psi, p });
  }
  return out;
}

export function createForces(j0: PlainBearing): ForcesDef {
  return {
    title: L('Сили в лагера', 'Forces in the bearing'),
    intro: L(
      'Товарът натиска вала надолу; маслото го носи с налягането си около долната вложка – стрелките са налягането в средата на ширината, най-дълга е при върха му, а заедно носят товара. Масленият слой не е точно под товара, а изместен по посоката на въртене. Маслото влачи и двете повърхности с малката сила на триене μ·F. Корпусът предава товара на основата; болтовете на капака само го затварят – освен ако товарът е към капака.',
      'The load pushes the shaft down; the oil carries it with its pressure round the lower shell – the arrows are the pressure at the middle of the width, the longest at its peak, and together they carry the load. The film is not right under the load but moved round in the direction of rotation. The oil also drags on both faces with the small friction force μ·F. The housing takes the load to its foot; the cap bolts only close it – unless the load is towards the cap.',
    ),
    legend: [
      { color: COLORS.load, label: L('Товар F', 'Load F') },
      { color: COLORS.film, label: L('Налягане в маслото (дължината ~ p)', 'Pressure of the oil (length ~ p)') },
      { color: COLORS.friction, label: L('Триене на маслото', 'Friction of the oil') },
      { color: COLORS.support, label: L('Опори', 'Supports') },
      { color: COLORS.bolt, label: L('Болтове на капака', 'Cap bolts') },
      { color: COLORS.ring, label: L('Масленият пръстен', 'The oil ring') },
    ],
    groups: [
      { id: 'shaft', label: L('На вала', 'On the shaft'), focus: ['shaft'], view: { target: [0, -15, 0], dir: [1, 0.18, 0.22], radius: 105 } },
      { id: 'shell', label: L('На вложката', 'On the shell'), focus: ['shellLower', 'shellUpper'], view: { target: [0, -15, 0], dir: [1, 0.18, 0.22], radius: 105 } },
      { id: 'housing', label: L('На корпуса', 'On the housing'), focus: ['base'], view: { target: [0, -60, 0], dir: [1, 0.3, 0.35], radius: 190 } },
      { id: 'cap', label: L('Болтовете на капака', 'The cap bolts'), focus: ['cap', 'bolts'], view: { target: [0, 20, 0], dir: [1, 0.45, 0.35], radius: 170 } },
      { id: 'ring', label: L('Пръстенът', 'The ring'), focus: ['ring', 'shaft'], view: { target: [0, -15, 0], dir: [1, 0.18, 0.22], radius: 115 } },
      { id: 'all', label: L('Всички', 'All') },
    ],
    params: [
      { id: 'load', label: L('Товар F', 'Load F'), kind: 'range', min: 2, max: 30, step: 1, default: j0.cfg.load / 1000, format: (v) => `${nb(v, 0)} kN` },
      { id: 'rpm', label: L('Обороти n', 'Speed n'), kind: 'range', min: 100, max: 3000, step: 50, default: j0.cfg.rpm, format: (v) => `${nb(v, 0)} min⁻¹` },
      {
        id: 'dir',
        label: L('Товарът е', 'The load is'),
        kind: 'choice',
        options: [0, 1],
        default: 0,
        format: (v) => lt(v ? L('към капака', 'towards the cap') : L('към основата', 'into the base')),
      },
    ],
    evaluate(v) {
      const up = (v.dir ?? 0) >= 0.5;
      const dir: LoadDir = up ? 'up' : 'down';
      const j = analyse({
        ...j0.cfg,
        load: 1000 * Math.min(30, Math.max(2, v.load ?? j0.cfg.load / 1000)),
        rpm: Math.min(3000, Math.max(100, v.rpm ?? j0.cfg.rpm)),
      });
      const F = j.cfg.load;
      const P = j.point;
      const f = filmOf(j, dir);
      const Ff = P.mu * F;
      const down = dirAt(f.psiLoad);
      const arrows: ForceArrow[] = [];
      // On the shaft: the load, the film pressing back round the loaded side, the drag against the turn.
      const film = filmArrows(j, dir);
      const peak = film.reduce((a, b) => (b.p > a.p ? b : a), film[0]);
      arrows.push({ at: at(R, f.psiLoad + Math.PI), dir: down, magnitude: F, label: `F = ${kN(F, 0)} kN`, color: COLORS.load, mode: 'to', group: 'shaft' });
      for (const a of film) {
        const label = a === peak ? lt(L(`p_max = ${nb(f.pMax, 1)} MPa`, `p_max = ${ne(f.pMax, 1)} MPa`)) : '';
        arrows.push({ at: at(R, a.psi), dir: neg(dirAt(a.psi)), magnitude: (F * a.p) / f.pMax, label, color: COLORS.film, mode: 'to', group: 'shaft' });
        arrows.push({ at: at(R + 0.05, a.psi), dir: dirAt(a.psi), magnitude: (F * a.p) / f.pMax, label, color: COLORS.film, mode: 'to', group: 'shell' });
      }
      const drag = lt(L(`μ·F = ${nb(Ff, 0)} N`, `μ·F = ${ne(Ff, 0)} N`));
      arrows.push({ at: at(R, f.psiMin, 20), dir: neg(turnAt(f.psiMin)), magnitude: Ff, label: drag, color: COLORS.friction, group: 'shaft' });
      arrows.push({ at: at(R + 0.05, f.psiMin, 20), dir: turnAt(f.psiMin), magnitude: Ff, label: drag, color: COLORS.friction, group: 'shell' });
      // The drive: whatever turns the shaft pays the friction torque (a couple at the end of the journal).
      const rd = 30;
      const couple = (1000 * j.Tf) / (2 * rd);
      arrows.push(
        { at: at(rd, Math.PI / 2, 110), dir: turnAt(Math.PI / 2), magnitude: couple, label: `T_μ = ${nb(j.Tf, 2)} N·m`, color: COLORS.support, group: 'shaft' },
        { at: at(rd, -Math.PI / 2, 110), dir: turnAt(-Math.PI / 2), magnitude: couple, label: '', color: COLORS.support, group: 'shaft' },
      );
      // On the shell: the housing holds it against the film.
      arrows.push({ at: at(SHELL.outerD / 2, f.psiLoad), dir: neg(down), magnitude: F, label: lt(L(`корпусът: ${kN(F, 0)} kN`, `the housing: ${kNe(F, 0)} kN`)), color: COLORS.support, mode: 'to', group: 'shell' });
      // On the housing: the shell presses it, the foot takes it; the cap bolts clamp the cap.
      arrows.push({ at: at(SHELL.outerD / 2, f.psiLoad), dir: down, magnitude: F, label: `F = ${kN(F, 0)} kN`, color: COLORS.load, group: 'housing' });
      const foot = HOUSING.foot;
      for (const s of [-1, 1]) {
        arrows.push({
          at: [0, HOUSING.footY, s * foot.slot],
          dir: up ? [0, -1, 0] : [0, 1, 0],
          magnitude: F / 2,
          label: s > 0 ? (up ? lt(L(`болтовете на основата: ${kN(F / 2, 1)} kN`, `the foot bolts: ${kNe(F / 2, 1)} kN`)) : `F/2 = ${kN(F / 2, 1)} kN`) : '',
          color: COLORS.support,
          mode: up ? 'from' : 'to',
          group: 'housing',
        });
        arrows.push({
          at: [0, HOUSING.flange.t + 10, s * HOUSING.flange.bolt],
          dir: [0, -1, 0],
          magnitude: CAP_BOLT.preload,
          label: s > 0 ? `F_V = ${kN(CAP_BOLT.preload, 0)} kN` : '',
          color: COLORS.bolt,
          mode: 'to',
          group: 'cap',
        });
        if (up)
          arrows.push({ at: [0, HOUSING.flange.t + 10, s * HOUSING.flange.bolt], dir: [0, 1, 0], magnitude: F / 2, label: s > 0 ? `+F/2 = ${kN(F / 2, 1)} kN` : '', color: COLORS.load, group: 'cap' });
      }
      // The ring: its weight at its centre, the shaft holding it up at the top, the drag that turns it.
      const G = RING_MASS * 9.81;
      arrows.push(
        { at: [0, -RING_DROP, 0], dir: [0, -1, 0], magnitude: G, label: `G = ${nb(G, 1)} N`, color: COLORS.ring, group: 'ring' },
        { at: [0, R, 0], dir: [0, 1, 0], magnitude: G, label: lt(L(`валът: ${nb(G, 1)} N`, `the shaft: ${ne(G, 1)} N`)), color: COLORS.support, group: 'ring' },
      );

      const yieldT = liningYield(P.T);
      const boltStress = (CAP_BOLT.preload + (up ? F / 2 : 0)) / CAP_BOLT.As;
      const check = (label: LText, formula: string, stress: number, limit: number, unit: string, required: number, note?: LText): StrengthCheck => ({
        label,
        formula,
        stress,
        limit,
        unit,
        safety: limit / Math.max(1e-9, stress),
        required,
        note,
      });
      const checks: StrengthCheck[] = [
        check(L('Масленият слой: нужен h_lim / има h₀', 'The oil film: needed h_lim / there h₀'), 'S = h₀ / h_lim', LIMITS.hLim, P.h0, 'µm', 1, L('h_lim ориентировъчно', 'h_lim estimated')),
        check(L('Среден натиск p̄', 'Mean pressure p̄'), 'p̄ = F / (B·D)', j.pMean, LIMITS.pLim, 'MPa', 1, L('граница за бабит при пускане', 'a limit for white metal at start')),
        check(L('Налягането под вала и бабитът', 'The pressure under the shaft and the white metal'), 'p_max ≤ σ0,2(T)', j.pMax, yieldT, 'MPa', 2, L(`σ0,2 при ${nb(P.T, 0)} °C, ориентировъчно`, `σ0.2 at ${ne(P.T, 0)} °C, estimated`)),
        check(L('Загряване на маслото', 'Warming of the oil'), 'ΔT = P_μ / (α·A)', P.T - j.cfg.ambient, LIMITS.TLim - j.cfg.ambient, 'K', 1, L(`до T_lim ${LIMITS.TLim} °C`, `up to T_lim ${LIMITS.TLim} °C`)),
        check(L('Болтовете на капака', 'The cap bolts'), up ? 'σ = (F_V + F/2) / A_s' : 'σ = F_V / A_s', boltStress, 640, 'MPa', 1.2, up ? L('8.8, Re 640 MPa; с целия F/2 в болта – на сигурно', '8.8, Re 640 MPa; with all of F/2 in the bolt – on the safe side') : L('8.8, Re 640 MPa', '8.8, Re 640 MPa')),
      ];
      const values = [
        { label: L('Товар / среден натиск', 'Load / mean pressure'), value: `${kN(F, 0)} kN / ${nb(j.pMean, 2)} MPa` },
        { label: L('Най-тънкият слой h₀', 'The thinnest film h₀'), value: `${nb(P.h0, 1)} µm` },
        { label: L('Изместен от товара по въртенето с β', 'Off the load, with the turn, by β'), value: `${nb(fromLoad(f.psiMin, f.psiLoad), 0)}°` },
        { label: L('Налягане: връх / средно', 'Pressure: peak / mean'), value: `${nb(f.pMax, 1)} / ${nb(j.pMean, 2)} MPa` },
        { label: L('Слоят свършва след най-тънкото място', 'The film ends past the thinnest place'), value: `${nb(((f.psiEnd - f.psiMin) * 180) / Math.PI, 0)}°` },
        { label: L('Триене μ·F / момент', 'Friction μ·F / torque'), value: `${nb(Ff, 0)} N / ${nb(j.Tf, 2)} N·m` },
        { label: L('Мощност на триене', 'Friction power'), value: `${nb(P.Pf, 0)} W` },
        { label: L('Болт на капака: F_V', 'Cap bolt: F_V'), value: `${kN(CAP_BOLT.preload, 0)} kN, ${CAP_BOLT.torque} N·m` },
        { label: L('Масленият пръстен тежи', 'The oil ring weighs'), value: `${nb(RING_MASS, 2)} kg` },
      ];
      const warnings: LabWarning[] = [
        {
          level: 'info',
          text: L(
            `Валът не потъва право надолу: маслото, което влачи, го отмества с β = ${nb(P.film.beta, 0)}° по посоката на въртене. Най-тънкият слой (${nb(P.h0, 1)} µm) е там, а върхът на налягането – малко преди него, където маслото се натиска в стесняващата се хлабина. Зад него слоят свършва – налягане под атмосферното маслото не понася.`,
            `The shaft does not sink straight down: the oil it drags moves it round by β = ${ne(P.film.beta, 0)}° in the direction of rotation. The thinnest film (${ne(P.h0, 1)} µm) is there, and the peak of the pressure a little before it, where the oil is squeezed into the narrowing gap. Past it the film ends – the oil cannot bear less than the pressure of the air.`,
          ),
        },
        {
          level: 'info',
          text: L(
            `Триенето е само μ = ${nb(P.mu, 4)}: ${nb(Ff, 0)} N срещу ${kN(F, 0)} kN товар – за сравнение търкалящ лагер има μ ≈ 0,0015, а сух бронз по стомана 0,15. Но тези ${nb(P.Pf, 0)} W са цялата топлина, която корпусът трябва да отдаде.`,
            `The friction is only μ = ${ne(P.mu, 4)}: ${ne(Ff, 0)} N against a ${kNe(F, 0)} kN load – a rolling bearing for comparison has μ ≈ 0.0015, dry bronze on steel 0.15. But these ${ne(P.Pf, 0)} W are all the heat the housing has to give off.`,
          ),
        },
        up
          ? {
              level: 'warn',
              text: L(
                `Товарът е към капака: маслото трябва да го носи в горната вложка – точно там е прозорецът на пръстена (${SHELL.window} mm), през който налягането изтича. Сметката тук не го вижда, в действителност слоят ще е по-тънък. Товарът минава и през болтовете на капака: по ${kN(F / 2, 1)} kN на болт над ${kN(CAP_BOLT.preload, 0)} kN затягане – те издържат, но корпусът се монтира обърнат или с товар към основата.`,
                `The load is towards the cap: the oil has to carry it in the upper shell – right where the window of the ring (${SHELL.window} mm) lets the pressure out. The calculation here does not see it; in truth the film will be thinner. The load also goes through the cap bolts: ${kNe(F / 2, 1)} kN a bolt over their ${kNe(CAP_BOLT.preload, 0)} kN preload – they hold, but the housing is mounted the other way round, with the load into the base.`,
              ),
            }
          : {
              level: 'info',
              text: L(
                `Товарът отива в основата и в стъпката ѝ – болтовете на капака не го носят. Те са затегнати с ${kN(CAP_BOLT.preload, 0)} kN (${CAP_BOLT.torque} N·m), за да държат горната вложка и да не пускат масло по разделната равнина.`,
                `The load goes into the base and its foot – the cap bolts do not carry it. They are tightened to ${kNe(CAP_BOLT.preload, 0)} kN (${CAP_BOLT.torque} N·m) to hold the upper shell and keep the oil in at the split.`,
              ),
            },
      ];
      if (P.h0 < LIMITS.hLim)
        warnings.push({
          level: 'error',
          text: L(
            `h₀ = ${nb(P.h0, 1)} µm е под ${LIMITS.hLim} µm: неравностите на вала и бабита се допират – смесено триене.`,
            `h₀ = ${ne(P.h0, 1)} µm is under ${LIMITS.hLim} µm: the peaks of the shaft and the white metal touch – mixed friction.`,
          ),
        });
      if (P.T > LIMITS.TLim)
        warnings.push({
          level: 'warn',
          text: L(
            `Маслото работи при ${nb(P.T, 0)} °C – над ${LIMITS.TLim} °C: корпусът не смогва да отдаде ${nb(P.Pf, 0)} W на спокойния въздух.`,
            `The oil runs at ${ne(P.T, 0)} °C – over ${LIMITS.TLim} °C: the housing cannot give ${ne(P.Pf, 0)} W off to the still air.`,
          ),
        });
      return { values, checks, arrows, warnings };
    },
    arrowScale: 1.2,
    still: true,
  };
}
