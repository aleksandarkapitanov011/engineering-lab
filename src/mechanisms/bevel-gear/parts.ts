/** Parts of the bevel gear pair (geometry + catalogue information, Bulgarian and English). */
import * as THREE from 'three';
import type { LText, PartDef } from '../../core/types';
import { gearOutline, type Pt } from '../../core/involute';
import { ballBearing, circlePath, creased, extrudeCentered, greaseNipple, hexBolt, keyedBorePath, merge, roundedRect, steppedShaft } from '../../three/geom';
import { castLettering, decal, nameplateTexture, rotationSticker } from '../../three/decals';
import { bevelGear } from '../helical-bevel/geometry';
import { BACKLASH, BRG_6004, BRG_6005, BRG_6006, DAE1, DAE2, DE1, DE2, KEY2, M, RE, WALL_T } from './params';
import { DEFAULT_LAYOUT, type BevelLayout } from './layout';

const L = (bg: string, en: string): LText => ({ bg, en });
const n = (v: number, d = 1): string => (Math.round(v * 10 ** d) / 10 ** d).toString().replace('.', ',');
const deg = (r: number): string => n((r * 180) / Math.PI, 2);

export const PINION_COLOR = '#4d82b3';
export const GEAR_COLOR = '#c4913f';

const segs = (list: [number, number, number][]) => list.map(([z0, z1, d]) => ({ z0, z1, r: d / 2 }));

/** Heel outline of a straight bevel gear: the spur outline with the tooth height projected on the heel plane. */
export function bevelHeel(z: number, delta: number, phase: number, m = M): Pt[] {
  const rp = (m * z) / 2;
  const c = Math.cos(delta);
  return gearOutline({ m, z, backlash: BACKLASH, phase, flankSegments: 6, tipSegments: 2, rootSegments: 3 }).map(([x, y]) => {
    const r = Math.hypot(x, y);
    const k = (rp + (r - rp) * c) / r;
    return [x * k, y * k] as Pt;
  });
}

/** Back-cone data of a bevel gear for bevelGear(): pitch radius at the heel and its projected root radius. */
export function bevelCone(z: number, delta: number, m = M): { rp: number; tanDelta: number; rMin: number } {
  const rp = (m * z) / 2;
  return { rp, tanDelta: Math.tan(delta), rMin: rp - 1.25 * m * Math.cos(delta) - 0.01 };
}

/** Local z of the flat back face of a bevel gear (behind the heel, inside the root circle). */
export function backFaceZ(z: number, delta: number, m = M, re = RE): number {
  const c = bevelCone(z, delta, m);
  return re * Math.cos(delta) + (c.rp - c.rMin) * c.tanDelta;
}

function keyGeometry(shaftR: number, k: { b: number; h: number; t1: number; L: number }, zc: number): THREE.BufferGeometry {
  const g = extrudeCentered(roundedRect(k.h, k.b, 0.6), k.L, { bevel: 0.4, curveSegments: 4 });
  g.translate(shaftR - k.t1 + k.h / 2, 0, zc);
  return creased(g, 30);
}

type Kit = Parameters<PartDef['build']>[0]['materials'];

function bearing(b: typeof BRG_6004, kit: Kit): THREE.Object3D {
  return ballBearing(b.d, b.D, b.B, b.n, b.ball, { ring: kit.bearingSteel, ball: kit.chrome });
}

/**
 * Base plate with four pillow supports (two per shaft), bolted bearing caps, the nameplate and the
 * direction stickers. Supports of shaft 1 stand across X, supports of shaft 2 across Z.
 */
function baseGroup(kit: Kit, Lay: BevelLayout): THREE.Group {
  // Dimensions of this design (the module constants are those of the default one).
  const AXIS_Y = Lay.axisY;
  const S1_BRG_A = Lay.brg1A;
  const S1_BRG_B = Lay.brg1B;
  const S2_BRG_A = Lay.brg2A;
  const S2_BRG_B = Lay.brg2B;
  const M = Lay.m;
  const Z1 = Lay.z1;
  const Z2 = Lay.z2;
  const I = Lay.i;
  const g = new THREE.Group();
  const iron = kit.paint('#4f6878', 0.28, 0.58);
  const capPaint = kit.paint('#3e5463', 0.3, 0.5);
  // Plate: x ∈ [−138, 62], z ∈ [−62, 130], top face at y = 0.
  const { x0, x1, z0, z1 } = Lay.plate;
  const plate = extrudeCentered(roundedRect(x1 - x0, z1 - z0, 8), 8, { bevel: 0.8, curveSegments: 6 });
  plate.rotateX(-Math.PI / 2);
  plate.translate((x0 + x1) / 2, -4, (z0 + z1) / 2);
  g.add(new THREE.Mesh(plate, kit.paint('#3f5361', 0.3, 0.6)));

  /** Pillow support in its own (u, v) plane, v = height, bore on the axis; extruded along its local z. */
  const pillow = (D: number): THREE.BufferGeometry => {
    const w = D / 2 + 9;
    const s = new THREE.Shape();
    s.moveTo(-w, 0);
    s.lineTo(w, 0);
    s.lineTo(w, AXIS_Y);
    s.absarc(0, AXIS_Y, w, 0, Math.PI, false);
    s.lineTo(-w, 0);
    s.holes.push(circlePath(D / 2 + 0.15, 0, AXIS_Y));
    return extrudeCentered(s, WALL_T, { bevel: 0.6, curveSegments: 40 });
  };
  /** Hex bolts on the feet of a support (in its local frame). */
  const feet = (D: number): THREE.BufferGeometry[] => {
    const w = D / 2 + 9;
    return [-1, 1].map((sg) => {
      const b = hexBolt(4.2, 4);
      b.translate(sg * (w + 6), 7 + 2, 0);
      return b;
    });
  };
  /** Cast foot pads at both sides of a support, wider than the wall (room for the bolt and washer). */
  const pads = (D: number): THREE.BufferGeometry[] => {
    const w = D / 2 + 9;
    return [-1, 1].map((sg) => {
      const p = extrudeCentered(roundedRect(12, 22, 2), 7, { bevel: 0.6, curveSegments: 4 });
      p.rotateX(-Math.PI / 2);
      p.translate(sg * (w + 6), 3.5, 0);
      return p;
    });
  };
  const walls: THREE.BufferGeometry[] = [];
  const caps: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const nipples: THREE.BufferGeometry[] = [];
  /**
   * One support in its local frame (wall across local z, centred on z = 0) with a bolted cap on the side
   * `dir` (a ring with a hole for the shaft or its shoulder), moved into place by `place`.
   */
  const support = (D: number, hole: number, dir: 1 | -1, place: (geo: THREE.BufferGeometry) => void): void => {
    const add = (list: THREE.BufferGeometry[], geo: THREE.BufferGeometry): void => {
      place(geo);
      list.push(geo);
    };
    add(walls, pillow(D));
    for (const p of pads(D)) add(walls, p);
    for (const f of feet(D)) add(steel, f);
    // Grease nipple (DIN 71412) on top of the support.
    const n = greaseNipple(0.75);
    n.translate(0, AXIS_Y + D / 2 + 9 - 0.4, 0);
    add(nipples, n);
    const r = D / 2 + 8;
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    s.holes.push(circlePath(hole));
    const c = extrudeCentered(s, 5, { bevel: 0.8, curveSegments: 40 });
    c.translate(0, AXIS_Y, dir * (WALL_T / 2 + 2.5));
    add(caps, c);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const bolt = hexBolt(2.4, 2.2);
      bolt.rotateX((dir * Math.PI) / 2);
      bolt.translate((r - 4.5) * Math.cos(a), AXIS_Y + (r - 4.5) * Math.sin(a), dir * (WALL_T / 2 + 6.1));
      add(steel, bolt);
    }
  };
  // Shaft 1: supports across X. Turning by −90° about y maps local z to world −x (away from the apex).
  const atX =
    (s: number) =>
    (geo: THREE.BufferGeometry): void => {
      geo.rotateY(-Math.PI / 2);
      geo.translate(-s, 0, 0);
    };
  const atZ =
    (s: number) =>
    (geo: THREE.BufferGeometry): void => {
      geo.translate(0, 0, s);
    };
  // Inner supports: cap on the gear side with a hole clear of the shoulder; outer ones: cap outside.
  support(BRG_6005.D, 16.5, -1, atX(S1_BRG_B));
  support(BRG_6004.D, BRG_6004.d / 2 + 1.2, 1, atX(S1_BRG_A));
  support(BRG_6006.D, 19, -1, atZ(S2_BRG_A));
  support(BRG_6005.D, BRG_6005.d / 2 + 1.2, 1, atZ(S2_BRG_B));
  g.add(new THREE.Mesh(merge(walls), iron));
  g.add(new THREE.Mesh(merge(caps), capPaint));
  g.add(new THREE.Mesh(merge(steel), kit.darkSteel()));
  g.add(new THREE.Mesh(merge(nipples), kit.paint('#c9a54e', 0.85, 0.28)));

  // Markings: nameplate on the plate in front of the mesh, cast lettering on the front edge, direction stickers.
  for (const d of [
    decal(
      nameplateTexture('MECHANICAL DESIGN', [
        ['m  z1/z2', `${n(M)}  ${Z1}/${Z2}`],
        ['i  Σ', `${n(I, 2)}  90°`],
        ['S/N', 'MD-2026-0003'],
      ]),
      64,
      38,
      { x: 22, y: 0, z: -34 },
      { x: 0, y: 1, z: 0 },
      { metal: true, up: { x: 0, y: 0, z: 1 } },
    ),
    decal(castLettering('MECHANICAL DESIGN'), 64, 8, { x: (x0 + x1) / 2, y: -4, z: z0 - 0.8 }, { x: 0, y: 0, z: -1 }),
    decal(rotationSticker(false, 'IN'), 22, 22, { x: -S1_BRG_A - WALL_T / 2 - 5, y: AXIS_Y, z: 0 }, { x: -1, y: 0, z: 0 }),
    decal(rotationSticker(true, 'OUT'), 22, 22, { x: 0, y: AXIS_Y, z: S2_BRG_B + WALL_T / 2 + 5 }, { x: 0, y: 0, z: 1 }),
  ]) if (d) g.add(d);
  return g;
}

function bearingPart(id: string, body: string, z: number, b: typeof BRG_6004, slide: number, name: LText, func: LText): PartDef {
  return {
    id,
    body,
    position: [0, 0, z],
    spin: { outer: 0, balls: 0.4 },
    explode: { offset: [0, 0, slide], order: 1 },
    build: ({ materials }) => bearing(b, materials),
    meta: {
      name,
      label: L(`Лагер ${b.code}`, `Bearing ${b.code}`),
      material: L('Лагерна стомана 100Cr6', 'Bearing steel 100Cr6'),
      func,
      dims: [
        { label: L('d × D × B', 'd × D × B'), value: `${b.d} × ${b.D} × ${b.B} mm` },
        { label: L('Товароносимост C / C₀', 'Load rating C / C₀'), value: `${n(b.C / 1000, 2)} / ${n(b.C0 / 1000, 2)} kN` },
        { label: L('Сглобка: вал / корпус', 'Fit: shaft / housing'), value: `ø${b.d} k6 / ø${b.D} H7` },
      ],
    },
  };
}

export function makeParts(Lay: BevelLayout = DEFAULT_LAYOUT): PartDef[] {
  // Dimensions of this design (the module constants are those of the default one).
  const AXIS_Y = Lay.axisY;
  const S1_BRG_A = Lay.brg1A;
  const S1_BRG_B = Lay.brg1B;
  const S2_BRG_A = Lay.brg2A;
  const S2_BRG_B = Lay.brg2B;
  const M = Lay.m;
  const Z1 = Lay.z1;
  const Z2 = Lay.z2;
  const I = Lay.i;
  const B = Lay.b;
  const RE = Lay.re;
  const DELTA1 = Lay.delta1;
  const DELTA2 = Lay.delta2;
  const DE1 = Lay.de1;
  const DE2 = Lay.de2;
  const DAE1 = Lay.dae1;
  const DAE2 = Lay.dae2;
  const SHAFT1 = Lay.shaft1;
  const SHAFT1_KEYWAY = Lay.key1;
  const SHAFT2 = Lay.shaft2;
  const SHAFT2_KEYWAY = Lay.key2;
  const SHAFT2_OUT_KEYWAY = Lay.keyOut;
  const GEAR2_HUB = { r: 22, z1: Lay.hubEnd2 };
  const list: PartDef[] = [
    {
      id: 'base',
      fixed: true,
      position: [0, 0, 0],
      explode: { offset: [0, 0, 0], order: 0 },
      build: ({ materials }) => baseGroup(materials, Lay),
      meta: {
        name: L('Основа с лагерни опори', 'Base plate with bearing supports'),
        label: L('Основа', 'Base'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          'Четирите опори държат лагерите така, че двете оси лежат в една равнина, сключват точно 90° и се пресичат в една точка – общия връх на конусите. Грешка тук мести контакта по зъба.',
          'The four supports hold the bearings so that the two axes lie in one plane, meet at exactly 90° and intersect in one point – the common apex of the cones. An error here moves the contact along the tooth.',
        ),
        dims: [
          { label: L('Ъгъл между осите', 'Shaft angle'), value: 'Σ = 90°' },
          { label: L('Височина на осите', 'Axis height'), value: `${AXIS_Y} mm` },
          { label: L('Плоча', 'Plate'), value: '200 × 192 × 8 mm' },
        ],
      },
    },
    {
      id: 'shaft1',
      body: 's1',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 0], order: 0 },
      approach: [0, 80, 0],
      build: ({ materials }) => {
        const grp = new THREE.Group();
        grp.add(new THREE.Mesh(steppedShaft(segs(SHAFT1), 0.8, SHAFT1_KEYWAY), materials.steel()));
        const heel = bevelHeel(Z1, DELTA1, 0, M);
        grp.add(new THREE.Mesh(bevelGear(heel, RE * Math.cos(DELTA1), (RE - B) / RE, bevelCone(Z1, DELTA1, M)), materials.paint(PINION_COLOR, 0.55, 0.35)));
        return grp;
      },
      meta: {
        name: L(`Вал-зъбно колело z₁ = ${Z1} (входящ)`, `Pinion shaft z₁ = ${Z1} (input)`),
        label: L(`Вал-колело z₁ = ${Z1}`, `Pinion shaft z₁ = ${Z1}`),
        material: L('Стомана 18CrNiMo7-6, циментирани и закалени зъби 58–62 HRC', 'Steel 18CrNiMo7-6, case-hardened teeth 58–62 HRC'),
        func: L(
          'Малкото конично колело е изработено заедно с вала: при тесния край зъбите стигат почти до оста и няма място за отвор с шпонка. Колелото е конзолно – двата лагера са зад него, защото оста на другия вал пресича неговата.',
          'The bevel pinion is made in one piece with its shaft: at the narrow end the teeth come almost to the axis and there is no room for a bore with a key. The pinion is overhung – both bearings are behind it, because the axis of the other shaft crosses its own.',
        ),
        dims: [
          { label: L('Колело', 'Pinion'), value: `m = ${n(M)} mm, z = ${Z1}, δ₁ = ${deg(DELTA1)}°` },
          { label: L('Диаметри', 'Diameters'), value: `dₑ = ${n(DE1)}, dₐₑ = ${n(DAE1, 2)} mm` },
          { label: L('Лагерни шийки', 'Bearing seats'), value: 'ø25 k6 / ø20 k6' },
          { label: L('Входящ край', 'Input end'), value: 'ø18 h9, 6 N9 × 30' },
        ],
      },
    },
    bearingPart(
      'brg1B',
      's1',
      S1_BRG_B,
      BRG_6005,
      110,
      L('Сачмен лагер 6005 – вал 1, опора B', 'Ball bearing 6005 – shaft 1, B'),
      L(
        'Стои непосредствено зад конзолното колело и поема най-голямата радиална сила. Опира се в рамото ø30 и определя положението на колелото по оста.',
        'Sits right behind the overhung pinion and takes the largest radial force. It rests against the ø30 shoulder and sets the position of the pinion along its axis.',
      ),
    ),
    bearingPart(
      'brg1A',
      's1',
      S1_BRG_A,
      BRG_6004,
      70,
      L('Сачмен лагер 6004 – вал 1, опора A', 'Ball bearing 6004 – shaft 1, A'),
      L(
        'Задната опора на вал 1, до входящия край. Сместа на силите е такава, че тя е натоварена в обратна посока на опора B.',
        'The rear support of shaft 1, next to the input end. Because the pinion is overhung, it is loaded in the opposite direction to support B.',
      ),
    ),
    {
      id: 'shaft2',
      body: 's2',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 0], order: 0 },
      approach: [0, 80, 0],
      build: ({ materials }) => new THREE.Mesh(steppedShaft(segs(SHAFT2), 0.8, [SHAFT2_KEYWAY, SHAFT2_OUT_KEYWAY]), materials.steel()),
      meta: {
        name: L('Вал 2 (изходящ)', 'Shaft 2 (output)'),
        material: L('Стомана 42CrMo4, подобрена', 'Steel 42CrMo4, quenched and tempered'),
        func: L(
          `Оста му е под 90° спрямо вал 1. Носи голямото конично колело и предава ${n(I, 1)} пъти по-ниските обороти и по-големия момент към работната машина.`,
          `Its axis is at 90° to shaft 1. It carries the large bevel gear and delivers the speed, ${n(I, 1)} times lower, and the larger torque to the driven machine.`,
        ),
        dims: [
          { label: L('Седло на колелото', 'Gear seat'), value: 'ø28 k6, 8 N9 × 24' },
          { label: L('Лагерни шийки', 'Bearing seats'), value: 'ø30 k6 / ø25 k6' },
          { label: L('Изходящ край', 'Output end'), value: 'ø22 h9, 6 N9 × 30' },
        ],
      },
    },
    {
      id: 'key2',
      body: 's2',
      position: [0, 0, 0],
      explode: { offset: [22, 0, 0], order: 3, frame: 'spin' },
      build: ({ materials }) => new THREE.Mesh(keyGeometry(14, KEY2, (SHAFT2_KEYWAY.z0 + SHAFT2_KEYWAY.z1) / 2), materials.darkSteel()),
      meta: {
        name: L(`Призматична шпонка ${KEY2.b}×${KEY2.h}×${KEY2.L}`, `Parallel key ${KEY2.b}×${KEY2.h}×${KEY2.L}`),
        label: L('Шпонка', 'Key'),
        material: L('Стомана C45, калибрирана', 'Steel C45, bright drawn'),
        func: L(
          'Предава въртящия момент от голямото колело към вал 2 чрез натиск по страничните си стени. Изчислява се на смачкване.',
          'Transmits the torque from the large gear to shaft 2 by pressure on its side faces. It is checked for crushing.',
        ),
        dims: [
          { label: L('b × h × l', 'b × h × l'), value: `${KEY2.b} × ${KEY2.h} × ${KEY2.L} mm` },
          { label: L('Дълбочини', 'Depths'), value: `t₁ = ${n(KEY2.t1)}, t₂ = ${n(KEY2.t2)} mm` },
        ],
      },
    },
    {
      id: 'gear2',
      body: 's2',
      position: [0, 0, 0],
      explode: { offset: [0, 0, -55], order: 2 },
      approach: [0, 0, -50],
      build: ({ materials }) => {
        const zHeel = RE * Math.cos(DELTA2);
        const cone = bevelCone(Z2, DELTA2, M);
        const zBack = backFaceZ(Z2, DELTA2, M, RE);
        const bore = (): THREE.Path => keyedBorePath(14, KEY2.b, KEY2.t2);
        const teeth = bevelGear(bevelHeel(Z2, DELTA2, Math.PI + Math.PI / Z2, M), zHeel, (RE - B) / RE, cone, [bore()]);
        // Web behind the teeth with lightening holes, then the hub up to the shoulder of the shaft.
        const web = new THREE.Shape();
        const webR = Math.max(GEAR2_HUB.r + 2, DE2 / 2 - 5);
        web.absarc(0, 0, webR, 0, Math.PI * 2, false);
        web.holes.push(bore());
        // Lightening holes where the web is wide enough (34 / ø11 on the default gear).
        const hr = Math.min(5.5, (webR - GEAR2_HUB.r) / 2 - 2.5);
        const hR = DE2 === 100 ? 34 : (webR + GEAR2_HUB.r) / 2;
        if (hr >= 3) {
          for (let i = 0; i < 6; i++) {
            const a = ((i + 0.5) / 6) * Math.PI * 2;
            web.holes.push(circlePath(hr, hR * Math.cos(a), hR * Math.sin(a)));
          }
        }
        const webGeo = extrudeCentered(web, 4, { bevel: 0.4, curveSegments: 48 });
        webGeo.translate(0, 0, zBack + 2);
        const hub = new THREE.Shape();
        hub.absarc(0, 0, GEAR2_HUB.r, 0, Math.PI * 2, false);
        hub.holes.push(bore());
        const len = GEAR2_HUB.z1 - zHeel;
        const hubGeo = extrudeCentered(hub, len, { bevel: 0.5, curveSegments: 40 });
        hubGeo.translate(0, 0, (GEAR2_HUB.z1 + zHeel) / 2);
        return new THREE.Mesh(merge([teeth, webGeo, hubGeo]), materials.paint(GEAR_COLOR, 0.6, 0.38));
      },
      meta: {
        name: L(`Конично колело z₂ = ${Z2}`, `Bevel gear z₂ = ${Z2}`),
        label: L(`Колело z₂ = ${Z2}`, `Gear z₂ = ${Z2}`),
        material: L('Стомана 18CrNiMo7-6, циментирани и закалени зъби', 'Steel 18CrNiMo7-6, case-hardened teeth'),
        func: L(
          `Завърта движението на 90° и намалява оборотите ${n(I, 1)} пъти. Зъбите се стесняват към върха на конуса, където се пресичат двете оси. Положението му по оста се нагласява с подложки.`,
          `Turns the motion through 90° and reduces the speed ${n(I, 1)} times. The teeth get narrower towards the cone apex, where the two axes meet. Its position along the axis is set with shims.`,
        ),
        dims: [
          { label: L('Модул / зъби', 'Module / teeth'), value: `m = ${n(M)} mm, z = ${Z2}` },
          { label: L('Ъгъл на конуса', 'Cone angle'), value: `δ₂ = ${deg(DELTA2)}°` },
          { label: L('Диаметри', 'Diameters'), value: `dₑ = ${n(DE2)}, dₐₑ = ${n(DAE2, 2)} mm` },
          { label: L('Ширина / отвор', 'Width / bore'), value: `b = ${B} mm / ø28 H7` },
        ],
      },
    },
    bearingPart(
      'brg2A',
      's2',
      S2_BRG_A,
      BRG_6006,
      95,
      L('Сачмен лагер 6006 – вал 2, опора A', 'Ball bearing 6006 – shaft 2, A'),
      L(
        'Опората до коничното колело. Поема най-голямата сила и осовата сила на колелото, затова е най-големият лагер.',
        'The support next to the bevel gear. It takes the largest force and the axial force of the gear, so it is the largest bearing.',
      ),
    ),
    bearingPart(
      'brg2B',
      's2',
      S2_BRG_B,
      BRG_6005,
      60,
      L('Сачмен лагер 6005 – вал 2, опора B', 'Ball bearing 6005 – shaft 2, B'),
      L('Задната опора на вал 2, до изходящия край.', 'The rear support of shaft 2, next to the output end.'),
    ),
  ];
  // Exploded view: both shafts first lift out of the supports with everything on them and move apart
  // (body frame of shaft 1: x = world +z, z = world −x), then the bearings and the gear slide off, the key last.
  const lift: Record<string, PartDef['position']> = { s1: [-40, 95, 50], s2: [45, 95, 55] };
  return list.map((p) => {
    if (!p.body) return p;
    return { ...p, approach: p.approach ?? p.explode.offset, explode: { ...p.explode, group: { offset: lift[p.body], order: 0 } } };
  });
}

/** Numbers for the drawings and the theory. */
export const DERIVED = { DE1, DE2, DAE1, DAE2, RE };
