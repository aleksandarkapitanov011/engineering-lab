/**
 * Mounting errors of the shaft on two bearings: a pedestal set lower than the other (the shaft runs tilted through
 * both bearings and the gear meets its mate on one end of the face), an axial chain that does not close (a short
 * sleeve, a forgotten retaining ring: the gear walks along its key) and two locating bearings (the shaft has no
 * room to grow when it warms up and presses the bearings). The 3D view exaggerates the tilt and the play.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { BEARING, CIRCLIP, GEAR, PEDESTAL, SLOPE_ADM, SPAN, Z, type ShaftJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

export const COLORS = { ok: '#2fbf71', bad: '#ff4d4d', warn: '#ffb020', shaft: '#d7dde4', gear: '#c59349', pedestal: '#6f8fae', axis: '#9aa6b2' };
/** How much larger the 3D view shows the tilt and the axial play. */
export const SHOWN = { tilt: 60, play: 5 };
/** Axial play of the gear: the chain closed, a sleeve 1 mm short, no retaining ring (the chain held by nothing). */
export const CHAINS = [
  { id: 1, play: 0, name: L('Затворена', 'Closed') },
  { id: 2, play: 1, name: L('Къса втулка', 'Short sleeve') },
  { id: 3, play: 3, name: L('Без осигурителен пръстен', 'No retaining ring') },
];
/** Thermal growth of the span: steel, the shaft 40 K warmer than the housing. */
export const ALPHA = 11.5e-6;
export const DELTA_T = 40;
/** Allowed lead mismatch across the face of the gear (quality 7, b = 30 mm), mm. */
export const FB_ALLOW = 0.015;

export function mountedOf(j: ShaftJoint, e: number, chain: number, floating: number) {
  const c = CHAINS.find((x) => x.id === chain) ?? CHAINS[0];
  /** The tilt of the shaft between the bearings (rad) and the slopes the bearings see with it. */
  const tilt = e / SPAN;
  const slopeA = j.slopes.A + tilt;
  const slopeB = j.slopes.B + tilt;
  /** The gear tilts with the shaft: one end of its face runs ahead of the other. */
  const fb = GEAR.b * tilt;
  const growth = ALPHA * DELTA_T * SPAN;
  return { e, tilt, slopeA, slopeB, fb, play: c.play, chain: c, located: floating === 2, growth };
}

function plotOf(j: ShaftJoint, m: ReturnType<typeof mountedOf>): StressPlot {
  return {
    label: L('Валът в опорите и осовата верига', 'The shaft in its supports and the axial chain'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Upper half: the shaft between the pedestals, the drop of B exaggerated.
      const x0 = 34;
      const x1 = w - 40;
      const X = (z: number): number => x0 + ((z - Z.shaftStart) / (Z.shaftEnd - Z.shaftStart)) * (x1 - x0);
      const yAxis = h * 0.3;
      const drop = Math.min(26, m.e * 120); // px
      const yAt = (z: number): number => yAxis + (drop * z) / SPAN;
      const pedestal = (z: number, dy: number, bad: boolean): void => {
        ctx.fillStyle = bad ? COLORS.bad : COLORS.pedestal;
        ctx.beginPath();
        ctx.moveTo(X(z), yAxis + dy + 6);
        ctx.lineTo(X(z) - 10, yAxis + dy + 24);
        ctx.lineTo(X(z) + 10, yAxis + dy + 24);
        ctx.closePath();
        ctx.fill();
      };
      ctx.strokeStyle = COLORS.axis;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x0, yAxis);
      ctx.lineTo(x1, yAxis);
      ctx.stroke();
      ctx.setLineDash([]);
      pedestal(0, 0, false);
      pedestal(SPAN, drop, m.e > 0);
      ctx.strokeStyle = COLORS.shaft;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(X(Z.shaftStart), yAt(Z.shaftStart));
      ctx.lineTo(X(Z.shaftEnd), yAt(Z.shaftEnd));
      ctx.stroke();
      ctx.lineWidth = 1;
      // The gear, square to the shaft.
      const gx = X(j.cfg.a);
      const gy = yAt(j.cfg.a);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.atan2(drop, X(SPAN) - X(0)));
      ctx.fillStyle = COLORS.gear;
      ctx.fillRect(-((X(GEAR.b) - X(0)) / 2), -22, X(GEAR.b) - X(0), 44);
      ctx.restore();
      ctx.fillStyle = m.slopeB > SLOPE_ADM ? COLORS.bad : COLORS.axis;
      ctx.textAlign = 'left';
      ctx.fillText(
        lt(L(`B по-ниско с ${nb(m.e, 2)} mm → наклон ${nb(m.slopeB * 1000, 2)} mrad`, `B ${ne(m.e, 2)} mm lower → slope ${ne(m.slopeB * 1000, 2)} mrad`)),
        x0,
        14,
      );
      // Lower half: the axial chain, collar → gear → sleeve → bearing B → ring.
      const yc = h * 0.78;
      const items: [string, number, LText][] = [
        [COLORS.shaft, 16, L('рамо', 'collar')],
        [COLORS.gear, 30, L('колело', 'gear')],
        [COLORS.shaft, 24, L('втулка', 'sleeve')],
        [COLORS.pedestal, 18, L('лагер B', 'bearing B')],
        [m.chain.id === 3 ? COLORS.bad : COLORS.shaft, 6, L('пръстен', 'ring')],
      ];
      const unit = (w - 80) / 110;
      let x = 30;
      items.forEach(([color, len, name], i) => {
        // The gap: after the collar when the sleeve is short or the ring is missing.
        if (i === 1 && m.play > 0) {
          const gap = Math.min(28, m.play * 9);
          ctx.fillStyle = COLORS.bad;
          ctx.fillRect(x, yc - 16, gap, 32);
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.fillText(`${nb(m.play, 0)} mm`, x + gap / 2, yc - 20);
          x += gap;
        }
        const missing = i === 4 && m.chain.id === 3;
        ctx.strokeStyle = color;
        ctx.fillStyle = missing ? 'rgba(0,0,0,0)' : color;
        if (missing) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.rect(x, yc - 12, len * unit, 24);
        if (!missing) ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.axis;
        ctx.textAlign = 'center';
        ctx.fillText(lt(name), x + (len * unit) / 2, yc + 26);
        x += len * unit;
      });
      // Bearing B: free to slide in its seat, or held there too.
      ctx.fillStyle = m.located ? COLORS.bad : COLORS.ok;
      ctx.textAlign = 'right';
      ctx.fillText(
        m.located
          ? lt(L(`B неподвижна: +${nb(m.growth * 1000, 0)} µm нямат къде да отидат`, `B located: +${ne(m.growth * 1000, 0)} µm have nowhere to go`))
          : lt(L('B плаваща: ↔ свободна по оста', 'B floating: ↔ free along the axis')),
        w - 6,
        yc - 22,
      );
    },
  };
}

function overlayOf(j: ShaftJoint, m: ReturnType<typeof mountedOf>): MountingOverlay {
  const group = new THREE.Group();
  group.name = 'mount-overlay';
  const disposables: { dispose(): void }[] = [];
  const ring = (x: number, r0: number, r1: number, color: string): void => {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const geo = new THREE.RingGeometry(r0, r1, 64);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.x = x;
    group.add(mesh);
    disposables.push(mat, geo);
  };
  const label = (text: string, color: string, at: [number, number, number]): void => {
    const s = labelSprite(text, color, 6);
    s.position.set(...at);
    group.add(s);
    disposables.push(s.material, (s.material as THREE.SpriteMaterial).map!);
  };
  // Where pedestal B should hold the shaft, and how far it is off (true size).
  if (m.e > 0) {
    ring(SPAN, BEARING.D / 2 + 1, BEARING.D / 2 + 3, COLORS.bad);
    label(`−${nb(m.e, 2)} mm`, COLORS.bad, [SPAN, PEDESTAL.R + 14, 0]);
  }
  if (m.chain.id === 3) {
    ring((Z.groove0 + Z.groove1) / 2, CIRCLIP.d / 2, CIRCLIP.D / 2, COLORS.bad);
  }
  if (m.play > 0) label(`${nb(m.play, 0)} mm`, COLORS.bad, [j.g.gear0, GEAR.m * GEAR.z * 0.5 + 14, 0]);
  // The outer ring of bearing B: green when it may slide in its seat, red when it is held.
  ring(SPAN, BEARING.D / 2 - 2.5, BEARING.D / 2, m.located ? COLORS.bad : COLORS.ok);
  return {
    object: group,
    update() {},
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d?.dispose();
    },
  };
}

export function createMounting(j: ShaftJoint): MountingDef {
  return {
    title: L('Грешки при монтажа', 'Mounting errors'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Валът работи добре само ако двете опори са на една ос, осовата верига е затворена и едната опора оставя вала да се удължава. Опора, поставена по-ниско, накланя вала в двата лагера и колелото среща насрещното с единия край на зъбите. Къса втулка или забравен пръстен пускат колелото да се движи по шпонката. Две неподвижни опори натискат лагерите, когато валът се затопли. В 3D наклонът и луфтът са преувеличени.',
      'The shaft runs well only if both supports are on one axis, the axial chain is closed and one support lets the shaft grow. A pedestal set lower tilts the shaft in both bearings, and the gear meets its mate with one end of its teeth. A short sleeve or a forgotten ring lets the gear walk along its key. Two locating supports press the bearings when the shaft warms up. The tilt and the play are exaggerated in 3D.',
    ),
    params: [
      {
        id: 'e',
        label: L('Опора B по-ниско с', 'Pedestal B lower by'),
        kind: 'range',
        min: 0,
        max: 0.5,
        step: 0.05,
        default: 0,
        format: (v) => `${nb(v, 2)} mm`,
        hint: L(`В 3D наклонът е преувеличен ${SHOWN.tilt} пъти`, `The tilt is shown ${SHOWN.tilt} times larger in 3D`),
      },
      {
        id: 'chain',
        label: L('Осовата верига', 'The axial chain'),
        kind: 'choice',
        options: CHAINS.map((c) => c.id),
        default: 1,
        format: (v) => lt(CHAINS.find((c) => c.id === v)?.name ?? CHAINS[0].name),
      },
      {
        id: 'floating',
        label: L('Опора B', 'Support B'),
        kind: 'choice',
        options: [1, 2],
        default: 1,
        format: (v) => lt(v === 2 ? L('Неподвижна като A', 'Located like A') : L('Плаваща', 'Floating')),
      },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: { e: 0, chain: 1, floating: 1 } },
      { label: L('Опора B с 0,2 mm по-ниско', 'Pedestal B 0.2 mm lower'), values: { e: 0.2, chain: 1, floating: 1 } },
      { label: L('Къса втулка', 'Short sleeve'), values: { e: 0, chain: 2, floating: 1 } },
      { label: L('Забравен пръстен', 'Forgotten ring'), values: { e: 0, chain: 3, floating: 1 } },
      { label: L('Две неподвижни опори', 'Two locating supports'), values: { e: 0, chain: 1, floating: 2 } },
    ],
    camera: { target: [SPAN / 2 - 15, -5, 0], dir: [0.12, 0.3, 1], radius: 105 },
    focusParts: ['shaft', 'gear', 'sleeve', 'bearingA', 'bearingB', 'circlip', 'gearKey', 'pedestalA', 'pedestalB'],
    patternTitle: L('Опорите и осовата верига', 'The supports and the axial chain'),
    patternNote: L(
      'Горе: валът между опорите – спадането на B е начертано много пъти по-голямо, а наклонът е истинският. Долу: осовата верига от рамото до пръстена; червено – празнина или липсваща част.',
      'Top: the shaft between the supports – the drop of B is drawn many times larger, the slope is the true one. Bottom: the axial chain from the collar to the ring; red – a gap or a missing part.',
    ),
    patternLegend: [
      { color: COLORS.ok, label: L('Плаваща опора', 'Floating support') },
      { color: COLORS.bad, label: L('Грешка', 'Error') },
      { color: COLORS.gear, label: L('Колело', 'Gear') },
      { color: COLORS.pedestal, label: L('Опори и лагер', 'Supports and bearing') },
    ],
    evaluate(v) {
      const m = mountedOf(j, v.e, v.chain, v.floating);
      const warnings: LabWarning[] = [];
      const slope = Math.max(m.slopeA, m.slopeB);
      if (m.e > 0) {
        const bad = slope > SLOPE_ADM || m.fb > FB_ALLOW;
        warnings.push({
          level: bad ? 'error' : 'warn',
          text: L(
            `Опора B е с ${nb(m.e, 2)} mm по-ниско: валът минава наклонен през двата лагера с ${nb(m.tilt * 1000, 2)} mrad, а заедно с огъването – ${nb(slope * 1000, 2)} mrad (сачменият лагер понася около ${nb(SLOPE_ADM * 1000, 0)}). Колелото се накланя с вала: по ширината на зъба единият край изпреварва другия с ${nb(m.fb * 1000, 0)} µm (допустими ${nb(FB_ALLOW * 1000, 0)}) и зъбите носят с единия край. Опорите се подлагат с калибрирани пластини, докато валът се върти леко и двата лагера са на една ос.`,
            `Pedestal B is ${ne(m.e, 2)} mm lower: the shaft runs through both bearings tilted by ${ne(m.tilt * 1000, 2)} mrad, and with the bending ${ne(slope * 1000, 2)} mrad (a ball bearing takes about ${ne(SLOPE_ADM * 1000, 0)}). The gear tilts with the shaft: across the face one end of a tooth runs ${ne(m.fb * 1000, 0)} µm ahead of the other (${ne(FB_ALLOW * 1000, 0)} allowed) and the teeth bear on one end. The pedestals are shimmed until the shaft turns lightly and both bearings are on one axis.`,
          ),
        });
      }
      if (m.play > 0) {
        warnings.push({
          level: m.chain.id === 3 ? 'error' : 'warn',
          text:
            m.chain.id === 3
              ? L(
                  'Осигурителният пръстен е забравен: нищо не държи лагер B, втулката и колелото към рамото. При всяко пускане и спиране колелото се движи по шпонката, каналът му чука по нея, а лагер B може да се изхлузи от вала. Пръстенът се слага в канала с клещи и се проверява, че е влязъл изцяло.',
                  'The retaining ring is forgotten: nothing holds bearing B, the sleeve and the gear against the collar. At every start and stop the gear walks along its key, the keyway knocks on it, and bearing B can slip off the shaft. The ring goes into its groove with pliers and is checked to sit fully in it.',
                )
              : L(
                  `Втулката е с ${nb(m.play, 0)} mm по-къса: веригата не е затворена и колелото има ${nb(m.play, 0)} mm луфт по оста. Зъбите излизат от насрещното колело по ширина, а при реверс колелото чука. Втулката се прави по мярка от сглобката – дължината ѝ затваря веригата.`,
                  `The sleeve is ${ne(m.play, 0)} mm short: the chain is not closed and the gear has ${ne(m.play, 0)} mm of play along the axis. The teeth run out of the mating gear across the face, and at a reversal the gear knocks. The sleeve is made to the measured length – its length closes the chain.`,
                ),
        });
      }
      if (m.located) {
        warnings.push({
          level: 'error',
          text: L(
            `И двете опори държат вала по оста. Когато валът се стопли с ${DELTA_T} K повече от корпуса, лагерите се раздалечават с ${nb(m.growth * 1000, 0)} µm, но опорите не им дават. Удължението се притиска в лагерите като осова сила, те загряват още повече и се разрушават. Затова неподвижна е само A, а външният пръстен на B се плъзга в гнездото.`,
            `Both supports hold the shaft along its axis. When the shaft gets ${DELTA_T} K warmer than the housing, the bearings move ${ne(m.growth * 1000, 0)} µm apart, but the supports do not let them. The growth is pressed into the bearings as an axial force, they heat up further and fail. That is why only A locates, and the outer ring of B slides in its seat.`,
          ),
        });
      }
      if (!warnings.length) {
        warnings.push({
          level: 'ok',
          text: L(
            `Монтажът е правилен: опорите са на една ос (в лагерите остава само наклонът от огъването, ${nb(Math.max(j.slopes.A, j.slopes.B) * 1000, 3)} mrad), веригата рамо → колело → втулка → лагер B → пръстен е затворена, а B е плаваща и поема ${nb(m.growth * 1000, 0)} µm удължение при загряване.`,
            `The mounting is right: the supports are on one axis (only the slope of the bending remains in the bearings, ${ne(Math.max(j.slopes.A, j.slopes.B) * 1000, 3)} mrad), the chain collar → gear → sleeve → bearing B → ring is closed, and B floats and takes ${ne(m.growth * 1000, 0)} µm of growth when warm.`,
          ),
        });
      }
      const values = [
        { label: L('Наклон на вала от опорите', 'Tilt of the shaft from the supports'), value: `${nb(m.tilt * 1000, 2)} mrad` },
        { label: L('Наклон в лагерите A / B (с огъването)', 'Slope in the bearings A / B (with the bending)'), value: `${nb(m.slopeA * 1000, 2)} / ${nb(m.slopeB * 1000, 2)} mrad` },
        { label: L('Изпреварване по ширината на зъба', 'Lead mismatch across the face'), value: `${nb(m.fb * 1000, 0)} µm` },
        { label: L('Осов луфт на колелото', 'Axial play of the gear'), value: `${nb(m.play, 1)} mm` },
        { label: L(`Удължение при +${DELTA_T} K`, `Growth at +${DELTA_T} K`), value: `${nb(m.growth * 1000, 0)} µm` },
      ];
      // The shaft and the gear tilt about bearing A (exaggerated); the gear also slides off the collar.
      const t = m.tilt * SHOWN.tilt;
      const axis: [number, number, number] = [Math.cos(t), -Math.sin(t), 0];
      const shift = m.play * SHOWN.play;
      const poses: Record<string, BodyPose> = {
        shaft: { origin: [0, 0, 0], axis, phase: 0 },
        gear: { origin: [axis[0] * shift, axis[1] * shift, 0], axis, phase: 0 },
      };
      return { values, warnings, poses, plot: plotOf(j, m), createOverlay: () => overlayOf(j, m) };
    },
  };
}
