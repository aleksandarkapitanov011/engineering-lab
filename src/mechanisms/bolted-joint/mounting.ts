/**
 * Mounting errors of the bolted joint: what goes wrong between the drawing and the workshop. The tightening
 * method sets how much the preload scatters (αA), the surfaces settle and lose part of it (embedding), a tilted
 * bearing face bends the bolt and a missing washer lets the nut dig into the soft plate. The plot compares the
 * preload bands of four tightening methods with the yield limit and the force the joint needs; the nut is shown
 * tilted in 3D (exaggerated).
 */
import * as THREE from 'three';
import type { BodyPose, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { bearingPressure, preloadLossFromEmbedding, preloadScatter, tiltBendingStress } from '../../core/engineering';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { FA, STEEL_E, type Joint } from './params';
import { PG_S235 } from './forces';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const kN = (v: number, d = 1): string => `${nb(v / 1000, d)} kN`;

/** Tightening methods and their tightening factor αA = Fmax / Fmin (VDI 2230, rounded). */
export const METHODS: { id: number; alphaA: number; name: LText }[] = [
  { id: 1, alphaA: 3, name: L('На усет', 'By feel') },
  { id: 2, alphaA: 2.5, name: L('Ударен гайковерт', 'Impact wrench') },
  { id: 3, alphaA: 1.6, name: L('Динамометричен ключ', 'Torque wrench') },
  { id: 4, alphaA: 1.2, name: L('По ъгъл на завъртане', 'Angle-controlled') },
];
/**
 * Embedding of the joint, mm: 3 µm in the thread, 2.5 µm at each bearing face, 1.5 µm at the joint face and at
 * each extra washer face (VDI 2230 for machined faces, Rz < 10 µm). Without a washer the turning nut scores the
 * soft plate and the face settles about 8 µm more.
 */
export const EMBEDDING = { withWashers: 0.003 + 2 * 0.0025 + 0.0015 + 2 * 0.0015, noWasherExtra: 0.008 };
/** The nut tilts by this many times the error in 3D, so that a fraction of a degree can be seen. */
export const TILT_SHOWN = 8;

const COLORS = { band: '#3c9dff', loss: '#ffb020', yieldLine: '#ff5a3c', need: '#2fbf71' };

/**
 * The preload band of a method, as VDI 2230 reads a torque table: the torque gives the largest preload (the
 * model's, reached with the lowest friction) and the loosest bolt gets αA times less.
 */
export function bandOf(j: Joint, alphaA: number): { min: number; max: number } {
  return preloadScatter((j.preload * (1 + alphaA)) / (2 * alphaA), alphaA);
}

/** The joint as mounted: preload band, settling, bending from a tilted face and the pressure under the nut. */
export function mountedOf(j: Joint, method: number, tiltDeg: number, washer: boolean) {
  const m = METHODS.find((x) => x.id === method) ?? METHODS[2];
  const band = bandOf(j, m.alphaA);
  const fz = EMBEDDING.withWashers + (washer ? 0 : EMBEDDING.noWasherExtra);
  const loss = preloadLossFromEmbedding(fz, j.cBolt, j.cPlates);
  /** The preload at which the equivalent stress after tightening reaches Re (the stresses grow with the preload). */
  const yieldPreload = j.preload / j.utilisation;
  const sigmaRedMax = j.sigmaRed * (band.max / j.preload);
  const needed = (1 - j.phi) * FA;
  const FKmin = band.min - loss - needed;
  const sigmaB = tiltBendingStress(STEEL_E, j.g.bolt.d, tiltDeg, j.g.clamp);
  const sigmaTiltMax = band.max / j.As + sigmaB;
  // Without a washer the nut presses straight on the plate with its own (smaller) bearing face.
  const pressure = washer ? bearingPressure(band.max, j.g.washer.D, j.g.hole) : bearingPressure(band.max, j.g.nut.dw, j.g.hole);
  return { method: m, band, fz, loss, yieldPreload, sigmaRedMax, needed, FKmin, sigmaB, sigmaTiltMax, pressure };
}

function bandsPlot(j: Joint, chosen: ReturnType<typeof mountedOf>): StressPlot {
  return {
    label: L('Разсейване на предварителната сила', 'Scatter of the preload'),
    draw(ctx, w, h) {
      const pad = { l: 128, r: 14, t: 16, b: 30 };
      const rows = METHODS.map((m) => ({ m, band: bandOf(j, m.alphaA) }));
      const fMax = Math.max(chosen.yieldPreload, ...rows.map((r) => r.band.max)) * 1.08;
      const X = (F: number): number => pad.l + (F / fMax) * (w - pad.l - pad.r);
      const rowH = (h - pad.t - pad.b) / rows.length;
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      rows.forEach(({ m, band }, i) => {
        const yc = pad.t + (i + 0.5) * rowH;
        const on = m.id === chosen.method.id;
        ctx.globalAlpha = on ? 1 : 0.35;
        ctx.fillStyle = COLORS.band;
        ctx.fillRect(X(band.min), yc - rowH * 0.22, X(band.max) - X(band.min), rowH * 0.44);
        if (on) {
          ctx.fillStyle = COLORS.loss;
          ctx.fillRect(X(band.min - chosen.loss), yc - rowH * 0.22, X(band.min) - X(band.min - chosen.loss), rowH * 0.44);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(X((band.min + band.max) / 2) - 1, yc - rowH * 0.3, 2, rowH * 0.6);
        ctx.fillStyle = on ? '#ffffff' : '#9aa6b2';
        ctx.textAlign = 'right';
        ctx.fillText(`${lt(m.name)} · αA ${nb(m.alphaA, 1)}`, pad.l - 8, yc + 4);
        ctx.globalAlpha = 1;
      });
      const vline = (F: number, c: string, text: string): void => {
        ctx.strokeStyle = c;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(X(F), pad.t - 4);
        ctx.lineTo(X(F), h - pad.b);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = c;
        ctx.textAlign = 'center';
        ctx.fillText(text, X(F), h - pad.b + 14);
      };
      vline(chosen.yieldPreload, COLORS.yieldLine, `Re: ${kN(chosen.yieldPreload, 0)}`);
      vline(chosen.needed, COLORS.need, `${lt(L('нужно', 'needed'))}: ${kN(chosen.needed, 0)}`);
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'right';
      ctx.fillText('Fv, kN', w - pad.r, h - 4);
    },
  };
}

/** A tilted red ring under the nut: its bearing face, tilted as in the 3D pose. */
function tiltOverlay(j: Joint, tiltDeg: number): MountingOverlay {
  const group = new THREE.Group();
  group.name = 'mount-overlay';
  const mat = new THREE.MeshBasicMaterial({ color: '#ff5a3c', transparent: true, opacity: 0.85, depthTest: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(j.g.hole / 2 + 0.2, j.g.nut.s / 2 + 3, 48), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.rotation.y = 0;
  const pivot = new THREE.Group();
  pivot.position.set(0, j.g.y.nutTop, 0);
  pivot.rotation.z = THREE.MathUtils.degToRad(tiltDeg * TILT_SHOWN);
  pivot.add(ring);
  ring.renderOrder = 40;
  group.add(pivot);
  const label = labelSprite(`α = ${nb(tiltDeg, 1)}° (×${TILT_SHOWN})`, '#ff5a3c', 2.6);
  label.position.set(j.g.nut.s / 2 + 9, j.g.y.nutTop - 2, 0);
  label.renderOrder = 41;
  group.add(label);
  group.visible = tiltDeg > 0;
  return {
    object: group,
    update: () => undefined,
    dispose() {
      group.removeFromParent();
      ring.geometry.dispose();
      mat.dispose();
      (label.material as THREE.SpriteMaterial).map?.dispose();
      label.material.dispose();
    },
  };
}

export function createMounting(j: Joint): MountingDef {
  const { y } = j.g;
  return {
    title: L('Грешки при монтажа', 'Mounting errors'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Един и същ момент не дава една и съща сила: триенето се мени от болт на болт. Моментът от таблицата дава най-голямата сила (при най-малко триене), а методът на затягане решава колко по-малка може да е силата в най-слабия болт. После повърхностите се слягат и част от силата се губи. Наклонена опорна повърхност огъва болта, а без шайба гайката се врязва в меката плоча.',
      'The same torque does not give the same force: the friction changes from bolt to bolt. The torque from the table gives the largest force (with the lowest friction), and the tightening method decides how much smaller the force in the loosest bolt can be. Then the faces settle and part of the force is lost. A tilted bearing face bends the bolt, and without a washer the nut digs into the soft plate.',
    ),
    params: [
      {
        id: 'method',
        label: L('Метод на затягане', 'Tightening method'),
        kind: 'choice',
        options: METHODS.map((m) => m.id),
        default: 3,
        format: (v) => lt(METHODS.find((m) => m.id === v)?.name ?? METHODS[2].name),
      },
      {
        id: 'tilt',
        label: L('Наклон на опорната повърхност α', 'Tilt of the bearing face α'),
        kind: 'range',
        min: 0,
        max: 1,
        step: 0.1,
        default: 0,
        format: (v) => `${nb(v, 1)}°`,
        hint: L(`В 3D наклонът е преувеличен ${TILT_SHOWN} пъти`, `The tilt is shown ${TILT_SHOWN} times larger in 3D`),
      },
      {
        id: 'washer',
        label: L('Шайба под гайката', 'Washer under the nut'),
        kind: 'choice',
        options: [1, 0],
        default: 1,
        format: (v) => lt(v ? L('Има', 'Fitted') : L('Забравена', 'Left out')),
      },
    ],
    presets: [
      { label: L('Правилно: динамометричен ключ', 'Right: torque wrench'), values: { method: 3, tilt: 0, washer: 1 } },
      { label: L('Ударен гайковерт', 'Impact wrench'), values: { method: 2, tilt: 0, washer: 1 } },
      { label: L('Наклонена опора 0,5°', 'Tilted face 0.5°'), values: { method: 3, tilt: 0.5, washer: 1 } },
      { label: L('Без шайба', 'No washer'), values: { method: 3, tilt: 0, washer: 0 } },
      { label: L('Точно: по ъгъл', 'Precise: by angle'), values: { method: 4, tilt: 0, washer: 1 } },
    ],
    camera: { target: [0, y.nutTop - 4, 0], dir: [0.9, -0.3, 1], radius: 34 },
    focusParts: ['nut', 'bolt', 'washerBottom', 'plateBottom'],
    patternTitle: L('Разсейване на предварителната сила', 'Scatter of the preload'),
    patternNote: L(
      'Синята лента е от най-слабо до най-силно затегнатия болт при един и същ момент; бялата черта е средната сила, оранжевото – загубата от слягане. Цялата лента трябва да е между зелената линия (нужната сила) и червената (провлачване).',
      'The blue band runs from the loosest to the tightest bolt for the same torque; the white mark is the mean force, the orange part the loss by settling. The whole band must lie between the green line (the force needed) and the red one (yielding).',
    ),
    patternLegend: [
      { color: COLORS.band, label: L('Разсейване Fmin…Fmax', 'Scatter Fmin…Fmax') },
      { color: COLORS.loss, label: L('Загуба от слягане', 'Loss by settling') },
      { color: COLORS.need, label: L('Нужна сила при FA', 'Force needed under FA') },
      { color: COLORS.yieldLine, label: L('Провлачване', 'Yielding') },
    ],
    evaluate(v) {
      const r = mountedOf(j, v.method, v.tilt, v.washer >= 0.5);
      const Re = j.strength.Re;
      const warnings: MountingResultWarnings = [];
      if (r.sigmaRedMax > Re) {
        warnings.push({
          level: 'error',
          text: L(
            `Най-силно затегнатите болтове (Fmax = ${kN(r.band.max)}) се провлачват: σred = ${Math.round(r.sigmaRedMax)} MPa > Re = ${Re} MPa. Избери по-точен метод или намали момента.`,
            `The tightest bolts (Fmax = ${(r.band.max / 1000).toFixed(1)} kN) yield: σred = ${Math.round(r.sigmaRedMax)} MPa > Re = ${Re} MPa. Choose a more precise method or lower the torque.`,
          ),
        });
      }
      if (r.FKmin <= 0) {
        warnings.push({
          level: 'error',
          text: L(
            `Най-слабо затегнатите болтове след слягането (${kN(r.band.min - r.loss)}) не стигат: при FA = ${kN(FA, 0)} плочите им се отделят.`,
            `The loosest bolts after settling (${((r.band.min - r.loss) / 1000).toFixed(1)} kN) are not enough: under FA = ${(FA / 1000).toFixed(0)} kN their plates separate.`,
          ),
        });
      }
      if (r.sigmaB > 0) {
        warnings.push({
          level: r.sigmaTiltMax > Re ? 'error' : 'warn',
          text: L(
            `Наклон ${nb(v.tilt, 1)}° огъва болта с до ${Math.round(r.sigmaB)} MPa (горна оценка). С опъна това прави ${Math.round(r.sigmaTiltMax)} MPa на едната страна. Опорните повърхности се правят перпендикулярни на отвора или се слага сферична шайба.`,
            `A tilt of ${v.tilt.toFixed(1)}° bends the bolt by up to ${Math.round(r.sigmaB)} MPa (an upper estimate). With the tension that makes ${Math.round(r.sigmaTiltMax)} MPa on one side. Bearing faces are machined square to the hole, or a spherical washer is fitted.`,
          ),
        });
      }
      if (v.washer < 0.5) {
        warnings.push({
          level: r.pressure > PG_S235 ? 'error' : 'warn',
          text: L(
            `Без шайба гайката лежи на плочата само с ø${nb(j.g.nut.dw, 1)}: натискът е ${Math.round(r.pressure)} MPa (S235 издържа ${PG_S235}). Въртящата се гайка драска плочата и тя се слята още ${nb(EMBEDDING.noWasherExtra * 1000, 0)} µm – загубата на сила расте.`,
            `Without a washer the nut bears on the plate with only ø${j.g.nut.dw.toFixed(1)}: the pressure is ${Math.round(r.pressure)} MPa (S235 takes ${PG_S235}). The turning nut scores the plate, which settles ${(EMBEDDING.noWasherExtra * 1000).toFixed(0)} µm more – the loss of force grows.`,
          ),
        });
      }
      if (!warnings.some((w) => w.level === 'error' || w.level === 'warn')) {
        warnings.unshift({
          level: 'ok',
          text: L(
            `Монтажът е правилен: всеки болт е между ${kN(r.band.min - r.loss)} и ${kN(r.band.max)} – над нужните ${kN(r.needed)} и под провлачването при ${kN(r.yieldPreload)}.`,
            `The mounting is right: every bolt lies between ${((r.band.min - r.loss) / 1000).toFixed(1)} and ${(r.band.max / 1000).toFixed(1)} kN – above the ${(r.needed / 1000).toFixed(1)} kN needed and below yielding at ${(r.yieldPreload / 1000).toFixed(1)} kN.`,
          ),
        });
      }
      const values = [
        { label: L('Фактор на затягане αA', 'Tightening factor αA'), value: nb(r.method.alphaA, 1) },
        { label: L('Предварителна сила Fmin…Fmax', 'Preload Fmin…Fmax'), value: `${nb(r.band.min / 1000, 1)}…${nb(r.band.max / 1000, 1)} kN` },
        { label: L('σred при Fmax', 'σred at Fmax'), value: `${Math.round(r.sigmaRedMax)} MPa` },
        { label: L('Слягане fz', 'Settling fz'), value: `${nb(r.fz * 1000, 1)} µm` },
        { label: L('Загуба от слягане ΔFz', 'Loss by settling ΔFz'), value: kN(r.loss, 2) },
        { label: L(`Остатъчно стягане при FA = ${nb(FA / 1000, 0)} kN`, `Residual clamp force at FA = ${(FA / 1000).toFixed(0)} kN`), value: kN(Math.max(0, r.FKmin)) },
        { label: L('Огъване от наклона σb', 'Bending from the tilt σb'), value: `${Math.round(r.sigmaB)} MPa` },
        { label: L('Натиск под гайката', 'Pressure under the nut'), value: `${Math.round(r.pressure)} MPa` },
      ];
      // The nut turns about the centre of its bearing face, by the tilt (exaggerated).
      const a = THREE.MathUtils.degToRad(v.tilt * TILT_SHOWN);
      const axis: [number, number, number] = [-Math.sin(a), Math.cos(a), 0];
      const poses: Record<string, BodyPose> = {
        nut: { origin: [-axis[0] * y.nutTop, y.nutTop - axis[1] * y.nutTop, 0], axis, phase: 0 },
      };
      return { values, warnings, poses, plot: bandsPlot(j, r), createOverlay: () => tiltOverlay(j, v.tilt) };
    },
  };
}

type MountingResultWarnings = ReturnType<MountingDef['evaluate']>['warnings'];
