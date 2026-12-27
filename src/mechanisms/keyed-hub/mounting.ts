/**
 * Mounting errors of the keyed joint: the side fit of the key (a worn or wrongly toleranced key has play, so at
 * every start, stop and reversal the hub knocks over it and the key bears on its edges), the fit of the hub on the
 * shaft (with clearance the belt pull rocks the hub: fretting), a loose end bolt (the hub leaves the shoulder and
 * walks) and a key without its gap on top (it wedges the hub apart). The hub body shows the error in 3D,
 * exaggerated: turned by the play, tilted by the bore clearance, moved by the axial gap. The plot is the key in its
 * keyways, the play drawn many times larger.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { loadOf } from './forces';
import { D, KEY, PULLEY, SHOULDER_D, Z, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Side fits of the key in its keyways: total side play (mm, mean; negative = interference) and the edge factor. */
export const FITS = [
  { id: 1, name: L('Плътна P9 / P9', 'Tight P9 / P9'), play: -0.015, edge: 1 },
  { id: 2, name: L('Нормална N9 / JS9', 'Normal N9 / JS9'), play: 0.02, edge: 1 },
  { id: 3, name: L('Хлабава (износена)', 'Loose (worn)'), play: 0.1, edge: 1.5 },
];
/** Fits of the hub bore on the shaft: diametral play (mm, mean; negative = interference). */
export const BORES = [
  { id: 1, name: L('Преходна H7 / k6', 'Transition H7 / k6'), play: -0.005 },
  { id: 2, name: L('Хлабава H7 / f7', 'Clearance H7 / f7'), play: 0.041 },
];
/** Gap over the key, t1 + t2 − h (mm): as designed, or none (the key too high or the hub keyway too shallow). */
export const TOP = { designed: KEY.t1 + KEY.t2 - KEY.h, none: -0.1 };
/** Side play from which the key turns in its keyways and bears on its edges (mm). */
const LOOSE = 0.05;
/** How much larger the errors are shown in 3D. */
export const SHOWN = { turn: 15, tilt: 40, gap: 3 };
const COLORS = { shaft: '#f2f5f8', hub: '#6fb7ff', key: '#c9b8ff', contact: '#ff7a1a', clash: '#ff3b5c', gap: '#2fbf71' };

/** The mounted joint: play, the turn of the hub over it, the pressure on the key edges, the rocking of the hub. */
export function mountedOf(j: KeyJoint, fit: number, bore: number, gap: number, top: number) {
  const f = FITS.find((x) => x.id === fit) ?? FITS[1];
  const b = BORES.find((x) => x.id === bore) ?? BORES[0];
  const s = loadOf(j, j.cfg.power, 1);
  const rKey = D / 2 + (KEY.h - KEY.t1) / 2; // where the hub presses the key
  /** Free turn of the hub on the shaft over the key’s play (rad). */
  const backlash = Math.max(0, f.play) / rKey;
  const pEdge = s.p * f.edge;
  /** Tilt of the hub on the bore play over the hub length (rad). */
  const rock = Math.max(0, b.play) / PULLEY.hubL;
  const topGap = top >= 0.5 ? TOP.designed : TOP.none;
  return { fit: f, bore: b, s, backlash, pEdge, rock, gap, topGap };
}

/** The key in its two keyways across the shaft, the play drawn many times larger. */
function keyPlot(m: ReturnType<typeof mountedOf>): StressPlot {
  return {
    label: L('Шпонката в каналите (зазорите – уголемени)', 'The key in its keyways (the play enlarged)'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      const sc = Math.min((w - 40) / 30, (h - 56) / 9); // px per mm
      const ex = 15; // the play is drawn 15 times larger
      const cx = w / 2;
      const mid = D / 2 - KEY.t1 + (KEY.t1 + KEY.t2) / 2; // halfway between the two keyway bottoms
      const Y = (mm: number): number => h / 2 + 8 - (mm - mid) * sc;
      const half = KEY.b / 2;
      const play = Math.max(0, m.fit.play) * ex;
      const over = Math.max(0, -m.fit.play) * ex;
      const lw = 2;
      ctx.lineWidth = lw;
      // The shaft keyway (white) and the hub keyway (blue), each taking half the play.
      const bottom = D / 2 - KEY.t1;
      const hubTop = D / 2 + KEY.t2;
      const sw = half + play / 4 - over / 4;
      ctx.strokeStyle = COLORS.shaft;
      ctx.beginPath();
      ctx.moveTo(cx - 13 * sc, Y(D / 2));
      ctx.lineTo(cx - sw * sc, Y(D / 2));
      ctx.lineTo(cx - sw * sc, Y(bottom));
      ctx.lineTo(cx + sw * sc, Y(bottom));
      ctx.lineTo(cx + sw * sc, Y(D / 2));
      ctx.lineTo(cx + 13 * sc, Y(D / 2));
      ctx.stroke();
      const hubOff = (Math.max(0, m.bore.play) / 2) * ex + 3 / sc; // the hub sits higher by half its bore play (and 3 px, so both lines show)
      ctx.strokeStyle = COLORS.hub;
      ctx.beginPath();
      ctx.moveTo(cx - 13 * sc, Y(D / 2) - hubOff * sc);
      ctx.lineTo(cx - sw * sc, Y(D / 2) - hubOff * sc);
      ctx.lineTo(cx - sw * sc, Y(hubTop + m.topGap - TOP.designed) - hubOff * sc);
      ctx.lineTo(cx + sw * sc, Y(hubTop + m.topGap - TOP.designed) - hubOff * sc);
      ctx.lineTo(cx + sw * sc, Y(D / 2) - hubOff * sc);
      ctx.lineTo(cx + 13 * sc, Y(D / 2) - hubOff * sc);
      ctx.stroke();
      // A small play closes under load; a large one lets the key turn in the slot until two opposite corners
      // touch its walls (b·cos θ + h·sin θ = slot width), and it bears on those two edges only.
      const loose = m.fit.play > LOOSE;
      let tilt = 0;
      if (loose) {
        for (let k = 0; k < 40; k++) tilt = Math.asin(Math.min(1, (2 * sw - KEY.b * Math.cos(tilt)) / KEY.h));
      }
      const yc = bottom + (KEY.b / 2) * Math.sin(tilt) + (KEY.h / 2) * Math.cos(tilt); // the lowest corner on the bottom
      ctx.save();
      ctx.translate(cx, Y(yc));
      ctx.rotate(-tilt);
      ctx.fillStyle = 'rgba(201,184,255,0.18)';
      ctx.strokeStyle = COLORS.key;
      ctx.fillRect(-half * sc, (-KEY.h / 2) * sc, KEY.b * sc, KEY.h * sc);
      ctx.strokeRect(-half * sc, (-KEY.h / 2) * sc, KEY.b * sc, KEY.h * sc);
      ctx.restore();
      // Where the key bears: whole flank parts, or only two edges.
      ctx.fillStyle = COLORS.contact;
      if (loose) {
        const dy = (KEY.b / 2) * Math.sin(tilt) - (KEY.h / 2) * Math.cos(tilt);
        for (const [x, y] of [
          [cx + sw * sc, Y(yc + dy)],
          [cx - sw * sc, Y(yc - dy)],
        ]) {
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillRect(cx + half * sc - 2, Y(D / 2 + (KEY.h - KEY.t1)), 4, (KEY.h - KEY.t1) * sc);
        ctx.fillRect(cx - half * sc - 2, Y(D / 2), 4, KEY.t1 * sc);
      }
      // The gap over the key, or the clash.
      const keyTop = Y(yc + (KEY.b / 2) * Math.sin(tilt) + (KEY.h / 2) * Math.cos(tilt));
      const wayTop = Y(hubTop + m.topGap - TOP.designed) - hubOff * sc;
      ctx.fillStyle = m.topGap > 0 ? COLORS.gap : COLORS.clash;
      ctx.fillRect(cx - half * sc + 3, Math.min(keyTop, wayTop), KEY.b * sc - 6, Math.max(3, Math.abs(keyTop - wayTop)));
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = '#9aa6b2';
      ctx.textAlign = 'left';
      ctx.fillText(lt(L(`зазор отстрани ${nb(m.fit.play, 3)} mm`, `side play ${m.fit.play.toFixed(3)} mm`)), 8, 16);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L(`отгоре ${nb(m.topGap, 1)} mm`, `on top ${m.topGap.toFixed(1)} mm`)), w - 8, 16);
    },
  };
}

/** A red ring at the shoulder when the hub has left it, with the gap. */
function gapOverlay(gap: number): MountingOverlay {
  const group = new THREE.Group();
  group.name = 'mount-overlay';
  const disposables: { dispose(): void }[] = [];
  if (gap > 0) {
    const mat = new THREE.MeshBasicMaterial({ color: COLORS.clash, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const geo = new THREE.RingGeometry(SHOULDER_D / 2 + 0.5, PULLEY.hubD / 2, 64);
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.y = Math.PI / 2; // in the plane x = const
    ring.position.x = Z.shoulder1 + 0.2;
    const label = labelSprite(`${nb(gap, 1)} mm`, COLORS.clash, 7);
    label.position.set(Z.shoulder1 - 4, PULLEY.outerD / 2 + 10, 0);
    group.add(ring, label);
    disposables.push(mat, geo, label.material, (label.material as THREE.SpriteMaterial).map!);
  }
  return {
    object: group,
    update() {},
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d?.dispose();
    },
  };
}

export function createMounting(j: KeyJoint): MountingDef {
  const xH = (Z.hub0 + Z.hub1) / 2;
  return {
    title: L('Грешки при монтажа', 'Mounting errors'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Шпонката предава момента само ако е сглобена правилно. Хлабава шпонка играе в каналите: при всяко пускане, спиране и реверс главината се удря в нея и тя носи само с ръбовете си. Хлабава главина се люлее на вала под силата на ремъците. Разхлабен челен болт пуска главината да се отдели от раменото, а шпонка без зазор отгоре разклинва главината. В 3D грешките са преувеличени.',
      'A key passes the torque only when it is fitted right. A loose key has play in its keyways: at every start, stop and reversal the hub knocks against it and it bears only on its edges. A loose hub rocks on the shaft under the belt pull. A loose end bolt lets the hub leave the shoulder, and a key without its gap on top wedges the hub apart. The errors are exaggerated in 3D.',
    ),
    params: [
      {
        id: 'fit',
        label: L('Сглобка на шпонката отстрани', 'Side fit of the key'),
        kind: 'choice',
        options: FITS.map((f) => f.id),
        default: 2,
        format: (v) => lt(FITS.find((f) => f.id === v)?.name ?? FITS[1].name),
      },
      {
        id: 'bore',
        label: L('Сглобка на главината на вала', 'Fit of the hub on the shaft'),
        kind: 'choice',
        options: BORES.map((b) => b.id),
        default: 1,
        format: (v) => lt(BORES.find((b) => b.id === v)?.name ?? BORES[0].name),
      },
      {
        id: 'gap',
        label: L('Отстояние от раменото (разхлабен болт)', 'Gap to the shoulder (loose bolt)'),
        kind: 'range',
        min: 0,
        max: 3,
        step: 0.1,
        default: 0,
        format: (v) => `${nb(v, 1)} mm`,
        hint: L(`В 3D отстоянието е преувеличено ${SHOWN.gap} пъти`, `The gap is shown ${SHOWN.gap} times larger in 3D`),
      },
      {
        id: 'top',
        label: L('Зазор над шпонката', 'Gap over the key'),
        kind: 'choice',
        options: [1, 0],
        default: 1,
        format: (v) => lt(v ? L(`Има (${nb(TOP.designed, 1)} mm)`, `Yes (${TOP.designed.toFixed(1)} mm)`) : L('Няма – шпонката опира', 'None – the key touches')),
      },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: { fit: 2, bore: 1, gap: 0, top: 1 } },
      { label: L('Износена шпонка', 'Worn key'), values: { fit: 3, bore: 1, gap: 0, top: 1 } },
      { label: L('Хлабава главина', 'Loose hub'), values: { fit: 2, bore: 2, gap: 0, top: 1 } },
      { label: L('Разхлабен челен болт', 'Loose end bolt'), values: { fit: 2, bore: 1, gap: 1.5, top: 1 } },
      { label: L('Шпонка без зазор отгоре', 'Key with no gap on top'), values: { fit: 2, bore: 1, gap: 0, top: 0 } },
    ],
    camera: { target: [xH - 5, 5, 0], dir: [0.75, 0.4, 1], radius: 42 },
    focusParts: ['pulley', 'key', 'shaft', 'endWasher', 'endBolt'],
    patternTitle: L('Шпонката в каналите', 'The key in its keyways'),
    patternNote: L(
      'Разрез напречно на вала; зазорите са начертани 15 пъти по-големи. С плътна или нормална сглобка шпонката носи с цялата височина на страните си (оранжево). С хлабава тя се завърта в каналите и носи само с два ръба. Зелено – зазорът отгоре, червено – шпонката опира в главината.',
      'A section across the shaft; the play is drawn 15 times larger. With a tight or normal fit the key bears over the whole height of its flanks (orange). With a loose one it turns in the keyways and bears only on two edges. Green – the gap on top, red – the key touches the hub.',
    ),
    patternLegend: [
      { color: COLORS.shaft, label: L('Канал във вала', 'Shaft keyway') },
      { color: COLORS.hub, label: L('Канал в главината', 'Hub keyway') },
      { color: COLORS.contact, label: L('Тук шпонката носи', 'Where the key bears') },
      { color: COLORS.gap, label: L('Зазор отгоре', 'Gap on top') },
      { color: COLORS.clash, label: L('Опира', 'Touches') },
    ],
    evaluate(v) {
      const m = mountedOf(j, v.fit, v.bore, v.gap, v.top);
      const warnings: LabWarning[] = [];
      const deg = (rad: number): string => nb((rad * 180) / Math.PI, 2);
      if (m.fit.play > LOOSE) {
        warnings.push({
          level: m.pEdge > j.pAllow ? 'error' : 'warn',
          text: L(
            `Шпонката има ${nb(m.fit.play, 2)} mm луфт: главината се завърта свободно с ${deg(m.backlash)}° и при всяко пускане, спиране и реверс се удря в нея. Шпонката се накланя и носи с ръбовете си – натискът там е около ${nb(m.pEdge, 0)} MPa (допустими ${j.pAllow}). Каналите се разбиват и луфтът расте. Износената шпонка се сменя, а разбит канал – с нова шпонка по-широк размер или нова главина.`,
            `The key has ${m.fit.play.toFixed(2)} mm of play: the hub turns freely by ${((m.backlash * 180) / Math.PI).toFixed(2)}° and at every start, stop and reversal knocks against it. The key tilts and bears on its edges – the pressure there is about ${m.pEdge.toFixed(0)} MPa (${j.pAllow} allowed). The keyways are battered and the play grows. A worn key is replaced; a battered keyway needs an oversize key or a new hub.`,
          ),
        });
      } else if (m.fit.play < 0) {
        warnings.push({
          level: 'info',
          text: L(
            'Плътна сглобка P9 / P9: шпонката влиза с преса, но няма луфт. Така се сглобява при реверсивни и ударни натоварвания.',
            'A tight P9 / P9 fit: the key goes in with a press, but there is no play. That is how it is fitted for reversing and shock loads.',
          ),
        });
      }
      if (m.bore.play > 0) {
        warnings.push({
          level: 'warn',
          text: L(
            `Главината има ${nb(m.bore.play * 1000, 0)} µm хлабина на вала. Силата на ремъците Fr = ${nb(m.s.Fr / 1000, 1)} kN я люлее с всеки оборот (до ${deg(m.rock)}°): повърхностите се трият, появява се ръжда от триене, а шпонката поема и люлеенето. Ремъчната шайба се сглобява преходно (H7 / k6) или се стяга с конусна втулка.`,
            `The hub has ${(m.bore.play * 1000).toFixed(0)} µm of clearance on the shaft. The belt pull Fr = ${(m.s.Fr / 1000).toFixed(1)} kN rocks it with every turn (up to ${((m.rock * 180) / Math.PI).toFixed(2)}°): the faces rub, fretting rust appears and the key takes the rocking too. A pulley is fitted with a transition fit (H7 / k6) or clamped with a taper bush.`,
          ),
        });
      }
      if (v.gap > 0) {
        warnings.push({
          level: v.gap >= 0.5 ? 'error' : 'warn',
          text: L(
            `Челният болт е разхлабен и главината е на ${nb(v.gap, 1)} mm от раменото. Шпонката не я държи по оста: главината се движи по нея, ремъците излизат от линия и бият, а болтът се разхлабва още. Болтът се затяга с 25 N·m и се осигурява (шайба или лепило за резби).`,
            `The end bolt is loose and the hub stands ${v.gap.toFixed(1)} mm off the shoulder. The key does not hold it axially: the hub moves along it, the belts run out of line and flap, and the bolt works looser still. The bolt is tightened to 25 N·m and locked (a lock washer or thread adhesive).`,
          ),
        });
      }
      if (m.topGap < 0) {
        warnings.push({
          level: 'error',
          text: L(
            'Шпонката опира в дъното на канала в главината: тя е като клин и разпъва главината. Стоманена главина се напряга, а чугунена се пука по канала. Над призматичната шпонка трябва да остане зазор – тя носи само със страните си.',
            'The key touches the bottom of the hub keyway: it acts as a wedge and spreads the hub. A steel hub is strained, a cast iron one cracks along the keyway. A parallel key must leave a gap on top – it bears only with its sides.',
          ),
        });
      }
      if (!warnings.some((w) => w.level === 'error' || w.level === 'warn')) {
        warnings.unshift({
          level: 'ok',
          text: L(
            `Монтажът е правилен: шпонката носи с цялата височина на страните си (${nb(m.s.p, 1)} MPa), главината е стегната на вала, опряна в раменото и над шпонката има ${nb(TOP.designed, 1)} mm зазор.`,
            `The mounting is right: the key bears over the whole height of its flanks (${m.s.p.toFixed(1)} MPa), the hub is tight on the shaft and against the shoulder, and there is a ${TOP.designed.toFixed(1)} mm gap over the key.`,
          ),
        });
      }
      const values = [
        { label: L('Луфт на шпонката отстрани', 'Side play of the key'), value: `${nb(m.fit.play, 3)} mm` },
        { label: L('Свободно завъртане на главината', 'Free turn of the hub'), value: `${deg(m.backlash)}°` },
        { label: L('Натиск по страните / по ръбовете', 'Pressure on the flanks / on the edges'), value: `${nb(m.s.p, 1)} / ${nb(m.pEdge, 0)} MPa` },
        { label: L('Хлабина на главината на вала', 'Clearance of the hub on the shaft'), value: `${nb(Math.max(0, m.bore.play) * 1000, 0)} µm` },
        { label: L('Люлеене на главината', 'Rocking of the hub'), value: `${deg(m.rock)}°` },
        { label: L('Отстояние от раменото', 'Gap to the shoulder'), value: `${nb(v.gap, 1)} mm` },
        { label: L('Зазор над шпонката', 'Gap over the key'), value: `${nb(m.topGap, 1)} mm` },
      ];
      // The hub: moved off the shoulder, turned over the play of a loose key and tilted on its bore play (all
      // exaggerated), about the middle of the hub.
      const tilt = m.rock * SHOWN.tilt;
      const axis: [number, number, number] = [Math.cos(tilt), Math.sin(tilt), 0];
      const centre: [number, number, number] = [xH + v.gap * SHOWN.gap, 0, 0];
      const poses: Record<string, BodyPose> = {
        hub: { origin: [centre[0] - axis[0] * xH, centre[1] - axis[1] * xH, 0], axis, phase: m.fit.play > LOOSE ? -m.backlash * SHOWN.turn : 0 },
      };
      return { values, warnings, poses, plot: keyPlot(m), createOverlay: () => gapOverlay(v.gap) };
    },
  };
}
