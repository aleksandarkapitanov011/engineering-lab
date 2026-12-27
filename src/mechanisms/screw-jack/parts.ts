/**
 * Parts of the screw jack. Fixed: the cast-iron body (foot ring, cone with four ribs, the boss that holds the nut,
 * the grease nipple). Static, placed in world coordinates: the bronze nut with its internal thread and the grub screw
 * that keeps it from turning. On the kinematic body 'screw' (local +Z = world y, built at rest in world heights):
 * the screw, the stop washer and its screw under the foot, and the lever – they turn and climb together – and the
 * cap with its grub screw, which climb but do not turn. A drive hook moves them through the working cycle. Every
 * part is built where it sits at rest, so all positions are the origin (on the axis, as the turning ones need).
 *
 * Intended contacts: the flanks of the screw thread on the flanks of the nut thread (0.3 mm flank play, 0.5 mm at
 * tip and root); the nut in the counterbore of the boss (press fit) and its collar on the top of the boss; the grub
 * screw through the boss into the nut; the cap ring on the top face of the screw head, its bore on the spigot
 * (0.25 mm), its grub screw in the spigot groove; the lever in the cross hole (0.5 mm); the stop washer under the
 * foot of the screw, which meets the bottom of the nut at the end of the travel.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { greaseNipple, merge, revolve } from '../../three/geom';
import { crossHoleBand, helicalThread } from './geometry';
import {
  ARM,
  BRG_51105,
  HAND_MAX,
  MU_COLLAR,
  BODY,
  bodySection,
  coneR,
  CAP,
  D0,
  LEVER,
  LIFT,
  LIFT_STOP,
  NUT,
  NUT_Z,
  P_NUT,
  SCREW,
  SCREW_STEEL,
  SET_SCREW,
  STOP,
  THREAD,
  Y,
  cycleAt,
  type ScrewJack,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const BODY_COLOR = '#9a2f27';
const BRONZE = '#b8843f';
const KNOB = '#1f2124';

/** Turns a geometry built along +Z so that its axis is world +y. */
const upright = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);

/** Faces that touch in the assembly (a press fit, a part on a shoulder) are drawn this much apart, so they do not flicker. */
const GAP = 0.05;

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, name?: string): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  if (name) o.name = name;
  return o;
};

const group = (...list: THREE.Object3D[]): THREE.Group => {
  const g = new THREE.Group();
  for (const o of list) g.add(o);
  return g;
};

/** A hexagon (across flats af) as a thin prism from z0 to z1 along +Z: the dark inside of a hexagon socket. */
function hexPrism(af: number, z0: number, z1: number): THREE.BufferGeometry {
  const rc = af / Math.sqrt(3);
  const s = new THREE.Shape();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    if (k === 0) s.moveTo(rc * Math.cos(a), rc * Math.sin(a));
    else s.lineTo(rc * Math.cos(a), rc * Math.sin(a));
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false });
  g.deleteAttribute('uv');
  return g.translate(0, 0, z0);
}

// ------------------------------------------------------------------ The body (world coordinates)

function buildBody({ materials }: PartBuildContext): THREE.Object3D {
  const B = BODY;
  const yb = B.top - B.bossH;
  const p = bodySection();
  const shell = upright(revolve(p, 96));
  // Four ribs between the foot and the boss, at 45° to the axes.
  const y0 = B.footH;
  const y1 = yb - 18;
  const ribShape = new THREE.Shape([
    new THREE.Vector2(coneR(y0) - 4, y0 - 0.5),
    new THREE.Vector2(B.footR - 8, y0 - 0.5),
    new THREE.Vector2(B.footR - 8, y0 + 4),
    new THREE.Vector2(coneR(y1) + 0.3, y1),
    new THREE.Vector2(coneR(y1) - 4, y1),
  ]);
  const ribs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const g = new THREE.ExtrudeGeometry(ribShape, { depth: 10, bevelEnabled: true, bevelThickness: 1.5, bevelSize: 1.5, bevelSegments: 2 });
    g.deleteAttribute('uv');
    ribs.push(g.translate(0, 0, -5).rotateY(Math.PI / 4 + (k * Math.PI) / 2));
  }
  // The grease nipple on the boss (−x side), into a drilling that ends in the thread of the nut.
  const nipple = greaseNipple(1.1).rotateZ(Math.PI / 2).translate(-B.coneR1 + 0.6, NUT.y0 + 46, 0);
  return group(mesh(merge([shell, ...ribs]), materials.paint(BODY_COLOR, 0.25, 0.62)), mesh(nipple, materials.steel()));
}

// ------------------------------------------------------------------ The nut and its grub screw

function buildNut({ materials }: PartBuildContext, starts = 1): THREE.Object3D {
  const r0 = THREAD.D4 / 2;
  const c = 2;
  const y0 = NUT.y0 + GAP;
  const r = NUT.r - GAP;
  const yc = NUT.y1 - NUT.collarH + GAP;
  // The thread is the bore: its roots close the profile, its run-out at both ends is the countersink.
  const p: Pt[] = [
    [r0, y0],
    [r - 0.5, y0],
    [r, y0 + 0.5],
    [r, yc],
    [NUT.collarR - 0.8, yc],
    [NUT.collarR, yc + 0.8],
    [NUT.collarR, NUT.y1 - 0.8],
    [NUT.collarR - 0.8, NUT.y1],
    [r0, NUT.y1],
  ];
  const thread = helicalThread({
    P: THREAD.P,
    halfAngleDeg: 15,
    rPitch: THREAD.d2 / 2,
    rTip: THREAD.D1 / 2,
    rRoot: THREAD.D4 / 2,
    width: THREAD.P / 2 - 0.3,
    phase: THREAD.P / 2,
    z0: NUT.y0,
    z1: NUT.y1,
    run: c,
    starts,
  });
  return mesh(upright(merge([revolve(p, 72), thread])), materials.paint(BRONZE, 0.85, 0.34));
}

/** The grub screw M8 × 20 with a flat point, radially along +x through the boss into the nut. */
function buildNutScrew({ materials }: PartBuildContext): THREE.Object3D {
  const r = SET_SCREW.d / 2;
  const z1 = BODY.coneR1 + 0.3;
  const z0 = z1 - SET_SCREW.L;
  const p: Pt[] = [
    [0, z0],
    [r - 0.8, z0],
    [r, z0 + 0.8],
    [r, z1 - 0.5],
    [r - 0.5, z1],
    [0, z1],
  ];
  const g = revolve(p, 24).rotateY(Math.PI / 2).translate(0, SET_SCREW.y, 0);
  const socket = hexPrism(4, z1 - 0.4, z1 + 0.02).rotateY(Math.PI / 2).translate(0, SET_SCREW.y, 0);
  return group(mesh(g, materials.darkSteel()), mesh(socket, materials.paint('#0c0d0e', 0.2, 0.9)));
}

// ------------------------------------------------------------------ The moving parts (body frame: local z = world y)

const zc = Y.lever;
const BAND = LEVER.r + 2;

function buildScrew({ materials }: PartBuildContext, starts = 1): THREE.Object3D {
  const S = SCREW;
  const foot = Y.screwFoot;
  const head0 = Y.head0;
  const top = Y.collar;
  const runout = head0 - 5;
  const rCore = THREAD.d3 / 2;
  const groove = top + S.grooveY;
  const lower: Pt[] = [
    [0, foot],
    [rCore, foot],
    [rCore, runout],
    [rCore - 0.4, runout + 0.5],
    [rCore - 0.4, head0],
    [S.headR - 1.5, head0],
    [S.headR, head0 + 1.5],
    [S.headR, zc - BAND],
  ];
  const upper: Pt[] = [
    [S.headR, zc + BAND],
    [S.headR, top - 1.5],
    [S.headR - 1.5, top],
    [S.spigotR, top],
    // The groove is wider than the M6 grub screw (±3 mm): its point sits in it without touching.
    [S.spigotR, groove - 4],
    [S.spigotR - 1.5, groove - 3.5],
    [S.spigotR - 1.5, groove + 3.5],
    [S.spigotR, groove + 4],
    [S.spigotR, top + S.spigotH - 1],
    [S.spigotR - 1, top + S.spigotH],
    [0, top + S.spigotH],
  ];
  const thread = helicalThread({
    P: THREAD.P,
    halfAngleDeg: 15,
    rPitch: THREAD.d2 / 2,
    rTip: THREAD.d / 2,
    rRoot: THREAD.d3 / 2,
    width: THREAD.P / 2,
    phase: 0,
    z0: foot,
    z1: runout,
    run: THREAD.d / 2 - THREAD.d3 / 2,
    starts,
  });
  // The thread itself is the surface between the foot and the run-out (edge 1 of the profile is left out).
  const body = merge([revolve(lower, 72, (i) => i === 1), revolve(upper, 72), crossHoleBand(S.headR, S.holeR, zc, BAND)]);
  return group(mesh(body, materials.steel()), mesh(thread, materials.bearingSteel()));
}

function buildStopWasher({ materials }: PartBuildContext): THREE.Object3D {
  const z1 = Y.screwFoot - GAP;
  const z0 = z1 - STOP.t + GAP;
  const ri = STOP.screw.d / 2 + 0.5;
  const p: Pt[] = [
    [ri, z0],
    [STOP.r - 1, z0],
    [STOP.r, z0 + 1],
    [STOP.r, z1 - 0.5],
    [STOP.r - 0.5, z1],
    [ri, z1],
    [ri, z0],
  ];
  return mesh(revolve(p, 64), materials.darkSteel());
}

/** The socket head cap screw M8 × 16 (ISO 4762) under the washer, its head down. */
function buildStopScrew({ materials }: PartBuildContext): THREE.Object3D {
  const z1 = Y.screwFoot - STOP.t - GAP;
  const k = 8;
  const z0 = z1 - k;
  const rh = 6.5;
  const p: Pt[] = [
    [0, z0],
    [rh - 0.6, z0],
    [rh, z0 + 0.6],
    [rh, z1],
    [STOP.screw.d / 2, z1],
    [STOP.screw.d / 2, z1 + 3],
    [0, z1 + 3],
  ];
  const socket = hexPrism(6, z0 - 0.02, z0 + 0.4);
  return group(mesh(revolve(p, 40), materials.darkSteel()), mesh(socket, materials.paint('#0c0d0e', 0.2, 0.9)));
}

/** The cap: a ring that bears on the head, a cup for the load with radial teeth on top. */
function buildCap({ materials }: PartBuildContext): THREE.Object3D {
  const C = CAP;
  const z0 = Y.collar + GAP;
  const zr = z0 + C.ringH;
  const zt = zr + C.cupH - 2;
  const zb = z0 + SCREW.spigotH + 1;
  const p: Pt[] = [
    [C.boreR, z0],
    [C.ringR - 0.6, z0],
    [C.ringR, z0 + 0.6],
    [C.ringR, zr],
    [C.cupR - 1.5, zr],
    [C.cupR, zr + 1.5],
    [C.cupR, zt - 1],
    [C.cupR - 1, zt],
    [0, zt],
    [0, zb],
    [C.boreR, zb],
    [C.boreR, z0],
  ];
  const teeth: THREE.BufferGeometry[] = [];
  const tri = new THREE.Shape([new THREE.Vector2(-2.2, 0), new THREE.Vector2(2.2, 0), new THREE.Vector2(0, 2)]);
  for (let k = 0; k < 12; k++) {
    const g = new THREE.ExtrudeGeometry(tri, { depth: C.cupR - 9, bevelEnabled: false });
    g.deleteAttribute('uv');
    teeth.push(g.rotateY(Math.PI / 2).rotateX(Math.PI / 2).translate(6.5, 0, zt - 0.01).rotateZ((k * Math.PI) / 6));
  }
  return mesh(merge([revolve(p, 72), ...teeth]), materials.darkSteel());
}

/** The grub screw M6 × 20 of the cap, along +x into the spigot groove; it keeps the cap on but lets it turn. */
function buildCapScrew({ materials }: PartBuildContext): THREE.Object3D {
  const r = CAP.screw.d / 2;
  const z1 = CAP.cupR + 0.3;
  const z0 = z1 - CAP.screw.L;
  const p: Pt[] = [
    [0, z0],
    [r - 0.8, z0],
    [r, z0 + 0.8],
    [r, z1 - 0.4],
    [r - 0.4, z1],
    [0, z1],
  ];
  const at = Y.collar + SCREW.grooveY;
  const turn = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateY(Math.PI / 2).translate(0, 0, at);
  return group(mesh(turn(revolve(p, 20)), materials.darkSteel()), mesh(turn(hexPrism(3, z1 - 0.3, z1 + 0.02)), materials.paint('#0c0d0e', 0.2, 0.9)));
}

/** The lever: a bright bar ø22 through the cross hole along local x, a rubber knob on its outer end. */
function buildLever({ materials }: PartBuildContext): THREE.Object3D {
  const x0 = LEVER.out - LEVER.L;
  const x1 = LEVER.out;
  const r = LEVER.r;
  // Rings every 25 mm along the rod, so that a stress painted on it (bending, largest at the head) shows.
  const bar: Pt[] = [
    [0, x0],
    [r - 1, x0],
    [r, x0 + 1],
  ];
  for (let x = x0 + 25; x < x1; x += 25) bar.push([r, x]);
  bar.push([r, x1], [0, x1]);
  const along = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateY(Math.PI / 2).translate(0, 0, zc);
  const kr = LEVER.knobR;
  const knob: Pt[] = [];
  knob.push([0, x1 - 30]);
  knob.push([r + 1, x1 - 30]);
  for (let k = 0; k <= 16; k++) {
    const a = -Math.PI / 2 + (Math.PI * k) / 16;
    knob.push([Math.max(0.01, kr * Math.cos(a) * (k < 8 ? 0.9 : 1)), x1 + 4 + kr * Math.sin(a) * 1.2]);
  }
  knob[knob.length - 1] = [0, x1 + 4 + kr * 1.2];
  return group(mesh(along(revolve(bar, 40)), materials.steel()), mesh(along(revolve(knob, 40)), materials.paint(KNOB, 0.05, 0.75)));
}

// ------------------------------------------------------------------ Motion

/** The screw and what turns with it: up and round. */
const turning =
  (lead: number) =>
  (obj: THREE.Object3D, angle: number): void => {
    const c = cycleAt(angle, lead);
    obj.position.z = c.lift;
    obj.rotation.z = c.turn;
  };

/** The cap: up only – the load on it does not turn. */
const climbing =
  (lead: number) =>
  (obj: THREE.Object3D, angle: number): void => {
    obj.position.z = cycleAt(angle, lead).lift;
  };

// ------------------------------------------------------------------ The parts

export function makeParts(d: ScrewJack = D0): PartDef[] {
  const kN = (v: number): string => nb(v / 1000, 0);
  const starts = d.cfg.starts;
  const turn = turning(d.lead);
  const climb = climbing(d.lead);
  return [
    {
      id: 'body',
      position: [0, 0, 0],
      fixed: true,
      explode: { offset: [0, 0, 0], order: 0 },
      build: buildBody,
      meta: {
        name: L('Корпус на крика', 'Jack body'),
        label: L('Корпус', 'Body'),
        material: L('Сив чугун EN-GJL-250, боядисан', 'Grey cast iron EN-GJL-250, painted'),
        func: L(
          `Стои на пода с пръстен ø${2 * BODY.footR} и носи гайката в главината си. Конусът е кух: винтът слиза в него, а отдолу е отворен, за да се сложи ограничителната шайба. Четирите ребра пазят конуса при удар встрани. Налягането на пода е само ${nb(d.cfg.load / (Math.PI * (BODY.footR ** 2 - (BODY.footR - 18) ** 2)), 1)} MPa.`,
          `It stands on the floor on a ring ø${2 * BODY.footR} and holds the nut in its boss. The cone is hollow: the screw goes down into it, and it is open underneath so that the stop washer can be fitted. The four ribs protect the cone against a blow from the side. The pressure on the floor is only ${(d.cfg.load / (Math.PI * (BODY.footR ** 2 - (BODY.footR - 18) ** 2))).toFixed(1)} MPa.`,
        ),
        dims: [
          { label: L('Височина / основа', 'Height / base'), value: `${BODY.top} / ø${2 * BODY.footR} mm` },
          { label: L('Гнездо за гайката', 'Seat of the nut'), value: `ø${2 * NUT.r} H7` },
        ],
      },
    },
    {
      id: 'nut',
      position: [0, 0, 0],
      explode: { offset: [0, 100, 0], order: 6 },
      build: (c) => buildNut(c, starts),
      meta: {
        name: L(`Гайка Tr ${THREAD.d}×${THREAD.P}`, `Nut Tr ${THREAD.d}×${THREAD.P}`),
        label: L('Гайка', 'Nut'),
        material: L('Калаен бронз CuSn12', 'Tin bronze CuSn12'),
        func: L(
          `Носи целия товар по ${NUT_Z} навивки: ${nb(d.pNut, 1)} MPa по фланковете (допустими ${P_NUT} MPa). Бронзът по стомана се плъзга леко и не залепва; износва се гайката, не винтът – тя е по-евтината. Пресована е в корпуса, а яката ѝ поема силата.`,
          `It carries the whole load on ${NUT_Z} threads: ${d.pNut.toFixed(1)} MPa on the flanks (${P_NUT} MPa allowed). Bronze on steel slides easily and does not seize; the nut wears, not the screw – it is the cheaper part. It is pressed into the body, and its collar takes the force.`,
        ),
        dims: [
          { label: L('Височина / навивки', 'Height / threads'), value: `${NUT.y1 - NUT.y0} mm / ${NUT_Z}` },
          { label: L('Външен диаметър / яка', 'Outside / collar'), value: `ø${2 * NUT.r} r6 / ø${2 * NUT.collarR}` },
        ],
      },
    },
    {
      id: 'nutScrew',
      position: [0, 0, 0],
      explode: { offset: [60, 0, 0], order: 7 },
      build: buildNutScrew,
      meta: {
        name: L(`Застопоряващ винт M${SET_SCREW.d}×${SET_SCREW.L}`, `Grub screw M${SET_SCREW.d}×${SET_SCREW.L}`),
        label: L('Стопорен винт', 'Grub screw'),
        material: L('Стомана 45H (ISO 4026)', 'Steel 45H (ISO 4026)'),
        func: L(
          `Минава през стената на главината и влиза ${nb(SET_SCREW.L - (BODY.coneR1 - NUT.r) - 0.3, 0)} mm в гайката. Моментът в резбата, ${nb(d.thread.raise, 0)} N·m, иска да завърти гайката заедно с винта – пресовката и този винт не ѝ дават.`,
          `It passes through the wall of the boss and goes ${(SET_SCREW.L - (BODY.coneR1 - NUT.r) - 0.3).toFixed(0)} mm into the nut. The torque in the thread, ${d.thread.raise.toFixed(0)} N·m, tries to turn the nut with the screw – the press fit and this screw do not let it.`,
        ),
        dims: [{ label: L('Размер', 'Size'), value: `M${SET_SCREW.d}×${SET_SCREW.L}, ISO 4026` }],
      },
    },
    {
      id: 'screw',
      body: 'screw',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 420], order: 4 },
      build: (c) => buildScrew(c, starts),
      drive: turn,
      meta: {
        name: L(`Винт Tr ${THREAD.d}×${THREAD.P}`, `Screw Tr ${THREAD.d}×${THREAD.P}`),
        label: L('Винт', 'Screw'),
        material: L(`Стомана C45+N, Re = ${SCREW_STEEL.Re} MPa`, `Steel C45+N, Re = ${SCREW_STEEL.Re} MPa`),
        func: L(
          `${starts === 1 ? 'Еднозаходна' : 'Двузаходна'} трапецовидна резба: ${d.lead} mm на оборот, ${nb(d.turns, 1)} оборота за ${LIFT} mm. ${d.selfLocking ? `Ъгълът на подема ${nb(d.phi, 2)}° е по-малък от ъгъла на триене ${nb(d.rho, 2)}° – винтът не слиза сам под товара.` : `Ъгълът на подема ${nb(d.phi, 2)}° е по-голям от ъгъла на триене ${nb(d.rho, 2)}° – пуснат, винтът слиза сам под товара.`} Отгоре е натиснат с ${kN(d.cfg.load)} kN и усукан с ${nb(d.thread.raise, 0)} N·m; при пълен ход стърчи като колона, затова се проверява и на изкълчване.`,
          `A ${starts === 1 ? 'single' : 'two'}-start trapezoidal thread: ${d.lead} mm a turn, ${d.turns.toFixed(1)} turns for ${LIFT} mm. ${d.selfLocking ? `The lead angle ${d.phi.toFixed(2)}° is smaller than the friction angle ${d.rho.toFixed(2)}° – the screw does not run down by itself under the load.` : `The lead angle ${d.phi.toFixed(2)}° is larger than the friction angle ${d.rho.toFixed(2)}° – let go, the screw runs down by itself under the load.`} It is pressed by ${kN(d.cfg.load)} kN and twisted by ${d.thread.raise.toFixed(0)} N·m; at full lift it stands up like a column, so it is checked for buckling as well.`,
        ),
        dims: [
          { label: L('d / d₂ / d₃', 'd / d₂ / d₃'), value: `${THREAD.d} / ${THREAD.d2} / ${THREAD.d3} mm` },
          { label: L('Глава / отвори за лоста', 'Head / lever holes'), value: `ø${2 * SCREW.headR} / 2 × ø${2 * SCREW.holeR}` },
        ],
      },
    },
    {
      id: 'stopWasher',
      body: 'screw',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 370], order: 3 },
      approach: [0, 0, -140],
      build: buildStopWasher,
      drive: turn,
      meta: {
        name: L('Ограничителна шайба', 'Stop washer'),
        label: L('Шайба', 'Stop washer'),
        material: L('Стомана S355', 'Steel S355'),
        func: L(
          `По-широка е от резбата в гайката: при ${LIFT_STOP} mm ход опира в дъното ѝ и винтът не може да излезе от гайката. Слага се отдолу, през отворения корпус, след като винтът е завит.`,
          `It is wider than the thread in the nut: at a lift of ${LIFT_STOP} mm it meets the bottom of the nut and the screw cannot come out. It goes on from underneath, through the open body, after the screw is in.`,
        ),
        dims: [{ label: L('Диаметър × дебелина', 'Diameter × thickness'), value: `ø${2 * STOP.r} × ${STOP.t} mm` }],
      },
    },
    {
      id: 'stopScrew',
      body: 'screw',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 350], order: 2 },
      approach: [0, 0, -170],
      build: buildStopScrew,
      drive: turn,
      meta: {
        name: L(`Винт M${STOP.screw.d}×${STOP.screw.L} с вътрешен шестостен`, `Socket head cap screw M${STOP.screw.d}×${STOP.screw.L}`),
        label: L('Винт на шайбата', 'Washer screw'),
        material: L('Стомана, клас 8.8 (ISO 4762)', 'Steel, property class 8.8 (ISO 4762)'),
        func: L(
          'Държи шайбата в челото на винта. Товарът не минава през него – само ударът на шайбата в гайката, ако крикът се вдигне до упор.',
          'It holds the washer on the end of the screw. The load does not pass through it – only the knock of the washer on the nut if the jack is run up to the stop.',
        ),
        dims: [{ label: L('Размер', 'Size'), value: `M${STOP.screw.d}×${STOP.screw.L}, ISO 4762` }],
      },
    },
    {
      id: 'cap',
      body: 'screw',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 480], order: 4 },
      build: buildCap,
      drive: climb,
      meta: {
        name: L('Опорна капачка', 'Load cap'),
        label: L('Капачка', 'Cap'),
        material: L('Стомана C45, закалена', 'Steel C45, hardened'),
        func:
          d.cfg.collar === 'plain'
            ? L(
                `Товарът стои на нея и не се върти – върти се главата на винта под нея. Затова пръстенът ѝ ø${2 * CAP.ringR} се трие по главата: ${nb(d.Tcollar, 0)} N·m от общо ${nb(d.Traise, 0)} N·m отиват там. Зъбите отгоре не дават на товара да се хлъзне.`,
                `The load sits on it and does not turn – the head of the screw turns under it. So its ring ø${2 * CAP.ringR} rubs on the head: ${d.Tcollar.toFixed(0)} N·m of the ${d.Traise.toFixed(0)} N·m in all go there. The teeth on top keep the load from slipping.`,
              )
            : L(
                `Товарът стои на нея и не се върти. В лабораторията под нея е аксиален лагер ${BRG_51105.code} (на модела е показан обикновеният пръстен): триенето пада на ${nb(d.Tcollar, 1)} N·m от общо ${nb(d.Traise, 0)} N·m.`,
                `The load sits on it and does not turn. In the lab a ${BRG_51105.code} thrust bearing sits under it (the model shows the plain ring): the friction drops to ${d.Tcollar.toFixed(1)} N·m of the ${d.Traise.toFixed(0)} N·m in all.`,
              ),
        dims: [
          { label: L('Чашка / пръстен', 'Cup / ring'), value: `ø${2 * CAP.cupR} / ø${2 * CAP.ringR} × ø${2 * CAP.boreR}` },
          { label: L('μ на пръстена', 'μ of the ring'), value: nb(MU_COLLAR, 2) },
        ],
      },
    },
    {
      id: 'capScrew',
      body: 'screw',
      position: [0, 0, 0],
      explode: { offset: [50, 0, 480], order: 5 },
      build: buildCapScrew,
      drive: climb,
      meta: {
        name: L(`Застопоряващ винт M${CAP.screw.d}×${CAP.screw.L}`, `Grub screw M${CAP.screw.d}×${CAP.screw.L}`),
        label: L('Винт на капачката', 'Cap screw'),
        material: L('Стомана 45H (ISO 4026)', 'Steel 45H (ISO 4026)'),
        func: L(
          'Върхът му влиза в канала на шийката, без да я стиска: капачката не пада, когато крикът се носи, но може да се върти свободно.',
          'Its point goes into the groove of the spigot without gripping it: the cap does not fall off when the jack is carried, but it can turn freely.',
        ),
        dims: [{ label: L('Размер', 'Size'), value: `M${CAP.screw.d}×${CAP.screw.L}, ISO 4026` }],
      },
    },
    {
      id: 'lever',
      body: 'screw',
      position: [0, 0, 0],
      explode: { offset: [300, 0, 420], order: 1 },
      approach: [420, 0, 0],
      build: buildLever,
      drive: turn,
      meta: {
        name: L('Лост', 'Lever'),
        label: L('Лост', 'Lever'),
        material: L('Калибрована стомана S235, ø22', 'Bright steel bar S235, ø22'),
        func: L(
          `Ръката бута на ${ARM} mm от оста с ${nb(d.hand, 0)} N – ${d.handOk ? 'колкото носи човек продължително' : `повече от ${HAND_MAX} N, които човек носи продължително`}. Огъващото напрежение в лоста до главата е ${nb(d.sigmaLever, 0)} MPa (S = ${nb(d.Slever, 1)}). По-дълъг лост – по-малка сила, но повече ход на ръката: работата е същата.`,
          `The hand pushes ${ARM} mm from the axis with ${d.hand.toFixed(0)} N – ${d.handOk ? 'about what a man can keep up' : `more than the ${HAND_MAX} N a man can keep up`}. The bending stress in the lever at the head is ${d.sigmaLever.toFixed(0)} MPa (S = ${d.Slever.toFixed(1)}). A longer lever means less force but more travel of the hand: the work is the same.`,
        ),
        dims: [{ label: L('Диаметър × дължина', 'Diameter × length'), value: `ø${2 * LEVER.r} × ${LEVER.L} mm` }],
      },
    },
  ];
}
