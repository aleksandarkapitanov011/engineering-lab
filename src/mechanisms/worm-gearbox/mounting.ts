/**
 * Mounting mistakes of the worm gearbox. The throat of the wheel wraps the worm, so the wheel must sit exactly where
 * its mid-plane holds the worm axis: shifted along its own axis, the contact runs off to one edge of the teeth. The
 * centre distance moves the contact towards the tip or the root, a shaft angle off 90° turns it into a diagonal band.
 * The fitter checks it all at once with marking blue on the worm: the print it leaves on the wheel teeth should lie
 * towards the leaving side (where the worm thread leaves the tooth), so that the entering side is free to draw the oil
 * in. The wheel is moved with shims under the bearing covers. Two more mistakes that need no tool to make: the
 * tapered bearings of the worm set too tight or too loose, and the breather left closed or below the oil.
 *
 * The tolerances are estimated after DIN 3974 for quality 7 at this size (m = 5, a = 125 mm); the print is drawn
 * qualitatively from the three errors, it is not a contact analysis.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { A, R1, type WormDrive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',').replace('-', '−');
const ne = (v: number, d = 0): string => v.toFixed(d).replace('-', '−');
const deg = Math.PI / 180;

export const COLORS = { ok: '#2fbf71', bad: '#ff4d4d', warn: '#ffb020', axis: '#ffd04a', plane: '#3fb6ff', flank: '#b8843f', grid: '#9aa6b2' };
/** How much larger the 3D view shows the errors. */
export const SHOWN = { shift: 60, centre: 60, angle: 25 };
/** Estimated limits: the wheel mid-plane on the worm axis, the centre distance, the shaft angle (as 0.02 mm over b₂). */
export const ALLOWED = { shift: 0.05, centre: 0.05 };
export const angleAllowed = (b2: number): number => Math.atan(0.02 / b2) / deg;
/** End play of the worm in its tapered bearings, mm: preloaded, right, loose. */
export const PLAYS = [-0.05, 0.03, 0.25];
export const BREATHERS = [
  { id: 1, name: L('Отдушник отгоре', 'Breather on top') },
  { id: 2, name: L('Транспортната тапа остана', 'The transport plug left in') },
  { id: 3, name: L('Отдушник под нивото на маслото', 'Breather below the oil level') },
];

export function mountedOf(d: WormDrive, shift: number, centre: number, angleDeg: number, play: number, breather: number) {
  const b2 = d.pair.b2;
  const aAllowed = angleAllowed(b2);
  const uShift = Math.abs(shift) / ALLOWED.shift;
  const uCentre = Math.abs(centre) / ALLOWED.centre;
  const uAngle = angleDeg / aAllowed;
  const use = uShift + uCentre + uAngle;
  // The print on the flank, in units of the face width (z, from the entering side −½ to the leaving side +½) and of
  // the depth (h, root −½ to tip +½). Right: towards the leaving side, about 55 % of the face and 60 % of the depth.
  const zc = 0.15 - shift * (0.12 / ALLOWED.shift);
  const hc = centre * (0.2 / ALLOWED.centre);
  const width = Math.max(0.12, 0.55 - 0.08 * uCentre - 0.06 * uAngle);
  const height = Math.max(0.12, 0.6 - 0.12 * uCentre);
  const skew = Math.sign(angleDeg) * Math.min(0.5, 0.18 * uAngle);
  // How the worm's axial play shows at the output on reversing: the wheel turns by play / r₂.
  const backlashDeg = Math.max(0, play) / (d.pair.d2 / 2) / deg;
  // A closed box warmed from 20 °C to the oil temperature: the air inside presses on the seals.
  const pressureKPa = 101.3 * ((d.oil + 273) / 293 - 1);
  return { shift, centre, angleDeg, aAllowed, play, breather, use, zc, hc, width, height, skew, backlashDeg, pressureKPa, b2 };
}

type Mounted = ReturnType<typeof mountedOf>;

/** The print of the marking blue on a wheel tooth, the face across and the depth up. */
function plotOf(m: Mounted): StressPlot {
  return {
    label: L('Отпечатъкът на синята боя по зъба на колелото', 'The print of the marking blue on the wheel tooth'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      const pad = { l: 30, r: 30, t: 26, b: 40 };
      const W = w - pad.l - pad.r;
      const H = h - pad.t - pad.b;
      const X = (z: number): number => pad.l + (z + 0.5) * W;
      const Y = (u: number): number => pad.t + (0.5 - u) * H;
      // The flank.
      ctx.fillStyle = 'rgba(184,132,63,0.35)';
      ctx.fillRect(X(-0.5), Y(0.5), W, H);
      ctx.strokeStyle = COLORS.flank;
      ctx.strokeRect(X(-0.5), Y(0.5), W, H);
      // The print: a parallelogram with rounded ends, clipped to the flank.
      const bad = m.use > 1 || Math.abs(m.zc) + m.width / 2 > 0.5 || Math.abs(m.hc) + m.height / 2 > 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(X(-0.5), Y(0.5), W, H);
      ctx.clip();
      ctx.fillStyle = bad ? 'rgba(255,77,77,0.75)' : 'rgba(63,140,255,0.8)';
      ctx.beginPath();
      const N = 40;
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * 2 * Math.PI;
        const u = Math.cos(t);
        const v = Math.sin(t);
        // A superellipse: nearly a rectangle with rounded corners.
        const su = Math.sign(u) * Math.abs(u) ** 0.4;
        const sv = Math.sign(v) * Math.abs(v) ** 0.4;
        const hh = m.hc + (sv * m.height) / 2;
        const zz = m.zc + (su * m.width) / 2 + m.skew * (hh - m.hc);
        if (i) ctx.lineTo(X(zz), Y(hh));
        else ctx.moveTo(X(zz), Y(hh));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = COLORS.grid;
      ctx.textAlign = 'left';
      ctx.fillText(lt(L('← влизане', '← entering')), X(-0.5), h - pad.b + 14);
      ctx.textAlign = 'right';
      ctx.fillText(lt(L('излизане →', 'leaving →')), X(0.5), h - pad.b + 14);
      ctx.textAlign = 'center';
      ctx.fillText(`b₂ = ${nb(m.b2, 0)} mm`, X(0), h - pad.b + 14);
      ctx.save();
      ctx.translate(pad.l - 10, Y(0));
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(lt(L('дъно → връх', 'root → tip')), 0, 0);
      ctx.restore();
      ctx.textAlign = 'left';
      ctx.fillText(
        lt(
          L(
            `Δz ${nb(m.shift, 2)} / ±${nb(ALLOWED.shift, 2)} · Δa ${nb(m.centre, 2)} / ±${nb(ALLOWED.centre, 2)} mm · ΔΣ ${nb(m.angleDeg, 3)} / ${nb(m.aAllowed, 3)}° → ${nb(100 * m.use, 0)} %`,
            `Δz ${ne(m.shift, 2)} / ±${ne(ALLOWED.shift, 2)} · Δa ${ne(m.centre, 2)} / ±${ne(ALLOWED.centre, 2)} mm · ΔΣ ${ne(m.angleDeg, 3)} / ${ne(m.aAllowed, 3)}° → ${ne(100 * m.use, 0)} %`,
          ),
        ),
        pad.l,
        h - 8,
      );
      ctx.fillText(lt(L('Отпечатък при въртене напред', 'The print running forward')), pad.l, pad.t - 10);
    },
  };
}

function overlayOf(m: Mounted): MountingOverlay {
  const group = new THREE.Group();
  group.name = 'mount-overlay';
  const disposables: { dispose(): void }[] = [];
  const bar = (len: number, at: [number, number, number], color: string, width = 2.4): void => {
    const g = new THREE.BoxGeometry(len, width, width);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(...at);
    mesh.renderOrder = 40;
    group.add(mesh);
    disposables.push(g, mat);
  };
  const label = (text: string, color: string, at: [number, number, number]): void => {
    const s = labelSprite(text, color, 14);
    s.position.set(...at);
    s.renderOrder = 41;
    group.add(s);
    disposables.push(s.material, (s.material as THREE.SpriteMaterial).map!);
  };
  // The worm axis (yellow) and the wheel mid-plane at the height of the worm axis (blue): right, they coincide.
  const bad = m.use > 1;
  bar(170, [0, 0, 0], COLORS.axis);
  bar(170, [0, m.centre * SHOWN.centre, m.shift * SHOWN.shift], bad ? COLORS.bad : COLORS.plane, 1.6);
  label(lt(L('ос на червяка', 'worm axis')), COLORS.axis, [-100, 0, -8]);
  if (m.shift !== 0 || m.centre !== 0)
    label(`Δz = ${nb(m.shift, 2)} mm, Δa = ${nb(m.centre, 2)} mm`, bad ? COLORS.bad : COLORS.warn, [60, R1 + 30, m.shift * SHOWN.shift]);
  return {
    object: group,
    update() {},
    dispose() {
      group.removeFromParent();
      for (const x of disposables) x?.dispose();
    },
  };
}

export function createMounting(d: WormDrive): MountingDef {
  const aAllowed = angleAllowed(d.pair.b2);
  const v = (shift: number, centre: number, angle: number, play = 0.03, breather = 1) => ({ shift, centre, angle, play, breather });
  return {
    title: L('Грешки при монтажа на червячната двойка', 'Mistakes in mounting the worm pair'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      `Гърлото на колелото обхваща червяка, затова колелото трябва да стои точно там, където средната му равнина минава през оста на червяка. Изместено по своята ос, контактът бяга към ръба на зъбите; грешното междуосие го мести към върха или дъното, а ъгъл между осите, различен от 90°, го прави диагонална ивица. Монтажникът проверява всичко наведнъж със синя боя по червяка: отпечатъкът по зъбите на колелото трябва да е към страната на излизане, за да остане входът свободен да прибира маслото. Колелото се мести с подложки под капаците на лагерите. Допуските са оценени по DIN 3974 за степен 7.`,
      `The throat of the wheel wraps the worm, so the wheel must sit exactly where its mid-plane holds the worm axis. Shifted along its own axis, the contact runs off to the edge of the teeth; a wrong centre distance moves it towards the tip or the root, and a shaft angle off 90° turns it into a diagonal band. The fitter checks it all at once with marking blue on the worm: the print on the wheel teeth should lie towards the leaving side, so that the entering side stays free to draw the oil in. The wheel is moved with shims under the bearing covers. The tolerances are estimated after DIN 3974 for quality 7.`,
    ),
    params: [
      { id: 'shift', label: L('Изместване на колелото по оста му Δz', 'Shift of the wheel along its axis Δz'), kind: 'range', min: -0.3, max: 0.3, step: 0.01, default: 0, format: (x) => `${nb(x, 2)} mm` },
      { id: 'centre', label: L('Грешка на междуосието Δa', 'Error of the centre distance Δa'), kind: 'range', min: -0.2, max: 0.2, step: 0.01, default: 0, format: (x) => `${nb(x, 2)} mm` },
      { id: 'angle', label: L('Ъгъл между осите ≠ 90°: ΔΣ', 'Shaft angle off 90°: ΔΣ'), kind: 'range', min: 0, max: 0.2, step: 0.005, default: 0, format: (x) => `${nb(x, 3)}°` },
      {
        id: 'play',
        label: L('Осова хлабина на червяка', 'End play of the worm'),
        kind: 'choice',
        options: PLAYS,
        default: 0.03,
        format: (x) => `${nb(x, 2)} mm`,
        hint: L('−0,05 – стегнати лагери; 0,03 – правилно; 0,25 – хлабави', '−0.05 – bearings too tight; 0.03 – right; 0.25 – loose'),
      },
      { id: 'breather', label: L('Отдушникът', 'The breather'), kind: 'choice', options: BREATHERS.map((b) => b.id), default: 1, format: (x) => lt(BREATHERS.find((b) => b.id === x)!.name) },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: v(0, 0, 0) },
      { label: L('Колелото изместено 0,15 mm', 'The wheel shifted 0.15 mm'), values: v(0.15, 0, 0) },
      { label: L('Към страната на влизане', 'Towards the entering side'), values: v(0.06, 0, 0) },
      { label: L('Междуосие +0,1 mm', 'Centre distance +0.1 mm'), values: v(0, 0.1, 0) },
      { label: L('Осите под 89,9°', 'Shafts at 89.9°'), values: v(0, 0, 0.1) },
      { label: L('Стегнати лагери', 'Bearings too tight'), values: v(0, 0, 0, -0.05) },
      { label: L('Хлабав червяк', 'A loose worm'), values: v(0, 0, 0, 0.25) },
      { label: L('Тапата остана', 'The plug left in'), values: v(0, 0, 0, 0.03, 2) },
    ],
    camera: { target: [0, 20, 0], dir: [0.3, 1, 0.55], radius: 170 },
    focusParts: ['worm', 'rim', 'hub', 'wheelShaft'],
    patternTitle: L('Отпечатъкът на контакта', 'The contact print'),
    patternNote: L(
      'Зъбът на колелото, гледан към фланка: напряко е ширината b₂ от страната, където нарезката влиза, до страната, където излиза; нагоре – от дъното до върха. Синьото е отпечатъкът на боята при правилен монтаж – към излизането; червено – когато бяга към ръб или грешките заедно надхвърлят допустимото. Картината е качествена, не е анализ на контакта.',
      'The wheel tooth seen onto its flank: across is the face width b₂ from the side where the thread comes in to the side where it leaves; up is from the root to the tip. Blue is the print of the marking blue when the mounting is right – towards the leaving side; red when it runs to an edge or the errors together exceed the allowed. The picture is qualitative, not a contact analysis.',
    ),
    patternLegend: [
      { color: '#3f8cff', label: L('Отпечатък в допуска', 'Print within the limit') },
      { color: COLORS.bad, label: L('Грешен отпечатък', 'Wrong print') },
      { color: COLORS.flank, label: L('Фланкът на зъба', 'The tooth flank') },
      { color: COLORS.axis, label: L('Оста на червяка', 'The worm axis') },
      { color: COLORS.plane, label: L('Средната равнина на колелото', 'The wheel mid-plane') },
    ],
    evaluate(x) {
      const play = PLAYS.includes(x.play) ? x.play : 0.03;
      const m = mountedOf(d, x.shift ?? 0, x.centre ?? 0, x.angle ?? 0, play, x.breather ?? 1);
      const warnings: LabWarning[] = [];
      if (m.use > 0) {
        const level = m.use > 1 ? 'error' : m.use > 0.6 ? 'warn' : 'info';
        const side = m.zc < 0 ? L('към страната на влизане – маслото не може да влезе между зъбите, филмът се къса', 'towards the entering side – the oil cannot get in between the teeth, the film breaks') : L('към страната на излизане', 'towards the leaving side');
        warnings.push({
          level,
          text: L(
            `Грешките на монтажа заедно са ${nb(100 * m.use, 0)} % от допустимото. Отпечатъкът е ${side.bg}${m.use > 1 ? '; контактът е на ръба на зъба, местното натоварване се умножава и бронзът се изкъртва още в разработването' : ''}. Колелото се мести с подложки под капаците на лагерите – колкото се отнеме от едната страна, толкова се добавя от другата.`,
            `The mounting errors together are ${ne(100 * m.use, 0)} % of the allowed. The print is ${side.en}${m.use > 1 ? '; the contact is at the edge of the tooth, the local load multiplies and the bronze spalls already in running in' : ''}. The wheel is moved with shims under the bearing covers – what is taken from one side goes to the other.`,
          ),
        });
      }
      if (play < 0)
        warnings.push({
          level: 'error',
          text: L(
            'Коничните лагери на червяка са стегнати с предварителен натяг 0,05 mm: при работа вътрешните пръстени се затоплят повече от външните и растат, натягът расте, лагерите прегряват и се заклинват. Червякът се монтира с малка хлабина (0,02–0,05 mm), измерена с индикатор.',
            'The tapered bearings of the worm are set with a preload of 0.05 mm: running, the inner rings get warmer than the cups and grow, the preload rises, the bearings overheat and seize. The worm is mounted with a small play (0.02–0.05 mm), measured with a dial indicator.',
          ),
        });
      if (play > 0.1)
        warnings.push({
          level: 'warn',
          text: L(
            `Червякът има ${nb(play, 2)} mm осова хлабина: при всяка смяна на посоката той се премества с нея и удря лагера, а изходящият вал се завърта на ${nb(m.backlashDeg, 2)}° без да е задвижен. Ролките се товарят неравно и лагерът се разбива.`,
            `The worm has ${ne(play, 2)} mm of end play: at every change of direction it moves through it and knocks the bearing, and the output shaft turns by ${ne(m.backlashDeg, 2)}° without being driven. The rollers are loaded unevenly and the bearing is beaten out.`,
          ),
        });
      if (m.breather === 2)
        warnings.push({
          level: 'error',
          text: L(
            `Транспортната тапа остана на мястото на отдушника. Въздухът в корпуса се затопля до ${nb(d.oil, 0)} °C и натиска с ${nb(m.pressureKPa, 0)} kPa над атмосферното – маслото излиза покрай уплътненията на валовете.`,
            `The transport plug is still where the breather goes. The air in the housing warms to ${ne(d.oil, 0)} °C and presses ${ne(m.pressureKPa, 0)} kPa above the atmosphere – the oil gets out past the shaft seals.`,
          ),
        });
      if (m.breather === 3)
        warnings.push({
          level: 'error',
          text: L(
            'Отдушникът е под нивото на маслото (редукторът е монтиран в друго положение, а отдушникът не е преместен): маслото излиза през него. Отдушникът винаги отива най-отгоре за положението, в което стои редукторът.',
            'The breather is below the oil level (the gearbox was mounted in another position and the breather was not moved): the oil comes out through it. The breather always goes at the top for the position the gearbox stands in.',
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            'Монтажът е правилен: средната равнина на колелото минава през оста на червяка, отпечатъкът на боята е към страната на излизане, червякът има малка осова хлабина, отдушникът е отгоре.',
            'The mounting is right: the wheel mid-plane holds the worm axis, the print of the blue lies towards the leaving side, the worm has a small end play and the breather is on top.',
          ),
        });
      const values = [
        { label: L('Изместване Δz / допустимо', 'Shift Δz / allowed'), value: `${nb(m.shift, 2)} / ±${nb(ALLOWED.shift, 2)} mm` },
        { label: L('Междуосие Δa / допустимо', 'Centre distance Δa / allowed'), value: `${nb(m.centre, 2)} / ±${nb(ALLOWED.centre, 2)} mm` },
        { label: L('Ъгъл ΔΣ / допустим', 'Angle ΔΣ / allowed'), value: `${nb(m.angleDeg, 3)} / ${nb(aAllowed, 3)}°` },
        { label: L('Използвано от допустимото', 'Share of the allowed'), value: `${nb(100 * m.use, 0)} %` },
        { label: L('Отпечатък: среда по ширината / дължина', 'Print: centre across the face / length'), value: `${nb(100 * m.zc, 0)} % / ${nb(100 * m.width, 0)} % · b₂` },
        { label: L('Мъртъв ход на изхода от хлабината', 'Dead travel at the output from the play'), value: `${nb(m.backlashDeg, 3)}°` },
      ];
      const ang = m.angleDeg * SHOWN.angle * deg;
      const pose: BodyPose = { origin: [0, A + m.centre * SHOWN.centre, m.shift * SHOWN.shift], axis: [Math.sin(ang), 0, Math.cos(ang)], phase: 0 };
      return { values, warnings, poses: { wheel: pose }, plot: plotOf(m), createOverlay: () => overlayOf(m) };
    },
  };
}
