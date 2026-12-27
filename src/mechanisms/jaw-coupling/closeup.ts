/**
 * Close-up of the spider legs. The torque squeezes the three legs in front of the jaws of hub A by the same amount;
 * a radial offset of the shafts adds to that, once per turn: the pump shaft sits e higher than the motor shaft, so
 * at a leg at the angle θ the jaw of hub B is moved along the turning direction by e·cos θ, and the leg is
 * squeezed less on one side of the turn and more on the other. Each leg is loaded and unloaded once per turn –
 * the flexing that heats the spider. A bar outside the hubs at every leg shows its load; the live number is the
 * load of the marked leg. World frame as in forces.ts: θ = 0 at −z, turning towards +y.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { labelSprite } from '../../three/forceArrows';
import { COUPLING, RM, type CouplingJoint } from './params';
import { LEGS } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

export const COLORS = { low: '#3f8cff', high: '#ff7a2f', idle: '#8a96a3', marked: '#ff3b5c', offset: '#ffd04a', ring: '#9aa6b2' };
/** The bar of the most loaded leg is drawn this many mm long. */
const DRAWN_MAX = 16;
/** The offset the close-up shows when the lab has none, mm: a usual result of careful alignment with a straight edge. */
export const SHOWN_OFFSET = 0.1;

/** The offset the close-up uses, mm. */
export const offsetOf = (j: CouplingJoint): number => (j.cfg.radial > 0 ? j.cfg.radial : SHOWN_OFFSET);

/** Stiffness of one leg against squeezing along the turn, N/mm (the leg force over its squeeze). */
export const legStiffness = (j: CouplingJoint): number => j.legF / Math.max(j.squeeze, 1e-9);

/** Whether leg i carries the torque when the motor turns forwards (it stands in front of a jaw of hub A). */
export const isDriving = (i: number): boolean => i % 2 === 0;

/** The load of every leg at the input angle (rad) with the radial offset e (mm), N; a leg cannot pull. */
export function legLoads(j: CouplingJoint, e: number, angle: number): number[] {
  const k = legStiffness(j);
  return LEGS.map((a, i) => {
    const shift = e * Math.cos(a + angle);
    const squeeze = isDriving(i) ? j.squeeze - shift : shift - j.squeeze;
    return k * Math.max(0, squeeze);
  });
}

/** The largest and the smallest load of a driving leg over one turn, N. */
export function legRange(j: CouplingJoint, e: number): { max: number; min: number } {
  const k = legStiffness(j);
  return { max: k * (j.squeeze + e), min: k * Math.max(0, j.squeeze - e) };
}

function overlay(j: CouplingJoint): CloseUpOverlay {
  const root = new THREE.Group();
  root.name = 'closeup-overlay';
  const disposables: { dispose(): void }[] = [];
  const e = offsetOf(j);
  const max = Math.max(legRange(j, e).max, 1e-9);
  const rOut = COUPLING.D / 2 + 1.5;
  const barGeo = new THREE.CylinderGeometry(2.2, 2.2, 1, 10).translate(0, 0.5, 0);
  const dotGeo = new THREE.SphereGeometry(2.4, 16, 12);
  disposables.push(barGeo, dotGeo);
  const low = new THREE.Color(COLORS.low);
  const high = new THREE.Color(COLORS.high);
  const add = (o: THREE.Object3D, order = 40): void => {
    o.renderOrder = order;
    root.add(o);
  };
  // A thin ring round the hubs, the base of the bars.
  const ringGeo = new THREE.TorusGeometry(rOut, 0.35, 6, 96).rotateY(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: COLORS.ring, depthTest: false, transparent: true, opacity: 0.8 });
  disposables.push(ringGeo, ringMat);
  add(new THREE.Mesh(ringGeo, ringMat), 39);
  // The offset: the pump shaft sits higher (+y), drawn as a dashed line up from the axis.
  const offGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, rOut + DRAWN_MAX + 6, 0)]);
  const offMat = new THREE.LineDashedMaterial({ color: COLORS.offset, dashSize: 3, gapSize: 2, depthTest: false, transparent: true });
  const off = new THREE.Line(offGeo, offMat);
  off.computeLineDistances();
  disposables.push(offGeo, offMat);
  add(off, 39);
  const label = labelSprite(`ΔKr = ${nb(e, 2)} mm`, COLORS.offset, 5);
  disposables.push(label.material, (label.material as THREE.SpriteMaterial).map!);
  label.position.set(0, rOut + DRAWN_MAX + 12, 0);
  add(label, 42);
  const bars = LEGS.map((_, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: COLORS.low, depthTest: false, transparent: true });
    disposables.push(mat);
    const bar = new THREE.Mesh(barGeo, mat);
    add(bar, i === 0 ? 42 : 41);
    return { bar, mat };
  });
  const markMat = new THREE.MeshBasicMaterial({ color: COLORS.marked, depthTest: false, transparent: true });
  disposables.push(markMat);
  const mark = new THREE.Mesh(dotGeo, markMat);
  add(mark, 43);
  const up = new THREE.Vector3(0, 1, 0);
  const idle = new THREE.Color(COLORS.idle);
  return {
    object: root,
    update(angle) {
      const q = legLoads(j, e, angle);
      bars.forEach(({ bar, mat }, i) => {
        const th = LEGS[i] + angle;
        const radial = new THREE.Vector3(0, Math.sin(th), -Math.cos(th));
        const len = (q[i] / max) * DRAWN_MAX;
        bar.visible = len > 0.3;
        bar.position.set(0, 0, 0).addScaledVector(radial, rOut);
        bar.quaternion.setFromUnitVectors(up, radial);
        bar.scale.set(1, Math.max(len, 0.01), 1);
        if (i === 0) mat.color.set(COLORS.marked);
        else if (!isDriving(i)) mat.color.copy(idle);
        else mat.color.copy(low).lerp(high, q[i] / max);
      });
      mark.position.set(0, RM * Math.sin(LEGS[0] + angle), -RM * Math.cos(LEGS[0] + angle));
      return { contacts: Math.round(q[0]) };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createCloseUp(j: CouplingJoint): CloseUpDef {
  const e = offsetOf(j);
  return {
    title: L('Краката на звездата', 'The legs of the spider'),
    button: L('Звезда', 'Spider'),
    intro: L(
      `Моментът свива еднакво трите крака пред гърбиците на главина A (стълбчетата извън главините показват товара на всеки крак). Ако осите са разминати с ΔKr, гърбицата на главина B се измества по посоката на въртене с ΔKr·cos θ: от едната страна на оборота кракът се свива повече, от другата – по-малко. Всеки крак се натоварва и разтоварва веднъж на оборот – това огъване загрява звездата. ${j.cfg.radial > 0 ? '' : `В лабораторията разминаването е нула, затова тук е показано ${nb(SHOWN_OFFSET, 2)} mm – обичайно след центриране с линия.`}`,
      `The torque squeezes the three legs in front of the jaws of hub A by the same amount (the bars outside the hubs show the load of each leg). If the axes are ΔKr apart, the jaw of hub B is moved along the turn by ΔKr·cos θ: on one side of the turn the leg is squeezed more, on the other less. Each leg is loaded and unloaded once per turn – this flexing heats the spider. ${j.cfg.radial > 0 ? '' : `The lab has no offset, so ${SHOWN_OFFSET.toFixed(2)} mm is shown here – usual after aligning with a straight edge.`}`,
    ),
    countLabel: L('Товар на отбелязания крак, N', 'Load of the marked leg, N'),
    camera: { target: [0, 0, 0], dir: [1, 0.25, 0.3], radius: 46 },
    focusParts: ['spider'],
    legend: [
      { color: COLORS.low, label: L('Носещ крак, по-малък товар', 'Driving leg, lower load') },
      { color: COLORS.high, label: L('Носещ крак, най-голям товар', 'Driving leg, highest load') },
      { color: COLORS.idle, label: L('Обратен крак (носи при спиране)', 'Back leg (carries when braking)') },
      { color: COLORS.offset, label: L('Посоката на разминаването', 'The direction of the offset') },
      { color: COLORS.marked, label: L('Отбелязаният крак', 'The marked leg'), dot: true },
    ],
    createOverlay: () => overlay(j),
    facts() {
      const k = legStiffness(j);
      const r = legRange(j, e);
      const perHour = j.cfg.rpm * 60;
      const lifts = e >= j.squeeze;
      const facts = [
        { label: L('Сила на носещ крак без разминаване', 'Force on a driving leg without an offset'), value: `${nb(j.legF, 0)} N` },
        { label: L('Свиване на крака от момента', 'Squeeze of a leg from the torque'), value: `${nb(j.squeeze, 2)} mm` },
        { label: L('Коравина на крак k = F / свиване', 'Stiffness of a leg k = F / squeeze'), value: `${nb(k, 0)} N/mm` },
        { label: L('Разминаване ΔKr', 'Offset ΔKr'), value: `${nb(e, 2)} mm` },
        { label: L('Товар на носещ крак: най-малък / най-голям', 'Load on a driving leg: lowest / highest'), value: `${nb(r.min, 0)} / ${nb(r.max, 0)} N` },
        { label: L('Размах на товара ±k·ΔKr', 'Swing of the load ±k·ΔKr'), value: `±${nb(k * e, 0)} N (${nb((100 * e) / Math.max(j.squeeze, 1e-9), 0)} %)` },
        { label: L(`Огъвания на крак при ${j.cfg.rpm} min⁻¹`, `Flexes of a leg at ${j.cfg.rpm} min⁻¹`), value: `${nb(j.cfg.rpm / 60, 1)} Hz, ${nb(perHour / 1000, 0)}·10³ /h` },
      ];
      if (lifts)
        facts.push({
          label: L('Носещият крак се отделя от гърбицата: удар при всеки оборот', 'The driving leg lifts off the jaw: a knock every turn'),
          value: `ΔKr ≥ ${nb(j.squeeze, 2)} mm`,
        });
      return facts;
    },
  };
}
