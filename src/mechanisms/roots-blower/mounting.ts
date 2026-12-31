/**
 * Mistakes in putting the supercharger together: a timing gear pressed on turned by a fraction of a degree (the rotors
 * then touch), the tension of the belt, and the end gap that the rotors need to grow into when they get hot. The 3D
 * view turns the driven rotor by more than the real error.
 */
import * as THREE from 'three';
import type { LabWarning, LText, MountingDef, MountingOverlay } from '../../core/types';
import { thermalElongation } from '../../core/engineering';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { GAUGE_COLORS, gaugePlot, zoneOf, type Gauge } from '../common/panelPlot';
import { A, analyse, CASE, GAP, LIMIT, ROTOR, X_DRIVE, type Blower } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

/** The rotors at the hottest air allowed, the casing cooled by the outside air (assumed); aluminium. */
export const HOT = { rotorC: LIMIT.outletC, caseC: 50, at: 20, alpha: 23e-6 };
/** How much more the rotors grow than the casing between the end plates, mm. */
export const GROWTH = thermalElongation(HOT.alpha, ROTOR.L, HOT.rotorC - HOT.at) - thermalElongation(HOT.alpha, 2 * CASE.half, HOT.caseC - HOT.at);
export const END_GAP = Math.round((CASE.half - ROTOR.L / 2) * 100) / 100;
/** Below this the belt jumps under load; the rotor error is shown this many times larger. */
const PULL_MIN = 1.3;
export const SHOWN = 20;

/** Gap left between the rotors when the driven one is turned by an angle against its place, mm: it closes on one flank and opens on the other. */
export const gapAt = (deg: number): number => GAP - (A / 2) * ((Math.abs(deg) * Math.PI) / 180);
export const TOUCH_DEG = ((GAP / (A / 2)) * 180) / Math.PI;

export function mountedOf(base: Blower, turn: number, pull: number, end: number) {
  const b = analyse({ ...base.cfg, beltPull: pull });
  return { turn, pull, end, gap: gapAt(turn), life: b.life.snoutB, Fbelt: b.Fbelt, left: end - GROWTH };
}
type Mounted = ReturnType<typeof mountedOf>;

/** The tension at which the bearing behind the pulley just lasts the target. */
const pullMax = (base: Blower): number => base.cfg.beltPull * Math.cbrt(base.life.snoutB / LIMIT.lifeH);

export function gaugesOf(base: Blower, m: Mounted): Gauge[] {
  return [
    {
      label: L('Завъртане на колелото', 'Turn of the gear'), max: 0.5, value: m.turn, text: L(`${nb(m.turn, 2)}°`, `${m.turn.toFixed(2)}°`),
      zones: [{ to: 0.06, kind: 'ok', name: L('добре', 'good') }, { to: TOUCH_DEG - 0.03, kind: 'warn', name: L('тясно', 'narrow') }, { to: 0.5, kind: 'bad', name: L('роторите се удрят', 'the rotors strike') }],
    },
    {
      label: L('Опън на ремъка', 'Tension of the belt'), max: 3, value: m.pull, text: L(`× ${nb(m.pull, 1)}`, `× ${m.pull.toFixed(1)}`),
      zones: [{ to: PULL_MIN - 0.01, kind: 'bad', name: L('прескача', 'jumps') }, { to: pullMax(base), kind: 'ok', name: L('добре', 'good') }, { to: 3, kind: 'bad', name: L('убива лагера', 'kills the bearing') }],
    },
    {
      label: L('Челна хлабина', 'End gap'), max: 0.8, value: m.end, text: L(`${nb(m.end, 2)} mm`, `${m.end.toFixed(2)} mm`),
      zones: [{ to: GROWTH, kind: 'bad', name: L('опира горещ', 'rubs when hot') }, { to: 0.45, kind: 'ok', name: L('добре', 'good') }, { to: 0.8, kind: 'warn', name: L('пропуска въздух', 'leaks air') }],
    },
  ];
}

function overlayOf(kinds: Gauge['zones'][number]['kind'][], m: Mounted): MountingOverlay {
  const root = new THREE.Group();
  root.name = 'mount-overlay';
  const trash: { dispose(): void }[] = [];
  const paint = (kind: Gauge['zones'][number]['kind'], opacity: number): THREE.MeshBasicMaterial => {
    const mat = new THREE.MeshBasicMaterial({ color: GAUGE_COLORS[kind], transparent: true, opacity, depthTest: false, side: THREE.DoubleSide });
    trash.push(mat);
    return mat;
  };
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    trash.push(g);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 30;
    mesh.raycast = () => undefined;
    root.add(mesh);
  };
  const label = (text: LText, kind: Gauge['zones'][number]['kind'], at: [number, number, number]): void => {
    const s = labelSprite(lt(text), GAUGE_COLORS[kind], 11);
    s.position.set(...at);
    s.raycast = () => undefined;
    root.add(s);
    trash.push(s.material, s.material.map!);
  };
  // Where the rotors pass each other.
  if (kinds[0] !== 'ok') {
    put(new THREE.BoxGeometry(3, 26, ROTOR.L), paint(kinds[0], 0.55), 0, 0, 0);
    label(m.gap > 0 ? L(`${nb(m.gap, 2)} mm`, `${m.gap.toFixed(2)} mm`) : L('допир', 'touch'), kinds[0], [0, 78, 60]);
  }
  // The faces of the rotors towards the rear plate.
  if (kinds[2] !== 'ok') {
    for (const x of [X_DRIVE, -X_DRIVE]) put(new THREE.RingGeometry(16, 44, 48), paint(kinds[2], 0.6), x, 0, -CASE.half);
    label(L(`${nb(Math.max(0, m.left), 2)} mm, когато е горещо`, `${Math.max(0, m.left).toFixed(2)} mm when hot`), kinds[2], [0, -76, -CASE.half]);
  }
  return {
    object: root,
    update() {},
    dispose() {
      root.removeFromParent();
      trash.forEach((x) => x.dispose());
    },
  };
}

export function createMounting(base: Blower): MountingDef {
  const v0 = { turn: 0, pull: base.cfg.beltPull, end: END_GAP };
  return {
    title: L('Грешки при сглобяването', 'Mistakes in putting it together'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Роторите никога не се допират: държат ги само зъбните колела. Ако едното е набито завъртяно с четвърт градус, гърбиците се удрят. Опитай и с ремъка, и с хлабината отзад.',
      'The rotors never touch: only the gears hold them apart. If one gear is pressed on turned by a quarter of a degree, the lobes strike. Try the belt and the gap at the rear as well.',
    ),
    params: [
      { id: 'turn', label: L('Колелото набито завъртяно', 'Gear pressed on turned by'), kind: 'range', min: 0, max: 0.5, step: 0.05, default: 0, format: (v) => `${nb(v, 2)}°`, hint: L(`В 3D грешката е увеличена ${SHOWN} пъти`, `The error is shown ${SHOWN} times larger in 3D`) },
      { id: 'pull', label: L('Опън на ремъка', 'Tension of the belt'), kind: 'range', min: 1, max: 3, step: 0.1, default: v0.pull, format: (v) => `× ${nb(v, 1)}` },
      { id: 'end', label: L('Челна хлабина отзад', 'End gap at the rear'), kind: 'range', min: 0.05, max: 0.8, step: 0.05, default: v0.end, format: (v) => `${nb(v, 2)} mm` },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: v0 },
      { label: L('Колелото е завъртяно', 'The gear is turned'), values: { ...v0, turn: 0.35 } },
      { label: L('Хлабав ремък', 'Slack belt'), values: { ...v0, pull: 1.1 } },
      { label: L('Пренатегнат ремък', 'Belt too tight'), values: { ...v0, pull: 2.5 } },
      { label: L('Без място за разширяване', 'No room to grow'), values: { ...v0, end: 0.1 } },
      { label: L('Голяма хлабина отзад', 'Wide gap at the rear'), values: { ...v0, end: 0.7 } },
    ],
    camera: { target: [0, 0, 0], dir: [0.55, 0.5, -1], radius: 135 },
    focusParts: ['rotorDrive', 'rotorDriven', 'gearDrive', 'gearDriven'],
    patternTitle: L('Трите настройки', 'The three settings'),
    patternNote: L('Стрелката показва къде си сега. Зелено – както трябва, жълто – ще работи, но зле, червено – повреда.', 'The marker shows where you are now. Green – as it should be, yellow – runs, but badly, red – damage.'),
    patternLegend: [
      { color: GAUGE_COLORS.ok, label: L('Правилно', 'Right') },
      { color: GAUGE_COLORS.warn, label: L('Работи зле', 'Runs badly') },
      { color: GAUGE_COLORS.bad, label: L('Повреда', 'Damage') },
    ],
    evaluate(v) {
      const m = mountedOf(base, v.turn ?? 0, v.pull ?? v0.pull, v.end ?? v0.end);
      const gauges = gaugesOf(base, m);
      const kinds = gauges.map((g) => zoneOf(g).kind);
      const warnings: LabWarning[] = [];
      const add = (level: LabWarning['level'], bg: string, en: string): void => void warnings.push({ level, text: L(bg, en) });
      if (m.gap <= 0) add('error', `Завъртане от ${nb(m.turn, 2)}° мести гърбицата с ${nb(GAP - m.gap, 2)} mm, а между роторите има само ${nb(GAP, 1)} mm. Те се удрят още при първия оборот. Колелата се набиват с шаблон между роторите.`, `A turn of ${m.turn.toFixed(2)}° moves the lobe by ${(GAP - m.gap).toFixed(2)} mm, and there are only ${GAP.toFixed(1)} mm between the rotors. They strike in the very first turn. The gears are pressed on with a gauge between the rotors.`);
      else if (kinds[0] !== 'ok') add('warn', `От едната страна на гърбиците остават ${nb(m.gap, 2)} mm вместо ${nb(GAP, 1)}. Когато се сгреят и лагерите се износят, роторите ще се допрат.`, `On one side of the lobes ${m.gap.toFixed(2)} mm are left instead of ${GAP.toFixed(1)}. Once they are hot and the bearings worn, the rotors will touch.`);
      if (m.pull < PULL_MIN) add('error', `Ремъкът е хлабав: при рязко подаване на газ прескача зъби и се къса.`, `The belt is slack: when the throttle is opened suddenly it jumps teeth and tears.`);
      else if (kinds[1] === 'bad') add('error', `Ремъкът дърпа вала с ${nb(m.Fbelt)} N. Лагерът зад шайбата ще изкара ${nb(m.life)} часа вместо ${LIMIT.lifeH}.`, `The belt pulls on the shaft with ${m.Fbelt.toFixed(0)} N. The bearing behind the pulley will last ${m.life.toFixed(0)} hours instead of ${LIMIT.lifeH}.`);
      if (kinds[2] === 'bad') add('error', `Горещите ротори порастват с ${nb(GROWTH, 2)} mm повече от корпуса, а отзад има ${nb(m.end, 2)} mm. Челата опират в плочата и се задират.`, `The hot rotors grow by ${GROWTH.toFixed(2)} mm more than the casing, and there are ${m.end.toFixed(2)} mm at the rear. Their faces run into the plate and score it.`);
      else if (kinds[2] === 'warn') add('warn', `Роторите имат място, но ${nb(m.end, 2)} mm са много: сгъстеният въздух се връща покрай челата и налягането пада.`, `The rotors have room, but ${m.end.toFixed(2)} mm is a lot: compressed air flows back past the faces and the pressure drops.`);
      if (!warnings.length) add('ok', `Сглобено е правилно: между роторите има ${nb(m.gap, 2)} mm, лагерът зад шайбата ще изкара ${nb(m.life)} часа, а горещите ротори имат къде да пораснат.`, `It is put together right: ${m.gap.toFixed(2)} mm between the rotors, the bearing behind the pulley will last ${m.life.toFixed(0)} hours, and the hot rotors have room to grow.`);
      return {
        values: [
          { label: L('Остава между роторите', 'Left between the rotors'), value: `${nb(Math.max(0, m.gap), 2)} mm` },
          { label: L('Допират се при', 'They touch at'), value: `${nb(TOUCH_DEG, 2)}°` },
          { label: L('Опън върху вала', 'Pull on the shaft'), value: `${nb(m.Fbelt)} N` },
          { label: L('Живот на лагера зад шайбата', 'Life of the bearing behind the pulley'), value: `${nb(m.life)} h` },
          { label: L('Роторите порастват с', 'The rotors grow by'), value: `${nb(GROWTH, 2)} mm` },
          { label: L('Остава отзад, горещо', 'Left at the rear, hot'), value: `${nb(Math.max(0, m.left), 2)} mm` },
        ],
        warnings,
        poses: { driven: { origin: [-X_DRIVE, 0, 0], axis: [0, 0, -1], phase: (m.turn * SHOWN * Math.PI) / 180 } },
        plot: gaugePlot(L('Трите настройки', 'The three settings'), gauges),
        createOverlay: () => overlayOf(kinds, m),
      };
    },
  };
}
