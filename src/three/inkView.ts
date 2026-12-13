/**
 * Ink look for the drawing sheets: the model drawn as a careful pen drawing instead of a rendering. Every
 * part gets its outline (a slightly larger back-face hull in ink: the silhouette of round parts such as tyres)
 * and its feature edges (where the surface turns by more than a set angle), with pens of fixed width on the
 * sheet, and a light paper fill with two soft tones of shading. The picture is drawn in two layers: the solid
 * parts, and the "ghost" parts (the bodywork, say) in grey pencil on white; the ghost layer is laid over the
 * solid one by multiplying (orthoView.ts), so its white vanishes and the mechanisms show through its lines.
 */
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MechanismScene } from './mechanismScene';

const INK = '#1f2a36';
const PENCIL = '#7f8b98';
/** Pen widths on the sheet, mm: solid parts and ghost parts. */
const PEN = 0.3;
const PEN_GHOST = 0.16;
/** Outline (silhouette) widths on the sheet, mm. */
const HULL = 0.42;
const HULL_GHOST = 0.22;

interface InkMesh {
  fill: THREE.Mesh;
  hull: THREE.Mesh;
  cap: THREE.Mesh;
  line: LineSegments2;
  glass: boolean;
}

export type InkPass = 'solid' | 'ghost';

export interface InkScene {
  group: THREE.Group;
  /**
   * Shows one layer of a view: the solid parts, or the ghost ones. `plane` cuts them all; `mmPerScene` turns
   * sheet millimetres into scene units (for the outline), `pxPerSheetMm` into pixels (for the pens).
   */
  setView(pass: InkPass, show: (id: string) => boolean, ghost: (id: string) => boolean, plane: THREE.Plane | null, pxPerSheetMm: number, scenePerSheetMm: number, w: number, h: number): void;
  dispose(): void;
}

/** Only positions (and the index), so the geometries of an instanced mesh can be merged and their edges found. */
function bare(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', g.attributes.position.clone());
  if (g.index) b.setIndex(g.index.clone());
  return b;
}

function toonRamp(): THREE.DataTexture {
  const d = new Uint8Array([168, 168, 168, 255, 216, 216, 216, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** Back faces pushed out along the normals by `width` (scene units): around the part they read as its outline. */
function hullMaterial(color: string): THREE.MeshBasicMaterial & { userData: { width: { value: number } } } {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }) as THREE.MeshBasicMaterial & { userData: { width: { value: number } } };
  m.userData.width = { value: 0 };
  // Its own program: other basic materials must not share the pushed-out vertices.
  m.customProgramCacheKey = () => 'ink-hull';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWidth = m.userData.width;
    sh.vertexShader = 'uniform float uWidth;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uWidth;');
  };
  return m;
}

export function buildInk(ms: MechanismScene): InkScene {
  const group = new THREE.Group();
  const ramp = toonRamp();
  // Both sides: thin shells (a fairing panel) have no inside, and their outline hull must not show through.
  const offset = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, side: THREE.DoubleSide };
  const fillMat = new THREE.MeshToonMaterial({ color: '#fdfcf8', gradientMap: ramp, ...offset });
  const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff', ...offset });
  const capMat = new THREE.MeshBasicMaterial({ color: '#e6d7c3', side: THREE.BackSide });
  const hullInk = hullMaterial(INK);
  const hullPencil = hullMaterial(PENCIL);
  const solidPen = new LineMaterial({ color: INK, linewidth: 2, worldUnits: false });
  const ghostPen = new LineMaterial({ color: PENCIL, linewidth: 1, worldUnits: false });
  const parts = new Map<string, InkMesh[]>();
  const geoms: THREE.BufferGeometry[] = [];

  ms.root.updateMatrixWorld(true);
  for (const [id, p] of ms.parts) {
    const list: InkMesh[] = [];
    p.wrapper.traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.isCap) return;
      let g: THREE.BufferGeometry;
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        const im = m as THREE.InstancedMesh;
        const mtx = new THREE.Matrix4();
        const parts: THREE.BufferGeometry[] = [];
        for (let i = 0; i < im.count; i++) {
          im.getMatrixAt(i, mtx);
          parts.push(bare(im.geometry).applyMatrix4(mtx));
        }
        g = mergeGeometries(parts) ?? bare(im.geometry);
        parts.forEach((x) => x.dispose());
      } else g = bare(m.geometry);
      // One vertex per position: smooth normals, so the outline hull closes around the part.
      const merged = mergeVertices(g, 1e-4);
      g.dispose();
      g = merged;
      g.computeVertexNormals();
      geoms.push(g);
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material;
      const edges = new THREE.EdgesGeometry(g, 32);
      const lg = new LineSegmentsGeometry().fromEdgesGeometry(edges);
      edges.dispose();
      const im: InkMesh = {
        fill: new THREE.Mesh(g, fillMat),
        hull: new THREE.Mesh(g, hullInk),
        cap: new THREE.Mesh(g, capMat),
        line: new LineSegments2(lg, solidPen),
        glass: mat.transparent && mat.opacity < 0.9,
      };
      for (const x of [im.fill, im.hull, im.cap, im.line]) {
        x.matrixAutoUpdate = false;
        x.matrix.copy(m.matrixWorld);
        x.matrixWorldNeedsUpdate = true;
        group.add(x);
      }
      list.push(im);
    });
    parts.set(id, list);
  }

  return {
    group,
    setView(pass, show, ghost, plane, pxPerSheetMm, scenePerSheetMm, w, h) {
      const planes = plane ? [plane] : [];
      for (const m of [fillMat, whiteMat, capMat, hullInk, hullPencil, solidPen, ghostPen]) {
        m.clippingPlanes = planes;
        m.needsUpdate = true;
      }
      solidPen.linewidth = PEN * pxPerSheetMm;
      ghostPen.linewidth = Math.max(1, PEN_GHOST * pxPerSheetMm);
      solidPen.resolution.set(w, h);
      ghostPen.resolution.set(w, h);
      hullInk.userData.width.value = HULL * scenePerSheetMm;
      hullPencil.userData.width.value = HULL_GHOST * scenePerSheetMm;
      for (const [id, list] of parts) {
        // Glass is drawn with the ghosts: lines only, see-through.
        const inPass = (im: InkMesh): boolean => show(id) && (pass === 'ghost') === (ghost(id) || im.glass);
        for (const im of list) {
          const on = inPass(im);
          const gh = pass === 'ghost';
          im.fill.visible = on;
          im.fill.material = gh ? whiteMat : fillMat;
          im.hull.visible = on && !plane;
          im.hull.material = gh ? hullPencil : hullInk;
          im.cap.visible = on && !gh && !!plane;
          im.line.visible = on;
          im.line.material = gh ? ghostPen : solidPen;
        }
      }
    },
    dispose() {
      geoms.forEach((g) => g.dispose());
      group.traverse((o) => {
        if (o instanceof LineSegments2) o.geometry.dispose();
      });
      [fillMat, whiteMat, capMat, hullInk, hullPencil, solidPen, ghostPen, ramp].forEach((m) => m.dispose());
    },
  };
}
