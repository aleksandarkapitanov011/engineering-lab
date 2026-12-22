/**
 * Measuring exercise of the bearing arrangement: the housing bore of bearing B, ø80 H7 (0 / +0.030), checked with an
 * inside micrometer before the bearing goes in. The bore is the hole of the hole-basis system: its lower deviation is
 * zero, so the nominal size 80.00 itself is good, and so is anything up to 80.03. Smaller, the outer ring would be
 * squeezed and the bearing lose its clearance (the bore is machined again); larger, the outer ring sits loose and
 * wanders round the bore (metal cannot be put back: a bush, or scrap).
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { HOUSING, SPAN } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const n3 = (v: number): string => v.toFixed(3).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);
const e3 = (v: number): string => v.toFixed(3);

/** The drawing: ø80 H7 = 0 / +0.030. */
export const NOMINAL = HOUSING.bore;
export const ES = 0.03;
export const EI = 0;
/** The outer ring of the NU 208: 80 with 0 / −0.013. */
export const RING = { es: 0, ei: -0.013 };
/** Where the micrometer sits: across the seat of bearing B, vertical. */
export const AT = SPAN;

/** A tubular inside micrometer across the bore: the fixed anvil on top, the measuring head below, a handle out of the bore. */
function insideMicrometer(): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  const chrome = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.9, roughness: 0.22 });
  const satin = new THREE.MeshStandardMaterial({ color: '#b9c2cc', metalness: 0.8, roughness: 0.4 });
  const enamel = new THREE.MeshStandardMaterial({ color: '#3b5f86', metalness: 0.35, roughness: 0.45 });
  const contactMat = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [chrome, satin, enamel, contactMat];
  const rod = (len: number, r: number, mat: THREE.Material, seg = 32): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  const ball = (r: number, mat: THREE.Material): THREE.Mesh => {
    const g = new THREE.SphereGeometry(r, 24, 16);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  // The fixed part hangs from the top of the bore: its spherical anvil touches the wall at y = +D/2.
  const fixed = new THREE.Group();
  const anvil = ball(2.6, chrome);
  anvil.position.y = -2.6;
  const barrel = rod(34, 3.2, satin);
  barrel.position.y = -2.6 - 17;
  const thimble = rod(14, 5.2, satin, 48);
  thimble.position.y = -2.6 - 34 - 7;
  const thimbleBand = rod(2, 5.4, enamel, 48);
  thimbleBand.position.y = -2.6 - 34 - 1;
  fixed.add(anvil, barrel, thimble, thimbleBand);
  // A handle sticks out of the bore along the axis, as the instrument is held in it.
  const handle = rod(70, 2.4, enamel);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(35, -20, 0);
  const grip = rod(26, 4.2, enamel);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(66, -20, 0);
  fixed.add(handle, grip);
  // The measuring rod comes out of the thimble downwards with the spherical head.
  const moving = new THREE.Group();
  const spindle = rod(1, 2.4, chrome);
  const head = ball(2.6, chrome);
  moving.add(spindle, head);
  root.add(fixed, moving);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  root.position.x = AT;
  return {
    object: root,
    update(_angles, reading, actual) {
      // The bore is round: the instrument stands still while the shaft turns.
      const top = actual / 2;
      fixed.position.y = top;
      const tip = top - reading; // the lowest point of the head
      const from = top - 2.6 - 34 - 14; // the bottom of the thimble
      head.position.y = tip + 2.6;
      spindle.scale.y = Math.max(0.01, from - (tip + 2.6));
      spindle.position.y = (from + tip + 2.6) / 2;
      thimble.rotation.y = (reading / 0.5) * Math.PI * 2;
      const touching = reading >= actual - 1e-6;
      anvil.material = touching ? contactMat : chrome;
      head.material = touching ? contactMat : chrome;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createMeasure(): MeasureDef {
  const upper = Math.round((NOMINAL + ES) * 1000); // µm-exact limits: 80 030 and 80 000
  const lower = Math.round((NOMINAL + EI) * 1000);
  const verdictOf = (hh: number): string => (hh * 10 > upper ? 'large' : hh * 10 < lower ? 'small' : 'ok');
  const explainOf = (hh: number): LText => {
    const size = hh / 100;
    const v = verdictOf(hh);
    // The play against an outer ring in the middle of its tolerance (80 − 0.0065).
    const play = (size - (NOMINAL + (RING.es + RING.ei) / 2)) * 1000;
    if (v === 'ok')
      return L(
        `ø${n2(size)} mm е в полето ${n3(lower / 1000)}…${n3(upper / 1000)}: годен${hh === NOMINAL * 100 ? ' – точно номиналът, защото при H долното отклонение е нула' : ''}. Външният пръстен влиза с около ${play.toFixed(0)} µm хлабина – натиска се с ръка и седи без да се превърта.`,
        `ø${e2(size)} mm is within ${e3(lower / 1000)}…${e3(upper / 1000)}: good${hh === NOMINAL * 100 ? ' – exactly the nominal size, as the lower deviation of H is zero' : ''}. The outer ring goes in with about ${play.toFixed(0)} µm of clearance – pushed in by hand, it sits without wandering.`,
      );
    if (v === 'small')
      return L(
        `ø${n2(size)} mm е под ${n3(lower / 1000)}: отворът е малък. Външният пръстен ще се натисне с около ${(-play).toFixed(0)} µm стягане, свие се и изяде хлабината в лагера – той загрява. Метал може да се махне: отворът се разстъргва отново до размер.`,
        `ø${e2(size)} mm is below ${e3(lower / 1000)}: the bore is small. The outer ring would be pressed in with about ${(-play).toFixed(0)} µm of interference, shrink and eat the clearance in the bearing – it runs hot. Metal can be taken off: the bore is machined again to size.`,
      );
    return L(
      `ø${n2(size)} mm е над ${n3(upper / 1000)}: отворът е голям. Пръстенът ще има около ${play.toFixed(0)} µm хлабина, ще се превърта бавно в отвора и ще го изтрие, а оста на лагера вече не е точна. Метал не може да се добави: втулка в разширен отвор или брак.`,
      `ø${e2(size)} mm is above ${e3(upper / 1000)}: the bore is large. The ring would have about ${play.toFixed(0)} µm of clearance, wander slowly round the bore and wear it, and the axis of the bearing is no longer true. Metal cannot be put back: a bush in an enlarged bore, or scrap.`,
    );
  };
  return {
    title: L('Измерване на отвора в корпуса', 'Measuring the housing bore'),
    intro: L(
      'Отворите за лагерите са ø80 H7: от 80,000 до 80,030 mm. Това е отвор от системата на отвора: долното отклонение е нула, затова номиналът е годен. Отвори вътрешния микрометър в гнездото на лагер B до щракване, отчети скалата и реши дали корпусът е годен.',
      'The bearing bores are ø80 H7: from 80.000 to 80.030 mm. It is the hole of the hole-basis system: its lower deviation is zero, so the nominal size is good. Open the inside micrometer in the seat of bearing B until it clicks, read the scale and decide whether the housing is good.',
    ),
    quantity: L('ø80 H7 – отворът за лагер B', 'ø80 H7 – the bore for bearing B'),
    piece: L('Корпус', 'Housing'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: 0.01,
    range: [75, 100],
    inside: true,
    verdicts: [
      { id: 'ok', label: L('Годен', 'Good') },
      { id: 'small', label: L('Малък – разстъргай', 'Small – machine again') },
      { id: 'large', label: L('Голям – втулка или брак', 'Large – bush or scrap') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['small', 'large', 'ok'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      let nominalShown = false;
      const base = NOMINAL * 100;
      const values = kinds.slice(0, count - 1).map((kind) => {
        if (kind === 'small') return pick(base - 4, base - 1);
        if (kind === 'large') return pick(base + 4, base + 8);
        // The first good one is the nominal size itself: in H7 it is right.
        if (!nominalShown) {
          nominalShown = true;
          return base;
        }
        return pick(base + 1, base + 3);
      });
      // The first one is the housing of the 3D model itself.
      return [base + 1, ...values].map((hh): MeasureSample => ({ actual: hh / 100, verdict: verdictOf(hh), explain: explainOf(hh) }));
    },
    camera: { target: [AT, 0, 0], dir: [1, 0.28, 0.42], radius: 50 },
    focusParts: ['housing'],
    createOverlay: () => insideMicrometer(),
  };
}
