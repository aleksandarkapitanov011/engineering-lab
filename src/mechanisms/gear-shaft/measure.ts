/**
 * Measuring exercise of the shaft: the bearing seat ø35 k6 (+0.018 / +0.002), checked with a micrometer on the
 * journal beside bearing A before the bearings go on. The seat must be a little larger than the bore of the
 * bearing so that the inner ring sits tight: with a 0.01 micrometer only 35.01 is good – 35.00, the nominal size
 * itself, is too small (the ring would creep round the shaft, scrap), 35.02 and more is too large (the ring is
 * stretched and the bearing runs hot; the seat is ground again).
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { DIA } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const n3 = (v: number): string => v.toFixed(3).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);
const e3 = (v: number): string => v.toFixed(3);

/** The drawing: ø35 k6 = +0.018 / +0.002. */
export const NOMINAL = DIA.bearing;
export const ES = 0.018;
export const EI = 0.002;
/** The bore of the 6207 inner ring: 35 with 0 / −0.012. */
export const BORE = { es: 0, ei: -0.012 };
/** Where the micrometer sits: on the bearing journal left of bearing A. */
export const AT = -17;

/** A micrometer across the journal: the anvil on top, the spindle from below, the frame round the front. */
function journalMicrometer(): MeasureOverlay {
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
  const box = (sx: number, sy: number, sz: number, mat: THREE.Material): THREE.Mesh => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    disposables.push(g);
    return new THREE.Mesh(g, mat);
  };
  const r = DIA.bearing / 2;
  const x = AT;
  const reach = r + 22; // the frame clears the shaft in front (+z)
  const topY = r + 14;
  const bottomY = -r - 24;
  const anvil = rod(12, 3, satin);
  anvil.position.set(x, r + 6, 0);
  const anvilFace = rod(0.6, 3.05, chrome);
  anvilFace.position.set(x, r + 0.3, 0);
  const topArm = box(7, 7, reach + 3.5, enamel);
  topArm.position.set(x, topY, reach / 2);
  const back = box(7, topY - bottomY + 7, 7, enamel);
  back.position.set(x, (topY + bottomY) / 2, reach);
  const bottomArm = box(7, 7, reach + 3.5, enamel);
  bottomArm.position.set(x, bottomY, reach / 2);
  const sleeve = rod(14, 4.4, satin);
  sleeve.position.set(x, bottomY - 3, 0);
  root.add(anvil, anvilFace, topArm, back, bottomArm, sleeve);
  const moving = new THREE.Group();
  const spindleLen = -r - bottomY + 4;
  const spindle = rod(spindleLen, 3, chrome);
  spindle.position.set(x, -r - spindleLen / 2, 0);
  const spindleFace = rod(0.6, 3.05, chrome);
  spindleFace.position.set(x, -r - 0.3, 0);
  const thimble = rod(16, 6.2, satin, 48);
  thimble.position.set(x, bottomY - 16, 0);
  const ratchet = rod(7, 3.6, enamel);
  ratchet.position.set(x, bottomY - 27.5, 0);
  moving.add(spindle, spindleFace, thimble, ratchet);
  root.add(moving);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  return {
    object: root,
    update(_angles, reading, actual) {
      // A round journal measures the same at any angle: the instrument stays still while the shaft turns.
      moving.position.y = -(reading - actual);
      thimble.rotation.y = (reading / 0.5) * Math.PI * 2;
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
  const upper = Math.round((NOMINAL + ES) * 1000); // µm-exact limits: 35 018 and 35 002
  const lower = Math.round((NOMINAL + EI) * 1000);
  const verdictOf = (hh: number): string => (hh * 10 > upper ? 'rework' : hh * 10 < lower ? 'scrap' : 'ok');
  const explainOf = (hh: number): LText => {
    const size = hh / 100;
    const v = verdictOf(hh);
    // The interference with a bearing bore in the middle of its tolerance (35 − 0.006).
    const grip = (size - (NOMINAL - 0.006)) * 1000;
    if (v === 'ok')
      return L(
        `ø${n2(size)} mm е в полето ${n3(lower / 1000)}…${n3(upper / 1000)}: годен. Вътрешният пръстен сяда с около ${grip.toFixed(0)} µm стягане – здраво, без да се разпъва.`,
        `ø${e2(size)} mm is within ${e3(lower / 1000)}…${e3(upper / 1000)}: good. The inner ring sits with about ${grip.toFixed(0)} µm of grip – tight, without being stretched.`,
      );
    if (v === 'rework')
      return L(
        `ø${n2(size)} mm е над ${n3(upper / 1000)}: шийката е голяма. Пръстенът ще се разпъне с около ${grip.toFixed(0)} µm, хлабината в лагера изчезва и той загрява. Шийката се дошлифова до размер.`,
        `ø${e2(size)} mm is above ${e3(upper / 1000)}: the journal is large. The ring would be stretched by about ${grip.toFixed(0)} µm, the clearance in the bearing is gone and it runs hot. The journal is ground again to size.`,
      );
    return L(
      `ø${n2(size)} mm е под ${n3(lower / 1000)}: шийката е малка${hh === NOMINAL * 100 ? ' – макар да е точно номиналът. Лагерът иска стягане, а k6 започва от +0,002' : ''}. Пръстенът може да остане хлабав, да се превърта по вала и да го изтрие. Метал не може да се добави: брак (или наваряване и ново шлифоване).`,
      `ø${e2(size)} mm is below ${e3(lower / 1000)}: the journal is small${hh === NOMINAL * 100 ? ' – even though it is exactly the nominal size. A bearing needs grip, and k6 starts at +0.002' : ''}. The ring may be loose, creep round the shaft and wear it. Metal cannot be put back: scrap (or build up by welding and grind again).`,
    );
  };
  return {
    title: L('Измерване на лагерната шийка', 'Measuring the bearing journal'),
    intro: L(
      'Лагерните шийки са ø35 k6: от 35,002 до 35,018 mm. Шийката трябва да е малко по-голяма от отвора на лагера, за да седне вътрешният пръстен стегнато. Затвори микрометъра на шийката до лагер A, отчети скалата и реши дали валът е годен.',
      'The bearing journals are ø35 k6: from 35.002 to 35.018 mm. A journal must be a little larger than the bore of the bearing so that the inner ring sits tight. Close the micrometer on the journal beside bearing A, read the scale and decide whether the shaft is good.',
    ),
    quantity: L('ø35 k6 – лагерната шийка', 'ø35 k6 – the bearing journal'),
    piece: L('Вал', 'Shaft'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: 0.01,
    range: [25, 50],
    verdicts: [
      { id: 'ok', label: L('Годен', 'Good') },
      { id: 'rework', label: L('Голям – дошлифовай', 'Large – grind again') },
      { id: 'scrap', label: L('Малък – брак', 'Small – scrap') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['scrap', 'rework', 'ok'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      let nominalShown = false;
      const values = kinds.slice(0, count - 1).map((kind) => {
        if (kind === 'ok') return NOMINAL * 100 + 1; // 35.01: the only reading in k6 on a 0.01 scale
        if (kind === 'rework') return pick(NOMINAL * 100 + 2, NOMINAL * 100 + 6);
        // The first small one is the nominal size itself: it looks right and is not.
        if (!nominalShown) {
          nominalShown = true;
          return NOMINAL * 100;
        }
        return pick(NOMINAL * 100 - 5, NOMINAL * 100 - 1);
      });
      // The first one is the shaft of the 3D model itself.
      return [NOMINAL * 100 + 1, ...values].map((hh): MeasureSample => ({ actual: hh / 100, verdict: verdictOf(hh), explain: explainOf(hh) }));
    },
    camera: { target: [AT, -8, 14], dir: [-0.35, 0.2, 1], radius: 40 },
    focusParts: ['shaft'],
    createOverlay: () => journalMicrometer(),
  };
}
