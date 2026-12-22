/**
 * Measuring exercise of the bolted joint: the preload checked by the bolt’s stretch. The bolt’s overall length
 * (head and shank, L = l + k) is measured with a micrometer before and after tightening; the stretch ΔL times
 * the bolt’s stiffness is the preload – the way the bolts of connecting rods and other critical joints are
 * checked, because the torque alone scatters with the friction. A bolt that stretched too much has yielded and
 * is replaced.
 */
import * as THREE from 'three';
import type { LText, MeasureDef, MeasureOverlay, MeasureSample } from '../../core/types';
import type { Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const n2 = (v: number): string => v.toFixed(2).replace('.', ',');
const e2 = (v: number): string => v.toFixed(2);

/** Tolerance of the tightened length about its nominal (hundredths of a millimetre on the drawing). */
export const L_ES = 0.01;
export const L_EI = -0.02;

/** Overall length of the bolt before tightening and the stretch its preload gives, mm. */
export function stretchOf(j: Joint): { L0: number; stretch: number } {
  return { L0: j.g.y.headTop - j.g.y.tip, stretch: j.preload / j.cBolt };
}

/** A micrometer along the bolt axis: the anvil on the head, the spindle on the tip, the frame in front. */
function axialMicrometer(j: Joint): MeasureOverlay {
  const { y } = j.g;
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
  const throat = 44; // the frame reaches around the front edge of the plates
  // Fixed side: the anvil on the head, the frame over the front of the joint, the sleeve under the tip.
  const anvil = rod(8, 3, satin);
  anvil.position.set(0, y.headTop + 4, 0);
  const anvilFace = rod(0.6, 3.05, chrome);
  anvilFace.position.set(0, y.headTop + 0.3, 0);
  const topArm = box(7, 7, throat + 3.5, enamel);
  topArm.position.set(0, y.headTop + 11, throat / 2);
  const bottomY = y.tip - 30;
  const back = box(7, y.headTop + 14.5 - bottomY, 7, enamel);
  back.position.set(0, (y.headTop + 14.5 + bottomY) / 2, throat);
  const bottomArm = box(7, 7, throat + 3.5, enamel);
  bottomArm.position.set(0, bottomY, throat / 2);
  const sleeve = rod(14, 4.4, satin);
  sleeve.position.set(0, bottomY - 3, 0);
  root.add(anvil, anvilFace, topArm, back, bottomArm, sleeve);
  // Moving side: the spindle with its face, the thimble and the ratchet.
  const moving = new THREE.Group();
  const spindleLen = bottomY - y.tip + 4;
  const spindle = rod(spindleLen, 3, chrome);
  spindle.position.set(0, y.tip - spindleLen / 2, 0);
  const spindleFace = rod(0.6, 3.05, chrome);
  spindleFace.position.set(0, y.tip - 0.3, 0);
  const thimble = rod(16, 6.2, satin, 48);
  thimble.position.set(0, bottomY - 16, 0);
  const ratchet = rod(7, 3.6, enamel);
  ratchet.position.set(0, bottomY - 27.5, 0);
  moving.add(spindle, spindleFace, thimble, ratchet);
  root.add(moving);
  root.traverse((o) => {
    o.castShadow = true;
    (o as THREE.Mesh).raycast = () => undefined;
  });
  return {
    object: root,
    update(_angles, reading, actual) {
      // The anvil sits on the head; the spindle is `reading − actual` below the tip.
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

export function createMeasure(j: Joint): MeasureDef {
  const { L0, stretch } = stretchOf(j);
  const nominal = Math.round((L0 + stretch) * 100) / 100;
  const upper = Math.round((nominal + L_ES) * 100);
  const lower = Math.round((nominal + L_EI) * 100);
  const L0h = Math.round(L0 * 100);
  const verdictOf = (h: number): string => (h > upper ? 'over' : h < lower ? 'loose' : 'ok');
  const explainOf = (h: number): LText => {
    const dl = (h - L0h) / 100;
    const F = (j.cBolt * dl) / 1000;
    const v = verdictOf(h);
    const bg = `L = ${n2(h / 100)} mm, преди затягането ${n2(L0)} mm: болтът се е удължил с ΔL = ${n2(dl)} mm, което при коравина ${Math.round(j.cBolt / 1000)} kN/mm значи около ${n2(F)} kN.`;
    const en = `L = ${e2(h / 100)} mm, ${e2(L0)} mm before tightening: the bolt stretched by ΔL = ${e2(dl)} mm, which with a stiffness of ${Math.round(j.cBolt / 1000)} kN/mm means about ${e2(F)} kN.`;
    if (v === 'ok')
      return L(`${bg} В полето ${n2(lower / 100)}…${n2(upper / 100)}: затегнат правилно.`, `${en} Within ${e2(lower / 100)}…${e2(upper / 100)}: tightened right.`);
    if (v === 'loose')
      return L(
        `${bg} Под ${n2(lower / 100)}: слабо затегнат – гайката се дотяга и болтът се мери отново.`,
        `${en} Below ${e2(lower / 100)}: too loose – the nut is tightened further and the bolt measured again.`,
      );
    return L(
      `${bg} Над ${n2(upper / 100)}: удължил се е повече, отколкото позволява провлачването – болтът е протекъл и се сменя с нов.`,
      `${en} Above ${e2(upper / 100)}: it stretched more than yielding allows – the bolt has yielded and is replaced with a new one.`,
    );
  };
  return {
    title: L('Контрол на затягането по удължението', 'Checking the tightening by the stretch'),
    intro: L(
      `Моментът не казва точно каква е силата – триенето я разсейва. Затова при важните болтове (например на мотовилките) се мери удължението: дължината на болта ${n2(L0)} mm преди затягането се сравнява с тази след него. Затвори микрометъра върху главата и края на болта, отчети скалата и реши.`,
      `The torque does not tell the force exactly – the friction scatters it. That is why critical bolts (those of connecting rods, for example) are checked by their stretch: the bolt’s length, ${e2(L0)} mm before tightening, is compared with the length after it. Close the micrometer on the head and the end of the bolt, read the scale and decide.`,
    ),
    quantity: L('L – обща дължина на затегнатия болт', 'L – overall length of the tightened bolt'),
    piece: L('Болт', 'Bolt'),
    spec: { nominal, es: L_ES, ei: L_EI },
    resolution: 0.01,
    range: [50, 75],
    verdicts: [
      { id: 'ok', label: L('Затегнат правилно', 'Tightened right') },
      { id: 'loose', label: L('Слаб – дотегни', 'Loose – tighten further') },
      { id: 'over', label: L('Протекъл – смени', 'Yielded – replace') },
    ],
    samples(count, rng) {
      const pick = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
      const kinds: string[] = ['ok', 'loose', 'over'];
      while (kinds.length < count - 1) kinds.push(kinds[Math.floor(rng() * 3)]);
      for (let i = kinds.length - 1; i > 0; i--) {
        const k = Math.floor(rng() * (i + 1));
        [kinds[i], kinds[k]] = [kinds[k], kinds[i]];
      }
      const values = kinds
        .slice(0, count - 1)
        .map((kind) => (kind === 'ok' ? pick(lower, upper) : kind === 'loose' ? pick(L0h, lower - 1) : pick(upper + 1, upper + 8)));
      // The first one is the bolt of the 3D model itself.
      return [Math.round(nominal * 100), ...values].map((h): MeasureSample => ({ actual: h / 100, verdict: verdictOf(h), explain: explainOf(h) }));
    },
    camera: { target: [0, (j.g.y.headTop + j.g.y.tip) / 2 - 6, 18], dir: [1, 0.12, 0.55], radius: 62 },
    focusParts: ['bolt', 'nut', 'washerTop', 'washerBottom'],
    createOverlay: () => axialMicrometer(j),
  };
}
