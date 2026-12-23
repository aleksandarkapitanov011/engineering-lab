/**
 * Mounting mistakes of the V-belt drive: the fan pulley out of the plane of the motor pulley (an axial offset and an
 * angle of the fan shaft – the belts then enter the grooves sideways), a mixed set (one new belt with one that has
 * run in and stretched), belts levered over the rim instead of laid on with the motor moved in, and the bolts of the
 * slide rails left loose. The 3D view moves the fan shaft with its pulley (exaggerated) about the pulley, and a
 * straight edge across the face of the motor pulley shows what a fitter sees.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { beltState } from './loads';
import { BELT_Z, FAN, PULLEY_W, R1, R2, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const deg = Math.PI / 180;

export const COLORS = { ok: '#2fbf71', bad: '#ff4d4d', warn: '#ffb020', edge: '#ffd04a', pulley: '#9fb0c2', belt: '#3a3f45', axis: '#9aa6b2' };
/** How much larger the 3D view shows the offset and the angle; the plot shows them larger still. */
export const SHOWN = { offset: 3, angular: 3 };
const PLOT = { offset: 4, angular: 12 };
/** The misalignment narrow V-belts take: the offset and the angle together, as an angle. */
export const ALLOWED_DEG = 0.5;
/** A belt that has run in is longer by this share; the axial stiffness of an SPA belt (estimated), N. */
export const RUN_IN = 0.005;
export const BELT_EA = 25000;

/** How the belts went on and how the motor is held. */
export const FITTINGS = [
  { id: 1, name: L('Двигателят приближен, ремъците сложени с ръка', 'Motor moved in, belts laid on by hand') },
  { id: 2, name: L('Набити през венеца с лост', 'Levered over the rim') },
  { id: 3, name: L('Болтовете на шейните не са затегнати', 'Rail bolts not tightened') },
];

/** The drive as mounted: the offset (mm), the angle (°), a mixed set (0/1) and the fitting. */
export function mountedOf(d: Drive, offset: number, angularDeg: number, mixed: number, fitting: number) {
  const fix = FITTINGS.find((f) => f.id === fitting) ?? FITTINGS[0];
  const offsetDeg = Math.atan(offset / d.a) / deg;
  const totalDeg = offsetDeg + angularDeg;
  const use = totalDeg / ALLOWED_DEG;
  const s = beltState(d, d.cfg.power, 1);
  // A mixed set: the old belt is longer, so it runs slacker by about EA·ε/2 and the new one tighter by as much.
  const dT = mixed ? (BELT_EA * RUN_IN) / 2 : 0;
  const tNew = s.Tm + dT;
  const tOld = s.Tm - dT;
  const shareNew = tNew / (tNew + tOld);
  // The groove of the fan pulley seen from the motor pulley: where the belt meets it, and how far it is out.
  const sideways = offset + Math.tan(angularDeg * deg) * R2;
  return { fix, offset, angularDeg, offsetDeg, totalDeg, use, mixed: mixed > 0, dT, tNew, tOld, shareNew, sideways, s };
}

type Mounted = ReturnType<typeof mountedOf>;

/** Top view along the line of centres: the two pulleys, the straight edge on the motor pulley, the share used. */
function plotOf(m: Mounted, d: Drive): StressPlot {
  return {
    label: L('Подравняването на шайбите отгоре', 'The alignment of the pulleys from above'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Along the line of centres to scale; across it (along the shafts) larger, and the errors larger still.
      const top = h - 64;
      const kx = (w - 40) / (d.a + R1 + R2);
      const ky = (top * 0.34) / PULLEY_W;
      const yAxis = 10 + top / 2;
      const xM = 20 + R1 * kx;
      const xF = xM + d.a * kx;
      const bad = m.use > 1;
      const tanA = Math.tan(m.angularDeg * PLOT.angular * deg);
      const shift = m.offset * PLOT.offset;
      /** A point of the fan pulley (x along the line, z along its shaft, mm) on the canvas. */
      const fan = (x: number, z: number): [number, number] => [xF + x * kx, yAxis - (z + shift + x * tanA) * ky];
      // The motor pulley, square to the line, and the fan pulley moved and turned.
      ctx.fillStyle = 'rgba(159,176,194,0.6)';
      ctx.fillRect(xM - R1 * kx, yAxis - (PULLEY_W / 2) * ky, 2 * R1 * kx, PULLEY_W * ky);
      ctx.fillStyle = bad ? 'rgba(255,77,77,0.45)' : 'rgba(159,176,194,0.6)';
      ctx.beginPath();
      for (const [x, z] of [[-R2, -PULLEY_W / 2], [R2, -PULLEY_W / 2], [R2, PULLEY_W / 2], [-R2, PULLEY_W / 2]] as const) ctx.lineTo(...fan(x, z));
      ctx.closePath();
      ctx.fill();
      // The belts, from groove to groove.
      ctx.strokeStyle = bad ? COLORS.bad : COLORS.belt;
      ctx.lineWidth = 3;
      for (const g of [-PULLEY_W / 4, PULLEY_W / 4]) {
        ctx.beginPath();
        ctx.moveTo(xM, yAxis - g * ky);
        ctx.lineTo(...fan(0, g));
        ctx.stroke();
      }
      // The straight edge on the face of the motor pulley, carried on past the fan pulley.
      ctx.strokeStyle = COLORS.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, yAxis - (PULLEY_W / 2) * ky);
      ctx.lineTo(w - 8, yAxis - (PULLEY_W / 2) * ky);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = COLORS.axis;
      ctx.textAlign = 'center';
      ctx.fillText(lt(L(`ø${d.cfg.d1} двигател`, `ø${d.cfg.d1} motor`)), xM, yAxis + (PULLEY_W / 2) * ky + 14);
      ctx.fillText(lt(L(`ø${d.cfg.d2} вентилатор`, `ø${d.cfg.d2} fan`)), xF, Math.max(...[-R2, R2].map((x) => fan(x, -PULLEY_W / 2)[1])) + 14);
      // The share of the allowed misalignment.
      const x0 = 24;
      const x1 = w - 24;
      const yb = h - 34;
      const span = x1 - x0;
      const scale = Math.max(1.2, m.use * 1.05);
      const Wd = (u: number): number => (u / scale) * span;
      ctx.fillStyle = 'rgba(154,166,178,0.15)';
      ctx.fillRect(x0, yb - 9, span, 18);
      ctx.fillStyle = bad ? COLORS.bad : COLORS.ok;
      ctx.fillRect(x0, yb - 9, Wd(m.offsetDeg / ALLOWED_DEG), 18);
      ctx.fillStyle = bad ? '#ff8a6a' : '#7fd8a6';
      ctx.fillRect(x0 + Wd(m.offsetDeg / ALLOWED_DEG), yb - 9, Wd(m.angularDeg / ALLOWED_DEG), 18);
      ctx.strokeStyle = COLORS.bad;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x0 + Wd(1), yb - 16);
      ctx.lineTo(x0 + Wd(1), yb + 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.axis;
      ctx.textAlign = 'left';
      ctx.fillText(
        lt(
          L(
            `отместване ${nb(m.offsetDeg, 2)}° + ъгъл ${nb(m.angularDeg, 2)}° = ${nb(m.totalDeg, 2)}° от ${nb(ALLOWED_DEG, 1)}°`,
            `offset ${ne(m.offsetDeg, 2)}° + angle ${ne(m.angularDeg, 2)}° = ${ne(m.totalDeg, 2)}° of ${ne(ALLOWED_DEG, 1)}°`,
          ),
        ),
        x0,
        yb + 23,
      );
    },
  };
}

function overlayOf(m: Mounted, d: Drive): MountingOverlay {
  const group = new THREE.Group();
  group.name = 'mount-overlay';
  const disposables: { dispose(): void }[] = [];
  const label = (text: string, color: string, at: [number, number, number]): void => {
    const s = labelSprite(text, color, 24);
    s.position.set(...at);
    group.add(s);
    disposables.push(s.material, (s.material as THREE.SpriteMaterial).map!);
  };
  // The straight edge laid on the front face of the motor pulley, along the line of centres and past the fan pulley.
  const ux = FAN.x / d.a;
  const uy = FAN.y / d.a;
  const zFace = BELT_Z + PULLEY_W / 2 + 1;
  const len = d.a + R2 + 80;
  const edgeGeo = new THREE.BoxGeometry(len, 6, 3).translate(len / 2 - R1 - 40, 0, 0);
  const edgeMat = new THREE.MeshBasicMaterial({ color: COLORS.edge, transparent: true, opacity: 0.9 });
  const edge = new THREE.Mesh(edgeGeo, edgeMat);
  edge.rotation.z = Math.atan2(uy, ux);
  edge.position.set(0, 0, zFace + 1.5);
  group.add(edge);
  disposables.push(edgeGeo, edgeMat);
  const color = m.use > 1 ? COLORS.bad : m.use > 0 ? COLORS.warn : COLORS.ok;
  const at: [number, number, number] = [FAN.x + 40, FAN.y + R2 + 40, zFace];
  if (m.offset > 0) label(`Δ = ${nb(m.offset, 1)} mm`, color, at);
  if (m.angularDeg > 0) label(`α = ${nb(m.angularDeg, 2)}°`, color, [at[0], at[1] + (m.offset > 0 ? 30 : 0), at[2]]);
  return {
    object: group,
    update() {},
    dispose() {
      group.removeFromParent();
      for (const x of disposables) x?.dispose();
    },
  };
}

export function createMounting(d: Drive): MountingDef {
  return {
    title: L('Грешки при монтажа на ремъците', 'Mistakes in fitting the belts'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      `Двете шайби трябва да лежат в една равнина: линия, опряна на челото на едната, трябва да допре челото на другата в две точки. Клиновият ремък понася около ${nb(ALLOWED_DEG, 1)}° общо – отместването и ъгълът се събират. Ремъците се слагат като комплект с еднаква дължина, с приближен двигател и с ръка, а двигателят се затяга на шейните. В 3D отместването и ъгълът на вала на вентилатора са преувеличени ${SHOWN.offset} пъти.`,
      `The two pulleys must lie in one plane: a straight edge laid on the face of one must touch the face of the other at two points. A V-belt takes about ${ne(ALLOWED_DEG, 1)}° in all – the offset and the angle add up. The belts go on as a set of equal length, with the motor moved in and by hand, and the motor is bolted down on its rails. The offset and the angle of the fan shaft are shown ${SHOWN.offset} times larger in 3D.`,
    ),
    params: [
      {
        id: 'offset',
        label: L('Отместване на шайбите Δ', 'Offset of the pulleys Δ'),
        kind: 'range',
        min: 0,
        max: 8,
        step: 0.5,
        default: 0,
        format: (v) => `${nb(v, 1)} mm`,
        hint: L(`1 mm = ${nb(Math.atan(1 / d.a) / deg, 2)}° на ${nb(d.a, 0)} mm разстояние`, `1 mm = ${ne(Math.atan(1 / d.a) / deg, 2)}° over ${ne(d.a, 0)} mm`),
      },
      { id: 'angular', label: L('Ъгъл на вала на вентилатора α', 'Angle of the fan shaft α'), kind: 'range', min: 0, max: 1.5, step: 0.05, default: 0, format: (v) => `${nb(v, 2)}°` },
      {
        id: 'mixed',
        label: L('Ремъците', 'The belts'),
        kind: 'choice',
        options: [0, 1],
        default: 0,
        format: (v) => lt(v ? L('Един нов и един стар', 'One new, one old') : L('Комплект с еднаква дължина', 'A matched set')),
      },
      { id: 'fitting', label: L('Монтажът', 'The fitting'), kind: 'choice', options: FITTINGS.map((f) => f.id), default: 1, format: (v) => lt(FITTINGS.find((f) => f.id === v)?.name ?? FITTINGS[0].name) },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: { offset: 0, angular: 0, mixed: 0, fitting: 1 } },
      { label: L('Отместени с 5 mm', 'Offset by 5 mm'), values: { offset: 5, angular: 0, mixed: 0, fitting: 1 } },
      { label: L('Вал под ъгъл 1°', 'Shaft at 1°'), values: { offset: 0, angular: 1, mixed: 0, fitting: 1 } },
      { label: L('Всяко малко, заедно – не', 'Each small, together not'), values: { offset: 2, angular: 0.3, mixed: 0, fitting: 1 } },
      { label: L('Сменен само единият ремък', 'Only one belt replaced'), values: { offset: 0, angular: 0, mixed: 1, fitting: 1 } },
      { label: L('Набити с лост', 'Levered on'), values: { offset: 0, angular: 0, mixed: 0, fitting: 2 } },
      { label: L('Разхлабени шейни', 'Loose rails'), values: { offset: 0, angular: 0, mixed: 0, fitting: 3 } },
    ],
    camera: { target: [FAN.x / 2, FAN.y / 2 - 20, BELT_Z], dir: [0.15, 0.85, 0.6], radius: 340 },
    focusParts: ['motorShaft', 'pulley1', 'bush1', 'belts', 'fanShaft', 'pulley2', 'bush2'],
    patternTitle: L('Подравняването на шайбите', 'The alignment of the pulleys'),
    patternNote: L(
      'Горе: двете шайби отгоре, гледани по линията на центровете – жълтото е линията на челото на малката шайба, отместването и ъгълът на голямата са начертани много пъти по-големи. Долу: каква част от допустимите 0,5° е използвана – отместването и ъгълът се събират.',
      'Top: the two pulleys from above, along the line of centres – the yellow line is the straight edge on the face of the small pulley, the offset and the angle of the large one are drawn many times larger. Bottom: how much of the allowed 0.5° is used – the offset and the angle add up.',
    ),
    patternLegend: [
      { color: COLORS.ok, label: L('В допуска', 'Within the limit') },
      { color: COLORS.bad, label: L('Грешка', 'Error') },
      { color: COLORS.edge, label: L('Линия по челото', 'Straight edge') },
      { color: COLORS.pulley, label: L('Шайби', 'Pulleys') },
    ],
    evaluate(v) {
      const m = mountedOf(d, v.offset, v.angular, v.mixed, v.fitting);
      const warnings: LabWarning[] = [];
      if (m.totalDeg > 0) {
        const level = m.use > 1 ? 'error' : m.use > 0.6 ? 'warn' : 'info';
        warnings.push({
          level,
          text: L(
            `Шайбите са разминати с ${nb(m.totalDeg, 2)}° (отместване ${nb(m.offset, 1)} mm = ${nb(m.offsetDeg, 2)}°${m.angularDeg > 0 ? `, ъгъл ${nb(m.angularDeg, 2)}°` : ''}) – ${nb(100 * m.use, 0)} % от допустимото. Ремъкът влиза в канала с ${nb(m.sideways, 1)} mm встрани и трие едната си страна в ръба. ${m.use > 1 ? 'Страните и каналите се изтриват за седмици, ремъците се обръщат в каналите и могат да изскочат, а към лагерите отива осова сила. Шайбата се премества по вала си – конусната втулка го позволява – а двигателят се завърта на шейните, докато линията допре двете чела.' : 'Това се понася, но по-точното подравняване удължава живота на ремъците.'}`,
            `The pulleys are out by ${ne(m.totalDeg, 2)}° (offset ${ne(m.offset, 1)} mm = ${ne(m.offsetDeg, 2)}°${m.angularDeg > 0 ? `, angle ${ne(m.angularDeg, 2)}°` : ''}) – ${ne(100 * m.use, 0)} % of the allowed. The belt enters the groove ${ne(m.sideways, 1)} mm to the side and rubs one of its sides on the rim. ${m.use > 1 ? 'The sides and the grooves wear out in weeks, the belts turn over in the grooves and may jump off, and an axial force goes into the bearings. The pulley is moved along its shaft – the taper bush allows it – and the motor is turned on its rails until the straight edge touches both faces.' : 'This is taken, but a finer alignment lengthens the life of the belts.'}`,
          ),
        });
      }
      if (m.mixed)
        warnings.push({
          level: 'error',
          text: L(
            `Един нов ремък до разработен: старият е по-дълъг с около ${nb(100 * RUN_IN, 1)} % и тича по-отпуснат (${nb(m.tOld, 0)} N), новият – по-опънат (${nb(m.tNew, 0)} N) и носи ${nb(100 * m.shareNew, 0)} % от силата. Новият се износва преждевременно, старият приплъзва. Ремъците се сменят винаги всички заедно, с комплект от един производител и една партида.`,
            `One new belt next to a run-in one: the old one is about ${ne(100 * RUN_IN, 1)} % longer and runs slacker (${ne(m.tOld, 0)} N), the new one tighter (${ne(m.tNew, 0)} N) and carries ${ne(100 * m.shareNew, 0)} % of the pull. The new one wears out early, the old one slips. Belts are always changed all together, as a matched set of one make and one batch.`,
          ),
        });
      if (m.fix.id === 2)
        warnings.push({
          level: 'error',
          text: L(
            'Ремъците са набити през венеца с лост или отвертка. Отвън не се вижда нищо, но част от кордите вътре са скъсани или изместени – ремъкът ще се скъса или ще тече криво след седмици. Двигателят се приближава по шейните, докато ремъците легнат в каналите свободно, и едва тогава се опъват.',
            'The belts were levered over the rim with a bar or a screwdriver. Nothing shows outside, but some of the cords inside are broken or pushed aside – the belt will snap or run crooked within weeks. The motor is moved in along its rails until the belts drop into the grooves freely, and only then are they tensioned.',
          ),
        });
      if (m.fix.id === 3)
        warnings.push({
          level: 'error',
          text: L(
            `Болтовете на шейните не са затегнати. Ремъците дърпат двигателя към вентилатора с ${nb(m.s.shaftLoad, 0)} N, а при пускане и повече: двигателят пълзи, опъването пада и ремъците започват да приплъзват и да се въртят на място. След опъване първо се затягат болтовете на краката, после контрагайките на опъващите винтове.`,
            `The bolts of the rails are not tightened. The belts pull the motor towards the fan with ${ne(m.s.shaftLoad, 0)} N, more at each start: the motor creeps, the tension drops and the belts begin to slip and spin in place. After tensioning, the bolts of the feet are tightened first, then the lock nuts of the push screws.`,
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Монтажът е правилен: шайбите са в една равнина, ремъците са комплект, сложени с приближен двигател, опънати до T₀ = ${nb(d.forces.T0, 0)} N и двигателят е затегнат на шейните.`,
            `The fitting is right: the pulleys are in one plane, the belts are a matched set laid on with the motor moved in, tensioned to T₀ = ${ne(d.forces.T0, 0)} N, and the motor is bolted down on its rails.`,
          ),
        });
      const values = [
        { label: L('Разминаване общо (отместване + ъгъл)', 'Misalignment in all (offset + angle)'), value: `${nb(m.offsetDeg, 2)}° + ${nb(m.angularDeg, 2)}° = ${nb(m.totalDeg, 2)}°` },
        { label: L('Използвано от допустимото', 'Share of the allowed'), value: lt(L(`${nb(100 * m.use, 0)} % от ${nb(ALLOWED_DEG, 1)}°`, `${ne(100 * m.use, 0)} % of ${ne(ALLOWED_DEG, 1)}°`)) },
        { label: L('Ремъкът влиза встрани с', 'The belt enters off-centre by'), value: `${nb(m.sideways, 1)} mm` },
        { label: L('Опъване: нов / стар ремък', 'Tension: new / old belt'), value: `${nb(m.tNew, 0)} / ${nb(m.tOld, 0)} N` },
        { label: L('Дял на новия ремък от силата', 'Share of the pull on the new belt'), value: `${nb(100 * m.shareNew, 0)} %` },
      ];
      // The fan shaft with its pulley: moved by the offset along the shafts and turned about the vertical through the
      // middle of its pulley (both exaggerated).
      const a = m.angularDeg * SHOWN.angular * deg;
      const axis: [number, number, number] = [Math.sin(a), 0, Math.cos(a)];
      const centre: [number, number, number] = [FAN.x, FAN.y, BELT_Z + m.offset * SHOWN.offset];
      const pose: BodyPose = { origin: [centre[0] - axis[0] * BELT_Z, centre[1], centre[2] - axis[2] * BELT_Z], axis, phase: 0 };
      return { values, warnings, poses: { fan: pose }, plot: plotOf(m, d), createOverlay: () => overlayOf(m, d) };
    },
  };
}
