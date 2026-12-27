/**
 * Orthographic views of a mechanism for the drawing sheets: the real 3D model (light look) seen straight from
 * the right, left, top, front or rear, in a window given in model millimetres, so dimensions and balloons
 * drawn on the sheet in the same scale land on the picture. All the views of a sheet are drawn in one batch
 * with one scene and one renderer, which are freed afterwards; the pictures are kept in memory.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Mechanism } from '../core/types';
import { shippedPicture, viewPicture } from './shipped';
import { MechanismScene } from './mechanismScene';
import { buildInk, type InkScene } from './inkView';
import { ORTHO_AXES, type OrthoSpec } from './orthoAxes';

export type { OrthoSpec } from './orthoAxes';

const memory = new Map<string, string>();
const PX_PER_MM = 1.6; // picture resolution (the longest side is capped below)
const MAX_PX = 2400;

interface Job {
  key: string;
  spec: OrthoSpec;
  done: (url: string) => void;
}

/** Renders the views (those not yet in memory) and hands each picture to its callback. */
export function renderOrthoViews(mech: Mechanism, scaleMm: number, jobs: Job[]): void {
  const todo: Job[] = [];
  for (const j of jobs) {
    const m = memory.get(j.key) ?? shippedPicture(viewPicture(j.key));
    if (m) j.done(m);
    else todo.push(j);
  }
  if (!todo.length) return;
  // Once the model is loaded (a GLB, say), and a frame later: the sheet appears first, the pictures right after.
  void (mech.preload?.() ?? Promise.resolve()).then(() => requestAnimationFrame(() => {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = env;
    scene.environmentIntensity = 0.85;
    scene.add(new THREE.HemisphereLight('#ffffff', '#4a4f57', 0.7));
    const key = new THREE.DirectionalLight('#ffffff', 2.0);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.7);
    scene.add(key, fill, key.target, fill.target);
    const ms = MechanismScene.light(mech);
    ms.update(0);
    // Model millimetres as they are: no lift onto the floor.
    ms.root.position.set(0, 0, 0);
    scene.add(ms.root);
    const S = scaleMm;
    // The ink drawing is made once for the batch, only if a view asks for it.
    let ink: InkScene | null = null;
    for (const j of todo) {
      const { spec } = j;
      if (spec.ink && !ink) {
        ink = buildInk(ms);
        scene.add(ink.group);
      }
      ms.root.visible = !spec.ink;
      if (ink) ink.group.visible = !!spec.ink;
      renderer.toneMapping = spec.ink ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
      scene.environment = spec.ink ? null : env;
      for (const [id, p] of ms.parts) p.wrapper.visible = (!spec.parts || spec.parts.includes(id)) && !spec.hide?.includes(id);
      if (spec.cut) ms.setSectionPlane(new THREE.Vector3(...spec.cut.keep), -spec.cut.at * S);
      ms.setSection(!!spec.cut);
      const ax = ORTHO_AXES[spec.dir];
      const c = new THREE.Vector3(...spec.centre).multiplyScalar(S);
      const eye = new THREE.Vector3(...ax.eye);
      const w = spec.w * S;
      const h = spec.h * S;
      // Everything within `reach` of the centre is drawn: 3 m, or more for a machine larger than that (a whole jet).
      const reach = Math.max(3000, 1.2 * Math.max(spec.w, spec.h)) * S;
      const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 2 * reach);
      cam.up.set(...ax.up);
      cam.position.copy(c).addScaledVector(eye, reach);
      cam.lookAt(c);
      cam.updateProjectionMatrix();
      // Light from above, in front and to the viewer's left, as on a hand-shaded drawing.
      const r = new THREE.Vector3(...ax.right);
      const up = new THREE.Vector3(...ax.up);
      key.position.copy(c).addScaledVector(eye, 2000 * S).addScaledVector(up, 1800 * S).addScaledVector(r, -1200 * S);
      key.target.position.copy(c);
      fill.position.copy(c).addScaledVector(eye, 1500 * S).addScaledVector(r, 1500 * S).addScaledVector(up, -400 * S);
      fill.target.position.copy(c);
      // Ink: about 11 pixels per sheet millimetre, so the pen lines stay crisp when the sheet is zoomed.
      const k = Math.min(spec.ink && spec.sheetK ? 11 * spec.sheetK : PX_PER_MM, MAX_PX / Math.max(spec.w, spec.h));
      const pw = Math.round(spec.w * k);
      const ph = Math.round(spec.h * k);
      renderer.setSize(pw, ph, false);
      let url: string;
      if (spec.ink && ink) {
        const show = (id: string): boolean => (!spec.parts || spec.parts.includes(id)) && !spec.hide?.includes(id);
        const ghosts = spec.ink.ghost ?? [];
        const isGhost = (id: string): boolean => ghosts.includes(id);
        const plane = spec.cut ? new THREE.Plane(new THREE.Vector3(...spec.cut.keep), -spec.cut.at * S) : null;
        const sheetK = spec.sheetK ?? 0.1;
        // Two layers – the solid parts, then the ghosts in pencil on white – multiplied together: the white
        // of the ghosts vanishes and the mechanisms show through their lines.
        const out = document.createElement('canvas');
        out.width = pw;
        out.height = ph;
        const ctx = out.getContext('2d')!;
        for (const pass of ['solid', 'ghost'] as const) {
          ink.setView(pass, show, isGhost, plane, k / sheetK, S / sheetK, pw, ph);
          renderer.render(scene, cam);
          ctx.globalCompositeOperation = pass === 'ghost' ? 'multiply' : 'source-over';
          ctx.drawImage(canvas, 0, 0);
        }
        url = out.toDataURL('image/png');
      } else {
        renderer.render(scene, cam);
        url = canvas.toDataURL('image/png');
      }
      memory.set(j.key, url);
      j.done(url);
    }
    ink?.dispose();
    ms.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    env.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }));
}
