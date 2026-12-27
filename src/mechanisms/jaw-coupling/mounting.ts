/**
 * Mounting errors of the jaw coupling: the pump shaft out of line with the motor shaft (a radial offset ΔKr and an
 * angle ΔKw – the coupling takes a share of each, and the shares add up), the hubs too close or too far apart (the
 * gap E), the set screw not tightened over the key, and a hub hammered onto its shaft. The 3D view exaggerates the
 * offset and the angle; the gap E is shown at its true size.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { legStiffness } from './closeup';
import { COUPLING, OVERLAP, X, type CouplingJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const deg = Math.PI / 180;

export const COLORS = { ok: '#2fbf71', bad: '#ff4d4d', warn: '#ffb020', hub: '#9fb0c2', shaft: '#d7dde4', spider: '#d9542f', axis: '#9aa6b2' };
/** How much larger the 3D view and the plot show the offset and the angle. */
export const SHOWN = { radial: 15, angular: 4 };
/** The gap E between the hub faces on the drawing, and its tolerance. */
export const E_SPEC = { nominal: COUPLING.E, tol: 0.5 };
/** Length of a jaw: from its hub face to its tip. */
export const JAW_L = COUPLING.E - COUPLING.s;
/** Length of the spider legs along the axis. */
export const SPIDER_L = X.spider1 - X.spider0;

/** How each hub is fixed on its shaft. */
export const FIXINGS = [
  { id: 1, name: L('Загрята, винтът затегнат', 'Heated on, set screw tight') },
  { id: 2, name: L('Винтът не е затегнат', 'Set screw not tightened') },
  { id: 3, name: L('Набита с чук', 'Hammered on') },
];

/** The coupling as mounted: the offset (mm), the angle (°), the gap E (mm) and how the hubs are fixed. */
export function mountedOf(j: CouplingJoint, radial: number, angularDeg: number, E: number, fixing: number) {
  const fix = FIXINGS.find((f) => f.id === fixing) ?? FIXINGS[0];
  /** The shares of the allowed offset and angle: they add up (the legs flex for both at once). */
  const useRadial = radial / j.allowRadial;
  const useAngular = angularDeg / j.allowAngularDeg;
  const use = useRadial + useAngular;
  /** What a feeler gauge sees: the gap E is larger on one side of the hubs than on the other by D·tan ΔKw. */
  const faceGap = COUPLING.D * Math.tan(angularDeg * deg);
  const Fmis = j.grade.Cr * radial;
  const swing = legStiffness(j) * radial;
  /** The jaws overlap the legs over 2·l − E: a larger gap leaves less of each leg to carry. */
  const overlap = Math.max(0, 2 * JAW_L - E);
  const p = overlap > 0 ? (j.p * OVERLAP) / overlap : Infinity;
  /** The gap left between the tip of each jaw and the other hub, and the room of the spider at each end. */
  const tipGap = E - JAW_L;
  const room = (E - SPIDER_L) / 2;
  return { fix, radial, angularDeg, E, useRadial, useAngular, use, faceGap, Fmis, swing, overlap, p, tipGap, room, metal: tipGap <= 0 };
}

type Mounted = ReturnType<typeof mountedOf>;

/** Side view of the two hubs with the offset and the angle exaggerated, and the shares of the allowed misalignment. */
function plotOf(m: Mounted): StressPlot {
  return {
    label: L('Центровката и разстоянието E', 'The alignment and the gap E'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // The side view fills the upper part: the hubs and the E dimension over them must fit.
      const yAxis = h * 0.42;
      const k = Math.min(2.2, (w - 60) / 190, (yAxis - 30) / (COUPLING.D / 2));
      const cx = w / 2;
      const X0 = (x: number): number => cx + x * k;
      // The motor axis, dashed, through the whole drawing.
      ctx.strokeStyle = COLORS.axis;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(10, yAxis);
      ctx.lineTo(w - 10, yAxis);
      ctx.stroke();
      ctx.setLineDash([]);
      const R = (COUPLING.D / 2) * k;
      // Hub A and the motor shaft stand on the axis.
      ctx.fillStyle = 'rgba(159,176,194,0.55)';
      ctx.fillRect(X0(X.hubA0), yAxis - R, COUPLING.hubL * k, 2 * R);
      ctx.fillStyle = COLORS.shaft;
      ctx.fillRect(10, yAxis - 19 * k, X0(X.hubA0) - 10, 38 * k);
      // Hub B and the pump shaft: shifted by E − E0, raised by ΔKr and tilted by ΔKw (both exaggerated).
      const dE = (m.E - E_SPEC.nominal) * k;
      const dy = -m.radial * SHOWN.radial * k;
      const a = -m.angularDeg * SHOWN.angular * deg;
      ctx.save();
      ctx.translate(X0(0) + dE, yAxis + dy);
      ctx.rotate(a);
      const bad = m.use > 1 || m.metal;
      ctx.fillStyle = bad ? 'rgba(255,77,77,0.45)' : 'rgba(159,176,194,0.55)';
      ctx.fillRect((COUPLING.E / 2) * k, -R, COUPLING.hubL * k, 2 * R);
      ctx.fillStyle = COLORS.shaft;
      ctx.fillRect((COUPLING.E / 2 + COUPLING.hubL) * k, -16 * k, w, 32 * k);
      ctx.strokeStyle = bad ? COLORS.bad : COLORS.axis;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // The spider between them, half way.
      ctx.save();
      ctx.translate(X0(0) + dE / 2, yAxis + dy / 2);
      ctx.rotate(a / 2);
      ctx.fillStyle = COLORS.spider;
      ctx.fillRect((-SPIDER_L / 2) * k, -R * 0.96, SPIDER_L * k, 2 * R * 0.96);
      ctx.restore();
      // The gap E over the hubs.
      const yE = yAxis - R - 12;
      ctx.strokeStyle = m.metal || Math.abs(m.E - E_SPEC.nominal) > E_SPEC.tol ? COLORS.bad : COLORS.ok;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.moveTo(X0(X.hubA1), yE);
      ctx.lineTo(X0(X.hubB0) + dE, yE);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(`E = ${nb(m.E, 1)} mm`, X0(0) + dE / 2, yE - 5);
      // The shares of the allowed misalignment: radial + angular ≤ 100 %.
      const x0 = 24;
      const x1 = w - 24;
      const yb = h * 0.8 - 6;
      const span = x1 - x0;
      const scale = Math.max(1.2, m.use * 1.05);
      const Wd = (u: number): number => (u / scale) * span;
      ctx.fillStyle = 'rgba(154,166,178,0.15)';
      ctx.fillRect(x0, yb - 9, span, 18);
      ctx.fillStyle = m.use > 1 ? COLORS.bad : COLORS.ok;
      ctx.fillRect(x0, yb - 9, Wd(m.useRadial), 18);
      ctx.fillStyle = m.use > 1 ? '#ff8a6a' : '#7fd8a6';
      ctx.fillRect(x0 + Wd(m.useRadial), yb - 9, Wd(m.useAngular), 18);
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
            `радиално ${nb(100 * m.useRadial, 0)} % + ъглово ${nb(100 * m.useAngular, 0)} % = ${nb(100 * m.use, 0)} % от допустимото`,
            `radial ${ne(100 * m.useRadial, 0)} % + angular ${ne(100 * m.useAngular, 0)} % = ${ne(100 * m.use, 0)} % of the allowed`,
          ),
        ),
        x0,
        yb + 24,
      );
    },
  };
}

function overlayOf(m: Mounted): MountingOverlay {
  const group = new THREE.Group();
  group.name = 'mount-overlay';
  const disposables: { dispose(): void }[] = [];
  const label = (text: string, color: string, at: [number, number, number]): void => {
    const s = labelSprite(text, color, 6);
    s.position.set(...at);
    group.add(s);
    disposables.push(s.material, (s.material as THREE.SpriteMaterial).map!);
  };
  /** A ring across the axis at x (lifted by y and turned about world z by `tilt`, as the pump shaft is). */
  const ring = (x: number, r0: number, r1: number, color: string, y = 0, tilt = 0): void => {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const geo = new THREE.RingGeometry(r0, r1, 64);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.rotation.z = tilt;
    holder.position.set(x, y, 0);
    group.add(holder);
    disposables.push(mat, geo);
  };
  // The motor axis carried on through the pump, as a straight edge would show it.
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(X.hubA0 - 30, 0, 0), new THREE.Vector3(X.hubB1 + 60, 0, 0)]);
  const lineMat = new THREE.LineDashedMaterial({ color: COLORS.axis, dashSize: 3, gapSize: 2, depthTest: false, transparent: true });
  const line = new THREE.Line(lineGeo, lineMat);
  line.computeLineDistances();
  line.renderOrder = 40;
  group.add(line);
  disposables.push(lineGeo, lineMat);
  const R = COUPLING.D / 2;
  const top = R + 14;
  if (m.radial > 0) label(`ΔKr = ${nb(m.radial, 2)} mm`, m.use > 1 ? COLORS.bad : COLORS.warn, [X.hubB1 - 10, top + 8, 0]);
  if (m.angularDeg > 0) {
    label(`ΔKw = ${nb(m.angularDeg, 2)}°`, m.use > 1 ? COLORS.bad : COLORS.warn, [X.hubB1 - 10, top + (m.radial > 0 ? 18 : 8), 0]);
    // The face of hub B where the pump pose puts it: turned about the origin of the pose.
    const a = m.angularDeg * SHOWN.angular * deg;
    const xf = X.hubB0 - 0.3;
    ring(m.E - E_SPEC.nominal + xf * Math.cos(a), R - 3, R + 1.5, m.use > 1 ? COLORS.bad : COLORS.warn, m.radial * SHOWN.radial + xf * Math.sin(a), a);
  }
  if (Math.abs(m.E - E_SPEC.nominal) > E_SPEC.tol || m.metal) label(`E = ${nb(m.E, 1)} mm`, COLORS.bad, [0, top + 28, 0]);
  if (m.fix.id === 2) ring(X.keyB, 3, 6, COLORS.bad, R + 0.5);
  // Where the hammer blows landed: the outer face of hub A.
  if (m.fix.id === 3) ring(X.hubA0 - 0.3, 20, R - 1, COLORS.bad);
  return {
    object: group,
    update() {},
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d?.dispose();
    },
  };
}

export function createMounting(j: CouplingJoint): MountingDef {
  return {
    title: L('Грешки при монтажа на съединителя', 'Mistakes in fitting the coupling'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Звездата прощава малко разминаване на осите, но не безкрайно: радиалното ΔKr и ъгловото ΔKw се събират, и колкото по-бързо се върти, толкова по-малко понася. Главините стоят на точно разстояние E една от друга, затегнати с винт над шпонката, и се слагат загрети, а не с чук. В 3D разминаването и наклонът са преувеличени, разстоянието E е истинско.',
      'The spider forgives a little misalignment of the axes, but not without end: the radial ΔKr and the angular ΔKw add up, and the faster it turns, the less it takes. The hubs stand at the exact gap E from each other, held by a set screw over the key, and go on heated, not with a hammer. The offset and the angle are exaggerated in 3D, the gap E is true.',
    ),
    params: [
      {
        id: 'radial',
        label: L('Радиално разминаване ΔKr', 'Radial offset ΔKr'),
        kind: 'range',
        min: 0,
        max: 0.4,
        step: 0.01,
        default: 0,
        format: (v) => `${nb(v, 2)} mm`,
        hint: L(`Допустимо при ${j.cfg.rpm} min⁻¹: ${nb(j.allowRadial, 2)} mm; в 3D ×${SHOWN.radial}`, `Allowed at ${j.cfg.rpm} min⁻¹: ${ne(j.allowRadial, 2)} mm; ×${SHOWN.radial} in 3D`),
      },
      {
        id: 'angular',
        label: L('Ъглово разминаване ΔKw', 'Angular misalignment ΔKw'),
        kind: 'range',
        min: 0,
        max: 1.5,
        step: 0.05,
        default: 0,
        format: (v) => `${nb(v, 2)}°`,
        hint: L(`Допустимо при ${j.cfg.rpm} min⁻¹: ${nb(j.allowAngularDeg, 2)}°; в 3D ×${SHOWN.angular}`, `Allowed at ${j.cfg.rpm} min⁻¹: ${ne(j.allowAngularDeg, 2)}°; ×${SHOWN.angular} in 3D`),
      },
      {
        id: 'E',
        label: L('Разстояние E между главините', 'Gap E between the hubs'),
        kind: 'range',
        min: 22,
        max: 32,
        step: 0.5,
        default: E_SPEC.nominal,
        format: (v) => `${nb(v, 1)} mm`,
        hint: L(`По чертеж ${E_SPEC.nominal} ± ${nb(E_SPEC.tol, 1)} mm`, `${E_SPEC.nominal} ± ${ne(E_SPEC.tol, 1)} mm on the drawing`),
      },
      {
        id: 'fixing',
        label: L('Главините на валовете', 'The hubs on the shafts'),
        kind: 'choice',
        options: FIXINGS.map((f) => f.id),
        default: 1,
        format: (v) => lt(FIXINGS.find((f) => f.id === v)?.name ?? FIXINGS[0].name),
      },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: { radial: 0, angular: 0, E: 26, fixing: 1 } },
      { label: L('Разминаване 0,3 mm', 'Offset 0.3 mm'), values: { radial: 0.3, angular: 0, E: 26, fixing: 1 } },
      { label: L('Наклон 1,2°', 'Angle 1.2°'), values: { radial: 0, angular: 1.2, E: 26, fixing: 1 } },
      { label: L('Всяко в допуска, заедно – не', 'Each allowed, together not'), values: { radial: 0.12, angular: 0.5, E: 26, fixing: 1 } },
      { label: L('Главините допрени', 'Hubs pushed together'), values: { radial: 0, angular: 0, E: 23, fixing: 1 } },
      { label: L('Главините раздалечени', 'Hubs too far apart'), values: { radial: 0, angular: 0, E: 30, fixing: 1 } },
      { label: L('Незатегнат винт', 'Loose set screw'), values: { radial: 0, angular: 0, E: 26, fixing: 2 } },
      { label: L('Набита с чук', 'Hammered on'), values: { radial: 0, angular: 0, E: 26, fixing: 3 } },
    ],
    camera: { target: [0, 4, 0], dir: [0.15, 0.3, 1], radius: 75 },
    focusParts: ['motorShaft', 'keyA', 'hubA', 'spider', 'hubB', 'keyB', 'pumpShaft'],
    patternTitle: L('Центровката и разстоянието E', 'The alignment and the gap E'),
    patternNote: L(
      'Горе: двете главини отстрани – пунктирът е оста на двигателя, разминаването и наклонът на помпата са начертани много пъти по-големи. Долу: каква част от допустимото е използвана – радиалната и ъгловата част се събират и не бива да минат 100 %.',
      'Top: the two hubs from the side – the dashed line is the motor axis, the offset and the angle of the pump are drawn many times larger. Bottom: how much of the allowed misalignment is used – the radial and the angular share add up and must not pass 100 %.',
    ),
    patternLegend: [
      { color: COLORS.ok, label: L('В допуска', 'Within the limit') },
      { color: COLORS.bad, label: L('Грешка', 'Error') },
      { color: COLORS.spider, label: L('Звезда', 'Spider') },
      { color: COLORS.hub, label: L('Главини', 'Hubs') },
    ],
    evaluate(v) {
      const m = mountedOf(j, v.radial, v.angular, v.E, v.fixing);
      const warnings: LabWarning[] = [];
      if (m.radial > 0 || m.angularDeg > 0) {
        const level = m.use > 1 ? 'error' : m.use > 0.85 ? 'warn' : 'info';
        warnings.push({
          level,
          text: L(
            `Използвани са ${nb(100 * m.use, 0)} % от допустимото разминаване (радиално ${nb(100 * m.useRadial, 0)} % + ъглово ${nb(100 * m.useAngular, 0)} %). ${m.radial > 0 ? `Разминаването ${nb(m.radial, 2)} mm дава ${nb(m.Fmis, 0)} N в лагерите на двете машини, а всеки носещ крак се свива и отпуска с ±${nb(m.swing, 0)} N на всеки оборот. ` : ''}${m.angularDeg > 0 ? `Наклонът ${nb(m.angularDeg, 2)}° отваря E с ${nb(m.faceGap, 2)} mm повече от едната страна – краката се клинят в единия си край. ` : ''}${m.use > 1 ? 'Звездата се загрява от огъването, втвърдява се и се напуква, а лагерите се износват. Машините се центрират отново: подложки под краката на двигателя и линия или индикатор по главините.' : 'Това се понася, но по-малкото разминаване удължава живота на звездата и на лагерите.'}`,
            `${ne(100 * m.use, 0)} % of the allowed misalignment is used (radial ${ne(100 * m.useRadial, 0)} % + angular ${ne(100 * m.useAngular, 0)} %). ${m.radial > 0 ? `The offset of ${ne(m.radial, 2)} mm gives ${ne(m.Fmis, 0)} N in the bearings of both machines, and each driving leg is squeezed and let go by ±${ne(m.swing, 0)} N every turn. ` : ''}${m.angularDeg > 0 ? `The angle of ${ne(m.angularDeg, 2)}° opens E by ${ne(m.faceGap, 2)} mm more on one side – the legs are wedged at one end. ` : ''}${m.use > 1 ? 'The spider warms up from the flexing, hardens and cracks, and the bearings wear. The machines are aligned again: shims under the motor feet, and a straight edge or a dial gauge over the hubs.' : 'This is taken, but less misalignment lengthens the life of the spider and the bearings.'}`,
          ),
        });
      }
      if (m.metal)
        warnings.push({
          level: 'error',
          text: L(
            `E = ${nb(m.E, 1)} mm: гърбиците (дълги ${JAW_L} mm) опират в другата главина – метал в метал. Съединителят е твърд по оста, звездата е притисната от двете страни, а осовите сили и вибрациите отиват направо в лагерите на двигателя и помпата. Главината се изтегля назад до E = ${E_SPEC.nominal} mm.`,
            `E = ${ne(m.E, 1)} mm: the jaws (${JAW_L} mm long) touch the other hub – metal on metal. The coupling is rigid along the axis, the spider is clamped from both sides, and the axial forces and the vibration go straight into the bearings of the motor and the pump. The hub is pulled back to E = ${E_SPEC.nominal} mm.`,
          ),
        });
      else if (m.E < E_SPEC.nominal - E_SPEC.tol)
        warnings.push({
          level: 'warn',
          text: L(
            `E = ${nb(m.E, 1)} mm е под ${nb(E_SPEC.nominal - E_SPEC.tol, 1)} mm: на звездата остават по ${nb(m.room, 2)} mm от всяка страна, а до върха на гърбиците – ${nb(m.tipGap, 1)} mm. Валът на двигателя расте с топлината (около 0,1 mm на 200 mm при +40 °C) и започва да натиска краката по оста.`,
            `E = ${ne(m.E, 1)} mm is under ${ne(E_SPEC.nominal - E_SPEC.tol, 1)} mm: the spider has ${ne(m.room, 2)} mm left at each end, and the jaw tips ${ne(m.tipGap, 1)} mm. The motor shaft grows with the heat (about 0.1 mm per 200 mm at +40 °C) and starts to press the legs along the axis.`,
          ),
        });
      else if (m.E > E_SPEC.nominal + E_SPEC.tol)
        warnings.push({
          level: 'warn',
          text: L(
            `E = ${nb(m.E, 1)} mm е над ${nb(E_SPEC.nominal + E_SPEC.tol, 1)} mm: гърбиците покриват краката само по ${nb(m.overlap, 1)} вместо ${OVERLAP} mm, натискът расте на ${nb(m.p, 2)} MPa и краката носят с ръба си. Звездата се мести свободно по оста и изтрива челата си.`,
            `E = ${ne(m.E, 1)} mm is over ${ne(E_SPEC.nominal + E_SPEC.tol, 1)} mm: the jaws cover the legs over only ${ne(m.overlap, 1)} instead of ${OVERLAP} mm, the pressure rises to ${ne(m.p, 2)} MPa and the legs carry on their edge. The spider moves freely along the axis and wears its ends.`,
          ),
        });
      if (m.fix.id === 2)
        warnings.push({
          level: 'error',
          text: L(
            'Винтът над шпонката не е затегнат. Шпонката предава момента, но главината не е държана по оста: при пускане и от вибрациите тя пълзи по вала, E се променя, а шпонката и каналът се изтриват (фретинг). Винтът се затяга с момента от каталога и се осигурява с лепило за резби.',
            'The set screw over the key is not tightened. The key passes the torque, but nothing holds the hub along the axis: at each start and from the vibration it creeps along the shaft, E changes, and the key and the keyway wear (fretting). The screw is tightened to the torque in the catalogue and secured with thread locker.',
          ),
        });
      if (m.fix.id === 3)
        warnings.push({
          level: 'error',
          text: L(
            'Главината е набита с чук. Ударите минават през вала в сачмените лагери на двигателя: сачмите оставят вдлъбнатини в пътищата и двигателят бучи от първия ден. Главината (H7 на вал k6) се загрява до 80…120 °C и се плъзга на място, или се натиска с винт в резбата на края на вала.',
            'The hub was hammered on. The blows go through the shaft into the ball bearings of the motor: the balls dent the raceways and the motor hums from the first day. The hub (H7 on a k6 shaft) is heated to 80…120 °C and slid into place, or pressed on with a screw in the thread at the end of the shaft.',
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Монтажът е правилен: осите съвпадат, E = ${nb(m.E, 1)} mm (по чертеж ${E_SPEC.nominal} ± ${nb(E_SPEC.tol, 1)}), гърбиците покриват краката по ${nb(m.overlap, 1)} mm, главините са сложени загрети и държани с винт над шпонката.`,
            `The mounting is right: the axes are in line, E = ${ne(m.E, 1)} mm (${E_SPEC.nominal} ± ${ne(E_SPEC.tol, 1)} on the drawing), the jaws cover the legs over ${ne(m.overlap, 1)} mm, the hubs went on heated and are held by a set screw over the key.`,
          ),
        });
      const values = [
        { label: L('Използвано от допустимото', 'Share of the allowed misalignment'), value: `${nb(100 * m.useRadial, 0)} + ${nb(100 * m.useAngular, 0)} = ${nb(100 * m.use, 0)} %` },
        { label: L('Допустимо при n: ΔKr / ΔKw', 'Allowed at n: ΔKr / ΔKw'), value: `${nb(j.allowRadial, 2)} mm / ${nb(j.allowAngularDeg, 2)}°` },
        { label: L('Сила в лагерите от ΔKr', 'Force on the bearings from ΔKr'), value: `${nb(m.Fmis, 0)} N` },
        { label: L('Разлика в E по обиколката (D·tg ΔKw)', 'Difference of E round the hubs (D·tan ΔKw)'), value: `${nb(m.faceGap, 2)} mm` },
        { label: L('Покриване гърбица – крак', 'Overlap of jaw and leg'), value: `${nb(m.overlap, 1)} mm` },
        { label: L('Хлабина до върха на гърбиците', 'Clearance at the jaw tips'), value: `${nb(m.tipGap, 1)} mm` },
      ];
      // The pump shaft with hub B: moved by E − E0 along the axis, raised by ΔKr and tilted by ΔKw (exaggerated); the
      // spider follows half way.
      const a = m.angularDeg * SHOWN.angular * deg;
      const dE = m.E - E_SPEC.nominal;
      const dy = m.radial * SHOWN.radial;
      const pose = (f: number): BodyPose => ({ origin: [dE * f, dy * f, 0], axis: [Math.cos(a * f), Math.sin(a * f), 0], phase: 0 });
      const poses: Record<string, BodyPose> = { pump: pose(1), spider: pose(0.5) };
      return { values, warnings, poses, plot: plotOf(m), createOverlay: () => overlayOf(m) };
    },
  };
}
