/**
 * Close-up of the load inside the bearings: the radial load of each bearing is not carried by all its rolling
 * elements, only by those in the load zone, half the circle on the side the shaft pushes towards. A bar outside the
 * outer ring at every ball or roller shows its load (Stribeck, Palmgren: Q = Qmax·cos^e ψ); the bars run round
 * with the cage, a little under half the shaft speed, so each element is loaded and unloaded once per cage turn
 * and the most loaded spot of the outer ring stays where it is. The live number is the load of the marked roller.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { outerRacePassFrequency, rollingElementLoads, stribeckMaxLoad } from '../../core/engineering';
import { labelSprite } from '../../three/forceArrows';
import { BEARING_A, BEARING_B, SPAN, type UnitJoint } from './params';
import { CAGE_A, CAGE_B } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { low: '#3f8cff', high: '#ff7a2f', marked: '#ff3b5c', zone: '#ffd04a', ring: '#9aa6b2' };
/** The bar of the most loaded element is drawn this many mm long. */
const DRAWN_MAX = 24;

/** One bearing of the arrangement as the close-up sees it. */
export interface BearingRow {
  name: string;
  x: number;
  kind: 'ball' | 'roller';
  count: number;
  diameter: number;
  pitch: number;
  cage: number;
  Fr: number;
  /** Direction the shaft pushes the bearing, as the angle θ in the plane across the shaft (θ = 0 up, 90° towards +z). */
  loadAngle: number;
}

/** The two bearings with their loads and the direction the shaft presses on each. */
export function bearingRows(j: UnitJoint): BearingRow[] {
  const ballB = j.cfg.bearingB === 'ball';
  return [
    {
      name: 'A',
      x: 0,
      kind: 'ball',
      count: BEARING_A.balls.count,
      diameter: BEARING_A.balls.diameter,
      pitch: BEARING_A.balls.pitchDiameter,
      cage: CAGE_A,
      Fr: j.RA,
      // Bearing A pulls the shaft along (RAr, RAt); the shaft pushes back the other way.
      loadAngle: Math.atan2(-j.RAt, -j.RAr),
    },
    {
      name: 'B',
      x: SPAN,
      kind: ballB ? 'ball' : 'roller',
      count: ballB ? BEARING_A.balls.count : BEARING_B.rollers.count,
      diameter: ballB ? BEARING_A.balls.diameter : BEARING_B.rollers.diameter,
      pitch: ballB ? BEARING_A.balls.pitchDiameter : BEARING_B.rollers.pitchDiameter,
      cage: ballB ? CAGE_A : CAGE_B,
      Fr: j.RB,
      loadAngle: Math.atan2(j.RBt, j.RBr),
    },
  ];
}

/**
 * Where the rolling elements are at the shaft angle (rad), as θ in the plane across the shaft. They sit on the
 * pitch circle from the body's local +x, which the body frame turns to −z, and run round with the cage.
 */
export function elementAngles(row: BearingRow, angle: number): number[] {
  return Array.from({ length: row.count }, (_, i) => (2 * Math.PI * i) / row.count + angle * row.cage - Math.PI / 2);
}

/** The load of every element of a bearing at the shaft angle, N. */
export function loadsAt(row: BearingRow, angle: number): number[] {
  return rollingElementLoads(
    row.Fr,
    elementAngles(row, angle).map((t) => t - row.loadAngle),
    row.kind,
  );
}

/** The largest element load of a bearing over a cage turn (an element right on the load line). */
export function peakLoad(row: BearingRow): number {
  const psi = Array.from({ length: row.count }, (_, i) => (2 * Math.PI * i) / row.count);
  return rollingElementLoads(row.Fr, psi, row.kind)[0];
}

/** How many elements carry load with one of them on the load line. */
function loadedCount(row: BearingRow): number {
  const psi = Array.from({ length: row.count }, (_, i) => (2 * Math.PI * i) / row.count);
  return rollingElementLoads(row.Fr, psi, row.kind).filter((q) => q > 1e-6).length;
}

function overlay(j: UnitJoint): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const rows = bearingRows(j);
  const max = Math.max(...rows.map(peakLoad), 1e-9);
  const rOut = BEARING_A.D / 2 + 1.5;
  const barGeo = new THREE.CylinderGeometry(1.3, 1.3, 1, 8).translate(0, 0.5, 0);
  const dotGeo = new THREE.SphereGeometry(2.6, 16, 12);
  disposables.push(barGeo, dotGeo);
  const low = new THREE.Color(COLORS.low);
  const high = new THREE.Color(COLORS.high);
  const add = (o: THREE.Object3D, order = 40): void => {
    o.renderOrder = order;
    root.add(o);
  };
  const sprite = (text: string, color: string, h: number): THREE.Sprite => {
    const s = labelSprite(text, color, h);
    disposables.push(s.material, (s.material as THREE.SpriteMaterial).map!);
    return s;
  };
  const items = rows.map((row) => {
    // A thin ring round the outer ring, the base of the bars.
    const ringGeo = new THREE.TorusGeometry(rOut, 0.35, 6, 96).rotateY(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.ring, depthTest: false, transparent: true, opacity: 0.8 });
    disposables.push(ringGeo, ringMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.x = row.x;
    add(ring, 39);
    // The load line: where the shaft pushes the bearing.
    const dir = new THREE.Vector3(0, Math.cos(row.loadAngle), Math.sin(row.loadAngle));
    const zoneGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(row.x, 0, 0), new THREE.Vector3(row.x, 0, 0).addScaledVector(dir, rOut + DRAWN_MAX + 8)]);
    const zoneMat = new THREE.LineDashedMaterial({ color: COLORS.zone, dashSize: 3, gapSize: 2, depthTest: false, transparent: true });
    const zone = new THREE.Line(zoneGeo, zoneMat);
    zone.computeLineDistances();
    disposables.push(zoneGeo, zoneMat);
    add(zone, 39);
    const peak = peakLoad(row);
    const label = sprite(`${row.name}: Q_max = ${nb(peak, 0)} N`, COLORS.zone, 5);
    label.position.set(row.x, 0, 0).addScaledVector(dir, rOut + DRAWN_MAX + 16);
    add(label, 42);
    const bars = Array.from({ length: row.count }, (_, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: COLORS.low, depthTest: false, transparent: true });
      disposables.push(mat);
      const bar = new THREE.Mesh(barGeo, mat);
      add(bar, i === 0 && row.name === 'B' ? 42 : 41);
      return { bar, mat };
    });
    return { row, bars };
  });
  // The marked roller of bearing B, on its pitch circle.
  const B = rows[1];
  const markMat = new THREE.MeshBasicMaterial({ color: COLORS.marked, depthTest: false, transparent: true });
  disposables.push(markMat);
  const mark = new THREE.Mesh(dotGeo, markMat);
  add(mark, 43);
  const up = new THREE.Vector3(0, 1, 0);
  return {
    object: root,
    update(angle) {
      let marked = 0;
      for (const { row, bars } of items) {
        const q = loadsAt(row, angle);
        const t = elementAngles(row, angle);
        bars.forEach(({ bar, mat }, i) => {
          const radial = new THREE.Vector3(0, Math.cos(t[i]), Math.sin(t[i]));
          const len = (q[i] / max) * DRAWN_MAX;
          bar.visible = len > 0.3;
          bar.position.set(row.x, 0, 0).addScaledVector(radial, rOut);
          bar.quaternion.setFromUnitVectors(up, radial);
          bar.scale.set(1, Math.max(len, 0.01), 1);
          if (row === B && i === 0) mat.color.set(COLORS.marked);
          else mat.color.copy(low).lerp(high, q[i] / max);
        });
        if (row === B) {
          marked = q[0];
          mark.position.set(row.x, (row.pitch / 2) * Math.cos(t[0]), (row.pitch / 2) * Math.sin(t[0]));
        }
      }
      return { contacts: Math.round(marked) };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createCloseUp(j: UnitJoint): CloseUpDef {
  const rows = bearingRows(j);
  const [A, B] = rows;
  return {
    title: L('Товарът в лагерите', 'The load inside the bearings'),
    button: L('Търкалящи тела', 'Rolling elements'),
    intro: L(
      `Радиалният товар на лагера не се носи от всички сачми и ролки, а само от тези в зоната на натоварване – половината окръжност откъм страната, към която валът натиска (жълтата линия). Стълбчетата извън външния пръстен показват товара на всяко тяло: най-голям е на линията на товара и пада до нула на 90° от нея. Телата обикалят със сепаратора и всяко се натоварва и разтоварва веднъж на оборот на сепаратора; най-натовареното място на външния пръстен остава на едно място.`,
      `A bearing’s radial load is not carried by all its balls and rollers, only by those in the load zone – the half circle on the side the shaft presses towards (the yellow line). The bars outside the outer ring show the load of each element: it is largest on the load line and falls to zero 90° from it. The elements run round with the cage, and each is loaded and unloaded once per cage turn; the most loaded spot of the outer ring stays in one place.`,
    ),
    countLabel: L(`Товар на отбелязаното тяло в лагер B, N`, `Load of the marked element in bearing B, N`),
    camera: { target: [SPAN / 2 + 5, 0, 0], dir: [0.5, 0.55, 0.75], radius: 64 },
    focusParts: ['shaft', 'bearingA', 'bearingB', 'innerB'],
    legend: [
      { color: COLORS.zone, label: L('Линия на товара', 'Load line') },
      { color: COLORS.low, label: L('Слабо натоварено тяло', 'Lightly loaded element') },
      { color: COLORS.high, label: L('Най-натоварено тяло', 'Most loaded element') },
      { color: COLORS.marked, label: L('Отбелязаното тяло в B', 'The marked element in B'), dot: true },
    ],
    createOverlay: () => overlay(j),
    facts() {
      const n = j.cfg.rpm;
      const qa = peakLoad(A);
      const qb = peakLoad(B);
      const bpfo = (r: (typeof rows)[number]) => outerRacePassFrequency(r.count, r.diameter, r.pitch, n);
      return [
        { label: L('Радиален товар F_r A / B', 'Radial load F_r A / B'), value: `${nb(A.Fr, 0)} / ${nb(B.Fr, 0)} N` },
        { label: L(`Брой тела A / B`, `Number of elements A / B`), value: `${A.count} / ${B.count}` },
        { label: L('Най-натоварено тяло Q_max A / B', 'Most loaded element Q_max A / B'), value: `${nb(qa, 0)} / ${nb(qb, 0)} N` },
        {
          label: L('По Щрибек (5 или 4,6)·F_r / Z', 'By Stribeck (5 or 4.6)·F_r / Z'),
          value: `${nb(stribeckMaxLoad(A.Fr, A.count, A.kind), 0)} / ${nb(stribeckMaxLoad(B.Fr, B.count, B.kind), 0)} N`,
        },
        { label: L('Сепараторът спрямо вала A / B', 'The cage against the shaft A / B'), value: `${nb(A.cage, 3)} / ${nb(B.cage, 3)}` },
        {
          label: L(`Преминавания по външния пръстен при ${n} min⁻¹`, `Passes over the outer ring at ${n} min⁻¹`),
          value: `${nb(bpfo(A), 1)} / ${nb(bpfo(B), 1)} Hz`,
        },
        {
          label: L('Осовата сила на лагер A', 'The axial force on bearing A'),
          value: `${nb(j.Fa, 0)} N`,
        },
        {
          label: L(`Натоварени тела A / B (на линията на товара)`, `Loaded elements A / B (one on the load line)`),
          value: `${loadedCount(A)} / ${loadedCount(B)}`,
        },
      ];
    },
  };
}

