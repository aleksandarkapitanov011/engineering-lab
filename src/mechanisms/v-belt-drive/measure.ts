/**
 * Measuring exercise of the V-belt drive: the fan shaft ø40 h7 (0 / −0.025) under the two insert bearings 208,
 * checked with a micrometer before they are slid on. An insert bearing is the opposite of a pressed-on bearing: its
 * bore is a little larger than 40 (0 / +0.018) so that it slides along the shaft by hand, and two set screws in its
 * inner ring hold it. So here the nominal size itself is good, and so are 39.99 and 39.98. Larger, the ring does
 * not slide on and must never be driven with a hammer – the blow goes through the balls and dents the races; the
 * shaft is polished down. Smaller, the ring sits loose: it is held only where the two screws press, it rocks, wears
 * the shaft by fretting and at last turns on it.
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { BORE, FAN, PILLOW_Z } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const n3 = (v: number): string => v.toFixed(3).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);
const e3 = (v: number): string => v.toFixed(3);

/** The drawing: ø40 h7 = 0 / −0.025. */
export const NOMINAL = BORE.fan;
export const ES = 0;
export const EI = -0.025;
/** The bore of the insert bearing: 40 with 0 / +0.018. */
export const INSERT = { es: 0.018, ei: 0 };
/** Where the micrometer sits: on the fan shaft halfway between the two bearings. */
export const AT = (PILLOW_Z[0] + PILLOW_Z[1]) / 2;

/** A micrometer across the fan shaft: the anvil on the outer side, the spindle from the motor side, the frame over the top. */
function shaftMicrometer(): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  const chrome = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.9, roughness: 0.22 });
  const satin = new THREE.MeshStandardMaterial({ color: '#b9c2cc', metalness: 0.8, roughness: 0.4 });
  const enamel = new THREE.MeshStandardMaterial({ color: '#3b5f86', metalness: 0.35, roughness: 0.45 });
  const contactMat = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [chrome, satin, enamel, contactMat];
  /** A rod along x (the measuring direction). */
  const rod = (len: number, r: number, mat: THREE.Material, seg = 32): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  const box = (sx: number, sy: number, sz: number, mat: THREE.Material): THREE.Mesh => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  // Built about the fan axis; the group is moved onto it.
  const r = NOMINAL / 2;
  const reach = r + 26; // the frame clears the shaft above it (+y)
  const leftX = -r - 18;
  const rightX = r + 28;
  const anvil = rod(14, 3.5, satin);
  anvil.position.set(-r - 7, 0, 0);
  const anvilFace = rod(0.6, 3.55, chrome);
  anvilFace.position.set(-r - 0.3, 0, 0);
  const leftArm = box(8, reach + 4, 8, enamel);
  leftArm.position.set(leftX, reach / 2, 0);
  const top = box(rightX - leftX + 8, 8, 8, enamel);
  top.position.set((leftX + rightX) / 2, reach, 0);
  const rightArm = box(8, reach + 4, 8, enamel);
  rightArm.position.set(rightX, reach / 2, 0);
  const sleeve = rod(16, 5, satin);
  sleeve.position.set(rightX + 3, 0, 0);
  root.add(anvil, anvilFace, leftArm, top, rightArm, sleeve);
  const moving = new THREE.Group();
  const spindleLen = rightX - r + 4;
  const spindle = rod(spindleLen, 3.5, chrome);
  spindle.position.set(r + spindleLen / 2, 0, 0);
  const spindleFace = rod(0.6, 3.55, chrome);
  spindleFace.position.set(r + 0.3, 0, 0);
  const thimble = rod(18, 7, satin, 48);
  thimble.position.set(rightX + 19, 0, 0);
  const ratchet = rod(8, 4, enamel);
  ratchet.position.set(rightX + 32, 0, 0);
  moving.add(spindle, spindleFace, thimble, ratchet);
  root.add(moving);
  root.position.set(FAN.x, FAN.y, AT);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  return {
    object: root,
    update(_angles, reading, actual) {
      // A round shaft measures the same at any angle: the instrument stays still while it turns.
      moving.position.x = reading - actual;
      thimble.rotation.x = (reading / 0.5) * Math.PI * 2;
      const touching = reading <= actual + 1e-6;
      anvilFace.material = touching ? contactMat : chrome;
      spindleFace.material = touching ? contactMat : chrome;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
      root.removeFromParent();
    },
  };
}

export function createMeasure(): MeasureDef {
  const upper = Math.round((NOMINAL + ES) * 1000); // µm-exact limits: 40 000 and 39 975
  const lower = Math.round((NOMINAL + EI) * 1000);
  const verdictOf = (hh: number): string => (hh * 10 > upper ? 'large' : hh * 10 < lower ? 'small' : 'ok');
  const explainOf = (hh: number): LText => {
    const size = hh / 100;
    const v = verdictOf(hh);
    // The clearance to a bearing bore in the middle of its tolerance (40 + 0.009).
    const play = Math.round((NOMINAL + (INSERT.es + INSERT.ei) / 2 - size) * 1000);
    if (v === 'ok')
      return L(
        `ø${n2(size)} mm е в полето ${n3(lower / 1000)}…${n3(upper / 1000)}: годен. Лагерът с вложка се плъзга по вала с ръка, с около ${play} µm хлабина, и двата винта в пръстена го държат.`,
        `ø${e2(size)} mm is within ${e3(lower / 1000)}…${e3(upper / 1000)}: good. The insert bearing slides along the shaft by hand, with about ${play} µm of play, and the two screws in its ring hold it.`,
      );
    if (v === 'large')
      return L(
        `ø${n2(size)} mm е над ${n3(upper / 1000)}: валът е голям. Лагерът няма да мине${play < 0 ? ` – ще застъпи с ${-play} µm` : ' или ще заяде по пътя'}. Никога не се набива с чук: ударът минава през сачмите и оставя вдлъбнатини по пътечките, а лагерът зашумява след дни. Валът се дошлифова или полира до размер.`,
        `ø${e2(size)} mm is above ${e3(upper / 1000)}: the shaft is large. The bearing will not go on${play < 0 ? ` – it overlaps by ${-play} µm` : ' or it sticks on the way'}. It is never driven on with a hammer: the blow goes through the balls and dents the races, and the bearing grows noisy within days. The shaft is ground or polished to size.`,
      );
    return L(
      `ø${n2(size)} mm е под ${n3(lower / 1000)}: валът е малък, хлабината е ${play} µm. Пръстенът се държи само там, където натискат двата винта, люлее се от силата на ремъците и изтрива вала (фретинг), докато накрая се превърти. Валът се сменя.`,
      `ø${e2(size)} mm is below ${e3(lower / 1000)}: the shaft is small, the play is ${play} µm. The ring is held only where the two screws press, it rocks under the pull of the belts and wears the shaft by fretting until at last it turns on it. The shaft is replaced.`,
    );
  };
  return {
    title: L('Измерване на вала под лагерите', 'Measuring the shaft under the bearings'),
    intro: L(
      'Лагерите с вложка 208 сядат на вал ø40 h7: от 39,975 до 40,000 mm. Обратно на лагер, който се пресова, тук валът трябва да е малко по-малък от отвора – лагерът се плъзга по него с ръка и се закрепва с два винта. Затвори микрометъра на вала между двата лагера, отчети скалата и реши дали валът е годен.',
      'The insert bearings 208 sit on a ø40 h7 shaft: from 39.975 to 40.000 mm. Unlike a bearing that is pressed on, here the shaft must be a little smaller than the bore – the bearing slides along it by hand and is held by two screws. Close the micrometer on the shaft between the two bearings, read the scale and decide whether the shaft is good.',
    ),
    quantity: L('ø40 h7 – валът под лагерите', 'ø40 h7 – the shaft under the bearings'),
    piece: L('Вал', 'Shaft'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: 0.01,
    range: [25, 50],
    verdicts: [
      { id: 'ok', label: L('Годен', 'Good') },
      { id: 'large', label: L('Голям – дошлифовай', 'Large – grind again') },
      { id: 'small', label: L('Малък – смени вала', 'Small – replace the shaft') },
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
      const values = kinds.slice(0, count - 1).map((kind) => {
        // The first good one is the nominal size itself: here it is right.
        if (kind === 'ok') {
          if (!nominalShown) {
            nominalShown = true;
            return NOMINAL * 100;
          }
          return pick(NOMINAL * 100 - 2, NOMINAL * 100);
        }
        if (kind === 'large') return pick(NOMINAL * 100 + 1, NOMINAL * 100 + 5);
        return pick(NOMINAL * 100 - 7, NOMINAL * 100 - 3);
      });
      // The first one is the shaft of the 3D model itself.
      return [NOMINAL * 100 - 1, ...values].map((hh): MeasureSample => ({ actual: hh / 100, verdict: verdictOf(hh), explain: explainOf(hh) }));
    },
    camera: { target: [FAN.x + 15, FAN.y + 10, AT], dir: [0.55, 0.45, 0.7], radius: 120 },
    focusParts: ['fanShaft', 'pillows'],
    createOverlay: () => shaftMicrometer(),
  };
}
