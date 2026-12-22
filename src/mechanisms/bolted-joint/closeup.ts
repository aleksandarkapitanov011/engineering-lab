/**
 * Close-up of the thread in the nut, drawn like a section over the 3D model: the bolt’s and the nut’s thread
 * profiles over the engaged length, the loaded flanks (those facing the head) and a bar for each engaged turn
 * with the share of the preload it carries – the first turn, at the nut’s bearing face, carries about a third.
 * The facts give the lead and friction angles (self-locking), the flank pressure and how fast the nut advances.
 */
import * as THREE from 'three';
import type { CloseUpDef, CloseUpOverlay, LText } from '../../core/types';
import { flankPressure, leadAngle, threadFrictionAngle, threadLoadShares } from '../../core/engineering';
import { labelSprite } from '../../three/forceArrows';
import { nutY } from './parts';
import type { Joint } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

const BOLT_LINE = '#f2f5f8';
const NUT_LINE = '#6fb7ff';
const LOADED = '#ff7a1a';
const BAR = '#ffb020';

function basic(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity });
}

/** A flat strip from p0 to p1 (width w) in the plane z = const, facing +z. */
function strip(p0: THREE.Vector2, p1: THREE.Vector2, w: number, z: number, mat: THREE.Material): THREE.Mesh {
  const len = p0.distanceTo(p1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len + w * 0.6, w), mat);
  m.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, z);
  m.rotation.z = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  return m;
}

/** Engaged turns, the share of each and the flank pressure for a joint. */
export function threadFacts(j: Joint) {
  const { bolt, nut } = j.g;
  const turns = nut.m / bolt.pitch;
  const lead = leadAngle(bolt.pitch, j.thread.d2);
  const friction = threadFrictionAngle(j.cfg.mu);
  return {
    turns,
    shares: threadLoadShares(turns),
    lead,
    friction,
    selfLocking: lead < friction,
    pressure: flankPressure(j.preload, j.thread.d2, bolt.pitch, nut.m),
  };
}

export function createCloseUp(j: Joint): CloseUpDef {
  const { bolt, nut, y } = j.g;
  const P = bolt.pitch;
  const f = threadFacts(j);
  const yc = nutY(j.g);
  /** The overlay’s plane: just in front of the nut’s corners. */
  const z0 = nut.s / Math.sqrt(3) + 0.6;
  const rd = bolt.d / 2;
  const r3 = j.thread.d3 / 2;
  const r1 = j.thread.D1 / 2;
  const barX = nut.s / 2 + 1.5;
  const barMax = 7;

  return {
    title: L('Резбата отблизо', 'The thread up close'),
    button: L('Резба', 'Thread'),
    countLabel: L('навивки на резбата в гайката', 'turns of the thread inside the nut'),
    intro: L(
      'Разрез през гайката: бялото е профилът на болта, синьото – на гайката. Натоварени са страните на навивките, обърнати към главата (оранжево). Стълбчетата показват какъв дял от силата носи всяка навивка: първата, при опорната повърхност на гайката, носи около една трета, а последните почти нищо – затова по-висока гайка не прави съединението много по-здраво.',
      'A section through the nut: white is the bolt’s profile, blue the nut’s. The flanks facing the head are loaded (orange). The bars show what share of the force each turn carries: the first one, at the nut’s bearing face, carries about a third and the last ones almost nothing – that is why a taller nut does not make the joint much stronger.',
    ),
    legend: [
      { color: BOLT_LINE, label: L('Профил на болта', 'Bolt profile') },
      { color: NUT_LINE, label: L('Профил на гайката', 'Nut profile') },
      { color: LOADED, label: L('Натоварени страни', 'Loaded flanks') },
      { color: BAR, label: L('Дял от силата на навивка', 'Share of the force per turn') },
    ],
    camera: { target: [(barX + barMax) / 2 + 1, yc, 0], dir: [0.06, 0.04, 1], radius: 9 },
    focusParts: ['bolt', 'nut'],
    facts(rpm) {
      return [
        { label: L('Стъпка P, d₂, d₃', 'Pitch P, d₂, d₃'), value: `${nb(P, 2)} · ${nb(j.thread.d2, 3)} · ${nb(j.thread.d3, 3)} mm` },
        { label: L('Ъгъл на подема φ', 'Lead angle φ'), value: `${nb(f.lead, 2)}°` },
        { label: L(`Ъгъл на триене ρ′ (μ = ${nb(j.cfg.mu, 2)})`, `Friction angle ρ′ (μ = ${j.cfg.mu.toFixed(2)})`), value: `${nb(f.friction, 2)}°` },
        f.selfLocking
          ? { label: L('Самозадържаща: не се развива сама', 'Self-locking: does not undo itself'), value: 'φ < ρ′ ✓' }
          : { label: L('Не е самозадържаща', 'Not self-locking'), value: 'φ > ρ′' },
        { label: L('Навивки в гайката m / P', 'Turns in the nut m / P'), value: nb(f.turns, 1) },
        { label: L('Първата навивка носи', 'The first turn carries'), value: `${Math.round(f.shares[0] * 100)} %` },
        { label: L('Среден натиск по страните', 'Mean flank pressure'), value: `${Math.round(f.pressure)} MPa` },
        { label: L('Гайката напредва с n·P', 'The nut advances by n·P'), value: `${nb(rpm * P, 0)} mm/min` },
      ];
    },
    createOverlay(): CloseUpOverlay {
      const group = new THREE.Group();
      group.name = 'closeup-overlay';
      group.renderOrder = 40;
      const mats = {
        back: basic('#0b1220', 0.82),
        bolt: basic(BOLT_LINE, 0.95),
        nut: basic(NUT_LINE, 0.95),
        loaded: basic(LOADED),
        bar: basic(BAR, 0.9),
        axis: basic('#9aa6b2', 0.7),
      };
      const disposables: { dispose(): void }[] = [...Object.values(mats)];

      // Dark backing over the section, from the axis to beyond the bars.
      const y0 = y.nutBottom - 2.2;
      const y1 = y.nutTop + 2.6;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(barX + barMax + 6, y1 - y0), mats.back);
      back.position.set((barX + barMax + 6) / 2 - 0.8, (y0 + y1) / 2, z0 - 0.05);
      group.add(back);
      // The bolt axis (dash-dot).
      for (let yy = y0 + 0.3; yy < y1 - 0.3; yy += 2.4) group.add(strip(new THREE.Vector2(0, yy), new THREE.Vector2(0, Math.min(yy + 1.5, y1)), 0.12, z0, mats.axis));

      // Bolt profile over the shown length: root flat P/4 at d3, flank, crest flat P/8 at d, flank (faces the head).
      const pts: THREE.Vector2[] = [];
      const loadedFlanks: [THREE.Vector2, THREE.Vector2][] = [];
      const start = y.nutTop - Math.ceil((y.nutTop - y0) / P) * P; // a crest end lines up with the nut face
      for (let k = 0, yy = start; yy < y1; k++, yy += P) {
        const a = new THREE.Vector2(r3, yy);
        const b = new THREE.Vector2(r3, yy + P / 4);
        const c = new THREE.Vector2(rd, yy + P / 4 + (5 * P) / 16);
        const d = new THREE.Vector2(rd, yy + P / 4 + (5 * P) / 16 + P / 8);
        const e = new THREE.Vector2(r3, yy + P);
        pts.push(a, b, c, d);
        if (d.y > y.nutBottom && e.y < y.nutTop + 0.01) loadedFlanks.push([d, e]);
      }
      for (let i = 0; i + 1 < pts.length; i++) {
        if (pts[i + 1].y > y1 || pts[i].y < y0) continue;
        group.add(strip(pts[i], pts[i + 1], 0.12, z0, mats.bolt));
      }
      for (const [d, e] of loadedFlanks) group.add(strip(d, e, 0.32, z0 + 0.02, mats.loaded));

      // Nut profile inside the nut: the same shape half a pitch on, from D1 (its crests) out to d (its roots).
      const nutPts: THREE.Vector2[] = [];
      for (let yy = start - P / 2; yy < y.nutTop + P; yy += P) {
        nutPts.push(
          new THREE.Vector2(r1, yy),
          new THREE.Vector2(r1, yy + P / 8 + 0.06),
          new THREE.Vector2(rd + 0.05, yy + P / 8 + (5 * P) / 16 + 0.06),
          new THREE.Vector2(rd + 0.05, yy + P / 8 + (5 * P) / 16 + P / 4),
        );
      }
      const clip = (p: THREE.Vector2): THREE.Vector2 => new THREE.Vector2(p.x, Math.min(Math.max(p.y, y.nutBottom), y.nutTop));
      for (let i = 0; i + 1 < nutPts.length; i++) {
        const p0 = clip(nutPts[i]);
        const p1 = clip(nutPts[i + 1]);
        if (p0.distanceTo(p1) > 0.02) group.add(strip(p0, p1, 0.12, z0, mats.nut));
      }
      // The nut’s outline: its bearing face on top, its bottom face and its flats.
      for (const [a, b] of [
        [new THREE.Vector2(rd, y.nutTop), new THREE.Vector2(nut.s / 2, y.nutTop)],
        [new THREE.Vector2(r1, y.nutBottom), new THREE.Vector2(nut.s / 2, y.nutBottom)],
        [new THREE.Vector2(nut.s / 2, y.nutBottom), new THREE.Vector2(nut.s / 2, y.nutTop)],
      ] as const)
        group.add(strip(a, b, 0.14, z0, mats.nut));

      // One bar per engaged turn, from the bearing face (top) down, with its share.
      const labels: THREE.Sprite[] = [];
      f.shares.forEach((q, i) => {
        const yy = y.nutTop - (i + 0.5) * P;
        if (yy < y.nutBottom) return;
        const len = (barMax * q) / f.shares[0];
        group.add(strip(new THREE.Vector2(barX, yy), new THREE.Vector2(barX + len, yy), P * 0.55, z0, mats.bar));
        const s = labelSprite(`${Math.round(q * 100)} %`, BAR, 1.25);
        s.position.set(barX + len + 2.4, yy, z0 + 0.1);
        labels.push(s);
      });
      const title = labelSprite(`${bolt.thread} × ${nb(P, 2).replace(/0$/, '')}`, BOLT_LINE, 1.3);
      title.position.set(barX + barMax / 2, y1 - 1.1, z0 + 0.1);
      labels.push(title);
      for (const s of labels) {
        s.renderOrder = 41;
        group.add(s);
      }
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.renderOrder = o === back ? 39 : 40;
          disposables.push(o.geometry);
        }
      });

      return {
        object: group,
        update: () => ({ contacts: Math.floor(f.turns) }),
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
