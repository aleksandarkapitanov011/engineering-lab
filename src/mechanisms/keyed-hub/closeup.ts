/**
 * Close-up of the key, drawn as a section across the shaft over the 3D model and turning with it: the shaft and
 * its keyway, the hub with its bore and keyway, the key between them. The hub presses the upper part of one key
 * flank (h − t1 high), the shaft holds the lower part of the other (t1 high); the plane where the two halves would
 * shear off lies at the shaft surface, and a small gap stays over the key. The facts give the force, the
 * pressures, the shear and the fits of the key and its keyways.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { labelSprite } from '../../three/forceArrows';
import { D, KEY, PULLEY, Z, type KeyJoint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

const SHAFT_LINE = '#f2f5f8';
const HUB_LINE = '#6fb7ff';
const KEY_LINE = '#c9b8ff';
const HUB_PRESS = '#ff7a1a';
const SHAFT_PRESS = '#2fbf71';
const SHEAR = '#ffb020';

function basic(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity, side: THREE.DoubleSide });
}

/** A flat strip from p0 to p1 (width w) in the plane z = const. */
function strip(x0: number, y0: number, x1: number, y1: number, w: number, z: number, mat: THREE.Material): THREE.Mesh {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len + w * 0.6, w), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  m.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  return m;
}

/** An arc of a circle as a thin ring, from angle a0 over da (rad, from +x towards +y). */
function arc(r: number, w: number, a0: number, da: number, z: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - w / 2, r + w / 2, 128, 1, a0, da), mat);
  m.position.z = z;
  return m;
}

/** A small filled triangle pointing along dir (±1 in x) with its tip at (x, y). */
function wedge(x: number, y: number, dir: number, size: number, z: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(x, y);
  s.lineTo(x - dir * size, y + size * 0.45);
  s.lineTo(x - dir * size, y - size * 0.45);
  s.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat);
  m.position.z = z;
  return m;
}

export function createCloseUp(j: KeyJoint): CloseUpDef {
  const r = D / 2;
  const b = KEY.b;
  const yKey0 = r - KEY.t1; // bottom of the shaft keyway = bottom of the key
  const yKey1 = yKey0 + KEY.h; // top of the key
  const yHubWay = r + KEY.t2; // bottom (outer end) of the hub keyway
  const R = PULLEY.hubD / 2;
  /** The overlay’s plane, in the shaft frame: in front of the bolt head. */
  const zP = Z.boltHead1 + 3;
  // In the world the shaft frame’s z is world x and its y is world y (at rest).
  const look: [number, number, number] = [zP, r, 0];

  return {
    title: L('Шпонката отблизо', 'The key up close'),
    button: L('Шпонка', 'Key'),
    countLabel: L('натоварени страни на шпонката', 'loaded flanks of the key'),
    intro: L(
      'Разрез напречно на вала, който се върти заедно с него: бялото е валът, синьото – главината, лилавото – шпонката. Главината натиска горната част на едната страна на шпонката (оранжево, само h − t1 = 3 mm), а валът я задържа с долната част на другата страна (зелено, t1 = 4 mm). По-ниската оранжева ивица носи същата сила – затова натискът там е по-голям и решава. Над шпонката остава малък зазор, а по повърхността на вала минава равнината, в която тя би се срязала.',
      'A section across the shaft that turns with it: white is the shaft, blue the hub, violet the key. The hub presses the upper part of one key flank (orange, only h − t1 = 3 mm), and the shaft holds the lower part of the other flank (green, t1 = 4 mm). The lower orange strip carries the same force – that is why the pressure there is higher and decides. A small gap stays over the key, and the plane where it would shear off runs along the shaft surface.',
    ),
    legend: [
      { color: SHAFT_LINE, label: L('Вал', 'Shaft') },
      { color: HUB_LINE, label: L('Главина', 'Hub') },
      { color: KEY_LINE, label: L('Шпонка', 'Key') },
      { color: HUB_PRESS, label: L('Натиск от главината', 'Pressure from the hub') },
      { color: SHAFT_PRESS, label: L('Натиск от вала', 'Pressure from the shaft') },
      { color: SHEAR, label: L('Равнина на срязване', 'Shear plane') },
    ],
    camera: { target: look, dir: [1, 0.06, 0.04], radius: 13 },
    focusParts: ['shaft', 'key'],
    facts() {
      return [
        { label: L('Шпонка b × h × L, форма', 'Key b × h × L, form'), value: `${b} × ${KEY.h} × ${j.cfg.L} mm, ${j.cfg.form}` },
        { label: L('Сила по страната F = 2T / d', 'Force on the flank F = 2T / d'), value: `${nb(j.F / 1000, 2)} kN` },
        { label: L('Натиск в главината (h − t1)', 'Pressure in the hub (h − t1)'), value: `${nb(j.p, 1)} MPa` },
        { label: L('Натиск във вала (t1)', 'Pressure in the shaft (t1)'), value: `${nb(j.pShaft, 1)} MPa` },
        { label: L('Срязване τ = F / (b·lw)', 'Shear τ = F / (b·lw)'), value: `${nb(j.tau, 1)} MPa` },
        { label: L('Зазор над шпонката t1 + t2 − h', 'Gap over the key t1 + t2 − h'), value: `${nb(KEY.t1 + KEY.t2 - KEY.h, 1)} mm` },
        { label: L('Шпонка / канал във вала / в главината', 'Key / shaft keyway / hub keyway'), value: `${b} h9 / N9 / JS9` },
      ];
    },
    createOverlay(): CloseUpOverlay {
      const group = new THREE.Group();
      group.name = 'closeup-overlay';
      const inner = new THREE.Group(); // in the shaft frame
      group.add(inner);
      const mats = {
        back: basic('#0b1220', 0.86),
        shaft: basic(SHAFT_LINE, 0.95),
        hub: basic(HUB_LINE, 0.95),
        key: basic(KEY_LINE, 0.95),
        keyFill: basic('#3a3358', 0.75),
        hubPress: basic(HUB_PRESS),
        shaftPress: basic(SHAFT_PRESS),
        shear: basic(SHEAR, 0.95),
        gap: basic('#ff3b5c', 0.9),
      };
      const disposables: { dispose(): void }[] = [...Object.values(mats)];
      const z = zP;
      const w = 0.35;

      const back = new THREE.Mesh(new THREE.CircleGeometry(R + 4, 96), mats.back);
      back.position.z = z - 0.05;
      inner.add(back);
      // The shaft: its circle open over the keyway, and the keyway.
      const aS = Math.asin(b / 2 / r);
      inner.add(arc(r, w, Math.PI / 2 + aS, 2 * Math.PI - 2 * aS, z, mats.shaft));
      const xs = r * Math.cos(Math.PI / 2 - aS);
      const ys = r * Math.sin(Math.PI / 2 - aS);
      inner.add(
        strip(-xs, ys, -b / 2, yKey0, w, z, mats.shaft),
        strip(xs, ys, b / 2, yKey0, w, z, mats.shaft),
        strip(-b / 2, yKey0, b / 2, yKey0, w, z, mats.shaft),
      );
      // The hub: outer circle, the bore open under the hub keyway, and the keyway.
      inner.add(arc(R, w, 0, Math.PI * 2, z, mats.hub));
      const rb = r + 0.25;
      const aH = Math.asin(b / 2 / rb);
      inner.add(arc(rb, w, Math.PI / 2 + aH, 2 * Math.PI - 2 * aH, z, mats.hub));
      const yb = rb * Math.cos(aH);
      inner.add(
        strip(-b / 2, yb, -b / 2, yHubWay, w, z, mats.hub),
        strip(b / 2, yb, b / 2, yHubWay, w, z, mats.hub),
        strip(-b / 2, yHubWay, b / 2, yHubWay, w, z, mats.hub),
      );
      // The key, the gap over it and the shear plane at the shaft surface.
      const fill = new THREE.Mesh(new THREE.PlaneGeometry(b - 0.3, KEY.h - 0.3), mats.keyFill);
      fill.position.set(0, (yKey0 + yKey1) / 2, z - 0.02);
      inner.add(fill);
      inner.add(
        strip(-b / 2 + 0.2, yKey0 + 0.2, b / 2 - 0.2, yKey0 + 0.2, 0.3, z, mats.key),
        strip(-b / 2 + 0.2, yKey1 - 0.15, b / 2 - 0.2, yKey1 - 0.15, 0.3, z, mats.key),
        strip(-b / 2 + 0.2, yKey0 + 0.2, -b / 2 + 0.2, yKey1 - 0.15, 0.3, z, mats.key),
        strip(b / 2 - 0.2, yKey0 + 0.2, b / 2 - 0.2, yKey1 - 0.15, 0.3, z, mats.key),
      );
      inner.add(strip(-b / 2 + 0.6, (yKey1 + yHubWay) / 2 + 0.05, b / 2 - 0.6, (yKey1 + yHubWay) / 2 + 0.05, 0.25, z + 0.01, mats.gap));
      for (let x = -b / 2 - 1.5; x < b / 2 + 1.5; x += 1.4) inner.add(strip(x, r, Math.min(x + 0.8, b / 2 + 1.5), r, 0.22, z + 0.01, mats.shear));
      // The loaded flanks: the hub presses the +x flank above the shaft surface (the shaft turns towards −x at the
      // top), the shaft holds the −x flank below it. Wedges show the pressure.
      inner.add(strip(b / 2 + 0.05, r + 0.1, b / 2 + 0.05, yKey1 - 0.1, 0.7, z + 0.02, mats.hubPress));
      inner.add(strip(-b / 2 - 0.05, yKey0 + 0.1, -b / 2 - 0.05, r - 0.1, 0.7, z + 0.02, mats.shaftPress));
      const k = j.p / j.pShaft; // the hub side is pressed harder: longer wedges
      for (let yy = r + 0.6; yy < yKey1 - 0.3; yy += 0.9) inner.add(wedge(b / 2 + 0.45, yy, -1, 1.6 * k, z + 0.03, mats.hubPress));
      for (let yy = yKey0 + 0.6; yy < r - 0.3; yy += 0.9) inner.add(wedge(-b / 2 - 0.45, yy, 1, 1.6, z + 0.03, mats.shaftPress));

      const labels: THREE.Sprite[] = [];
      const label = (text: string, color: string, x: number, y: number, h = 1.5): void => {
        const s = labelSprite(text, color, h);
        s.position.set(x, y, z + 0.1);
        labels.push(s);
        inner.add(s);
      };
      label(`p = ${nb(j.p, 1)} MPa`, HUB_PRESS, b / 2 + 9, (r + yKey1) / 2 + 0.9, 2);
      label(`h − t1 = ${nb(KEY.h - KEY.t1, 0)}`, HUB_PRESS, b / 2 + 8, (r + yKey1) / 2 - 1.3, 1.6);
      label(`p = ${nb(j.pShaft, 1)} MPa`, SHAFT_PRESS, -b / 2 - 9, (yKey0 + r) / 2 + 0.9, 2);
      label(`t1 = ${KEY.t1}`, SHAFT_PRESS, -b / 2 - 7, (yKey0 + r) / 2 - 1.3, 1.6);
      label(`τ = ${nb(j.tau, 1)} MPa`, SHEAR, b / 2 + 8.5, r - 3, 1.6);
      label(`${nb(KEY.t1 + KEY.t2 - KEY.h, 1)} mm`, '#ff3b5c', 0, yHubWay + 1.8, 1.5);
      label(`${b} × ${KEY.h}`, KEY_LINE, 0, yKey0 - 2.2, 1.6);
      for (const s of labels) s.renderOrder = 41;
      inner.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.renderOrder = o === back ? 39 : 40;
          disposables.push(o.geometry);
        }
      });
      // The shaft frame: local z along world x, turned with the shaft.
      const toWorld = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));

      return {
        object: group,
        update(angle) {
          inner.quaternion.copy(toWorld).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle));
          return { contacts: 2 };
        },
        dispose() {
          group.removeFromParent();
          for (const d of disposables) d.dispose();
          for (const s of labels) {
            (s.material as THREE.SpriteMaterial).map?.dispose();
            s.material.dispose();
          }
        },
      };
    },
  };
}
