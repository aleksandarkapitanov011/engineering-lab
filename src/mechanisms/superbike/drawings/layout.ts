/**
 * Sheet 2 of the superbike: general arrangement seen from the right, scale 1:8. The outline of the bodywork is
 * taken from the 3D model itself (the upper and lower edge of every static part, column by column); the
 * wheels, fork, steering axis, swingarm and chain are drawn from the model's dimensions. Dimensioned: wheelbase,
 * rake, trail, fork offset, swingarm, centre of gravity and the overall size.
 */
import * as THREE from 'three';
import type { DrawingDef, DrawingNote } from '../../../core/types';
import { lt } from '../../../i18n';
import { createMaterialKit } from '../../../three/materials';
import { circle, dim, f, leader, line, note, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { bikeLoaded } from '../glb';
import { superbike } from '../index';
import { CRANK, CS, FORK_OFFSET, FW, F_ROLL, RAKE_DEG, RW, R_ROLL, S, TRAIL, WHEELBASE, Z_F, Z_R } from '../params';
import { B_CG, FRONT_SHARE, H_CG, MASS } from '../physics';
import { PIVOT } from '../swingarm';
import { sprocketDims } from '../sprocketData';
import { L, N, T, angleDim, hd, nb, table, tableH, vd } from './kit';
import { SHEETS } from './scheme';

/** Static parts whose outline makes the side view of the bike. */
const BODY = ['frame', 'engine', 'tank', 'tail', 'seat', 'nose', 'screen', 'sideL', 'sideR', 'belly', 'exhaust', 'radiator', 'fender', 'bars', 'rearsets', 'swingarm', 'shock', 'fork'];
const BIN = 6;

let cached: { top: [number, number][]; bot: [number, number][]; x0: number; x1: number; y1: number } | null = null;

/** Upper and lower edge (model mm) of the static parts, in columns BIN mm wide; null until the model is loaded. */
function silhouette(): typeof cached {
  if (cached) return cached;
  if (!bikeLoaded()) return null;
  const kit = createMaterialKit();
  const cols = new Map<number, [number, number]>();
  const v = new THREE.Vector3();
  for (const def of superbike.parts) {
    if (!BODY.includes(def.id) || def.body) continue;
    const g = new THREE.Group();
    g.add(def.build({ materials: kit }));
    g.position.set(...def.position);
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        const x = v.x / S;
        const y = v.y / S;
        const c = Math.round(x / BIN);
        const e = cols.get(c);
        if (!e) cols.set(c, [y, y]);
        else {
          if (y < e[0]) e[0] = y;
          if (y > e[1]) e[1] = y;
        }
      }
    });
  }
  const keys = [...cols.keys()].sort((a, b) => a - b);
  // Smooth over three columns so single vertices do not make spikes.
  const at = (i: number, j: 0 | 1): number => {
    const vals = [keys[i - 1], keys[i], keys[i + 1]].filter((k) => k !== undefined).map((k) => cols.get(k)![j]);
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };
  const top = keys.map((k, i) => [k * BIN, at(i, 1)] as [number, number]);
  const bot = keys.map((k, i) => [k * BIN, at(i, 0)] as [number, number]);
  cached = { top, bot, x0: keys[0] * BIN, x1: keys[keys.length - 1] * BIN, y1: Math.max(...top.map((p) => p[1])) };
  return cached;
}

const notes: Record<string, DrawingNote> = {
  view: N(
    L('Общ вид отдясно', 'General arrangement from the right'),
    L(
      'Мащаб 1:8. Контурът на обтекателите, рамата и двигателя е изчислен от 3D модела – горният и долният ръб на детайлите през всеки 6 mm. Колелата, вилката, оста на кормилото, махалото и веригата са начертани по размерите им.',
      'Scale 1:8. The outline of the fairings, frame and engine is computed from the 3D model – the upper and lower edge of the parts every 6 mm. The wheels, fork, steering axis, swingarm and chain are drawn to their dimensions.',
    ),
  ),
  L: N(
    L('Междуосие L', 'Wheelbase L'),
    L(
      'Разстоянието между осите на колелата. Късото междуосие прави мотора пъргав в завой; дългото – стабилен на права и по-малко склонен да вдига предното колело.',
      'The distance between the wheel axles. A short wheelbase makes the bike quick to turn; a long one steady in a straight line and less inclined to lift the front wheel.',
    ),
  ),
  rake: N(
    L('Ъгъл на вилката ε', 'Rake ε'),
    L('Наклонът на оста на кормилото спрямо вертикалата. Заедно с отместването определя следата.', 'The tilt of the steering axis from the vertical. Together with the offset it sets the trail.'),
  ),
  trail: N(
    L('Следа t', 'Trail t'),
    L(
      `Оста на кормилото среща пътя ${Math.round(TRAIL)} mm пред допира на гумата. Допирът следва оста и колелото само се изправя. t = (R·sin ε − e)/cos ε.`,
      `The steering axis meets the road ${Math.round(TRAIL)} mm ahead of the tyre contact. The contact trails the axis and the wheel straightens itself. t = (R·sin ε − e)/cos ε.`,
    ),
  ),
  offset: N(
    L('Отместване на вилката e', 'Fork offset e'),
    L('Краката на вилката (и оста на колелото) са пред оста на кормилото – стягите ги държат изнесени напред. По-голямо отместване скъсява следата.', 'The fork legs (and the axle) sit ahead of the steering axis – the clamps hold them forward. More offset shortens the trail.'),
  ),
  axis: N(L('Ос на кормилото', 'Steering axis'), L('Около нея се върти кормилото с вилката и предното колело.', 'The bars, fork and front wheel turn about it.')),
  swingarm: N(
    L('Махало', 'Swingarm'),
    L('Двустранно алуминиево махало от оста в картера до задната ос. Колелото се движи по дъга около оста на махалото; амортисьорът поема хода през лост.', 'A double-sided aluminium swingarm from the spindle in the crankcase to the rear axle. The wheel moves on an arc about the spindle; the shock takes the travel through a linkage.'),
  ),
  cg: N(
    L('Център на тежестта', 'Centre of gravity'),
    L(
      `Приет за мотор с водач (${MASS} kg): ${Math.round(FRONT_SHARE * 100)}% от тежестта на предното колело. Височината h и разстоянието b решават кога колелото се вдига при ускорение или спиране.`,
      `Assumed for bike and rider (${MASS} kg): ${Math.round(FRONT_SHARE * 100)}% of the weight on the front wheel. The height h and the distance b decide when a wheel lifts under acceleration or braking.`,
    ),
  ),
  tyreF: N(L('Предна гума', 'Front tyre'), L('120/70 ZR17: ширина 120 mm, височина на профила 70% от нея, джанта 17″. Външният диаметър е по модела.', '120/70 ZR17: 120 mm wide, sidewall 70% of that, 17″ rim. The outer diameter is the model’s.')),
  tyreR: N(L('Задна гума', 'Rear tyre'), L('200/60 ZR17: широка гума за голямата теглителна сила и наклона в завой.', '200/60 ZR17: a wide tyre for the large tractive force and the lean in a turn.')),
  chain: N(L('Верига', 'Chain'), L(`Делителните окръжности на зъбните колела z = ${Z_F} и z = ${Z_R} и двата клона на веригата.`, `The pitch circles of the sprockets z = ${Z_F} and z = ${Z_R} and the two runs of the chain.`)),
  size: N(L('Габаритни размери', 'Overall size'), L('Най-голямата дължина и височина на мотора, по модела.', 'The largest length and height of the bike, from the model.')),
  table: N(L('Основни данни', 'Main data'), L('Размерите на чертежа и приетите стойности за масата и центъра на тежестта.', 'The dimensions on the drawing and the assumed values of the mass and the centre of gravity.')),
  title: N(L('Основен надпис', 'Title block'), L('Наименование, номер на чертежа, мащаб и автор, по ISO 7200.', 'Name, drawing number, scale and author, to ISO 7200.')),
};

function render(): string {
  let s = sheetStart();
  const k = 0.125;
  const gy = RW.y - R_ROLL;
  const X = (x: number): number => 78 + k * x;
  const Yg = 222;
  const Y = (y: number): number => Yg - k * (y - gy);
  let d = '';
  // Ground.
  d += line(X(-480), Y(gy), X(1880), Y(FW.y - F_ROLL));
  // Bodywork outline from the model.
  const sil = silhouette();
  const xMin = Math.min(RW.x - R_ROLL, sil?.x0 ?? Infinity);
  const xMax = Math.max(FW.x + F_ROLL, sil?.x1 ?? -Infinity);
  const yMax = Math.max(sil?.y1 ?? 0, FW.y + F_ROLL);
  if (sil) {
    const pts = [...sil.top, ...[...sil.bot].reverse()].map(([x, y]) => `${f(X(x))} ${f(Y(y))}`);
    d += `<path class="thin" style="fill:#e9eef4;stroke:#55606c" d="M${pts.join('L')}Z"/>`;
  }
  // Wheels: tyre, rim, disc, hub, axle centre lines.
  const wheel = (cx: number, cy: number, R: number, disc: number): string => {
    let w = `<circle class="thick" cx="${f(X(cx))}" cy="${f(Y(cy))}" r="${f(R * k)}" style="fill:#fcfbf7;fill-opacity:0.85"/>`;
    w += circle(X(cx), Y(cy), 216 * k, 'thin') + circle(X(cx), Y(cy), disc * k, 'thin') + circle(X(cx), Y(cy), 40 * k, 'thin');
    w += line(X(cx) - R * k - 3, Y(cy), X(cx) + R * k + 3, Y(cy), 'center') + line(X(cx), Y(cy) - R * k - 3, X(cx), Y(cy) + R * k + 3, 'center');
    return w;
  };
  d += wheel(RW.x, RW.y, R_ROLL, 122) + wheel(FW.x, FW.y, F_ROLL, 165);
  // Chain: pitch circles and the outer tangents.
  const rf = sprocketDims(Z_F).d / 2;
  const rr = sprocketDims(Z_R).d / 2;
  d += circle(X(CS.x), Y(CS.y), rf * k, 'center') + circle(X(RW.x), Y(RW.y), rr * k, 'center');
  {
    const dx = CS.x - RW.x;
    const dy = CS.y - RW.y;
    const dd = Math.hypot(dx, dy);
    const th = Math.atan2(dy, dx);
    const al = Math.acos((rr - rf) / dd);
    for (const sg of [-1, 1]) {
      const a = th + sg * al;
      d += line(X(RW.x + rr * Math.cos(a)), Y(RW.y + rr * Math.sin(a)), X(CS.x + rf * Math.cos(a)), Y(CS.y + rf * Math.sin(a)), 'thin');
    }
  }
  // Swingarm: from the spindle to the axle.
  {
    const dx = RW.x - PIVOT.x;
    const dy = RW.y - PIVOT.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;
    const w0 = 34;
    const w1 = 22;
    const pts: [number, number][] = [
      [PIVOT.x + nx * w0, PIVOT.y + ny * w0],
      [RW.x + nx * w1, RW.y + ny * w1],
      [RW.x - nx * w1, RW.y - ny * w1],
      [PIVOT.x - nx * w0, PIVOT.y - ny * w0],
    ];
    d += `<path class="thick" style="fill:#dfe5ec" d="M${pts.map(([x, y]) => `${f(X(x))} ${f(Y(y))}`).join('L')}Z"/>`;
    d += circle(X(PIVOT.x), Y(PIVOT.y), 14 * k, 'thick');
  }
  // Fork: outer tubes on top, inner tubes below, along the leg axis through the front axle.
  const e = (RAKE_DEG * Math.PI) / 180;
  const ux = -Math.sin(e);
  const uy = Math.cos(e);
  const nx = Math.cos(e);
  const ny = Math.sin(e);
  const tube = (l0: number, l1: number, r: number, fill: string): string => {
    const p = (l: number, o: number): string => `${f(X(FW.x + ux * l + nx * o))} ${f(Y(FW.y + uy * l + ny * o))}`;
    return `<path class="thick" style="fill:${fill}" d="M${p(l0, -r)}L${p(l1, -r)}L${p(l1, r)}L${p(l0, r)}Z"/>`;
  };
  d += tube(-20, 190, 21.5, '#d9dde2') + tube(178, 662, 27.5, '#d8b25c');
  // Steering axis (FORK_OFFSET behind the legs) down to the road.
  const ax = FW.x - FORK_OFFSET * nx;
  const ay = FW.y - FORK_OFFSET * ny;
  const tg = (FW.y - F_ROLL - ay) / uy;
  const gx = ax + ux * tg;
  const axisTop: [number, number] = [ax + ux * 820, ay + uy * 820];
  s += note('axis', d + line(X(gx), Y(FW.y - F_ROLL), X(axisTop[0]), Y(axisTop[1]), 'center'), { x: X(axisTop[0]) - 2, y: Y(axisTop[1]) - 2, w: 8, h: 8 });
  // Centre of gravity.
  const cgx = RW.x + B_CG;
  const cgy = gy + H_CG;
  const cg = `<circle class="thick" cx="${f(X(cgx))}" cy="${f(Y(cgy))}" r="2.6" style="fill:#fff"/><path style="fill:#1d232b" d="M${f(X(cgx))} ${f(Y(cgy) - 2.6)}A2.6 2.6 0 0 1 ${f(X(cgx) + 2.6)} ${f(Y(cgy))}L${f(X(cgx))} ${f(Y(cgy))}Z M${f(X(cgx))} ${f(Y(cgy) + 2.6)}A2.6 2.6 0 0 1 ${f(X(cgx) - 2.6)} ${f(Y(cgy))}L${f(X(cgx))} ${f(Y(cgy))}Z"/>`;
  s += note('cg', cg + T(X(cgx) - 4, Y(cgy) - 4, L('ЦТ', 'CG'), { size: 3, anchor: 'end' }), { x: X(cgx) - 12, y: Y(cgy) - 9, w: 16, h: 12 });
  // Crank and output shaft centres.
  for (const c of [CRANK, CS]) s += line(X(c.x) - 3, Y(c.y), X(c.x) + 3, Y(c.y), 'center') + line(X(c.x), Y(c.y) - 3, X(c.x), Y(c.y) + 3, 'center');

  // ---- Dimensions
  s += hd(X(RW.x), Y(RW.y), X(FW.x), Y(FW.y), Yg + 15, `${Math.round(WHEELBASE)}`, { note: 'L' });
  s += hd(X(RW.x), Y(RW.y) + 3, X(cgx), Y(cgy) + 3, Yg + 27, `b = ${Math.round(B_CG)}`, { note: 'cg', size: 3.2 });
  s += vd(X(cgx), Y(cgy), X(cgx) + 20, Y(gy), X(cgx) - 14, `h = ${H_CG}`, { note: 'cg', size: 3.2 });
  s += hd(X(FW.x), Y(FW.y - F_ROLL), X(gx), Y(FW.y - F_ROLL), Yg + 8, `t = ${Math.round(TRAIL)}`, { note: 'trail', size: 3.2, outside: true });
  // Rake at the steering head, from the vertical.
  const hx = X(ax + ux * 700);
  const hy = Y(ay + uy * 700);
  s += line(hx, hy, hx, hy - 30, 'thin');
  s += note('rake', angleDim(hx, hy, 24, -90 - RAKE_DEG, -90, `ε = ${nb(RAKE_DEG, 1)}°`), { x: hx - 20, y: hy - 32, w: 26, h: 14 });
  s += leader(X(FW.x + nx * 0), Y(FW.y) , X(FW.x) + 18, Y(FW.y) - 30, `e = ${FORK_OFFSET}`, 'offset');
  s += leader(X(FW.x + F_ROLL * 0.7), Y(FW.y - F_ROLL * 0.7), X(FW.x) + 30, Yg - 6, `ø${Math.round(2 * F_ROLL)} · 120/70 ZR17`, 'tyreF');
  s += leader(X(RW.x - R_ROLL * 0.7), Y(RW.y - R_ROLL * 0.7), X(RW.x) - 34, Yg - 4, `ø${Math.round(2 * R_ROLL)}`, 'tyreR', false);
  const armLen = Math.hypot(RW.x - PIVOT.x, RW.y - PIVOT.y);
  s += note('swingarm', dim(X(RW.x), Y(RW.y), X(PIVOT.x), Y(PIVOT.y), 9, `${Math.round(armLen)}`, { size: 3 }), { x: X((RW.x + PIVOT.x) / 2) - 8, y: Y((RW.y + PIVOT.y) / 2) - 16, w: 16, h: 8 });
  s += note('chain', T(X((CS.x + RW.x) / 2), Y((CS.y + RW.y) / 2) + 2, L(`верига ${Z_F}/${Z_R}`, `chain ${Z_F}/${Z_R}`), { size: 2.6 }), { x: X((CS.x + RW.x) / 2) - 12, y: Y((CS.y + RW.y) / 2) - 3, w: 24, h: 7 });
  // Overall length and height.
  s += hd(X(xMin), Y(gy + 200), X(xMax), Y(gy + 200), Y(yMax) - 8, `${Math.round(xMax - xMin)}`, { note: 'size' });
  s += vd(X(xMax), Y(FW.y - F_ROLL), X(xMax), Y(yMax), X(xMax) + 9, `${Math.round(yMax - gy)}`, { note: 'size' });
  s += note('view', T(26, 20, L('ОБЩ ВИД ОТДЯСНО', 'GENERAL ARRANGEMENT'), { size: 3.6, anchor: 'start', cls: 'label' }) + T(26, 27, L('мащаб 1:8', 'scale 1:8'), { size: 3, anchor: 'start', cls: 'label tb-label' }), { x: 24, y: 14, w: 60, h: 15 });

  // ---- Table
  const tx = 316;
  const ty = 18;
  const rows: (ReturnType<typeof L> | string)[][] = [
    [L('Величина', 'Quantity'), L('Стойност', 'Value')],
    [L('Междуосие L', 'Wheelbase L'), `${Math.round(WHEELBASE)} mm`],
    [L('Ъгъл на вилката ε', 'Rake ε'), `${nb(RAKE_DEG, 1)}°`],
    [L('Следа t', 'Trail t'), `${Math.round(TRAIL)} mm`],
    [L('Отместване e', 'Offset e'), `${FORK_OFFSET} mm`],
    [L('Махало', 'Swingarm'), `${Math.round(armLen)} mm`],
    [L('Гуми (пр./задна)', 'Tyres (front/rear)'), '120/70 · 200/60 ZR17'],
    [L('Маса с водача', 'Mass with rider'), `${MASS} kg`],
    [L('Тежест отпред', 'Weight on front'), `${Math.round(FRONT_SHARE * 100)}%`],
    [L('ЦТ: b / h', 'CG: b / h'), `${Math.round(B_CG)} / ${H_CG} mm`],
    [L('Дължина', 'Length'), `${Math.round(xMax - xMin)} mm`],
    [L('Височина', 'Height'), `${Math.round(yMax - gy)} mm`],
  ];
  s += note('table', table(tx, ty, L('ОСНОВНИ ДАННИ', 'MAIN DATA'), [50, 40], rows), { x: tx, y: ty, w: 90, h: tableH(rows.length) });
  s += text(tx, ty + tableH(rows.length) + 8, lt(L('Масата и ЦТ са приети стойности.', 'Mass and CG are assumed values.')), { size: 2.6, anchor: 'start', cls: 'label tb-label' });

  s += titleBlock(410, 287, {
    name: lt(L('Супербайк – общ вид', 'Superbike – general arrangement')),
    material: lt(L('Геометрия на шасито', 'Chassis geometry')),
    scale: '1:8',
    number: 'EL-SB-001',
    author: 'Engineering Lab',
    date: '2026',
    sheet: `2/${SHEETS}`,
    mass: `${MASS} kg`,
  });
  return s + sheetEnd();
}

export const layoutSheet: DrawingDef = { id: 'layout', title: L('Общ вид', 'General arrangement'), render, notes };
