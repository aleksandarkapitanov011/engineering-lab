/**
 * Stress view of the bolted joint: an analytical stress field painted on the parts (not a finite element
 * solution). The bolt carries FS over the shank and the thread, with the residual torsion of the tightening;
 * notches raise the stress at the surface under the head, at the end of the thread and – most – at the first
 * engaged turn, and inside the nut the force falls turn by turn. The nut is loaded at its first turns and its
 * bearing face, the plates by the pressure cone under the washers. Two plots: the stress along the bolt and the
 * joint diagram (force against elongation of the bolt and the plates).
 */
import type { LabWarning, LText, StressDef, StressField, StressPlot, StrengthCheck, Vec3 } from '../../core/types';
import { bearingPressure, threadLoadShares } from '../../core/engineering';
import { lt } from '../../i18n';
import { PG_S235, REQUIRED, serviceOf } from './forces';
import { threadFacts } from './closeup';
import { PLATE, type Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Stress concentration factors at the surface (typical handbook values for a rolled thread). */
export const KT = { headFillet: 2, threadRunOut: 2.5, firstTurn: 3.8 };
/** S235 yield strength (plates) and the nut’s proof-stress class 8 taken as its yield. */
const RE_PLATE = 235;
/** The torsion of the tightening relaxes in service to about half. */
const K_TAU = 0.5;

/** The share of FS a nut has already taken over at a depth of t turns from its bearing face. */
function takenOver(shares: number[], t: number): number {
  if (t <= 0) return 0;
  let sum = 0;
  for (let i = 0; i < shares.length; i++) {
    if (t >= i + 1) sum += shares[i];
    else return sum + (t - i) * shares[i];
  }
  return 1;
}

/** Everything the fields and the plots need for a working load FA. */
export function stressModel(j: Joint, FA: number) {
  const { bolt, nut, washer, hole, y } = j.g;
  const s = serviceOf(j, FA);
  const shares = threadLoadShares(nut.m / bolt.pitch);
  const rd = bolt.d / 2;
  const aShank = (Math.PI * bolt.d ** 2) / 4;
  const tau = K_TAU * j.tau;
  const peak = (yy: number, y0: number, Kt: number, w: number): number => 1 + (Kt - 1) * Math.exp(-(((yy - y0) / w) ** 2));

  /** Equivalent stress in the bolt at height yy and radius r (MPa). */
  const bolt3 = (yy: number, r: number): number => {
    if (yy > y.headUnder) {
      // The head: loaded near the shank and its bearing face, fading upwards.
      const depth = yy - y.headUnder;
      return (s.FS / aShank) * 0.55 * Math.exp(-depth / 1.6) * (r < rd * 1.3 ? 1 : 0.5);
    }
    const inThread = yy < y.threadEnd;
    let F = s.FS;
    if (yy < y.nutTop) F *= 1 - takenOver(shares, (y.nutTop - yy) / bolt.pitch);
    const sigma = F / (inThread ? j.As : aShank);
    const tauHere = yy > y.nutBottom ? tau : 0;
    const nominal = Math.sqrt(sigma ** 2 + 3 * tauHere ** 2);
    // Notches act at the surface only.
    const surface = Math.min(1, Math.max(0, (r - 0.55 * rd) / (0.45 * rd))) ** 2;
    const k = Math.max(
      peak(yy, y.headUnder - 0.4, KT.headFillet, 0.9),
      peak(yy, y.threadEnd, KT.threadRunOut, 1.1),
      peak(yy, y.nutTop - 0.5 * bolt.pitch, KT.firstTurn, 0.9 * bolt.pitch),
    );
    return nominal * (1 + (k - 1) * surface);
  };
  const boltPeak = Math.max(...Array.from({ length: 400 }, (_, i) => bolt3(y.headUnder - (i / 399) * (y.headUnder - y.tip), rd)));

  // The nut: the flank pressure of each turn at the bore, and the pressure on its bearing face.
  const flank = threadFacts(j).pressure;
  const turns = nut.m / bolt.pitch;
  const nutBearing = bearingPressure(s.FS, nut.dw, hole);
  const nut3 = (w: number, r: number): number => {
    const t = (y.nutTop - w) / bolt.pitch;
    const i = Math.min(shares.length - 1, Math.max(0, Math.floor(t)));
    const atBore = flank * shares[i] * turns * Math.exp(-Math.max(0, r - rd) / 1.4);
    const atFace = w > y.nutTop - 1 && r < nut.dw / 2 + 0.5 ? nutBearing * Math.exp(-(y.nutTop - w) / 0.8) : 0;
    return Math.max(atBore, atFace);
  };

  /** The pressure cone under a washer: stress at depth t from the washer and radius r. */
  const cone = (t: number, r: number): number => {
    const rc = washer.D / 2 + t * Math.tan(Math.PI / 6);
    const sigma = s.FS / (Math.PI * (rc ** 2 - (hole / 2) ** 2));
    return r <= rc ? sigma : sigma * Math.exp(-(r - rc) / 4);
  };
  const washerStress = s.FS / ((Math.PI / 4) * (washer.D ** 2 - washer.d1 ** 2));

  return { s, shares, bolt3, boltPeak, nut3, nutBearing, cone, washerStress, flank };
}

/** Plot of the equivalent stress at the bolt’s surface from the head to the tip. */
function alongBoltPlot(j: Joint, m: ReturnType<typeof stressModel>): StressPlot {
  const { y, bolt } = j.g;
  return {
    label: L('Напрежение по дължината на болта', 'Stress along the bolt'),
    draw(ctx, w, h, colour) {
      const pad = { l: 40, r: 12, t: 22, b: 34 };
      const top = Math.max(m.boltPeak, j.strength.Re) * 1.08;
      const X = (yy: number): number => pad.l + ((y.headTop - yy) / (y.headTop - y.tip)) * (w - pad.l - pad.r);
      const Y = (v: number): number => h - pad.b - (v / top) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Regions of the bolt under the axis.
      const regions: [number, number, LText][] = [
        [y.headTop, y.headUnder, L('глава', 'head')],
        [y.headUnder, y.threadEnd, L('стебло', 'shank')],
        [y.threadEnd, y.nutTop, L('резба', 'thread')],
        [y.nutTop, y.nutBottom, L('гайка', 'nut')],
      ];
      regions.forEach(([a, b, name], i) => {
        ctx.fillStyle = i % 2 ? 'rgba(154,166,178,0.10)' : 'rgba(154,166,178,0.04)';
        ctx.fillRect(X(a), pad.t, X(b) - X(a), h - pad.t - pad.b);
        ctx.fillStyle = '#9aa6b2';
        ctx.textAlign = 'center';
        ctx.fillText(lt(name), (X(a) + X(b)) / 2, h - pad.b + 14);
      });
      // The curve, filled with the colour of its value.
      const n = 240;
      for (let i = 0; i < n; i++) {
        const y0 = y.headTop - (i / n) * (y.headTop - y.tip);
        const y1 = y.headTop - ((i + 1) / n) * (y.headTop - y.tip);
        const v = m.bolt3((y0 + y1) / 2, bolt.d / 2);
        ctx.fillStyle = colour(Math.min(1, v / top));
        ctx.fillRect(X(y0), Y(v), X(y1) - X(y0) + 0.6, Y(0) - Y(v));
      }
      // Re and the axes.
      ctx.strokeStyle = '#ff5a3c';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(j.strength.Re));
      ctx.lineTo(w - pad.r, Y(j.strength.Re));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff5a3c';
      ctx.textAlign = 'right';
      ctx.fillText(`Re = ${j.strength.Re} MPa`, w - pad.r, Y(j.strength.Re) - 4);
      ctx.strokeStyle = '#9aa6b2';
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t);
      ctx.lineTo(pad.l, h - pad.b);
      ctx.lineTo(w - pad.r, h - pad.b);
      ctx.stroke();
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      for (const v of [0, 250, 500, 750, 1000, 1250, 1500, 1750, 2000].filter((x) => x <= top)) ctx.fillText(String(v), pad.l - 4, Y(v) + 4);
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('σ, MPa (по повърхността)', 'σ, MPa (at the surface)')), pad.l + 4, pad.t - 8);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(`${lt(L('първа навивка', 'first turn'))}: ${nb(m.bolt3(y.nutTop - 0.5 * bolt.pitch, bolt.d / 2))} MPa`, X(y.nutTop), Y(m.boltPeak) - 6 < pad.t + 10 ? pad.t + 22 : Y(m.boltPeak) - 6);
    },
  };
}

/** The joint diagram: the bolt’s and the plates’ force against elongation, with Fv, FA, FS and FK. */
function jointDiagram(j: Joint, m: ReturnType<typeof stressModel>): StressPlot {
  return {
    label: L('Диаграма на съединението', 'Joint diagram'),
    draw(ctx, w, h) {
      const { s } = m;
      const pad = { l: 44, r: 16, t: 22, b: 30 };
      const fB = j.preload / j.cBolt; // bolt elongation at Fv, mm
      const fP = j.preload / j.cPlates; // plates’ shortening at Fv
      const dx = s.FSA / j.cBolt; // further elongation under FA
      const xMax = (fB + fP) * 1.08;
      const fMax = Math.max(j.strength.Re * j.As, s.FS) * 1.1;
      const X = (v: number): number => pad.l + (v / xMax) * (w - pad.l - pad.r);
      const Y = (F: number): number => h - pad.b - (F / fMax) * (h - pad.t - pad.b);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      ctx.lineWidth = 2;
      const line = (x0: number, y0: number, x1: number, y1: number, c: string): void => {
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      };
      // Bolt (rising, stiffness cB) and plates (falling from Fv, stiffness cP).
      line(X(0), Y(0), X(fB + dx * 1.6), Y(j.preload + s.FSA * 1.6), '#ff5a3c');
      line(X(fB), Y(j.preload), X(fB + fP), Y(0), '#2fbf71');
      // FA between the two lines at the working point.
      const xw = fB + dx;
      line(X(xw), Y(s.FK), X(xw), Y(s.FS), '#3c9dff');
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      line(X(0), Y(j.preload), X(fB), Y(j.preload), '#9aa6b2');
      line(X(0), Y(j.strength.Re * j.As), X(xMax), Y(j.strength.Re * j.As), '#ff5a3c');
      ctx.setLineDash([]);
      line(pad.l, pad.t, pad.l, h - pad.b, '#9aa6b2');
      line(pad.l, h - pad.b, w - pad.r, h - pad.b, '#9aa6b2');
      const kN = (F: number): string => `${nb(F / 1000, 1)} kN`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff5a3c';
      ctx.fillText(`${lt(L('болт', 'bolt'))} · FS = ${kN(s.FS)}`, X(xw) + 6, Y(s.FS) - 4);
      ctx.fillText(`Re·As = ${kN(j.strength.Re * j.As)}`, X(0) + 6, Y(j.strength.Re * j.As) - 4);
      ctx.fillStyle = '#2fbf71';
      ctx.fillText(`${lt(L('плочи', 'plates'))} · FK = ${kN(s.FK)}`, X(xw) + 6, Y(s.FK) + 14);
      ctx.fillStyle = '#3c9dff';
      ctx.textAlign = 'right';
      ctx.fillText(`FA = ${kN(s.FS - s.FK)}`, X(xw) - 6, Y((s.FS + s.FK) / 2) + 4);
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(`Fv = ${kN(j.preload)}`, pad.l + 4, Y(j.preload) - 4);
      ctx.fillText(lt(L('F, kN', 'F, kN')), pad.l + 4, pad.t - 8);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('удължение →', 'elongation →')), w - pad.r, h - pad.b + 18);
    },
  };
}

export function createStress(j: Joint): StressDef {
  const { y } = j.g;
  return {
    title: L('Напрежения (FEM изглед)', 'Stresses (FEM view)'),
    intro: L(
      'Цветовете показват напреженията в болта, гайката и плочите при работната сила FA. Най-натоварено е дъното на първата навивка в гайката: там силата минава от болта в гайката и прорезът на резбата я концентрира. Под главата и в края на резбата има по-малки пикове.',
      'The colours show the stresses in the bolt, the nut and the plates under the working load FA. The root of the first turn inside the nut is the most loaded: there the force passes from the bolt into the nut and the notch of the thread concentrates it. There are smaller peaks under the head and at the end of the thread.',
    ),
    note: L(
      'Аналитично поле (номинални напрежения с коефициенти на концентрация Kt = 2 под главата, 2,5 в края на резбата и 3,8 в първата навивка), а не решение с крайни елементи. Местното напрежение над Re в дъното на навивката е нормално: материалът там тече малко и товарът се преразпределя.',
      'An analytical field (nominal stresses with concentration factors Kt = 2 under the head, 2.5 at the end of the thread and 3.8 at the first turn), not a finite element solution. A local stress above Re at the root of the turn is normal: the material there yields a little and the load spreads.',
    ),
    plotsTitle: L('Диаграми', 'Plots'),
    params: [
      {
        id: 'FA',
        label: L('Работна сила FA', 'Working load FA'),
        kind: 'range',
        min: 0,
        max: 40000,
        step: 500,
        default: 10000,
        format: (v) => `${nb(v / 1000, 1)} kN`,
      },
    ],
    evaluate(v) {
      const m = stressModel(j, v.FA);
      const Re = j.strength.Re;
      const plateP = bearingPressure(m.s.FS, j.g.washer.D, j.g.hole);
      const fields: StressField[] = [
        { partId: 'bolt', allowable: Re, stress: (p: Vec3) => m.bolt3(p[1], Math.hypot(p[0], p[2])) },
        // The nut sits in its body frame: local z along the bolt axis (= world y).
        { partId: 'nut', allowable: Re, stress: (p: Vec3) => m.nut3(p[2], Math.hypot(p[0], p[1])) },
        { partId: 'washerTop', allowable: PG_S235, stress: () => m.washerStress },
        { partId: 'washerBottom', allowable: PG_S235, stress: () => m.washerStress },
        { partId: 'plateTop', allowable: RE_PLATE, stress: (p: Vec3) => m.cone(y.plateTop - p[1], Math.hypot(p[0], p[2])) },
        { partId: 'plateBottom', allowable: RE_PLATE, stress: (p: Vec3) => m.cone(p[1] - y.plateBottom, Math.hypot(p[0], p[2])) },
      ];
      const checks: StrengthCheck[] = [
        {
          label: L('Болт, номинално (стебло и резба)', 'Bolt, nominal (shank and thread)'),
          formula: 'σred = √((FS/As)² + 3·(0,5·τ)²)',
          stress: m.s.sigmaRed,
          limit: Re,
          unit: 'MPa',
          safety: Re / m.s.sigmaRed,
          required: REQUIRED.yield,
        },
        {
          label: L('Плоча под шайбата', 'Plate under the washer'),
          formula: 'p = FS / (π/4·(dw² − dh²))',
          stress: plateP,
          limit: PG_S235,
          unit: 'MPa',
          safety: PG_S235 / plateP,
          required: REQUIRED.pressure,
        },
      ];
      if (v.FA > 0) {
        checks.push({
          label: L('Резба, умора в първата навивка', 'Thread, fatigue at the first turn'),
          formula: 'σa = Φ·FA / (2·As) ≤ σASV',
          stress: m.s.sigmaA,
          limit: m.s.sigmaASV,
          unit: 'MPa',
          safety: m.s.sigmaASV / m.s.sigmaA,
          required: REQUIRED.fatigue,
        });
      }
      const warnings: LabWarning[] = checks
        .filter((c) => c.safety < c.required)
        .map((c) => ({ level: 'error' as const, text: L(`${c.label.bg}: S = ${nb(c.safety, 2)} < ${nb(c.required, 1)}.`, `${c.label.en}: S = ${c.safety.toFixed(2)} < ${c.required.toFixed(1)}.`) }));
      if (m.s.opens) {
        warnings.unshift({
          level: 'error',
          text: L('Плочите са се отделили: целият допълнителен товар минава през болта.', 'The plates have separated: all the extra load goes through the bolt.'),
        });
      }
      if (!warnings.length) {
        warnings.push({
          level: 'ok',
          text: L(
            `Номиналните напрежения са под границите. Пикът в първата навивка (${Math.round(m.boltPeak)} MPa) е местен – затова болтовете се чупят почти винаги там.`,
            `The nominal stresses are within the limits. The peak at the first turn (${Math.round(m.boltPeak)} MPa) is local – that is why bolts almost always break there.`,
          ),
        });
      }
      const values = [
        { label: L('Сила в болта FS', 'Bolt force FS'), value: `${nb(m.s.FS / 1000, 1)} kN` },
        { label: L('Опън в стеблото', 'Tension in the shank'), value: `${Math.round(m.s.FS / ((Math.PI * j.g.bolt.d ** 2) / 4))} MPa` },
        { label: L('Опън в резбата FS / As', 'Tension in the thread FS / As'), value: `${Math.round(m.s.FS / j.As)} MPa` },
        { label: L('Пик в първата навивка', 'Peak at the first turn'), value: `${Math.round(m.boltPeak)} MPa` },
        { label: L('Натиск по страните на резбата', 'Pressure on the thread flanks'), value: `${Math.round(m.flank)} MPa` },
        { label: L('Натиск под гайката', 'Pressure under the nut'), value: `${Math.round(m.nutBearing)} MPa` },
        { label: L('Плоча под шайбата', 'Plate under the washer'), value: `${Math.round(plateP)} MPa` },
        { label: L('Конус на натиска при фугата', 'Pressure cone at the joint face'), value: `ø${nb(j.g.washer.D + 2 * PLATE.t * Math.tan(Math.PI / 6), 0)} mm` },
      ];
      return { fields, checks, plots: [alongBoltPlot(j, m), jointDiagram(j, m)], values, warnings };
    },
  };
}
