/**
 * Measuring exercise of the keyed joint: the depth of the shaft keyway, checked as the size d − t1 across the
 * shaft from the keyway bottom to the far side (26 with 0 / −0.2 on the drawing), with a micrometer whose anvil
 * fits into the keyway. A keyway too shallow makes the key stand high and wedge the hub (deepen it); one too deep
 * lowers the key, so that less of it bears in the hub and the pressure there rises (scrap).
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import { D, KEY, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);

/** The drawing: d − t1 = 26 with 0 / −0.2 (DIN 6885: t1 + 0.2). */
export const NOMINAL = D - KEY.t1;
export const ES = 0;
export const EI = -0.2;

/** A micrometer across the shaft, in the shaft frame, turned with it: the anvil in the keyway, the spindle below. */
function keywayMicrometer(zm: number): MeasureOverlay {
  const root = new THREE.Group();
  root.name = 'measure-overlay';
  const inner = new THREE.Group();
  root.add(inner);
  const chrome = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 0.9, roughness: 0.22 });
  const satin = new THREE.MeshStandardMaterial({ color: '#b9c2cc', metalness: 0.8, roughness: 0.4 });
  const enamel = new THREE.MeshStandardMaterial({ color: '#3b5f86', metalness: 0.35, roughness: 0.45 });
  const contactMat = new THREE.MeshStandardMaterial({ color: '#2fbf71', metalness: 0.4, roughness: 0.3, emissive: '#1d7a46', emissiveIntensity: 0.6 });
  const disposables: { dispose(): void }[] = [chrome, satin, enamel, contactMat];
  /** A rod along y. */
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
  const r = D / 2;
  const yAnvil = r - KEY.t1; // the keyway bottom
  const reach = r + 22; // the frame clears the shaft on +x
  // Fixed side: the anvil (narrow, to fit the keyway), the frame round the +x side, the sleeve under the shaft.
  const anvil = rod(10, 2.5, satin);
  anvil.position.set(0, yAnvil + 5, zm);
  const anvilFace = rod(0.6, 2.55, chrome);
  anvilFace.position.set(0, yAnvil + 0.3, zm);
  const topY = yAnvil + 12;
  const bottomY = -r - 24;
  const topArm = box(reach + 3.5, 7, 7, enamel);
  topArm.position.set(reach / 2, topY, zm);
  const back = box(7, topY - bottomY + 7, 7, enamel);
  back.position.set(reach, (topY + bottomY) / 2, zm);
  const bottomArm = box(reach + 3.5, 7, 7, enamel);
  bottomArm.position.set(reach / 2, bottomY, zm);
  const sleeve = rod(14, 4.4, satin);
  sleeve.position.set(0, bottomY - 3, zm);
  inner.add(anvil, anvilFace, topArm, back, bottomArm, sleeve);
  // Moving side: the spindle with its face, the thimble and the ratchet.
  const moving = new THREE.Group();
  const spindleLen = -r - bottomY + 4; // from the shaft down into the sleeve
  const spindle = rod(spindleLen, 3, chrome);
  spindle.position.set(0, -r - spindleLen / 2, zm);
  const spindleFace = rod(0.6, 3.05, chrome);
  spindleFace.position.set(0, -r - 0.3, zm);
  const thimble = rod(16, 6.2, satin, 48);
  thimble.position.set(0, bottomY - 16, zm);
  const ratchet = rod(7, 3.6, enamel);
  ratchet.position.set(0, bottomY - 27.5, zm);
  moving.add(spindle, spindleFace, thimble, ratchet);
  inner.add(moving);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  const toWorld = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
  return {
    object: root,
    update(angles, reading, actual) {
      // Turned with the shaft; the spindle is `reading − actual` below the far side of the shaft.
      inner.quaternion.copy(toWorld).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angles.shaft ?? 0));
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

export function createMeasure(j: KeyJoint): MeasureDef {
  const zm = (j.keyway.z0 + j.keyway.z1) / 2;
  const upper = Math.round((NOMINAL + ES) * 100);
  const lower = Math.round((NOMINAL + EI) * 100);
  const verdictOf = (hh: number): string => (hh > upper ? 'rework' : hh < lower ? 'scrap' : 'ok');
  const explainOf = (hh: number): LText => {
    const size = hh / 100;
    const t1 = D - size;
    const v = verdictOf(hh);
    const head = L(`d − t1 = ${n2(size)} mm, значи каналът е дълбок t1 = ${n2(t1)} mm.`, `d − t1 = ${e2(size)} mm, so the keyway is t1 = ${e2(t1)} mm deep.`);
    if (v === 'ok')
      return L(
        `${head.bg} В полето ${n2(lower / 100)}…${n2(upper / 100)}: годен. Над шпонката остава зазор ${n2(KEY.t1 + KEY.t2 - KEY.h + (t1 - KEY.t1))} mm.`,
        `${head.en} Within ${e2(lower / 100)}…${e2(upper / 100)}: good. A gap of ${e2(KEY.t1 + KEY.t2 - KEY.h + (t1 - KEY.t1))} mm stays over the key.`,
      );
    if (v === 'rework') {
      const gap = KEY.t1 + KEY.t2 - KEY.h + (t1 - KEY.t1);
      return L(
        `${head.bg} Над ${n2(upper / 100)}: каналът е плитък и шпонката стърчи – зазорът над нея става ${n2(gap)} mm${gap <= 0 ? ' и тя разклинва главината' : ''}. Каналът се дофрезова до размер.`,
        `${head.en} Above ${e2(upper / 100)}: the keyway is shallow and the key stands high – the gap over it becomes ${e2(gap)} mm${gap <= 0 ? ' and it wedges the hub' : ''}. The keyway is milled deeper to size.`,
      );
    }
    const pNew = (j.p * (KEY.h - KEY.t1)) / (KEY.h - t1);
    return L(
      `${head.bg} Под ${n2(lower / 100)}: каналът е твърде дълбок. Шпонката потъва и в главината носи само ${n2(KEY.h - t1)} mm вместо ${KEY.h - KEY.t1} – натискът там става ${n2(pNew)} MPa вместо ${n2(j.p)}. Метал не може да се добави: брак.`,
      `${head.en} Below ${e2(lower / 100)}: the keyway is too deep. The key sinks and bears in the hub over only ${e2(KEY.h - t1)} mm instead of ${KEY.h - KEY.t1} – the pressure there becomes ${e2(pNew)} MPa instead of ${e2(j.p)}. Metal cannot be put back: scrap.`,
    );
  };
  return {
    title: L('Измерване на дълбочината на шпонковия канал', 'Measuring the depth of the keyway'),
    intro: L(
      'Дълбочината на канала във вала не се мери направо, а през вала: от дъното на канала до отсрещната страна, d − t1 = 26 mm с допуск 0 / −0,2. Накрайникът на микрометъра е тесен и влиза в канала. Затвори микрометъра, отчети скалата и реши дали валът е годен.',
      'The depth of the shaft keyway is not measured directly but across the shaft: from the keyway bottom to the far side, d − t1 = 26 mm with 0 / −0.2. The micrometer’s anvil is narrow and goes into the keyway. Close the micrometer, read the scale and decide whether the shaft is good.',
    ),
    quantity: L('d − t1 – от дъното на канала до отсрещната страна', 'd − t1 – from the keyway bottom to the far side'),
    piece: L('Вал', 'Shaft'),
    spec: { nominal: NOMINAL, es: ES, ei: EI },
    resolution: 0.01,
    range: [25, 50],
    verdicts: [
      { id: 'ok', label: L('Годен', 'Good') },
      { id: 'rework', label: L('Плитък – дофрезовай', 'Shallow – mill deeper') },
      { id: 'scrap', label: L('Твърде дълбок – брак', 'Too deep – scrap') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['ok', 'rework', 'scrap'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const values = kinds
        .slice(0, count - 1)
        .map((kind) => (kind === 'ok' ? pick(lower, upper) : kind === 'rework' ? pick(upper + 1, upper + 14) : pick(lower - 14, lower - 1)));
      // The first one is the shaft of the 3D model itself: its keyway is t1 = 4 deep.
      return [Math.round(NOMINAL * 100), ...values].map((hh): MeasureSample => ({ actual: hh / 100, verdict: verdictOf(hh), explain: explainOf(hh) }));
    },
    camera: { target: [zm, -6, 12], dir: [0.25, 0.12, 1], radius: 40 },
    focusParts: ['shaft'],
    createOverlay: () => keywayMicrometer(zm),
  };
}
