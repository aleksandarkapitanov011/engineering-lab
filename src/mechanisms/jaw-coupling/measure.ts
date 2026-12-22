/**
 * Measuring exercise of the jaw coupling: the gap E between the hub faces, 26 ± 0.5 mm, checked with a jaw-type inside
 * micrometer (5…30 mm, 0.01 mm) after both hubs are on their shafts and before the machines are bolted down. The
 * jaws go into the narrow slots on both sides of a leg and open until they touch the two hub faces. Too small, the
 * spider is squeezed and the jaw tips come near the other hub; too large, the jaws cover less of each leg. Either
 * way the cure is the same – the set screw is loosened and hub B is moved along the pump shaft.
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { COUPLING, OVERLAP } from './params';
import { E_SPEC, JAW_L, SPIDER_L } from './mounting';
import { LEGS } from './parts';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);

export const NOMINAL = E_SPEC.nominal;
export const ES = E_SPEC.tol;
export const EI = -E_SPEC.tol;
/** Resolution of the micrometer, mm. */
export const STEP = 0.01;
/** The leg the micrometer sits over (it turns with the coupling). */
export const AT_LEG = 2;

/** A jaw-type inside micrometer over a leg: its two jaws reach down into the slots and open along the axis. */
function micrometer(): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  const steel = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.9, roughness: 0.25 });
  const satin = new THREE.MeshStandardMaterial({ color: '#aeb8c3', metalness: 0.8, roughness: 0.4 });
  const contactMat = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [steel, satin, contactMat];
  const box = (x: number, y: number, z: number, mat: THREE.Material): THREE.Mesh => {
    const g = new THREE.BoxGeometry(x, y, z);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  // Built with “out of the coupling” as +y and the axis as x; the group is turned onto the leg.
  const R = COUPLING.D / 2;
  const yBeam = R + 22;
  const jawDepth = yBeam - (R - 6);
  const holder = new THREE.Group();
  const beam = box(150, 14, 3, satin);
  const fixedJaw = box(1.2, jawDepth, 5, steel);
  const movingJaw = box(1.2, jawDepth, 5, steel);
  // The thimble on the moving jaw: a knurled cylinder along the axis that turns once per 0.5 mm.
  const thimbleGeo = new THREE.CylinderGeometry(7, 7, 30, 32).rotateZ(Math.PI / 2);
  disposables.push(thimbleGeo);
  const thimble = new THREE.Mesh(thimbleGeo, satin);
  holder.add(beam, fixedJaw, movingJaw, thimble);
  root.add(holder);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  return {
    object: root,
    update(angles, reading, actual) {
      // The micrometer is held over the leg, so it turns with the coupling.
      holder.rotation.x = LEGS[AT_LEG] + (angles.motor ?? 0) - Math.PI / 2;
      const left = -actual / 2;
      fixedJaw.position.set(left + 0.6, yBeam - jawDepth / 2, 0);
      movingJaw.position.set(left + reading - 0.6, yBeam - jawDepth / 2, 0);
      beam.position.set(left + 65, yBeam + 7, 0);
      thimble.position.set(left + reading + 20, yBeam + 7, 0);
      thimble.rotation.x = (reading / 0.5) * Math.PI * 2;
      const touching = reading >= actual - 1e-6;
      fixedJaw.material = touching ? contactMat : steel;
      movingJaw.material = touching ? contactMat : steel;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createMeasure(): MeasureDef {
  const steps = (v: number): number => Math.round(v / STEP);
  const upper = steps(NOMINAL + ES);
  const lower = steps(NOMINAL + EI);
  const verdictOf = (s: number): string => (s > upper ? 'large' : s < lower ? 'small' : 'ok');
  const explainOf = (s: number): LText => {
    const E = s * STEP;
    const v = verdictOf(s);
    const room = (E - SPIDER_L) / 2;
    const tip = E - JAW_L;
    const overlap = 2 * JAW_L - E;
    if (v === 'ok')
      return L(
        `E = ${n2(E)} mm е в полето ${n2(lower * STEP)}…${n2(upper * STEP)}: годно. Гърбиците покриват краката по ${n2(overlap)} mm, звездата има по ${n2(room)} mm свобода от всяка страна, а до върха на гърбиците остават ${n2(tip)} mm. Затегни винтовете и закрепи машините.`,
        `E = ${e2(E)} mm is within ${e2(lower * STEP)}…${e2(upper * STEP)}: good. The jaws cover the legs over ${e2(overlap)} mm, the spider has ${e2(room)} mm of room at each end, and ${e2(tip)} mm remain at the jaw tips. Tighten the set screws and bolt the machines down.`,
      );
    if (v === 'small')
      return L(
        `E = ${n2(E)} mm е под ${n2(lower * STEP)}: главините са твърде близо. На звездата остават само ${n2(room)} mm от всяка страна – когато валът на двигателя се загрее и удължи, краката се притискат по оста и натискат лагерите. Разхлаби винта на главина B и я изтегли по вала на помпата до ${NOMINAL} mm.`,
        `E = ${e2(E)} mm is under ${e2(lower * STEP)}: the hubs are too close. The spider has only ${e2(room)} mm left at each end – when the motor shaft warms up and grows, the legs are pressed along the axis and push on the bearings. Loosen the set screw of hub B and pull it back along the pump shaft to ${NOMINAL} mm.`,
      );
    return L(
      `E = ${n2(E)} mm е над ${n2(upper * STEP)}: главините са твърде далеч. Гърбиците покриват краката само по ${n2(overlap)} вместо ${OVERLAP} mm – натискът расте и краката носят с ръба си, а звездата се мести по оста. Разхлаби винта на главина B и я доближи до ${NOMINAL} mm.`,
      `E = ${e2(E)} mm is over ${e2(upper * STEP)}: the hubs are too far apart. The jaws cover the legs over only ${e2(overlap)} instead of ${OVERLAP} mm – the pressure rises and the legs carry on their edge, and the spider moves along the axis. Loosen the set screw of hub B and bring it closer, to ${NOMINAL} mm.`,
    );
  };
  return {
    title: L('Измерване на разстоянието E', 'Measuring the gap E'),
    intro: L(
      `Разстоянието между челата на главините е E = ${NOMINAL} ± ${n2(ES)} mm. Мери се с вътрешен микрометър с челюсти (5…30 mm, 0,01 mm), след като двете главини са на валовете и преди машините да се закрепят: челюстите влизат в тесните процепи от двете страни на един крак и се разтварят до допир с челата. Отвори микрометъра, отчети скалата и реши дали разстоянието е годно.`,
      `The gap between the hub faces is E = ${NOMINAL} ± ${e2(ES)} mm. It is measured with a jaw-type inside micrometer (5…30 mm, 0.01 mm) once both hubs are on their shafts and before the machines are bolted down: the jaws go into the narrow slots on both sides of a leg and open until they touch the faces. Open the micrometer, read the scale and decide whether the gap is good.`,
    ),
    quantity: L(`E = ${NOMINAL} ± ${n2(ES)} – разстоянието между главините`, `E = ${NOMINAL} ± ${e2(ES)} – the gap between the hubs`),
    piece: L('Сглобка', 'Assembly'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: STEP,
    range: [5, 30],
    inside: true,
    verdicts: [
      { id: 'ok', label: L('Годно', 'Good') },
      { id: 'small', label: L('Малко – раздалечи главините', 'Small – move the hubs apart') },
      { id: 'large', label: L('Голямо – доближи главините', 'Large – move the hubs closer') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['small', 'large', 'ok'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const values = kinds.slice(0, count - 1).map((kind) => {
        if (kind === 'small') return pick(lower - 40, lower - 2);
        if (kind === 'large') return pick(upper + 2, upper + 40);
        return pick(lower, upper);
      });
      // The first one is the coupling of the 3D model itself, at its nominal gap.
      return [steps(NOMINAL), ...values].map((s): MeasureSample => ({ actual: Math.round(s * STEP * 100) / 100, verdict: verdictOf(s), explain: explainOf(s) }));
    },
    camera: { target: [0, 30, 15], dir: [0.25, 0.6, 1], radius: 60 },
    focusParts: ['hubA', 'spider', 'hubB'],
    createOverlay: () => micrometer(),
  };
}
