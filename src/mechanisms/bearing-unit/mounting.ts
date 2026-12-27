/**
 * Mounting errors of the bearing arrangement: the bore of bearing B out of line with that of A (the shaft runs
 * tilted, and a cylindrical roller bearing takes far less tilt than a ball bearing), the inner rings on a loose fit
 * (they creep round the seat under the rotating load) or pressed on through the balls (the press force goes through
 * the rolling elements and dents the raceways), and an axial location that does not close (a gap under cover A, a
 * forgotten retaining ring). The 3D view exaggerates the tilt and the play.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { pressFitForce, shrinkFitPressure } from '../../core/engineering';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { BEARING_A, CIRCLIP, HOUSING, SPAN, Z, type UnitJoint } from './params';
import { bearingRows } from './closeup';
import { P0_STATIC, raceContact } from './stress';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);

export const COLORS = { ok: '#2fbf71', bad: '#ff4d4d', warn: '#ffb020', shaft: '#d7dde4', ring: '#8fa3b8', ball: '#c9d3de', cover: '#6f8fae', axis: '#9aa6b2', axial: '#ffb020' };
/** How much larger the 3D view shows the tilt and the axial play. */
export const SHOWN = { tilt: 60, play: 8 };

/**
 * The fit of the inner rings on the ø40 seats (bore of the ring 0/−12 µm, normal tolerance class): k5 +2/+13 µm on
 * the shaft gives 2…25 µm of interference; g6 −9/−25 µm gives up to 25 µm of clearance.
 */
export const FITS = [
  { id: 1, name: L('k5, натиснат през вътрешния пръстен', 'k5, pressed on through the inner ring'), min: 0.002, max: 0.025 },
  { id: 2, name: L('g6 – хлабава', 'g6 – loose'), min: -0.025, max: 0.003 },
  { id: 3, name: L('k5, натиснат през външния пръстен', 'k5, pressed on through the outer ring'), min: 0.002, max: 0.025 },
];
/** The axial location of bearing A: closed, a gap under the spigot of cover A, the retaining ring left out. */
export const LOCATIONS = [
  { id: 1, gap: 0, name: L('Затворена', 'Closed') },
  { id: 2, gap: 0.5, name: L('Луфт под капак A', 'Gap under cover A') },
  { id: 3, gap: 0, name: L('Без осигурителен пръстен', 'No retaining ring') },
];
/** Outside diameter of the inner ring of the 6208 at its groove (what holds the fit), mm. */
export const INNER_RING_D = BEARING_A.balls.pitchDiameter - BEARING_A.balls.diameter;
/** Contact angle of the balls of a 6208 with a normal radial clearance when pushed axially, degrees. */
export const PUSH_ANGLE = 10;
/** A hammer blow on a ring is several times the steady press force. */
export const BLOW = 4;

export function mountedOf(j: UnitJoint, e: number, fit: number, location: number) {
  const f = FITS.find((x) => x.id === fit) ?? FITS[0];
  const loc = LOCATIONS.find((x) => x.id === location) ?? LOCATIONS[0];
  /** The tilt of the shaft between the bearings (rad) and the slope bearing B sees with the bending. */
  const tilt = e / SPAN;
  const slopeB = j.slopeB + tilt;
  const slopeA = j.slopeA + tilt;
  // The fit: the mean interference, its pressure and the force to press the ring on.
  const mean = (f.min + f.max) / 2;
  const p = shrinkFitPressure(mean, BEARING_A.d, INNER_RING_D);
  const pMax = shrinkFitPressure(f.max, BEARING_A.d, INNER_RING_D);
  const press = pressFitForce(p, BEARING_A.d, BEARING_A.B);
  const pressMin = pressFitForce(shrinkFitPressure(f.min, BEARING_A.d, INNER_RING_D), BEARING_A.d, BEARING_A.B);
  const pressMax = pressFitForce(pMax, BEARING_A.d, BEARING_A.B);
  // Pressed through the outer ring, the force goes through the balls at a small contact angle.
  const rowA = bearingRows(j)[0];
  const qPush = pressMax / (rowA.count * Math.sin((PUSH_ANGLE * Math.PI) / 180));
  const pPush = raceContact(rowA, qPush).inner;
  const pBlow = raceContact(rowA, qPush * BLOW).inner;
  return { e, tilt, slopeA, slopeB, fit: f, loc, mean, p, press, pressMin, pressMax, qPush, pPush, pBlow, gap: loc.gap, ringMissing: loc.id === 3 };
}

type Mounted = ReturnType<typeof mountedOf>;

function plotOf(j: UnitJoint, m: Mounted): StressPlot {
  return {
    label: L('Отворите на корпуса и опората A', 'The housing bores and support A'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Upper half: the shaft through the two bores, the drop of bore B exaggerated.
      const x0 = 34;
      const x1 = w - 40;
      const X = (z: number): number => x0 + ((z + 20) / (SPAN + 60)) * (x1 - x0);
      const yAxis = h * 0.27;
      const drop = Math.min(24, m.e * 240); // px
      const yAt = (z: number): number => yAxis + (drop * z) / SPAN;
      ctx.strokeStyle = COLORS.axis;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x0, yAxis);
      ctx.lineTo(x1, yAxis);
      ctx.stroke();
      ctx.setLineDash([]);
      const bore = (z: number, dy: number, bad: boolean): void => {
        ctx.strokeStyle = bad ? COLORS.bad : COLORS.cover;
        ctx.lineWidth = 2;
        ctx.strokeRect(X(z) - 9, yAxis + dy - 22, 18, 44);
        ctx.lineWidth = 1;
      };
      bore(0, 0, false);
      bore(SPAN, drop, m.e > 0);
      ctx.strokeStyle = COLORS.shaft;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(X(-20), yAt(-20));
      ctx.lineTo(X(SPAN + 40), yAt(SPAN + 40));
      ctx.stroke();
      ctx.lineWidth = 1;
      const bad = m.slopeB > j.slopeAllowB;
      ctx.fillStyle = bad ? COLORS.bad : COLORS.axis;
      ctx.textAlign = 'left';
      ctx.fillText(
        lt(
          L(
            `отвор B с ${nb(m.e, 2)} mm по-ниско → наклон в B ${nb(m.slopeB * 1000, 2)} mrad (допустимо ${nb(j.slopeAllowB * 1000, 0)})`,
            `bore B ${ne(m.e, 2)} mm lower → slope in B ${ne(m.slopeB * 1000, 2)} mrad (${ne(j.slopeAllowB * 1000, 0)} allowed)`,
          ),
        ),
        x0,
        14,
      );
      // Lower half: support A in section, the axial force path from the collar to cover A.
      const yc = h * 0.72;
      const u = Math.min(9, (w - 120) / 46);
      const cx = w / 2;
      const block = (x: number, len: number, y0: number, y1: number, color: string, dashed = false): void => {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        if (dashed) ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.rect(x, y0, len, y1 - y0);
        if (dashed) ctx.stroke();
        else ctx.fill();
        ctx.setLineDash([]);
      };
      // Cover A (left), outer ring, balls, inner ring on the shaft, the collar (right) and the ring in its groove.
      const gapPx = m.gap > 0 ? Math.min(22, m.gap * 30) : 0;
      const ringX = cx - 9 * u;
      block(ringX - 6 * u - gapPx, 6 * u, yc - 46, yc - 18, COLORS.cover);
      ctx.fillStyle = COLORS.axis;
      ctx.textAlign = 'center';
      ctx.fillText(lt(L('капак A', 'cover A')), ringX - 3 * u - gapPx, yc - 52);
      if (gapPx > 0) {
        block(ringX - gapPx, gapPx, yc - 46, yc - 30, COLORS.bad);
        ctx.fillStyle = COLORS.bad;
        ctx.fillText(`${nb(m.gap, 1)} mm`, ringX - gapPx / 2, yc - 52);
      }
      block(ringX, 18 * u, yc - 46, yc - 34, COLORS.ring);
      ctx.fillStyle = COLORS.ball;
      ctx.beginPath();
      ctx.arc(ringX + 9 * u, yc - 28, 5.5, 0, Math.PI * 2);
      ctx.fill();
      const fitBad = m.fit.id === 2;
      block(ringX, 18 * u, yc - 22, yc - 10, fitBad ? COLORS.bad : COLORS.ring);
      block(ringX + 18 * u, 8 * u, yc - 18, yc - 4, COLORS.shaft);
      ctx.fillStyle = COLORS.axis;
      ctx.fillText(lt(L('рамо', 'collar')), ringX + 22 * u, yc + 8);
      block(ringX - 4 * u, 2 * u, yc - 18, yc - 6, m.ringMissing ? COLORS.bad : COLORS.shaft, m.ringMissing);
      ctx.fillStyle = m.ringMissing ? COLORS.bad : COLORS.axis;
      ctx.fillText(lt(L('пръстен', 'ring')), ringX - 3 * u, yc + 8);
      block(x0, w - 2 * x0, yc - 6, yc + 0, 'rgba(215,221,228,0.35)');
      // The axial force: from the pinion along the shaft, the collar, the balls, the outer ring and cover A.
      ctx.strokeStyle = COLORS.axial;
      ctx.fillStyle = COLORS.axial;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w - x0, yc + 22);
      ctx.lineTo(ringX - 6 * u - gapPx, yc + 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ringX - 6 * u - gapPx - 8, yc + 22);
      ctx.lineTo(ringX - 6 * u - gapPx, yc + 17);
      ctx.lineTo(ringX - 6 * u - gapPx, yc + 27);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.textAlign = 'right';
      ctx.fillText(lt(L(`F_a = ${nb(j.Fa, 0)} N към капак A`, `F_a = ${ne(j.Fa, 0)} N to cover A`)), w - x0, yc + 38);
      // How the ring went on: the press arrow on the inner or on the outer ring.
      const through = m.fit.id === 3;
      ctx.fillStyle = through ? COLORS.bad : COLORS.ok;
      ctx.textAlign = 'left';
      ctx.fillText(
        lt(
          fitBad
            ? L(`g6: до ${nb(-m.fit.min * 1000, 0)} µm хлабина – пръстенът пълзи`, `g6: up to ${ne(-m.fit.min * 1000, 0)} µm clearance – the ring creeps`)
            : through
              ? L(`натиск ${nb(m.pressMax / 1000, 1)} kN през сачмите: p0 ≈ ${nb(m.pPush, 0)} MPa`, `press ${ne(m.pressMax / 1000, 1)} kN through the balls: p0 ≈ ${ne(m.pPush, 0)} MPa`)
              : L(`k5: ${nb(m.fit.min * 1000, 0)}…${nb(m.fit.max * 1000, 0)} µm стягане, натиск ${nb(m.press / 1000, 1)} kN`, `k5: ${ne(m.fit.min * 1000, 0)}…${ne(m.fit.max * 1000, 0)} µm interference, press ${ne(m.press / 1000, 1)} kN`),
        ),
        x0,
        h - 6,
      );
    },
  };
}

function overlayOf(m: Mounted): MountingOverlay {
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
  const half = BEARING_A.B / 2;
  // Where bore B should hold the shaft, and how far it is off (true size).
  if (m.e > 0) {
    ring(SPAN, BEARING_A.D / 2 + 1, BEARING_A.D / 2 + 3, COLORS.bad);
    label(`−${nb(m.e, 2)} mm`, COLORS.bad, [SPAN, HOUSING.R + 14, 0]);
  }
  if (m.fit.id !== 1) {
    // The inner ring of A: loose on its seat, or dented through the balls.
    ring(half + 0.2, BEARING_A.d / 2, INNER_RING_D / 2, COLORS.bad);
    ring(-half - 0.2, BEARING_A.d / 2, INNER_RING_D / 2, COLORS.bad);
  }
  if (m.ringMissing) ring((Z.groove0 + Z.groove1) / 2, CIRCLIP.d / 2, CIRCLIP.D / 2, COLORS.bad);
  if (m.gap > 0) {
    ring(-half - 0.3, INNER_RING_D / 2 + 6, BEARING_A.D / 2, COLORS.bad);
    label(`${nb(m.gap, 1)} mm`, COLORS.bad, [-half - 10, HOUSING.R + 14, 0]);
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

export function createMounting(j: UnitJoint): MountingDef {
  return {
    title: L('Грешки при монтажа на лагерите', 'Mistakes in fitting the bearings'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      'Лагерите работят дълго само ако отворите им са на една ос, вътрешните пръстени седят стегнато на вала, лагерът е натиснат през пръстена, който се сглобява, и опора A е затворена по оста. Ролковият лагер понася много по-малък наклон от сачмения. В 3D наклонът и луфтът са преувеличени.',
      'Bearings last only if their bores are on one axis, the inner rings sit tight on the shaft, each bearing is pressed on through the ring being fitted, and support A is closed along the axis. A roller bearing takes far less tilt than a ball bearing. The tilt and the play are exaggerated in 3D.',
    ),
    params: [
      {
        id: 'e',
        label: L('Отвор B по-ниско с', 'Bore B lower by'),
        kind: 'range',
        min: 0,
        max: 0.15,
        step: 0.01,
        default: 0,
        format: (v) => `${nb(v, 2)} mm`,
        hint: L(`В 3D наклонът е преувеличен ${SHOWN.tilt} пъти`, `The tilt is shown ${SHOWN.tilt} times larger in 3D`),
      },
      {
        id: 'fit',
        label: L('Вътрешните пръстени', 'The inner rings'),
        kind: 'choice',
        options: FITS.map((f) => f.id),
        default: 1,
        format: (v) => lt(FITS.find((f) => f.id === v)?.name ?? FITS[0].name),
      },
      {
        id: 'location',
        label: L('Опора A по оста', 'Support A along the axis'),
        kind: 'choice',
        options: LOCATIONS.map((x) => x.id),
        default: 1,
        format: (v) => lt(LOCATIONS.find((x) => x.id === v)?.name ?? LOCATIONS[0].name),
      },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: { e: 0, fit: 1, location: 1 } },
      { label: L('Отвор B с 0,05 mm по-ниско', 'Bore B 0.05 mm lower'), values: { e: 0.05, fit: 1, location: 1 } },
      { label: L('Отвор B с 0,1 mm по-ниско', 'Bore B 0.1 mm lower'), values: { e: 0.1, fit: 1, location: 1 } },
      { label: L('Хлабава сглобка g6', 'Loose fit g6'), values: { e: 0, fit: 2, location: 1 } },
      { label: L('Натиснат през сачмите', 'Pressed through the balls'), values: { e: 0, fit: 3, location: 1 } },
      { label: L('Луфт под капак A', 'Gap under cover A'), values: { e: 0, fit: 1, location: 2 } },
      { label: L('Забравен пръстен', 'Forgotten ring'), values: { e: 0, fit: 1, location: 3 } },
    ],
    camera: { target: [SPAN / 2 - 5, 5, 0], dir: [0.15, 0.35, 1], radius: 92 },
    focusParts: ['shaft', 'bearingA', 'bearingB', 'innerB', 'circlip', 'coverA', 'sleeve', 'pinion', 'pinionKey', 'couplingKey'],
    patternTitle: L('Отворите и опора A', 'The bores and support A'),
    patternNote: L(
      'Горе: валът през двата отвора – спадането на B е начертано много пъти по-голямо, а наклонът е истинският. Долу: опора A в разрез – пътят на осовата сила от рамото през сачмите до капак A; червено – празнина, хлабава или липсваща част.',
      'Top: the shaft through the two bores – the drop of B is drawn many times larger, the slope is the true one. Bottom: support A in section – the path of the axial force from the collar through the balls to cover A; red – a gap, a loose or a missing part.',
    ),
    patternLegend: [
      { color: COLORS.ok, label: L('Правилно', 'Right') },
      { color: COLORS.bad, label: L('Грешка', 'Error') },
      { color: COLORS.axial, label: L('Осова сила', 'Axial force') },
      { color: COLORS.cover, label: L('Корпус и капак', 'Housing and cover') },
    ],
    evaluate(v) {
      const m = mountedOf(j, v.e, v.fit, v.location);
      const warnings: LabWarning[] = [];
      const roller = j.cfg.bearingB === 'roller';
      if (m.e > 0) {
        const bad = m.slopeB > j.slopeAllowB;
        warnings.push({
          level: bad ? 'error' : 'warn',
          text: roller
            ? L(
                `Отвор B е с ${nb(m.e, 2)} mm по-ниско: валът минава наклонен с ${nb(m.tilt * 1000, 2)} mrad, а с огъването в B – ${nb(m.slopeB * 1000, 2)} mrad. Ролковият лагер понася около ${nb(j.slopeAllowB * 1000, 0)} mrad: над това ролките носят с единия си край и пътят се лющи там. Двата отвора се обработват с едно установяване, а капаците се центрират по тях.`,
                `Bore B is ${ne(m.e, 2)} mm lower: the shaft runs tilted by ${ne(m.tilt * 1000, 2)} mrad, and with the bending ${ne(m.slopeB * 1000, 2)} mrad in B. A roller bearing takes about ${ne(j.slopeAllowB * 1000, 0)} mrad: beyond that the rollers bear on one end and the raceway flakes there. Both bores are machined in one setting and the covers are centred in them.`,
              )
            : L(
                `Отвор B е с ${nb(m.e, 2)} mm по-ниско: наклонът в B е ${nb(m.slopeB * 1000, 2)} mrad. Сачменият лагер понася около ${nb(j.slopeAllowB * 1000, 0)} mrad – той прощава много повече от ролковия, но наклонът товари сачмите и сепаратора.`,
                `Bore B is ${ne(m.e, 2)} mm lower: the slope in B is ${ne(m.slopeB * 1000, 2)} mrad. A ball bearing takes about ${ne(j.slopeAllowB * 1000, 0)} mrad – it forgives far more than a roller bearing, but the tilt loads the balls and the cage.`,
              ),
        });
      }
      if (m.fit.id === 2) {
        warnings.push({
          level: 'error',
          text: L(
            `Вътрешните пръстени са на g6: между тях и вала остават до ${nb(-m.fit.min * 1000, 0)} µm хлабина. Валът се върти, а товарът стои – за вътрешния пръстен това е обиколен товар и той пълзи по шийката: търкаля се бавно по нея, износва я и я заварява на петна. Въртящият се пръстен иска стягане (k5); неподвижният може да е хлабав.`,
            `The inner rings sit on g6: up to ${ne(-m.fit.min * 1000, 0)} µm of clearance remains between them and the shaft. The shaft turns and the load stands still – for the inner ring this is a rotating load and it creeps round the seat: it rolls slowly on it, wears it and welds to it in spots. The turning ring needs interference (k5); the stationary one may be loose.`,
          ),
        });
      }
      if (m.fit.id === 3) {
        warnings.push({
          level: 'error',
          text: L(
            `Лагер A е натиснат на вала през външния пръстен: силата до ${nb(m.pressMax / 1000, 1)} kN минава през ${BEARING_A.balls.count}-те сачми под малък ъгъл (около ${PUSH_ANGLE}°) – по ${nb(m.qPush / 1000, 1)} kN на сачма, p0 ≈ ${nb(m.pPush, 0)} MPa. Удар с чук е многократно повече (×${BLOW}: ${nb(m.pBlow, 0)} MPa, над ${P0_STATIC.ball} MPa при C0) – сачмите оставят вдлъбнатини в пътищата и лагерът шуми от първия оборот. Пръстенът се натиска през самия него – с втулка върху вътрешния пръстен или загрят до 80…100 °C.`,
            `Bearing A was pressed on through its outer ring: the force of up to ${ne(m.pressMax / 1000, 1)} kN goes through the ${BEARING_A.balls.count} balls at a small angle (about ${PUSH_ANGLE}°) – ${ne(m.qPush / 1000, 1)} kN per ball, p0 ≈ ${ne(m.pPush, 0)} MPa. A hammer blow is many times more (×${BLOW}: ${ne(m.pBlow, 0)} MPa, over the ${P0_STATIC.ball} MPa of C0) – the balls dent the raceways and the bearing is noisy from the first turn. A ring is pressed through itself – with a sleeve on the inner ring, or heated to 80…100 °C.`,
          ),
        });
      }
      if (m.gap > 0) {
        warnings.push({
          level: 'warn',
          text: L(
            `Под издатината на капак A остават ${nb(m.gap, 1)} mm: външният пръстен на A не е притиснат. Осовата сила F_a = ${nb(j.Fa, 0)} N избутва вала с ${nb(m.gap, 1)} mm, а при реверс го връща – косозъбото колело се мести по ширина спрямо насрещното и опората чука. Издатината се измерва и под фланеца се слага подложка, която оставя 0…0,05 mm.`,
            `${ne(m.gap, 1)} mm remain under the spigot of cover A: the outer ring of A is not clamped. The axial force F_a = ${ne(j.Fa, 0)} N pushes the shaft by ${ne(m.gap, 1)} mm and a reversal brings it back – the helical pinion walks across its mate and the support knocks. The spigot is measured and a shim under the flange leaves 0…0.05 mm.`,
          ),
        });
      }
      if (m.ringMissing) {
        warnings.push({
          level: 'error',
          text: L(
            `Осигурителният пръстен е забравен. Докато валът се върти напред, F_a натиска рамото към лагер A и не се усеща. При обратно въртене F_a обръща посоката и тегли вала навън, а лагер B не държи по оста. Държи го само триенето в сглобката на вътрешния пръстен: от ${nb(m.pressMin / 1000, 1)} до ${nb(m.pressMax / 1000, 1)} kN според това къде в допуска са попаднали вал и пръстен, срещу F_a = ${nb(j.Fa, 0)} N. При слабо стягане валът се изплъзва през пръстена и колелото излиза от зацепване.`,
            `The retaining ring is forgotten. While the shaft runs forwards, F_a presses the collar towards bearing A and nothing shows. Running backwards, F_a turns round and pulls the shaft outwards, and bearing B does not hold axially. Only the friction in the fit of the inner ring holds it: ${ne(m.pressMin / 1000, 1)} to ${ne(m.pressMax / 1000, 1)} kN depending on where in the tolerance the shaft and the ring fell, against F_a = ${ne(j.Fa, 0)} N. With a light interference the shaft slips through the ring and the pinion leaves the mesh.`,
          ),
        });
      }
      if (!warnings.length) {
        warnings.push({
          level: 'ok',
          text: L(
            `Монтажът е правилен: отворите са на една ос (в B остава само наклонът от огъването, ${nb(j.slopeB * 1000, 2)} mrad), вътрешните пръстени са на k5 и натиснати през самите тях (около ${nb(m.press / 1000, 1)} kN), а опора A е затворена – осовата сила минава от рамото през сачмите до капак A.`,
            `The mounting is right: the bores are on one axis (only the slope of the bending remains in B, ${ne(j.slopeB * 1000, 2)} mrad), the inner rings are on k5 and pressed on through themselves (about ${ne(m.press / 1000, 1)} kN), and support A is closed – the axial force goes from the collar through the balls to cover A.`,
          ),
        });
      }
      const values = [
        { label: L('Наклон на вала от отворите', 'Tilt of the shaft from the bores'), value: `${nb(m.tilt * 1000, 2)} mrad` },
        { label: L('Наклон в лагерите A / B (с огъването)', 'Slope in the bearings A / B (with the bending)'), value: `${nb(m.slopeA * 1000, 2)} / ${nb(m.slopeB * 1000, 2)} mrad` },
        { label: L('Допустим наклон в B', 'Slope B allows'), value: `${nb(j.slopeAllowB * 1000, 0)} mrad` },
        { label: L('Стягане на вътрешния пръстен (− хлабина)', 'Interference of the inner ring (− clearance)'), value: `${nb(m.fit.min * 1000, 0)}…${nb(m.fit.max * 1000, 0)} µm` },
        { label: L('Налягане / сила на натискане (средно)', 'Fit pressure / press force (mean)'), value: `${nb(m.p, 1)} MPa / ${nb(m.press / 1000, 1)} kN` },
        { label: L('Осов луфт на вала', 'Axial play of the shaft'), value: `${nb(m.gap, 1)} mm` },
      ];
      // The shaft and the pinion tilt about bearing A (exaggerated) and slide by the gap towards cover A.
      const t = m.tilt * SHOWN.tilt;
      const axis: [number, number, number] = [Math.cos(t), -Math.sin(t), 0];
      const shift = -m.gap * SHOWN.play;
      const pose: BodyPose = { origin: [axis[0] * shift, axis[1] * shift, 0], axis, phase: 0 };
      const poses: Record<string, BodyPose> = { shaft: pose, pinion: pose };
      return { values, warnings, poses, plot: plotOf(j, m), createOverlay: () => overlayOf(m) };
    },
  };
}
