/**
 * Mistakes in putting the turbocharger together: the nut too loose (the wheel slips) or too tight (the neck stretches),
 * the wheel turned against the marks of the balancing machine, and the axial play – too little leaves no oil, too much
 * lets the wheel touch its housing. The 3D view shows the play larger than it is.
 */
import * as THREE from 'three';
import type { LabWarning, LText, MountingDef, MountingOverlay } from '../../core/types';
import { rpmToRadS } from '../../core/engineering';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { GAUGE_COLORS, gaugePlot, type Gauge } from '../common/panelPlot';
import { COMP, CWHEEL, LIMIT, SLOWER, THRUST, type Turbo } from './params';
import { clamped, COLD, NUT, ROTOR_KG, STEEL, torqueAt, wheelMass } from './strength';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** Play of the thrust bearing in the model (its thickness against the room between the two discs), and the good range, mm. */
export const PLAY = { model: 0.1, min: 0.06, max: 0.14, rub: COMP.gap };
/** Distance of the wheel's centre of mass from the axis before balancing, mm (assumed): the balancing takes it away in one position only. */
export const OFFSET = 0.002;
/** Balance grades, mm/s: the drawing's G 1, and what still runs quietly for a while (assumed). */
export const GRADE = { drawing: 1, bad: 4 };
/** Margin of the clamped faces against slipping, and share of the yield the nut may use. */
const [SAFE_SLIP, SAFE_YIELD] = [1.5, 0.7];
export const PLAY_SHOWN = 12;

export const NUT_RANGE = {
  min: (SAFE_SLIP * torqueAt(LIMIT.rpm)) / clamped(1).holds,
  max: (SAFE_YIELD * STEEL.Re) / clamped(1).sigma,
};

export function mountedOf(b: Turbo, M: number, turn: number, play: number) {
  const nut = clamped(M);
  const T = torqueAt(LIMIT.rpm, b.cfg);
  const omega = rpmToRadS(b.rpm);
  // The wheel's own error turned by the angle and the correction that was made for it: what is left, kg·mm.
  const U = 2 * wheelMass(COLD) * OFFSET * Math.sin((turn * Math.PI) / 360);
  const grade = GRADE.drawing + (U / ROTOR_KG) * omega;
  return { M, turn, play, nut, T, slip: nut.holds / T, yields: nut.sigma / STEEL.Re, U, grade, force: (U / 1000) * omega ** 2, gap: PLAY.rub - (play - PLAY.model), omega };
}
type Mounted = ReturnType<typeof mountedOf>;

export function gaugesOf(m: Mounted): Gauge[] {
  return [
    {
      label: L('Гайка', 'Nut'), max: 14, value: m.M, text: L(`${nb(m.M, 1)} N·m`, `${m.M.toFixed(1)} N·m`),
      zones: [{ to: NUT_RANGE.min, kind: 'bad', name: L('плъзва се', 'slips') }, { to: NUT_RANGE.max, kind: 'ok', name: L('държи', 'holds') }, { to: 14, kind: 'bad', name: L('шийката се източва', 'the neck stretches') }],
    },
    {
      label: L('Баланс', 'Balance'), max: 16, value: m.grade, text: L(`G ${nb(m.grade, 1)}`, `G ${m.grade.toFixed(1)}`),
      zones: [{ to: 1.05 * GRADE.drawing, kind: 'ok', name: L('тих', 'quiet') }, { to: GRADE.bad, kind: 'warn', name: L('свири', 'whines') }, { to: 16, kind: 'bad', name: L('разбива лагерите', 'wrecks the bearings') }],
    },
    {
      label: L('Осова хлабина', 'Axial play'), max: 0.5, value: m.play, text: L(`${nb(m.play, 2)} mm`, `${m.play.toFixed(2)} mm`),
      zones: [{ to: PLAY.min, kind: 'bad', name: L('без масло', 'no oil') }, { to: PLAY.max, kind: 'ok', name: L('добра', 'good') }, { to: PLAY.rub + PLAY.model, kind: 'warn', name: L('износен лагер', 'worn bearing') }, { to: 0.5, kind: 'bad', name: L('трие в корпуса', 'rubs the housing') }],
    },
  ];
}

const shiftOf = (m: Mounted): number => (m.play - PLAY.model) * PLAY_SHOWN;

function overlayOf(m: Mounted): MountingOverlay {
  const root = new THREE.Group();
  root.name = 'mount-overlay';
  const turning = new THREE.Group();
  turning.position.z = shiftOf(m);
  root.add(turning);
  const trash: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => {
    trash.push(x);
    return x;
  };
  /** A painted mark across the front, from r0 to r1 at angle a (degrees). */
  const mark = (r0: number, r1: number, a: number, z: number, color: string): void => {
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(r1 - r0, 1.3, 0.6)), own(new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true })));
    const w = (a * Math.PI) / 180;
    mesh.position.set(((r0 + r1) / 2) * Math.cos(w), ((r0 + r1) / 2) * Math.sin(w), z);
    mesh.rotation.z = w;
    mesh.renderOrder = 31;
    turning.add(mesh);
  };
  const good = m.turn === 0;
  mark(0, 4.4, 90, CWHEEL.nose + 6, '#ffffff');
  mark(5.6, 13, 90 - m.turn, CWHEEL.nose + 1, good ? GAUGE_COLORS.ok : GAUGE_COLORS.bad);
  const label = (text: LText, color: string, at: [number, number, number]): void => {
    const s = labelSprite(lt(text), color, 5);
    s.position.set(...at);
    root.add(s);
    trash.push(s.material, (s.material as THREE.SpriteMaterial).map!);
  };
  if (!good) {
    // The pull of what is out of balance goes round with the shaft.
    const w = ((90 - m.turn / 2) * Math.PI) / 180 + Math.PI / 2;
    const color = GAUGE_COLORS.bad;
    const len = 10 + 14 * Math.min(1, m.force / 60);
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(Math.cos(w), Math.sin(w), 0), new THREE.Vector3(0, 0, CWHEEL.nose + 7), len, color, 5, 3.4);
    arrow.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (mat) mat.depthTest = false;
      o.renderOrder = 32;
    });
    turning.add(arrow);
    trash.push({ dispose: () => arrow.dispose() });
    label(L(`${nb(m.force)} N`, `${m.force.toFixed(0)} N`), color, [0, 25, CWHEEL.nose + 7]);
  }
  if (m.gap <= 0) {
    const ring = new THREE.Mesh(own(new THREE.RingGeometry(CWHEEL.r1 - 1, CWHEEL.r1 + 3, 64)), own(new THREE.MeshBasicMaterial({ color: GAUGE_COLORS.bad, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false })));
    ring.position.z = CWHEEL.z1 + 1;
    ring.renderOrder = 30;
    root.add(ring);
  }
  if (m.play < PLAY.min || m.play > PLAY.max) label(L(`${nb(m.play, 2)} mm`, `${m.play.toFixed(2)} mm`), m.play < PLAY.min || m.gap <= 0 ? GAUGE_COLORS.bad : GAUGE_COLORS.warn, [0, -20, (THRUST.z0 + THRUST.z1) / 2]);
  return {
    object: root,
    update(angle) {
      turning.rotation.z = -angle / SLOWER; // (the true shaft's angle; the picture turns SLOWER times less)
    },
    dispose() {
      root.removeFromParent();
      trash.forEach((x) => x.dispose());
    },
  };
}

export function createMounting(b: Turbo): MountingDef {
  const v0 = { nut: NUT.T, turn: 0, play: PLAY.model };
  return {
    title: L('Грешки при сглобяването', 'Mistakes in putting it together'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Три неща решават дали турбото ще изкара дълго: колко е стегната гайката, дали белезите от балансирането съвпадат и колко се мести валът надлъжно. В 3D хлабината е показана много по-голяма.',
      'Three things decide whether the turbocharger will last: how tight the nut is, whether the marks of the balancing meet and how far the shaft moves along its axis. The play is shown much larger in 3D.',
    ),
    params: [
      { id: 'nut', label: L('Момент на гайката', 'Torque of the nut'), kind: 'range', min: 1, max: 14, step: 0.5, default: v0.nut, format: (v) => `${nb(v, 1)} N·m` },
      { id: 'turn', label: L('Колелото завъртяно спрямо белега', 'Wheel turned from its mark'), kind: 'range', min: 0, max: 180, step: 15, default: 0, format: (v) => `${nb(v)}°` },
      { id: 'play', label: L('Осова хлабина', 'Axial play'), kind: 'range', min: 0.02, max: 0.5, step: 0.02, default: PLAY.model, format: (v) => `${nb(v, 2)} mm`, hint: L(`В 3D отклонението е увеличено ${PLAY_SHOWN} пъти`, `The deviation is shown ${PLAY_SHOWN} times larger in 3D`) },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: v0 },
      { label: L('Слаба гайка', 'Loose nut'), values: { ...v0, nut: 2 } },
      { label: L('Пренатегната гайка', 'Overtightened nut'), values: { ...v0, nut: 12 } },
      { label: L('Белезите не съвпадат', 'The marks do not meet'), values: { ...v0, turn: 90 } },
      { label: L('Износен осев лагер', 'Worn thrust bearing'), values: { ...v0, play: 0.3 } },
      { label: L('Колелото трие', 'The wheel rubs'), values: { ...v0, play: 0.46 } },
    ],
    camera: { target: [0, 0, 24], dir: [-0.55, 0.3, 1], radius: 42 },
    focusParts: ['compressorWheel', 'nut', 'shaft', 'collar', 'thrustBearing', 'thrustWasher'],
    patternTitle: L('Трите настройки', 'The three settings'),
    patternNote: L('Стрелката показва къде си сега. Зелено – както трябва, жълто – ще работи, но не дълго, червено – повреда.', 'The marker shows where you are now. Green – as it should be, yellow – runs, but not for long, red – damage.'),
    patternLegend: [
      { color: GAUGE_COLORS.ok, label: L('Правилно', 'Right') },
      { color: GAUGE_COLORS.warn, label: L('За кратко', 'For a while') },
      { color: GAUGE_COLORS.bad, label: L('Повреда', 'Damage') },
    ],
    evaluate(v) {
      const m = mountedOf(b, v.nut ?? v0.nut, v.turn ?? 0, v.play ?? v0.play);
      const warnings: LabWarning[] = [];
      const add = (level: LabWarning['level'], bg: string, en: string): void => void warnings.push({ level, text: L(bg, en) });
      if (m.M < NUT_RANGE.min) add('error', `Гайката притиска само с ${nb(m.nut.F)} N. Триенето държи ${nb(m.nut.holds, 1)} N·m, а валът иска до ${nb(m.T, 1)} и малко запас. Колелото ще се завърти спрямо вала и ще излезе от баланс.`, `The nut presses with only ${m.nut.F.toFixed(0)} N. The friction holds ${m.nut.holds.toFixed(1)} N·m, and the shaft needs up to ${m.T.toFixed(1)} with some margin. The wheel will turn on the shaft and go out of balance.`);
      if (m.M > NUT_RANGE.max) add('error', `Напрежението в резбата е ${nb(m.nut.sigma)} MPa от ${STEEL.Re}. Шийката ø5,5 се източва, изкривява се и гайката пак остава хлабава.`, `The stress in the thread is ${m.nut.sigma.toFixed(0)} MPa out of ${STEEL.Re}. The ø5.5 neck stretches and bends, and the nut ends up loose after all.`);
      if (m.turn > 0) add(m.grade > GRADE.bad ? 'error' : 'warn', `Колелото и валът са балансирани заедно в едно положение. Завъртяно на ${nb(m.turn)}°, колелото оставя ${nb(m.U * 1e6)} mg·mm небаланс. Толкова малко, а при тези обороти тегли с ${nb(m.force)} N – ${nb(m.force / (ROTOR_KG * 9.81))} пъти теглото на целия ротор. Белезите трябва да съвпаднат.`, `The wheel and the shaft are balanced together in one position. Turned by ${m.turn.toFixed(0)}°, the wheel leaves ${(m.U * 1e6).toFixed(0)} mg·mm of imbalance. So little, yet at this speed it pulls with ${m.force.toFixed(0)} N – ${(m.force / (ROTOR_KG * 9.81)).toFixed(0)} times the weight of the whole rotor. The marks must meet.`);
      if (m.play < PLAY.min) add('error', `При ${nb(m.play, 2)} mm хлабина няма място за масло от двете страни на осевия лагер. Той прегрява и захваща за секунди.`, `With ${m.play.toFixed(2)} mm of play there is no room for oil on the two sides of the thrust bearing. It overheats and seizes within seconds.`);
      else if (m.gap <= 0) add('error', `Валът се мести с ${nb(m.play, 2)} mm, а до корпуса има само ${nb(PLAY.rub, 1)} mm: лопатките трият в него и се стружат.`, `The shaft moves by ${m.play.toFixed(2)} mm, and the housing is only ${PLAY.rub.toFixed(1)} mm away: the blades rub on it and are cut down.`);
      else if (m.play > PLAY.max) add('warn', `Осовата хлабина е ${nb(m.play, 2)} mm вместо ${nb(PLAY.min, 2)}…${nb(PLAY.max, 2)}: осевият лагер е износен. До корпуса остават ${nb(m.gap, 2)} mm. Лагерът се сменя сега, докато колелата са здрави.`, `The axial play is ${m.play.toFixed(2)} mm instead of ${PLAY.min.toFixed(2)}…${PLAY.max.toFixed(2)}: the thrust bearing is worn. ${m.gap.toFixed(2)} mm are left to the housing. Replace the bearing now, while the wheels are whole.`);
      if (!warnings.length) add('ok', `Сглобено е правилно: гайката държи ${nb(m.slip, 1)} пъти повече, отколкото трябва, белезите съвпадат и валът има място за масло.`, `It is put together right: the nut holds ${m.slip.toFixed(1)} times what is needed, the marks meet and the shaft has room for oil.`);
      return {
        values: [
          { label: L('Гайката притиска с', 'The nut presses with'), value: `${nb(m.nut.F)} N` },
          { label: L('Триенето държи / нужно', 'The friction holds / needed'), value: `${nb(m.nut.holds, 1)} / ${nb(m.T, 1)} N·m` },
          { label: L('Напрежение в резбата', 'Stress in the thread'), value: `${nb(m.nut.sigma)} MPa` },
          { label: L('Небаланс', 'Imbalance'), value: `${nb(m.U * 1e6)} mg·mm` },
          { label: L('Небалансът тегли с', 'The imbalance pulls with'), value: `${nb(m.force)} N` },
          { label: L('Остава до корпуса', 'Left to the housing'), value: `${nb(Math.max(0, m.gap), 2)} mm` },
        ],
        warnings,
        poses: { rotor: { origin: [0, 0, shiftOf(m)], axis: [0, 0, -1], phase: 0 } },
        plot: gaugePlot(L('Трите настройки', 'The three settings'), gaugesOf(m)),
        createOverlay: () => overlayOf(m),
      };
    },
  };
}
