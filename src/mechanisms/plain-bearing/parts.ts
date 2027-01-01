/**
 * Parts of the plain bearing. Fixed, in the world frame (shaft axis = world X, y up, the split plane y = 0): the
 * base of the housing with its foot, the oil sump, the sight glass and the drain plug; the cap with the filler
 * plug; the two cap bolts M16 with their nuts; the lower and the upper shell (steel back and white-metal lining);
 * the two seals; the oil in the sump. On the shaft body (local +Z = world X): the shaft ø80 / ø70. On a body of its
 * own, its axis 25 mm under the shaft's: the oil ring, which hangs on the shaft and turns slower than it.
 *
 * Intended contacts: the journal in the lining (drawn 0.05 mm clear – the real radial clearance is 40 … 60 µm), the
 * oil ring on the top of the shaft (along one line), the ring dipping 10 mm into the oil, the shells in the webs of
 * the housing and their flanges against the webs, the cap on the base at the split plane, the bolts through the two
 * flanges, the seals in the end walls round the shaft.
 */
import * as THREE from 'three';
import type { LText, PartBuildContext, PartDef } from '../../core/types';
import type { Pt } from '../../core/involute';
import { circlePath, creased, extrudeCentered, hexBolt, merge, revolve, ringProfile } from '../../three/geom';
import {
  B,
  BORE_TOL,
  CLEARANCE,
  D,
  END,
  HOUSING,
  J0,
  LIMITS,
  LINING,
  LOAD,
  OIL,
  RING,
  RING_DROP,
  RPM,
  SHAFT,
  SHAFT_STEEL,
  SHAFT_TOL,
  SHELL,
  WEB,
  type PlainBearing,
} from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');
const HOUSING_COLOR = '#3f6b5a';
const LINING_COLOR = '#d9d6cc';
const BRASS = '#c9a24a';
/** The lining drawn 0.05 mm clear of the journal on the radius. */
const R_BORE = D / 2 + 0.05;
const R_LINING = R_BORE + SHELL.lining;
const R_BACK = SHELL.outerD / 2;
const X_SHELL = B / 2;
const X_FLANGE = B / 2 + SHELL.flangeT;
const H = HOUSING;

/** Turns a geometry built along local +Z onto the world X axis (local x → world −z, y stays). */
const toX = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateY(Math.PI / 2);
/** Turns a shape drawn in (x, −z) and extruded along local Z so that its thickness is along world Y. */
const toY = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(-Math.PI / 2);

/**
 * A closed (r, z) profile turned through the angles φ0 … φ1 about local Z, with flat ends. φ is measured so that a
 * point is at (r·sin φ, −r·cos φ): φ = 0 is straight down, π straight up.
 */
function arcRevolve(profile: Pt[], phi0: number, phi1: number, segments: number): THREE.BufferGeometry {
  const pts = profile.map(([r, z]) => new THREE.Vector2(r, z));
  const n = Math.max(2, Math.round((segments * (phi1 - phi0)) / (2 * Math.PI)));
  const lathe = new THREE.LatheGeometry(pts, n, phi0, phi1 - phi0).rotateX(Math.PI / 2);
  const end = (phi: number, flip: boolean): THREE.BufferGeometry => {
    const shape = new THREE.Shape(pts);
    const g = new THREE.ShapeGeometry(shape).toNonIndexed();
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const r = p.getX(i);
      const z = p.getY(i);
      p.setXYZ(i, r * Math.sin(phi), -r * Math.cos(phi), z);
    }
    if (flip) {
      for (let i = 0; i < p.count; i += 3) {
        const x = p.getX(i + 1), y = p.getY(i + 1), z = p.getZ(i + 1);
        p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
        p.setXYZ(i + 2, x, y, z);
      }
    }
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g.computeVertexNormals();
    return g;
  };
  const l = lathe.toNonIndexed();
  l.deleteAttribute('uv');
  return merge([l, end(phi0, false), end(phi1, true)]);
}

/**
 * Profile of the steel back of a shell: the land r 41.5 … 50 over |z| ≤ 30 and the two flanges ø116 × 5. The lining
 * covers only the land (B = 60); under the flanges the bore is relieved to r 41.5, where the oil runs out.
 */
const backProfile = (): Pt[] => [
  [R_LINING, -X_FLANGE],
  [SHELL.flangeD / 2 - 0.5, -X_FLANGE],
  [SHELL.flangeD / 2, -X_FLANGE + 0.5],
  [SHELL.flangeD / 2, -X_SHELL],
  [R_BACK, -X_SHELL],
  [R_BACK, X_SHELL],
  [SHELL.flangeD / 2, X_SHELL],
  [SHELL.flangeD / 2, X_FLANGE - 0.5],
  [SHELL.flangeD / 2 - 0.5, X_FLANGE],
  [R_LINING, X_FLANGE],
  [R_LINING, -X_FLANGE],
];
/** The lining: its bore face split every `step` mm when given, so that the paint of the film pressure can follow it across the width. */
const liningProfile = (z0: number, z1: number, step = 0): Pt[] => {
  const n = step > 0 ? Math.max(1, Math.round((z1 - z0) / step)) : 1;
  const bore: Pt[] = Array.from({ length: n + 1 }, (_, i) => [R_BORE, z1 - ((z1 - z0) * i) / n] as Pt);
  return [[R_BORE, z0], [R_LINING, z0], [R_LINING, z1], ...bore];
};
const backPart = (z0: number, z1: number): Pt[] => [
  [R_LINING, z0],
  [R_BACK, z0],
  [R_BACK, z1],
  [R_LINING, z1],
  [R_LINING, z0],
];

function doubleSided(m: THREE.Material): THREE.Material {
  m.side = THREE.DoubleSide;
  return m;
}

/** The lower shell: a continuous half ring under the journal – the oil film carries the load here. */
function shellLower({ materials }: PartBuildContext): THREE.Object3D {
  const g = new THREE.Group();
  const a0 = -Math.PI / 2;
  const a1 = Math.PI / 2;
  g.add(new THREE.Mesh(toX(arcRevolve(liningProfile(-X_SHELL, X_SHELL, 3), a0, a1, 96)), doubleSided(materials.paint(LINING_COLOR, 0.7, 0.35))));
  g.add(new THREE.Mesh(toX(arcRevolve(backProfile(), a0, a1, 96)), doubleSided(materials.steel())));
  return g;
}

/** The upper shell: the same half ring over the journal, with the window the oil ring runs through. */
function shellUpper({ materials }: PartBuildContext): THREE.Object3D {
  const g = new THREE.Group();
  const a0 = Math.PI / 2;
  const a1 = (3 * Math.PI) / 2;
  const w = (SHELL.windowDeg * Math.PI) / 180;
  const half = SHELL.window / 2;
  const lining = [
    arcRevolve(liningProfile(-X_SHELL, -half), a0, a1, 96),
    arcRevolve(liningProfile(half, X_SHELL), a0, a1, 96),
    arcRevolve(liningProfile(-half, half), a0, Math.PI - w, 96),
    arcRevolve(liningProfile(-half, half), Math.PI + w, a1, 96),
  ];
  // The back: the flanged ends outside the window, the plain land across it.
  const fl = SHELL.flangeD / 2;
  const sideBack = (sign: number): Pt[] => {
    const p: Pt[] = [
      [R_LINING, half],
      [R_BACK, half],
      [R_BACK, X_SHELL],
      [fl, X_SHELL],
      [fl, X_FLANGE - 0.5],
      [fl - 0.5, X_FLANGE],
      [R_LINING, X_FLANGE],
      [R_LINING, half],
    ];
    return sign > 0 ? p : p.map(([r, z]) => [r, -z] as Pt).reverse();
  };
  const back = [
    arcRevolve(sideBack(-1), a0, a1, 96),
    arcRevolve(sideBack(1), a0, a1, 96),
    arcRevolve(backPart(-half, half), a0, Math.PI - w, 96),
    arcRevolve(backPart(-half, half), Math.PI + w, a1, 96),
  ];
  g.add(new THREE.Mesh(toX(merge(lining)), doubleSided(materials.paint(LINING_COLOR, 0.7, 0.35))));
  g.add(new THREE.Mesh(toX(merge(back)), doubleSided(materials.steel())));
  return g;
}

/** The shaft: the journal ø80 through the housing, ø70 beyond with a fillet at each shoulder; a keyway at +x. */
export function shaftProfile(): Pt[] {
  const r0 = SHAFT.d1 / 2;
  const r1 = D / 2;
  const zL = SHAFT.halfLength;
  const zJ = SHAFT.journalHalf;
  return [
    [0, -zL],
    [r0 - 1.5, -zL],
    [r0, -zL + 1.5],
    [r0, -zJ - 3],
    [r0 + 1.2, -zJ - 1.2],
    [r1 - 1, -zJ],
    [r1, -zJ + 1],
    [r1, zJ - 1],
    [r1 - 1, zJ],
    [r0 + 1.2, zJ + 1.2],
    [r0, zJ + 3],
    [r0, zL - 1.5],
    [r0 - 1.5, zL],
    [0, zL],
  ];
}

function shaft({ materials }: PartBuildContext): THREE.Object3D {
  return new THREE.Mesh(revolve(shaftProfile(), 72, undefined, 6), materials.steel());
}

/** The oil ring: brass, ø130 × ø146 × 10, on its own body (its centre 25 below the shaft's). */
function ring({ materials }: PartBuildContext): THREE.Object3D {
  const ri = RING.innerD / 2;
  return new THREE.Mesh(revolve(ringProfile(ri, ri + RING.section, -RING.width / 2, RING.width / 2, 0.8), 96), materials.paint(BRASS, 0.85, 0.3));
}

/** The cross-section of the base walls (u = −world z, v = world y): a U open at the split. */
function baseWallShape(): THREE.Shape {
  const o = H.halfWidth;
  const i = H.halfWidth - H.wall;
  const yb = H.sumpY - H.wall;
  return new THREE.Shape([
    new THREE.Vector2(-o, 0),
    new THREE.Vector2(-o, yb + 10),
    new THREE.Vector2(-o + 10, yb),
    new THREE.Vector2(o - 10, yb),
    new THREE.Vector2(o, yb + 10),
    new THREE.Vector2(o, 0),
    new THREE.Vector2(i, 0),
    new THREE.Vector2(i, H.sumpY + 8),
    new THREE.Vector2(i - 8, H.sumpY),
    new THREE.Vector2(-i + 8, H.sumpY),
    new THREE.Vector2(-i, H.sumpY + 8),
    new THREE.Vector2(-i, 0),
  ]);
}

/** A plate across the housing below the split with a half-round notch of radius r at the top (u, v as above). */
function notchedPlate(u: number, v0: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-u, v0);
  s.lineTo(u, v0);
  s.lineTo(u, 0);
  s.lineTo(r, 0);
  s.absarc(0, 0, r, 0, -Math.PI, true);
  s.lineTo(-u, 0);
  s.lineTo(-u, v0);
  return s;
}

/** The two ears at the split with the bolt holes, drawn in (x, −z), thickness along y. */
function flangeEars(y0: number): THREE.BufferGeometry {
  const f = H.flange;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // In (sx, sy) = (x, −z): the ear from the wall out to z = ±140, ±42 along the shaft.
    const z0 = H.halfWidth - 2;
    const lo = side > 0 ? -f.half : z0;
    const hi = side > 0 ? -z0 : f.half;
    const s = new THREE.Shape([
      new THREE.Vector2(-f.halfLength, lo),
      new THREE.Vector2(f.halfLength, lo),
      new THREE.Vector2(f.halfLength, hi),
      new THREE.Vector2(-f.halfLength, hi),
    ]);
    s.holes.push(circlePath(f.boltD / 2 + 1, 0, -side * f.bolt));
    parts.push(toY(extrudeCentered(s, f.t, { bevel: 1, curveSegments: 24 })).translate(0, y0 + f.t / 2, 0));
  }
  return merge(parts);
}

function base({ materials }: PartBuildContext): THREE.Object3D {
  const paint = materials.paint(HOUSING_COLOR, 0.3, 0.55);
  const parts: THREE.BufferGeometry[] = [];
  // The walls and the bottom of the sump, 120 along the shaft.
  parts.push(toX(extrudeCentered(baseWallShape(), 2 * H.halfLength, { bevel: 1.2, curveSegments: 8 })));
  // The end walls with the half seal bores.
  for (const s of [-1, 1]) {
    const t = END.outer - END.inner;
    parts.push(toX(extrudeCentered(notchedPlate(H.halfWidth - 0.5, H.sumpY - 0.5, END.sealD / 2), t, { bevel: 1, curveSegments: 40 })).translate(s * (END.inner + t / 2), 0, 0));
  }
  // The webs the lower shell lies in, either side of the chamber of the ring; above the oil.
  for (const s of [-1, 1]) {
    const t = WEB.outer - WEB.inner;
    parts.push(toX(extrudeCentered(notchedPlate(H.halfWidth - H.wall + 0.5, -62, R_BACK + 0.02), t, { bevel: 0.8, curveSegments: 48 })).translate(s * (WEB.inner + t / 2), 0, 0));
  }
  parts.push(flangeEars(-H.flange.t));
  // The foot with two holes for M20, and four ribs from the foot up the sides.
  const f = H.foot;
  const foot = new THREE.Shape();
  foot.moveTo(-f.halfLength, -f.half);
  foot.lineTo(f.halfLength, -f.half);
  foot.lineTo(f.halfLength, f.half);
  foot.lineTo(-f.halfLength, f.half);
  foot.lineTo(-f.halfLength, -f.half);
  for (const z of [-f.slot, f.slot]) foot.holes.push(circlePath(11, 0, z));
  parts.push(toY(extrudeCentered(foot, f.t, { bevel: 1.5, curveSegments: 24 })).translate(0, H.footY + f.t / 2, 0));
  const yTop = H.footY + f.t;
  for (const side of [-1, 1]) {
    for (const x of [-38, 38]) {
      const rib = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(f.half - H.halfWidth - 15, 0), new THREE.Vector2(0, 70)]);
      // Drawn in (u, v) from the side wall outwards; u is −world z.
      const g = extrudeCentered(rib, 12, { bevel: 0.6 }).translate(0, 0, 0);
      g.scale(-side, 1, 1);
      parts.push(toX(g).translate(x, yTop, 0).translate(0, 0, side * H.halfWidth));
    }
  }
  // The boss of the sight glass on the +z side at the oil level, and the boss of the drain plug low on −z.
  const glassBoss = revolve(ringProfile(14, 24, 0, 8, 1), 48).translate(0, H.oilY, H.halfWidth - 1);
  const drainBoss = revolve(ringProfile(9, 16, -8, 0, 1), 32).translate(0, H.sumpY + 10, -H.halfWidth + 1);
  parts.push(glassBoss, drainBoss);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(creased(merge(parts), 35), paint));
  // The glass with its level mark, the drain plug.
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 2, 40).rotateX(Math.PI / 2).translate(0, H.oilY, H.halfWidth + 5), materials.translucent('#bfe3f2', 0.35));
  const mark = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 1).translate(0, H.oilY, H.halfWidth + 6.6), materials.paint('#c0392b', 0.1, 0.6));
  const plug = new THREE.Mesh(hexBolt(22 / Math.sqrt(3), 9).rotateX(-Math.PI / 2).translate(0, H.sumpY + 10, -H.halfWidth - 10), materials.darkSteel());
  g.add(glass, mark, plug);
  return g;
}

/** The cross-section of the cap (u, v): an arch over the split, walls 12 thick. */
function capShape(o: number, i: number): THREE.Shape {
  const yc = H.topY - o;
  const s = new THREE.Shape();
  s.moveTo(-o, 0);
  s.lineTo(-o, yc);
  s.absarc(0, yc, o, Math.PI, 0, true);
  s.lineTo(o, 0);
  s.lineTo(i, 0);
  s.lineTo(i, yc);
  s.absarc(0, yc, i, 0, Math.PI, false);
  s.lineTo(-i, 0);
  s.lineTo(-o, 0);
  return s;
}

function cap({ materials }: PartBuildContext): THREE.Object3D {
  const paint = materials.paint(HOUSING_COLOR, 0.3, 0.55);
  const o = H.halfWidth;
  const i = H.halfWidth - H.wall;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(toX(extrudeCentered(capShape(o, i), 2 * H.halfLength, { bevel: 1.2, curveSegments: 40 })));
  // End walls: the arch closed, less the half seal bore.
  for (const s of [-1, 1]) {
    const oe = o - 0.5;
    const yc = H.topY - o;
    const r = END.sealD / 2;
    const sh = new THREE.Shape();
    sh.moveTo(-oe, 0);
    sh.lineTo(-oe, yc);
    sh.absarc(0, yc, oe, Math.PI, 0, true);
    sh.lineTo(oe, 0);
    sh.lineTo(r, 0);
    sh.absarc(0, 0, r, 0, Math.PI, false);
    sh.lineTo(-oe, 0);
    const t = END.outer - END.inner;
    parts.push(toX(extrudeCentered(sh, t, { bevel: 1, curveSegments: 40 })).translate(s * (END.inner + t / 2), 0, 0));
  }
  // The webs over the upper shell.
  for (const s of [-1, 1]) {
    const w = new THREE.Shape();
    w.moveTo(-i - 0.5, 0);
    w.lineTo(-R_BACK - 0.02, 0);
    w.absarc(0, 0, R_BACK + 0.02, Math.PI, 0, true);
    w.lineTo(i + 0.5, 0);
    w.lineTo(i + 0.5, 62);
    w.lineTo(-i - 0.5, 62);
    w.lineTo(-i - 0.5, 0);
    const t = WEB.outer - WEB.inner;
    parts.push(toX(extrudeCentered(w, t, { bevel: 0.8, curveSegments: 48 })).translate(s * (WEB.inner + t / 2), 0, 0));
  }
  parts.push(flangeEars(0));
  // The boss of the filler plug on top, over the ring.
  parts.push(toY(revolve(ringProfile(12, 22, 0, 14, 1), 40)).translate(0, H.topY - 6, 0));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(creased(merge(parts), 35), paint));
  g.add(new THREE.Mesh(hexBolt(13, 10).translate(0, H.topY + 8 + 5, 0), materials.darkSteel()));
  return g;
}

/** The two cap bolts M16 × 70 (8.8) with their nuts, through both flanges. */
function bolts({ materials }: PartBuildContext): THREE.Object3D {
  const f = H.flange;
  const parts: THREE.BufferGeometry[] = [];
  const r = 24 / Math.sqrt(3);
  for (const z of [-f.bolt, f.bolt]) {
    parts.push(hexBolt(r, 10).translate(0, f.t + 5, z));
    parts.push(new THREE.CylinderGeometry(f.boltD / 2, f.boltD / 2, 2 * f.t + 22, 24).translate(0, -11, z));
    parts.push(hexBolt(r, 13, { nut: true }).translate(0, -f.t - 6.5, z));
  }
  return new THREE.Mesh(merge(parts), materials.darkSteel());
}

/** The seals: a ring in each end wall round the journal (a felt ring in a steel carrier). */
function seals({ materials }: PartBuildContext): THREE.Object3D {
  const t = END.outer - END.inner;
  const parts = [-1, 1].map((s) => toX(revolve(ringProfile(D / 2 + 0.1, END.sealD / 2 + 3, -t / 2 + 2, t / 2 - 2, 0.5), 72)).translate(s * (END.inner + t / 2), 0, 0));
  return new THREE.Mesh(merge(parts), materials.paint('#2f2f2f', 0.2, 0.8));
}

/** The oil in the sump, up to the level mark (inside the walls, round the foot of the webs). */
function oil({ materials }: PartBuildContext): THREE.Object3D {
  const w = 2 * (H.halfWidth - H.wall) - 1;
  const l = 2 * END.inner - 1;
  const h = H.oilY - H.sumpY;
  return new THREE.Mesh(new THREE.BoxGeometry(l, h, w).translate(0, H.sumpY + h / 2, 0), materials.translucent('#c58a1c', 0.45));
}

/** The oil in the sump, litres. */
export const OIL_LITRES = ((2 * (H.halfWidth - H.wall) - 1) * (2 * END.inner - 1) * (H.oilY - H.sumpY)) / 1e6;

export function makeParts(j: PlainBearing = J0): PartDef[] {
  const fit = `ø${D} +${BORE_TOL.ei} … +${BORE_TOL.es} µm`;
  return [
    {
      id: 'base',
      fixed: true,
      position: [0, 0, 0],
      explode: { offset: [0, -40, 0], order: 8 },
      build: base,
      meta: {
        name: L('Корпус (долна част) с маслена вана', 'Housing base with the oil sump'),
        label: L('Корпус', 'Housing base'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          `Носи долната вложка и маслото – около ${nb(OIL_LITRES, 1)} l ISO VG ${j.cfg.vg} до червената черта на шаугласа. Топлината от триенето (${Math.round(j.point.Pf)} W) излиза през стените му навън: по ${nb(j.heatPerK, 1)} W на всеки градус над въздуха.`,
          `Carries the lower shell and the oil – about ${OIL_LITRES.toFixed(1)} l of ISO VG ${j.cfg.vg} up to the red line of the sight glass. The heat of the friction (${Math.round(j.point.Pf)} W) leaves through its walls: ${j.heatPerK.toFixed(1)} W for every degree above the air.`,
        ),
        dims: [
          { label: L('Височина / дължина', 'Height / length'), value: `${H.height} / ${H.length} mm` },
          { label: L('Стъпка на болтовете на основата', 'Foot bolt spacing'), value: `${2 * H.foot.slot} mm, M20` },
        ],
      },
    },
    {
      id: 'shellLower',
      position: [0, 0, 0],
      explode: { offset: [0, -20, 0], order: 6 },
      approach: [0, 160, 0],
      build: shellLower,
      meta: {
        name: L('Долна вложка с бабит', 'Lower shell, white-metal lined'),
        label: L('Долна вложка', 'Lower shell'),
        material: L(`Стоманен гръб, облицовка бабит ${LINING.name}, ${nb(SHELL.lining, 1)} mm`, `Steel back, lining white metal ${LINING.name}, ${SHELL.lining} mm`),
        func: L(
          `Тук е маслото, което носи вала: средният натиск е ${nb(j.pMean, 2)} MPa, но в маслото под вала стига ${nb(j.pMax, 1)} MPa. Вложката е без прорези – всеки канал в товарната зона би изпуснал натиска.`,
          `This is where the oil that carries the shaft is: the mean pressure is ${j.pMean.toFixed(2)} MPa, but in the oil under the shaft it reaches ${j.pMax.toFixed(1)} MPa. The shell has no slots – any groove in the loaded zone would let the pressure out.`,
        ),
        dims: [
          { label: L('Отвор / ширина', 'Bore / width'), value: `${fit} / B ${B}` },
          { label: L('Хлабина', 'Clearance'), value: `${CLEARANCE.min} … ${CLEARANCE.max} µm` },
        ],
      },
    },
    {
      id: 'shaft',
      body: 'shaft',
      position: [0, 0, 0],
      explode: { offset: [0, 0, 330], order: 5 },
      approach: [0, 0, 320],
      build: shaft,
      meta: {
        name: L(`Вал ø${D} ${SHAFT_TOL.name}`, `Shaft ø${D} ${SHAFT_TOL.name}`),
        label: L('Вал', 'Shaft'),
        material: L(`Стомана ${SHAFT_STEEL.name}, шийката шлифована Rz ≤ 2 µm`, `Steel ${SHAFT_STEEL.name}, the journal ground to Rz ≤ 2 µm`),
        func: L(
          `Върти се с ${RPM} min⁻¹ и сам вкарва маслото в стесняващата се хлабина: изплува на ${nb(j.point.h0, 1)} µm над бабита и се отмества встрани на ${Math.round(j.point.film.beta)}° от посоката на товара.`,
          `Turns at ${RPM} min⁻¹ and drags the oil into the narrowing gap itself: it floats ${j.point.h0.toFixed(1)} µm above the white metal and moves aside ${Math.round(j.point.film.beta)}° from the line of the load.`,
        ),
        dims: [
          { label: L('Шийка / край', 'Journal / end'), value: `ø${D} ${SHAFT_TOL.name} / ø${SHAFT.d1}` },
          { label: L('Товар', 'Load'), value: `${LOAD / 1000} kN` },
        ],
      },
    },
    {
      id: 'ring',
      body: 'ring',
      position: [0, 0, 0],
      explode: { offset: [0, 120, 0], order: 4 },
      approach: [0, 140, 0],
      build: ring,
      meta: {
        name: L(`Маслен пръстен ø${RING.innerD}`, `Oil ring ø${RING.innerD}`),
        label: L('Маслен пръстен', 'Oil ring'),
        material: L('Месинг CuZn37', 'Brass CuZn37'),
        func: L(
          `Виси свободно на вала и се върти от триенето по него – около половината от скоростта на търкаляне. Долу гребе от маслото (потопен ${H.oilY - (-RING_DROP - RING.innerD / 2 - RING.section)} mm) и го носи до вала: така валът сам се маже, без помпа.`,
          `Hangs free on the shaft and is turned by the friction on it – at about half the speed of rolling. Below it scoops oil (it dips ${H.oilY - (-RING_DROP - RING.innerD / 2 - RING.section)} mm) and carries it up to the shaft: the shaft oils itself, with no pump.`,
        ),
        dims: [{ label: L('Отвор / сечение', 'Bore / section'), value: `ø${RING.innerD} / ${RING.section} × ${RING.width}` }],
      },
    },
    {
      id: 'shellUpper',
      position: [0, 0, 0],
      explode: { offset: [0, 170, 0], order: 3 },
      approach: [0, 170, 0],
      build: shellUpper,
      meta: {
        name: L('Горна вложка с прозорец за пръстена', 'Upper shell with the window for the ring'),
        label: L('Горна вложка', 'Upper shell'),
        material: L(`Стоманен гръб, бабит ${LINING.name}`, `Steel back, white metal ${LINING.name}`),
        func: L(
          `Горе няма товар, затова тук може да има прорез ${SHELL.window} mm за пръстена. През него маслото пада на вала и оттам влиза в широката хлабина.`,
          `There is no load at the top, so it can have a ${SHELL.window} mm slot for the ring. Through it the oil falls on the shaft and from there into the wide gap.`,
        ),
        dims: [{ label: L('Прозорец', 'Window'), value: `${SHELL.window} mm, ±${SHELL.windowDeg}°` }],
      },
    },
    {
      id: 'seals',
      position: [0, 0, 0],
      explode: { offset: [0, 70, 0], order: 7 },
      build: seals,
      meta: {
        name: L(`Уплътнения ø${D} в челните стени`, `Seals ø${D} in the end walls`),
        label: L('Уплътнения', 'Seals'),
        material: L('Филц в стоманен държач', 'Felt in a steel carrier'),
        func: L(
          'Връщат маслото, изтекло встрани от вложките, във ваната и не пускат прах вътре.',
          'Keep the oil that leaks out at the sides of the shells in the housing and the dust out of it.',
        ),
        dims: [{ label: L('Вал', 'Shaft'), value: `ø${D}` }],
      },
    },
    {
      id: 'cap',
      position: [0, 0, 0],
      explode: { offset: [0, 260, 0], order: 2 },
      approach: [0, 260, 0],
      build: cap,
      meta: {
        name: L('Капак на корпуса с пробка за масло', 'Housing cap with the filler plug'),
        label: L('Капак', 'Cap'),
        material: L('Сив чугун EN-GJL-250', 'Grey cast iron EN-GJL-250'),
        func: L(
          'Притиска горната вложка. Капакът и основата се обработват заедно и не се разменят с други; пробката отгоре е точно над пръстена.',
          'Holds the upper shell down. Cap and base are machined together and never swapped with others; the plug on top is right above the ring.',
        ),
        dims: [{ label: L('Височина над оста', 'Height above the axis'), value: `${H.topY} mm` }],
      },
    },
    {
      id: 'bolts',
      position: [0, 0, 0],
      explode: { offset: [0, 360, 0], order: 1 },
      approach: [0, 300, 0],
      build: bolts,
      meta: {
        name: L('Болтове на капака M16 × 70 с гайки', 'Cap bolts M16 × 70 with nuts'),
        label: L('Болтове на капака', 'Cap bolts'),
        material: L('Стомана 8.8', 'Steel 8.8'),
        func: L(
          `Държат капака към основата. Товарът (${LOAD / 1000} kN) е надолу, в основата – болтовете не го носят, само затварят корпуса.`,
          `Hold the cap to the base. The load (${LOAD / 1000} kN) is downwards, into the base – the bolts do not carry it, they only close the housing.`,
        ),
        dims: [{ label: L('Резба / стъпка', 'Thread / spacing'), value: `M${H.flange.boltD} / ${2 * H.flange.bolt} mm` }],
      },
    },
    {
      id: 'oil',
      position: [0, 0, 0],
      explode: { offset: [0, -40, 0], order: 9 },
      build: oil,
      meta: {
        name: L(`Масло ISO VG ${OIL.vg}`, `Oil ISO VG ${OIL.vg}`),
        label: L('Масло', 'Oil'),
        material: L('Минерално масло', 'Mineral oil'),
        func: L(
          `При ${Math.round(j.point.T)} °C вискозитетът е ${nb(j.point.eta * 1000, 1)} mPa·s – ${nb(j.eta40 / j.point.eta, 1)} пъти по-рядко от 40 °C. Колкото по-топло, толкова по-тънък е масленият слой под вала.`,
          `At ${Math.round(j.point.T)} °C its viscosity is ${(j.point.eta * 1000).toFixed(1)} mPa·s – ${(j.eta40 / j.point.eta).toFixed(1)} times thinner than at 40 °C. The warmer it is, the thinner the film under the shaft.`,
        ),
        dims: [
          { label: L('Количество', 'Quantity'), value: `${nb(OIL_LITRES, 1)} l` },
          { label: L('Граница', 'Limit'), value: `T ≤ ${LIMITS.TLim} °C` },
        ],
      },
    },
  ];
}

export const parts: PartDef[] = makeParts();
