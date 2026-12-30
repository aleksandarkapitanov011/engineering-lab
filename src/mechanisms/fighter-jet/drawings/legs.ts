/**
 * Sheets 4 and 5: the right main leg and the nose leg, from the side and from the front at 1:10. Beside the views: how the
 * leg folds, the strut's force against its travel, and the smallest turn on the ground. Places and angles come from gear.ts,
 * the force from landing.ts; nothing is drawn by eye.
 */
import * as THREE from 'three';
import { arrowHead, circle, f, line, note, text } from '../../../ui/svgdraw';
import { L, N, T, hd, nb, onView, vd } from '../../superbike/drawings/kit';
import type { V3 } from '../engineShapes';
import { DOWN, MAIN, NOSE, NOSE_DEG, REST, mainGear, noseGear, onLeg } from '../gear';
import { LANDING, STRUT, gasForce, impact } from '../landing';
import { MAIN_AXLE, NOSE_AXLE, R_MAIN, R_NOSE, TRACK, WHEELBASE } from '../params';
import { BLUE, RED, angleAt, assembly, chartAxes, cross, curve, onAxis, phantom, type Axis, type View } from './sheet';
import { STROKES } from './scheme';

const LEAN = (Math.atan2(DOWN[0], -DOWN[1]) * 180) / Math.PI;
const AXLE = onLeg(R_MAIN);
const to = (m: THREE.Matrix4, p: V3): V3 => new THREE.Vector3(...p).applyMatrix4(m).toArray();
const STEEL = L('Високоякостна стомана', 'High-strength steel');
const CHROME = L('Хромирана стомана', 'Hard-chromed steel');
const RIM = L('Алуминиева джанта, гума', 'Aluminium rim, tyre');
const NITROGEN = L('азот', 'nitrogen');

// ------------------------------------------------------------------------------------------------------------- main leg

const mainViews: View[] = [
  { x: 28, y: 24, k: 0.1, spec: { ink: {}, parts: ['mainLegR', 'wheelR'], dir: 'right', centre: [2350, 1090, 1500], w: 2140, h: 2200 }, label: L('Отдясно', 'From the right'), key: 'v-side' },
  { x: 250, y: 24, k: 0.1, spec: { ink: {}, parts: ['mainLegR', 'wheelR'], dir: 'front', centre: [2900, 1090, 1520], w: 640, h: 2200 }, label: L('Отпред', 'From the front'), key: 'v-front' },
];

/** The leg on its way up, at 1:50: the strut and the wheel's middle at even steps, the wheel at both ends. */
function folding(x0: number, y0: number): string {
  const k = 0.02;
  const at = (p: V3): [number, number] => [x0 + (p[0] - 2300) * k, y0 - p[1] * k];
  const steps = Array.from({ length: 13 }, (_, i) => mainGear({ ...REST, up: i / 12 }));
  const middle: V3 = [AXLE[0], AXLE[1], MAIN_AXLE.z];
  const rim = (m: THREE.Matrix4): [number, number][] => Array.from({ length: 36 }, (_, i) => at(to(m, [middle[0] + R_MAIN * Math.cos((i * Math.PI) / 18), middle[1] + R_MAIN * Math.sin((i * Math.PI) / 18), middle[2]])));
  let s = line(x0 - 2, y0, x0 + 48, y0, 'thin');
  s += curve(steps.map((m) => at(to(m.strut, middle))), RED, '', 0.4);
  for (const i of [0, 4, 8, 12]) {
    const m = steps[i];
    const [a, b] = [at(to(m.swing, onLeg(1925))), at(to(m.strut, AXLE))];
    s += line(...a, ...b, i ? 'thin' : 'thick') + circle(...at(to(m.strut, middle)), 0.7, 'thin');
  }
  s += circle(...at(middle), R_MAIN * k, 'thin') + phantom(rim(steps[12].strut), true) + circle(...at(MAIN.pivot), 1.2);
  s += text(at(middle)[0] + 22, y0 - 13, `${MAIN.deg}°`, { size: 3, cls: 'label', anchor: 'start' });
  return note('folding', T(x0 - 4, y0 - 54, L('Прибиране (1:50)', 'Folding (1:50)'), { size: 2.9, cls: 'label', anchor: 'start' }) + s, { x: x0 - 4, y: y0 - 58, w: 56, h: 60 });
}

/** Force of a main strut against its travel: the gas alone, and at touch-down with the oil. */
function strutChart(x0: number, y0: number, w: number, h: number): string {
  const x: Axis = { at: [x0, x0 + w], of: [0, MAIN.stroke], ticks: [0, 50, 100, 150] };
  const y: Axis = { at: [y0, y0 - h], of: [0, 140], ticks: [0, 50, 100] };
  const p = (mm: number, n: number): [number, number] => [onAxis(x, mm), onAxis(y, n / 1000)];
  let s = chartAxes(x, y, [L('ход, mm', 'travel, mm'), L('F, kN', 'F, kN')]);
  s += curve(Array.from({ length: 16 }, (_, i) => p(i * 10, gasForce(i / 100))), BLUE, '', 0.6);
  const most = impact.reduce((m, q, i) => (q.s > impact[m].s ? i : m), 0);
  s += curve(impact.slice(0, most + 1).map((q) => p(q.s * 1000, q.force)), RED, '', 0.7);
  s += T(onAxis(x, 6), onAxis(y, 84), L('удар', 'touch-down'), { size: 2.4, anchor: 'start' }) + T(onAxis(x, 62), onAxis(y, 38), NITROGEN, { size: 2.4, anchor: 'start' });
  return note('strut-force', T(x0 - 8, y0 - h - 9, L('Сила в амортисьора', 'Force in the strut'), { size: 2.9, cls: 'label', anchor: 'start' }) + s, { x: x0 - 8, y: y0 - h - 12, w: w + 10, h: h + 22 });
}

const most = impact.reduce((m, q) => Math.max(m, q.s), 0);
const peak = impact.reduce((m, q) => Math.max(m, q.force), 0);

export const mainLegSheet = assembly({
  id: 'main-leg',
  title: L('Основен крак', 'Main leg'),
  name: L('Основен колесник, десен', 'Main landing gear, right'),
  material: L('Амортисьор, цилиндър, колело', 'Strut, jack, wheel'),
  number: 'EL-FJ-003',
  sheet: 4,
  scale: '1:10',
  views: mainViews,
  items: [
    { key: 'shaft', name: L('Вал на завъртане', 'Turning shaft'), material: STEEL, about: L('Наклонен е и напред, и навътре. Затова едно-единствено завъртане едновременно вдига крака, прибира го към тялото и обръща колелото да легне над въздушния канал.', 'It slants both forwards and inwards. So one single turn lifts the leg, brings it towards the body and lays the wheel flat over the air duct.'), at: [2470, 2070, 1500], to: [118, 30] },
    { key: 'barrel', name: L('Цилиндър на амортисьора', 'Strut barrel'), material: STEEL, about: L('Дебелостенна тръба с масло долу и азот горе. Лагерува върху вала и поема огъването от спирачките.', 'A thick-walled tube with oil below and nitrogen above. It sits on the shaft and takes the bending from the brakes.'), at: onLeg(1650), to: [196, 44] },
    { key: 'piston', name: L('Бутален прът', 'Sliding tube'), material: CHROME, about: L('Влиза в цилиндъра и изтласква маслото през тесен отвор. Повърхността е твърда и огледално гладка, за да държат уплътненията.', 'It goes into the barrel and pushes the oil through a narrow hole. Its surface is hard and as smooth as a mirror, so that the seals hold.'), view: 1, at: onLeg(700), to: [304, 158] },
    { key: 'links', name: L('Шарнирно рамо', 'Torque links'), qty: 2, material: STEEL, about: L('Двете рамена се сгъват заедно с амортисьора, но не дават на колелото да се завърти около него.', 'The two arms fold along with the strut but do not let the wheel turn round it.'), at: [2745, 820, 1450], to: [140, 146] },
    { key: 'axle', name: L('Ос', 'Axle'), material: STEEL, about: L('Конзолна ос ø84 mm: колелото е само от едната страна, за да се сваля лесно и да се събира в нишата.', 'A cantilever axle, ø84 mm: the wheel is on one side only, so that it comes off easily and fits into the bay.'), view: 1, at: [2960, 402, 1480], to: [306, 196] },
    { part: 'wheelR', name: L('Колело със спирачка', 'Wheel with brake'), material: RIM, at: [3230, 300, 1700], to: [238, 190] },
    { key: 'jack', name: L('Цилиндър за прибиране', 'Retraction jack'), material: L('Стомана, 21 MPa', 'Steel, 21 MPa'), about: L(`Избутва крака нагоре, като се удължава с ${nb(STROKES.mainLeg, 0)} mm. Диаметърът му е само 40 mm, защото минава през тесен процеп в обшивката.`, `It pushes the leg up as it grows ${nb(STROKES.mainLeg, 0)} mm longer. It is only 40 mm thick because it passes through a narrow slot in the skin.`), at: [1900, 1738, 1420], to: [72, 40] },
    { key: 'roller', name: L('Ролка за заключване', 'Up-lock roller'), material: L('Лагерна стомана', 'Bearing steel'), about: L('Когато кракът е прибран, влиза във вилка под тавана на нишата и я държи без налягане в цилиндъра.', 'With the leg up it goes into a fork under the roof of the bay, which holds it without pressure in the jack.'), view: 1, at: [2812, 1040, 1562], to: [304, 118] },
    { key: 'pipes', name: L('Тръби и кабел', 'Pipes and wire'), material: L('Стомана, мед', 'Steel, copper'), about: L('Червената тръба носи масло към спирачката, стоманената го връща, а кабелът е за датчика на колелото. Вървят по вътрешната страна, далеч от гумата.', 'The red pipe takes oil to the brake, the bare one brings it back, and the wire is for the wheel’s sensor. They run on the inner side, away from the tyre.'), view: 1, at: [2700, 1400, 1385], to: [306, 74] },
  ],
  extra: ([side, front]) => {
    let s = '';
    const [gx, gy] = onView(side, [2520, 0, 0]);
    s += line(gx, gy, onView(side, [3410, 0, 0])[0], gy) + line(front.x + 2, gy, front.x + 62, gy);
    // The leg's middle line and its lean from the vertical.
    const [a, b] = [onView(side, onLeg(2090)), onView(side, onLeg(250))];
    s += line(...a, ...b, 'center') + cross(onView(side, AXLE), 7);
    const top = onView(side, onLeg(1925));
    s += line(top[0], top[1], top[0], top[1] + 104, 'thin') + note('lean', angleAt(top[0], top[1], 100, 90 - LEAN, 90, `${nb(LEAN, 0)}°`, [top[0] + 8.5, top[1] + 97.4]), { x: top[0], y: top[1] + 92, w: 18, h: 14 });
    const [xr] = onView(side, [3372, 0, 0]);
    const pivot = onView(side, MAIN.pivot);
    s += vd(pivot[0] + 14, pivot[1], xr - 38, gy, 242, `${Math.round(MAIN.pivot[1])}`, { note: 'height', size: 2.8, at: 0.6 });
    const c = onView(side, AXLE);
    s += hd(c[0] - R_MAIN / 10, c[1], c[0] + R_MAIN / 10, c[1], gy + 7, `ø${2 * R_MAIN}`, { note: 'tyre', size: 2.8 });
    // From the front: the wheel stands beside the strut's line.
    const [l] = onView(front, [0, 0, AXLE[2]]);
    const [w] = onView(front, [0, 0, MAIN_AXLE.z]);
    s += line(l, front.y + 6, l, gy + 9, 'center') + line(w, gy - 84, w, gy + 9, 'center');
    s += hd(l, gy, w, gy, gy + 7, `${Math.round(MAIN_AXLE.z - AXLE[2])}`, { note: 'offset', size: 2.8, outside: true });
    return s + folding(36, 178) + strutChart(42, 270 - 12, 62, 38);
  },
  list: { x: 314, widths: [8, 43, 6, 39] },
  req: {
    x: 320,
    y: 22,
    w: 86,
    lines: [
      { t: L(`Ход на амортисьора ${MAIN.stroke} mm.`, `Travel of the strut ${MAIN.stroke} mm.`), key: 'strut-force' },
      { t: L(`При ${nb(LANDING.mass / 1000, 1)} t и ${nb(LANDING.sink, 1)} m/s надолу: ${nb(most * 1000, 0)} mm и ${nb(peak / 1000, 0)} kN на крак.`, `At ${LANDING.mass / 1000} t and ${LANDING.sink} m/s downwards: ${nb(most * 1000, 0)} mm and ${nb(peak / 1000, 0)} kN on a leg.`), key: 'strut-force' },
      { t: L(`При прибиране кракът се скъсява с ${MAIN.drawn}\u00a0mm.`, `Folding draws the leg in by ${MAIN.drawn}\u00a0mm.`), key: 'folding' },
      { t: L('Гумата се пълни с азот. Гайката на оста се осигурява.', 'The tyre is filled with nitrogen. The axle nut is locked.'), key: 'axle' },
      { t: L('По пръта – без драскотини и течове.', 'No scratches or leaks on the sliding tube.'), key: 'piston' },
    ],
  },
  notes: {
    'v-side': N(L('Изглед отдясно', 'Right view'), L('Кракът стои на земята под самолета. Носът е вдясно.', 'The leg stands on the ground under the jet. The nose is to the right.')),
    'v-front': N(L('Изглед отпред', 'Front view'), L('Колелото е от външната страна на крака, на едностранна ос.', 'The wheel is on the outer side of the leg, on a cantilever axle.')),
    lean: N(L('Наклон на крака', 'Lean of the leg'), L('Кракът е наклонен напред. При кацане колелата първо се завъртат от пистата и теглят крака назад; наклонът намалява огъването.', 'The leg leans forwards. At touch-down the runway first has to spin the wheels up and drags the leg back; the lean makes the bending smaller.')),
    height: N(L('Височина на вала', 'Height of the shaft'), L('От земята до средата на вала, около който се прибира кракът, при стоящ самолет.', 'From the ground to the middle of the shaft about which the leg folds, with the jet standing.')),
    tyre: N(L('Гума', 'Tyre'), L('Външният диаметър под товара на стоящия самолет е малко по-малък; тук е ненатоварената гума.', 'Under the standing jet the tyre is a little flatter; this is its size without load.')),
    offset: N(L('Отместване на колелото', 'Offset of the wheel'), L('От оста на амортисьора до средата на гумата. То огъва крака, затова цилиндърът е толкова дебел.', 'From the strut’s line to the middle of the tyre. It bends the leg, and that is why the barrel is so thick.')),
    folding: N(L('Прибиране', 'Folding'), L(`Едно завъртане на ${MAIN.deg}° около наклонения вал. Червената линия е пътят на средата на колелото. Горе колелото ляга почти хоризонтално над въздушния канал. Валът и ъгълът са намерени от нас с търсене на най-много място, не са от истински самолет.`, `One turn of ${MAIN.deg}° about the slanting shaft. The red line is the way of the wheel’s middle. At the top the wheel lies almost flat over the air duct. The shaft and the angle were found by our own search for the most room; they are not those of a real aircraft.`)),
    'strut-force': N(L('Сила и ход', 'Force and travel'), L(`Азотът действа като пружина: колкото повече се свие, толкова по-силно бута (синьо). При удар маслото, което минава през тесния отвор, добавя сила, зависима от скоростта (червено). Ходът 0 е при напълно изваден амортисьор; той започва с ${nb(gasForce(0) / 1000, 0)} kN. Масата, скоростта и азотът (стълб ${nb(STRUT.gas * 1000, 0)} mm) са приети, ходът и силата са пресметнати.`, `The nitrogen is a spring: the more it is pressed, the harder it pushes (blue). At touch-down the oil that passes the narrow hole adds a force that depends on the speed (red). Travel 0 is the strut fully out; it starts at ${nb(gasForce(0) / 1000, 0)} kN. The mass, the speed and the gas (a column of ${nb(STRUT.gas * 1000, 0)} mm) are assumed; the travel and the force are calculated.`)),
  },
});

// ------------------------------------------------------------------------------------------------------------- nose leg

const noseViews: View[] = [
  { x: 40, y: 24, k: 0.1, spec: { ink: {}, parts: ['noseLeg', 'noseWheels'], dir: 'right', centre: [6110, 1210, 0], w: 1160, h: 2440 }, label: L('Отдясно', 'From the right'), key: 'v-side' },
  { x: 166, y: 24, k: 0.1, spec: { ink: {}, parts: ['noseLeg', 'noseWheels'], dir: 'front', centre: [6320, 1210, 0], w: 600, h: 2440 }, label: L('Отпред', 'From the front'), key: 'v-front' },
];
/** The nose wheels turn at most by this on the ground (landing.ts turns them so). */
const STEER = 30;
export const TURN = WHEELBASE / Math.tan((STEER * Math.PI) / 180);

/** The jet's three legs from above on the smallest circle, at 1:100: all the axles point at its middle. */
function turning(x0: number, y0: number): string {
  const k = 0.01;
  const at = (x: number, z: number): [number, number] => [x0 + z * k, y0 - (x - MAIN_AXLE.x) * k];
  const c = at(MAIN_AXLE.x, TURN);
  const wheel = ([x, y]: [number, number], turn: number, w: number, r: number): string => `<rect class="thick" x="${f(x - w / 2)}" y="${f(y - r)}" width="${w}" height="${2 * r}" rx="0.8" style="fill:#39424c" transform="rotate(${turn} ${f(x)} ${f(y)})"/>`;
  const nose = at(NOSE_AXLE.x, 0);
  let s = line(...at(MAIN_AXLE.x, -TRACK / 2), ...c, 'center') + line(...nose, ...c, 'center') + line(...nose, ...at(MAIN_AXLE.x, 0), 'thin');
  s += wheel(nose, STEER, 3.4, 3) + wheel(at(MAIN_AXLE.x, -TRACK / 2), 0, 2.9, 4) + wheel(at(MAIN_AXLE.x, TRACK / 2), 0, 2.9, 4) + circle(...c, 1);
  // The path of the nose wheels.
  const r = Math.hypot(TURN, WHEELBASE) * k;
  const a = (deg: number): string => `${f(c[0] - r * Math.cos((deg * Math.PI) / 180))} ${f(c[1] - r * Math.sin((deg * Math.PI) / 180))}`;
  s += `<path style="fill:none;stroke:${RED};stroke-width:0.4;stroke-dasharray:2.4 1.4" d="M${a(-6)}A${f(r)} ${f(r)} 0 0 1 ${a(44)}"/>`;
  s += hd(...at(MAIN_AXLE.x, 0), ...c, c[1] + 10, `${nb(TURN / 1000, 1)} m`, { size: 2.8 }) + T(nose[0] + 3, nose[1] + 12, L(`${STEER}°`, `${STEER}°`), { size: 2.8, anchor: 'start' });
  s += vd(...at(NOSE_AXLE.x, 0), ...at(MAIN_AXLE.x, 0), x0 - 24, `${WHEELBASE}`, { size: 2.6 });
  return note('turn', T(x0 - 32, y0 - 50, L('Най-малък завой (1:100)', 'Smallest turn (1:100)'), { size: 2.9, cls: 'label', anchor: 'start' }) + s, { x: x0 - 32, y: y0 - 54, w: 96, h: 70 });
}

export const noseLegSheet = assembly({
  id: 'nose-leg',
  title: L('Преден крак', 'Nose leg'),
  name: L('Преден колесник', 'Nose landing gear'),
  material: L('Амортисьор с лост, завиване, две колела', 'Levered strut, steering, two wheels'),
  number: 'EL-FJ-004',
  sheet: 5,
  scale: '1:10',
  views: noseViews,
  items: [
    { key: 'n-shaft', name: L('Вал на завъртане', 'Turning shaft'), material: STEEL, about: L('Напречна тръба ø68 mm между стените на нишата. Кракът се прибира точно назад.', 'A tube of ø68 mm across the bay. The leg folds straight back.'), view: 1, at: [6463, 1940, -245], to: [220, 60] },
    { key: 'n-barrel', name: L('Цилиндър с подпори', 'Barrel with stays'), material: STEEL, about: L('Горната част, която само се прибира. Двете коси подпори пренасят страничните сили към вала.', 'The upper part, which only folds. The two slanting stays take the sideways forces to the shaft.'), view: 1, at: [6463, 1680, 0], to: [220, 84] },
    { key: 'n-steer', name: L('Цилиндър за завиване', 'Steering cylinder'), qty: 2, material: L('Стомана, 21 MPa', 'Steel, 21 MPa'), about: L('Единият дърпа, другият бута и завъртат долната част на крака. Действат и като спирачка срещу трептене на колелата.', 'One pulls and the other pushes, turning the lower part of the leg. They also damp the wheels’ shimmy.'), view: 1, at: [6440, 1220, -96], to: [220, 128] },
    { key: 'n-turn', name: L('Въртяща се част', 'Turning part'), material: STEEL, about: L('Завива заедно с лоста и колелата.', 'It steers together with the lever and the wheels.'), at: [6463, 880, 0], to: [152, 122] },
    { key: 'n-piston', name: L('Бутален прът', 'Sliding rod'), material: CHROME, about: L('Лостът го бута нагоре в амортисьора.', 'The lever pushes it up into the strut.'), at: [6456, 605, 0], to: [152, 172] },
    { key: 'n-lever', name: L('Лост', 'Lever'), material: STEEL, about: L('Колелата висят на лост зад шарнира. При неравност той се завърта нагоре и крака не го удря назад, затова самолетът се движи меко по лоша писта.', 'The wheels hang on a lever behind its hinge. On a bump it swings up instead of the leg being knocked back, so the jet rides softly on a rough runway.'), at: [6590, 540, 0], to: [152, 196] },
    { part: 'noseWheels', name: L(`Колела ø${2 * R_NOSE}`, `Wheels ø${2 * R_NOSE}`), qty: 2, material: RIM, view: 1, at: [6320, 180, -150], to: [220, 234] },
    { key: 'n-jack', name: L('Цилиндър за прибиране', 'Retraction jack'), material: L('Стомана, 21 MPa', 'Steel, 21 MPa'), about: L(`Дърпа крака назад и нагоре, като се скъсява с ${nb(STROKES.noseLeg, 0)} mm.`, `It pulls the leg back and up as it grows ${nb(STROKES.noseLeg, 0)} mm shorter.`), at: [5850, 2145, 0], to: [62, 102] },
  ],
  extra: ([side, front]) => {
    let s = '';
    const [gx, gy] = onView(side, [5900, 0, 0]);
    s += line(gx, gy, onView(side, [6680, 0, 0])[0], gy) + line(front.x + 2, gy, front.x + 58, gy);
    const [top, foot] = [onView(side, NOSE.pivot), onView(side, [NOSE.pivot[0], 640, 0])];
    s += line(top[0], top[1] - 8, ...foot, 'center') + cross(top, 6) + cross(onView(side, NOSE.axle), 6) + cross(onView(side, NOSE.knee), 5);
    const [ax] = onView(side, NOSE.axle);
    const [kx, ky] = onView(side, NOSE.knee);
    s += hd(ax, onView(side, NOSE.axle)[1], kx, ky, gy + 7, `${NOSE.knee[0] - NOSE.axle[0]}`, { note: 'lever', size: 2.8 });
    s += vd(top[0], top[1], ax, gy, 34, `${NOSE.pivot[1]}`, { note: 'n-height', size: 2.8, at: 0.4 });
    // The way of the axle as the leg folds, as far as the view reaches.
    const way = Array.from({ length: 25 }, (_, i) => onView(side, to(noseGear({ ...REST, up: i / 24 }).noseLever, NOSE.axle))).filter(([x]) => x > side.x - 6);
    const last = way[way.length - 1];
    s += note('n-fold', curve(way, RED, '2.4 1.4', 0.4) + `<g style="fill:${RED}">${arrowHead(last[0], last[1], Math.atan2(last[1] - way[way.length - 2][1], last[0] - way[way.length - 2][0]))}</g>`, { x: side.x - 6, y: last[1] - 6, w: 14, h: 20 });
    const [fx] = onView(front, [0, 0, 0]);
    s += line(fx, front.y + 4, fx, gy + 5, 'center');
    return s + turning(268, 78);
  },
  list: { x: 238, widths: [9, 64, 9, 90] },
  req: {
    x: 240,
    y: 112,
    w: 168,
    lines: [
      { t: L(`Прибира се назад с ${nb(Math.abs(NOSE_DEG), 0)}°. На земята завива до ±${STEER}°.`, `It folds back by ${nb(Math.abs(NOSE_DEG), 0)}°. On the ground it steers up to ±${STEER}°.`), key: 'turn' },
      { t: L(`Лостът се вдига най-много с ${NOSE.most}°.`, `The lever goes up by at most ${NOSE.most}°.`), key: 'lever' },
      { t: L('Преди прибиране колелата се изправят по посоката на движение.', 'Before folding the wheels are set straight ahead.'), key: 'n-steer' },
      { t: L('Двете гуми са с еднакво налягане, иначе самолетът дърпа настрани.', 'Both tyres have the same pressure, or the jet pulls to one side.') },
    ],
  },
  notes: {
    'v-side': N(L('Изглед отдясно', 'Right view'), L('Кракът на земята, носът е вдясно. Колелото е зад шарнира на лоста.', 'The leg on the ground, the nose to the right. The wheel is behind the lever’s hinge.')),
    'v-front': N(L('Изглед отпред', 'Front view'), L('Двете колела са от двете страни на лоста, на обща ос.', 'The two wheels sit on both sides of the lever, on a common axle.')),
    lever: N(L('Рамо на лоста', 'Arm of the lever'), L('От шарнира до оста на колелата. Понеже колелото върви зад шарнира, то само се изправя по посоката на движение.', 'From the hinge to the wheels’ axle. As the wheel runs behind the hinge, it straightens itself in the direction of travel.')),
    'n-height': N(L('Височина на вала', 'Height of the shaft'), L('От земята до средата на вала, при стоящ самолет.', 'From the ground to the middle of the shaft, with the jet standing.')),
    'n-fold': N(L('Прибиране', 'Folding'), L(`Пътят на оста, докато кракът се завърта назад с ${nb(Math.abs(NOSE_DEG), 0)}°. Горе колелата лягат под рафта с електрониката.`, `The way of the axle as the leg turns back by ${nb(Math.abs(NOSE_DEG), 0)}°. At the top the wheels lie under the shelf with the electronics.`)),
    turn: N(L('Завой по земята', 'Turning on the ground'), L(`Продълженията на осите се срещат в една точка – средата на завоя. При ${STEER}° и база ${WHEELBASE} mm тя е на ${nb(TURN / 1000, 1)} m от средата на самолета. Ъгълът е приет.`, `The lines of the axles meet in one point, the middle of the turn. At ${STEER}° and with a wheelbase of ${WHEELBASE} mm it is ${nb(TURN / 1000, 1)} m from the middle of the jet. The angle is assumed.`)),
  },
});
