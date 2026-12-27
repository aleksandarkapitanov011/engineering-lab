/**
 * Mounting mistakes of the roller chain drive: the large sprocket out of the plane of the small one (an axial offset
 * and an angle of the drum shaft – the chain then runs onto the teeth sideways), the sag set wrong (pulled tight, or
 * left hanging), the spring clip of the connecting link put on with its open end leading, and a new chain put on
 * sprockets whose teeth have worn hooked. The 3D view moves the drum shaft with its sprocket (exaggerated) about the
 * sprocket, a straight edge lies across the face of the small sprocket, and a line along the slack side shows the
 * sag that was set.
 *
 * The alignment limits follow the chain makers: the sprockets in line within 1 mm for a centre distance up to 1 m,
 * the shafts parallel within 1/300; the offset and the angle add up.
 */
import * as THREE from 'three';
import type { BodyPose, LabWarning, LText, MountingDef, MountingOverlay, StressPlot } from '../../core/types';
import { lt } from '../../i18n';
import { labelSprite } from '../../three/forceArrows';
import { chainState } from './loads';
import { CHAIN_Z, DRUM, LOOP, R1, R2, TOOTH_W, Z2, type Drive } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const ne = (v: number, d = 0): string => v.toFixed(d);
const deg = Math.PI / 180;

export const COLORS = { ok: '#2fbf71', bad: '#ff4d4d', warn: '#ffb020', edge: '#ffd04a', sprocket: '#9fb0c2', chain: '#3a3f45', axis: '#9aa6b2', sag: '#3fb6ff' };
/** How much larger the 3D view shows the offset and the angle; the plot shows them larger still. */
export const SHOWN = { offset: 5, angular: 5 };
const PLOT = { offset: 8, angular: 30 };
/** The sprockets in line within 1 mm, the shafts parallel within 1/300 (°). */
export const OFFSET_ALLOWED = 1;
export const ANGLE_ALLOWED = Math.atan(1 / 300) / deg;
/** The sags offered: pulled tight, the usual 2 %, hanging (% of the span). */
export const SAGS = [0.2, 2, 6];

/** How the connecting link is closed, and the sprockets the new chain goes on. */
export const CLIPS = [
  { id: 1, name: L('Затвореният край напред', 'Closed end leading') },
  { id: 2, name: L('Отвореният край напред', 'Open end leading') },
];
export const SPROCKETS = [
  { id: 1, name: L('Нови колела', 'New sprockets') },
  { id: 2, name: L('Старите, износени колела', 'The old, worn sprockets') },
];

/** The drive as mounted: the offset (mm), the angle (°), the sag (%), the clip and the sprockets. */
export function mountedOf(d: Drive, offset: number, angularDeg: number, sagPct: number, clip: number, sprockets: number) {
  const use = offset / OFFSET_ALLOWED + angularDeg / ANGLE_ALLOWED;
  // Where the chain meets the large sprocket, how far it is out of its plane.
  const sideways = offset + Math.tan(angularDeg * deg) * R2;
  const s = chainState(d, d.cfg.power, sagPct / 100);
  const usual = chainState(d, d.cfg.power);
  return { offset, angularDeg, use, sideways, sagPct, s, usual, clipWrong: clip === 2, worn: sprockets === 2, sagMm: (sagPct / 100) * LOOP.span };
}

type Mounted = ReturnType<typeof mountedOf>;

/** Top view along the line of centres: the two sprockets, the straight edge on the small one, the share used. */
function plotOf(m: Mounted, d: Drive): StressPlot {
  return {
    label: L('Подравняването на колелата отгоре', 'The alignment of the sprockets from above'),
    draw(ctx, w, h) {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '11px system-ui, sans-serif';
      // Along the line of centres to scale; across it (along the shafts) larger, and the errors larger still.
      const top = h - 64;
      const kx = (w - 40) / (d.a + R1 + R2);
      const ky = (top * 0.3) / TOOTH_W;
      const yAxis = 10 + top / 2;
      const x1 = 20 + R1 * kx;
      const x2 = x1 + d.a * kx;
      const bad = m.use > 1;
      const tanA = Math.tan(m.angularDeg * PLOT.angular * deg);
      const shift = m.offset * PLOT.offset;
      /** A point of the large sprocket (x along the line, z along its shaft, mm) on the canvas. */
      const big = (x: number, z: number): [number, number] => [x2 + x * kx, yAxis - (z + shift + x * tanA) * ky];
      ctx.fillStyle = 'rgba(159,176,194,0.6)';
      ctx.fillRect(x1 - R1 * kx, yAxis - (TOOTH_W / 2) * ky, 2 * R1 * kx, TOOTH_W * ky);
      ctx.fillStyle = bad ? 'rgba(255,77,77,0.45)' : 'rgba(159,176,194,0.6)';
      ctx.beginPath();
      for (const [x, z] of [[-R2, -TOOTH_W / 2], [R2, -TOOTH_W / 2], [R2, TOOTH_W / 2], [-R2, TOOTH_W / 2]] as const) ctx.lineTo(...big(x, z));
      ctx.closePath();
      ctx.fill();
      // The chain, from the middle of one row of teeth to the other.
      ctx.strokeStyle = bad ? COLORS.bad : COLORS.chain;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, yAxis);
      ctx.lineTo(...big(-R2 * 0.6, 0));
      ctx.stroke();
      // The straight edge on the face of the small sprocket, carried on past the large one.
      ctx.strokeStyle = COLORS.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, yAxis - (TOOTH_W / 2) * ky);
      ctx.lineTo(w - 8, yAxis - (TOOTH_W / 2) * ky);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = COLORS.axis;
      ctx.textAlign = 'center';
      ctx.fillText('z₁ = 19', x1, yAxis + (TOOTH_W / 2) * ky + 14);
      ctx.fillText(`z₂ = ${Z2}`, x2, Math.max(...[-R2, R2].map((x) => big(x, -TOOTH_W / 2)[1])) + 14);
      // The share of the allowed misalignment: the offset and the angle add up.
      const xa = 24;
      const xb = w - 24;
      const yb = h - 34;
      const span = xb - xa;
      const scale = Math.max(1.2, m.use * 1.05);
      const Wd = (u: number): number => (u / scale) * span;
      ctx.fillStyle = 'rgba(154,166,178,0.15)';
      ctx.fillRect(xa, yb - 9, span, 18);
      ctx.fillStyle = bad ? COLORS.bad : COLORS.ok;
      ctx.fillRect(xa, yb - 9, Wd(m.offset / OFFSET_ALLOWED), 18);
      ctx.fillStyle = bad ? '#ff8a6a' : '#7fd8a6';
      ctx.fillRect(xa + Wd(m.offset / OFFSET_ALLOWED), yb - 9, Wd(m.angularDeg / ANGLE_ALLOWED), 18);
      ctx.strokeStyle = COLORS.bad;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(xa + Wd(1), yb - 16);
      ctx.lineTo(xa + Wd(1), yb + 16);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.axis;
      ctx.textAlign = 'left';
      ctx.fillText(
        lt(
          L(
            `Δ ${nb(m.offset, 2)} / ${nb(OFFSET_ALLOWED, 0)} mm + α ${nb(m.angularDeg, 2)} / ${nb(ANGLE_ALLOWED, 2)}° = ${nb(100 * m.use, 0)} %`,
            `Δ ${ne(m.offset, 2)} / ${ne(OFFSET_ALLOWED, 0)} mm + α ${ne(m.angularDeg, 2)} / ${ne(ANGLE_ALLOWED, 2)}° = ${ne(100 * m.use, 0)} %`,
          ),
        ),
        xa,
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
  const bar = (from: [number, number], to: [number, number], z: number, width: number, color: string): void => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const g = new THREE.BoxGeometry(len, width, 2).translate(len / 2, 0, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(g, mat);
    mesh.rotation.z = Math.atan2(to[1] - from[1], to[0] - from[0]);
    mesh.position.set(from[0], from[1], z);
    group.add(mesh);
    disposables.push(g, mat);
  };
  // The straight edge laid on the front face of the small sprocket, along the line of centres and past the large one.
  const ux = DRUM.x / d.a;
  const uy = DRUM.y / d.a;
  const zFace = CHAIN_Z + TOOTH_W / 2 + 2;
  bar([-ux * (R1 + 40), -uy * (R1 + 40)], [DRUM.x + ux * (R2 + 40), DRUM.y + uy * (R2 + 40)], zFace + 18, 6, COLORS.edge);
  // The slack side: its chord and, from its middle, the sag that was set.
  const zSag = CHAIN_Z + 30;
  bar(LOOP.low1, LOOP.low2, zSag, 2.5, COLORS.sag);
  const mid: [number, number] = [(LOOP.low1[0] + LOOP.low2[0]) / 2, (LOOP.low1[1] + LOOP.low2[1]) / 2];
  const bad = m.sagPct < 1 || m.sagPct > 4;
  const sagColor = bad ? COLORS.warn : COLORS.ok;
  bar(mid, [mid[0], mid[1] - Math.max(1, m.sagMm)], zSag, 3, sagColor);
  label(`f = ${nb(m.sagMm, 0)} mm (${nb(m.sagPct, 1)} %)`, sagColor, [mid[0], mid[1] - m.sagMm - 34, zSag]);
  const color = m.use > 1 ? COLORS.bad : m.use > 0 ? COLORS.warn : COLORS.ok;
  const at: [number, number, number] = [DRUM.x + 40, DRUM.y + R2 + 50, zFace];
  if (m.offset > 0) label(`Δ = ${nb(m.offset, 2)} mm`, color, at);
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
    title: L('Грешки при монтажа на веригата', 'Mistakes in fitting the chain'),
    button: L('Монтаж', 'Mounting'),
    intro: L(
      `Двете колела трябва да лежат в една равнина: линия, опряна на челото на малкото колело, трябва да допре челото на голямото в две точки. Производителите на вериги допускат до ${nb(OFFSET_ALLOWED, 0)} mm отместване при междуосие до 1 m и валове, успоредни до 1/300 (${nb(ANGLE_ALLOWED, 2)}°) – отместването и ъгълът се събират. Провисването на долния клон се нагласява на около 2 % с винтовете на шините, съединителното звено се затваря с клипса, чийто затворен край върви напред, а нова верига се слага на здрави колела. В 3D отместването и ъгълът на вала на барабана са преувеличени ${SHOWN.offset} пъти.`,
      `The two sprockets must lie in one plane: a straight edge laid on the face of the small sprocket must touch the face of the large one at two points. Chain makers allow up to ${ne(OFFSET_ALLOWED, 0)} mm of offset for a centre distance up to 1 m and shafts parallel within 1/300 (${ne(ANGLE_ALLOWED, 2)}°) – the offset and the angle add up. The sag of the lower side is set to about 2 % with the screws of the rails, the connecting link is closed with a spring clip whose closed end leads, and a new chain goes on sound sprockets. The offset and the angle of the drum shaft are shown ${SHOWN.offset} times larger in 3D.`,
    ),
    params: [
      { id: 'offset', label: L('Отместване на колелата Δ', 'Offset of the sprockets Δ'), kind: 'range', min: 0, max: 4, step: 0.25, default: 0, format: (v) => `${nb(v, 2)} mm` },
      { id: 'angular', label: L('Ъгъл на вала на барабана α', 'Angle of the drum shaft α'), kind: 'range', min: 0, max: 0.6, step: 0.02, default: 0, format: (v) => `${nb(v, 2)}°` },
      {
        id: 'sag',
        label: L('Провисване на долния клон', 'Sag of the lower side'),
        kind: 'choice',
        options: SAGS,
        default: 2,
        format: (v) => `${nb(v, 1)} %`,
        hint: L(
          `В средата на долния клон: 0,2 % ≈ ${nb(0.002 * LOOP.span, 1)} mm, 2 % ≈ ${nb(0.02 * LOOP.span, 0)} mm, 6 % ≈ ${nb(0.06 * LOOP.span, 0)} mm`,
          `In the middle of the lower side: 0.2 % ≈ ${ne(0.002 * LOOP.span, 1)} mm, 2 % ≈ ${ne(0.02 * LOOP.span, 0)} mm, 6 % ≈ ${ne(0.06 * LOOP.span, 0)} mm`,
        ),
      },
      { id: 'clip', label: L('Клипсът на съединителното звено', 'The clip of the connecting link'), kind: 'choice', options: CLIPS.map((c) => c.id), default: 1, format: (v) => lt(CLIPS.find((c) => c.id === v)?.name ?? CLIPS[0].name) },
      { id: 'sprockets', label: L('Новата верига върви на', 'The new chain runs on'), kind: 'choice', options: SPROCKETS.map((c) => c.id), default: 1, format: (v) => lt(SPROCKETS.find((c) => c.id === v)?.name ?? SPROCKETS[0].name) },
    ],
    presets: [
      { label: L('Правилно', 'Right'), values: { offset: 0, angular: 0, sag: 2, clip: 1, sprockets: 1 } },
      { label: L('Отместени с 2 mm', 'Offset by 2 mm'), values: { offset: 2, angular: 0, sag: 2, clip: 1, sprockets: 1 } },
      { label: L('Вал под ъгъл 0,3°', 'Shaft at 0.3°'), values: { offset: 0, angular: 0.3, sag: 2, clip: 1, sprockets: 1 } },
      { label: L('Всяко малко, заедно – не', 'Each small, together not'), values: { offset: 0.75, angular: 0.1, sag: 2, clip: 1, sprockets: 1 } },
      { label: L('Опъната като струна', 'Pulled tight as a string'), values: { offset: 0, angular: 0, sag: 0.2, clip: 1, sprockets: 1 } },
      { label: L('Провиснала 6 %', 'Hanging by 6 %'), values: { offset: 0, angular: 0, sag: 6, clip: 1, sprockets: 1 } },
      { label: L('Клипсът наопаки', 'The clip reversed'), values: { offset: 0, angular: 0, sag: 2, clip: 2, sprockets: 1 } },
      { label: L('Нова верига на стари колела', 'A new chain on old sprockets'), values: { offset: 0, angular: 0, sag: 2, clip: 1, sprockets: 2 } },
    ],
    camera: { target: [DRUM.x / 2, DRUM.y / 2 - 20, CHAIN_Z], dir: [0.15, 0.85, 0.6], radius: 470 },
    focusParts: ['outShaft', 'sprocket1', 'washer1', 'chain', 'drumShaft', 'sprocket2', 'washer2'],
    patternTitle: L('Подравняването на колелата', 'The alignment of the sprockets'),
    patternNote: L(
      'Горе: двете колела отгоре, гледани по линията на центровете – жълтото е линията на челото на малкото колело, отместването и ъгълът на голямото са начертани много пъти по-големи. Долу: каква част от допустимото е използвана – отместването и ъгълът се събират.',
      'Top: the two sprockets from above, along the line of centres – the yellow line is the straight edge on the face of the small sprocket, the offset and the angle of the large one are drawn many times larger. Bottom: how much of the allowed is used – the offset and the angle add up.',
    ),
    patternLegend: [
      { color: COLORS.ok, label: L('В допуска', 'Within the limit') },
      { color: COLORS.bad, label: L('Грешка', 'Error') },
      { color: COLORS.edge, label: L('Линия по челото', 'Straight edge') },
      { color: COLORS.sprocket, label: L('Колела', 'Sprockets') },
    ],
    evaluate(v) {
      const sag = SAGS.includes(v.sag) ? v.sag : 2;
      const m = mountedOf(d, v.offset ?? 0, v.angular ?? 0, sag, v.clip ?? 1, v.sprockets ?? 1);
      const warnings: LabWarning[] = [];
      if (m.use > 0) {
        const level = m.use > 1 ? 'error' : m.use > 0.6 ? 'warn' : 'info';
        warnings.push({
          level,
          text: L(
            `Колелата са разминати: отместване ${nb(m.offset, 2)} mm${m.angularDeg > 0 ? ` и ъгъл ${nb(m.angularDeg, 2)}°` : ''} – ${nb(100 * m.use, 0)} % от допустимото. Веригата стъпва на голямото колело с ${nb(m.sideways, 2)} mm встрани. ${m.use > 1 ? 'Вътрешните пластини трият едната страна на зъбите: зъбите се изтриват на острие, пластините – отстрани, веригата шуми и може да се качи на зъбите и да падне. Колелото се премества по вала, а лагерните тела на барабана се подлагат или завъртат, докато линията допре двете чела.' : 'Това се понася, но по-точното подравняване удължава живота на веригата и колелата.'}`,
            `The sprockets are out of line: an offset of ${ne(m.offset, 2)} mm${m.angularDeg > 0 ? ` and an angle of ${ne(m.angularDeg, 2)}°` : ''} – ${ne(100 * m.use, 0)} % of the allowed. The chain runs onto the large sprocket ${ne(m.sideways, 2)} mm to the side. ${m.use > 1 ? 'The inner plates rub one side of the teeth: the teeth wear to a knife edge, the plates wear on their sides, the chain grows noisy and may climb the teeth and run off. The sprocket is moved along its shaft, and the pillow blocks of the drum are shimmed or turned until the straight edge touches both faces.' : 'This is taken, but a finer alignment lengthens the life of the chain and the sprockets.'}`,
          ),
        });
      }
      if (sag < 1)
        warnings.push({
          level: 'error',
          text: L(
            `Веригата е опъната като струна: отпуснатият клон дърпа с ${nb(m.s.F2, 0)} N вместо с ${nb(m.usual.F2, 0)} N. Валовете се дърпат с ${nb(m.s.shaftLoad, 0)} N и в покой, шарнирите са натиснати по цялата обиколка и се износват, а щом веригата се загрее или колелото се поизноси, опъването расте още. Редукторът се отпуска по шините, докато средата на долния клон провисне с около ${nb(0.02 * LOOP.span, 0)} mm.`,
            `The chain is pulled tight as a string: the slack side pulls with ${ne(m.s.F2, 0)} N instead of ${ne(m.usual.F2, 0)} N. The shafts are pulled together with ${ne(m.s.shaftLoad, 0)} N even at rest, the joints are pressed all round the loop and wear, and once the chain warms up or a sprocket wears a little, the tension rises further. The gear unit is let back along its rails until the middle of the lower side sags by about ${ne(0.02 * LOOP.span, 0)} mm.`,
          ),
        });
      if (sag > 4)
        warnings.push({
          level: 'warn',
          text: L(
            `Долният клон виси с ${nb(m.sagMm, 0)} mm: при всеки удар от полигонния ефект той се люшка и удря предпазителя, а при пускане под товар хлабината се обира с удар. Поизносена, такава верига прескача зъбите на голямото колело. Редукторът се изтегля по шините до около 2 %.`,
            `The lower side hangs by ${ne(m.sagMm, 0)} mm: at every pulse of the polygon effect it whips and slaps the guard, and at a start under load the slack is taken up with a blow. Once a little worn, such a chain jumps the teeth of the large sprocket. The gear unit is drawn back along its rails to about 2 %.`,
          ),
        });
      if (m.clipWrong)
        warnings.push({
          level: 'error',
          text: L(
            'Клипсът на съединителното звено е поставен с отворения край напред. Всеки път, когато мине покрай предпазителя, водача или боклук по пътя, отворът се закача, клипсът се разтваря и пада – съединителната плочка излиза и веригата се разкача в движение. Затвореният край на клипса винаги върви напред по посоката на движение.',
            'The spring clip of the connecting link is on with its open end leading. Each time it passes the guard, a guide or dirt on the way, the opening catches, the clip springs open and falls off – the side plate comes away and the chain parts while running. The closed end of the clip always leads in the running direction.',
          ),
        });
      if (m.worn)
        warnings.push({
          level: 'error',
          text: L(
            'Нова верига на износени колела: зъбите на старите колела са станали на кукички по стъпката на удължената верига. Новата, по-къса верига не ляга в гнездата – ролките ѝ стъпват по кукичките, тя тече на удари и се износва за седмици. Веригата и колелата се сменят заедно, или колелата се огледат и, ако зъбите са с кукички, се сменят.',
            'A new chain on worn sprockets: the teeth of the old sprockets have worn hooked to the pitch of the stretched chain. The new, shorter chain does not sit in the seats – its rollers ride on the hooks, it runs in jerks and wears out within weeks. The chain and the sprockets are replaced together, or the sprockets are inspected and, if their teeth are hooked, replaced.',
          ),
        });
      if (!warnings.length)
        warnings.push({
          level: 'ok',
          text: L(
            `Монтажът е правилен: колелата са в една равнина, долният клон провисва с ${nb(m.sagMm, 0)} mm (${nb(sag, 1)} %), клипсът върви със затворения край напред, а новата верига е на нови колела. Остава смазването – капково, на долния клон, където звената влизат в малкото колело.`,
            `The fitting is right: the sprockets are in one plane, the lower side sags by ${ne(m.sagMm, 0)} mm (${ne(sag, 1)} %), the clip leads with its closed end and the new chain is on new sprockets. What remains is the lubrication – drip, on the lower side where the links enter the small sprocket.`,
          ),
        });
      const values = [
        { label: L('Отместване / допустимо', 'Offset / allowed'), value: `${nb(m.offset, 2)} / ${nb(OFFSET_ALLOWED, 0)} mm` },
        { label: L('Ъгъл / допустим (1/300)', 'Angle / allowed (1/300)'), value: `${nb(m.angularDeg, 2)} / ${nb(ANGLE_ALLOWED, 2)}°` },
        { label: L('Използвано от допустимото', 'Share of the allowed'), value: `${nb(100 * m.use, 0)} %` },
        { label: L('Веригата стъпва встрани с', 'The chain runs on off-centre by'), value: `${nb(m.sideways, 2)} mm` },
        { label: L('Провисване f на долния клон', 'Sag f of the lower side'), value: `${nb(m.sagMm, 0)} mm (${nb(sag, 1)} %)` },
        { label: L('Отпуснат клон F₂ / сила по валовете', 'Slack side F₂ / load on the shafts'), value: `${nb(m.s.F2, 0)} / ${nb(m.s.shaftLoad, 0)} N` },
      ];
      // The drum shaft with its sprocket: moved by the offset along the shafts and turned about the vertical through
      // the middle of the sprocket (both exaggerated).
      const a = m.angularDeg * SHOWN.angular * deg;
      const axis: [number, number, number] = [Math.sin(a), 0, Math.cos(a)];
      const centre: [number, number, number] = [DRUM.x, DRUM.y, CHAIN_Z + m.offset * SHOWN.offset];
      const pose: BodyPose = { origin: [centre[0] - axis[0] * CHAIN_Z, centre[1], centre[2] - axis[2] * CHAIN_Z], axis, phase: 0 };
      return { values, warnings, poses: { drum: pose }, plot: plotOf(m, d), createOverlay: () => overlayOf(m, d) };
    },
  };
}
