/** Picture planes of the orthographic views (three/orthoView.ts), kept apart so the sheets can use them without WebGL. */
export type OrthoDir = 'right' | 'left' | 'top' | 'front' | 'rear';

export interface OrthoSpec {
  /** Parts shown (all when omitted). */
  parts?: string[];
  /** Parts hidden (after `parts`). */
  hide?: string[];
  dir: OrthoDir;
  /** Middle of the window (model mm) and its size on the picture plane (mm). */
  centre: [number, number, number];
  w: number;
  h: number;
  /** A section: the model is cut and only the side where keep·p ≥ at (model mm) is drawn, cut faces filled. */
  cut?: { keep: [number, number, number]; at: number };
  /** Drawn as a pen drawing (three/inkView.ts): `ghost` parts as thin see-through lines, the rest solid. */
  ink?: { ghost?: string[] };
  /** Sheet mm per model mm (set by the sheet): the pen width and the picture resolution follow it. */
  sheetK?: number;
}

/**
 * Picture plane axes for each direction, in model axes (x forward, y up, z right): the model point p lands at
 * (u, v) = (p·right, p·up) relative to the centre; `eye` points from the model to the viewer.
 */
export const ORTHO_AXES: Record<OrthoDir, { right: [number, number, number]; up: [number, number, number]; eye: [number, number, number] }> = {
  right: { right: [1, 0, 0], up: [0, 1, 0], eye: [0, 0, 1] },
  left: { right: [-1, 0, 0], up: [0, 1, 0], eye: [0, 0, -1] },
  top: { right: [1, 0, 0], up: [0, 0, -1], eye: [0, 1, 0] },
  front: { right: [0, 0, -1], up: [0, 1, 0], eye: [1, 0, 0] },
  rear: { right: [0, 0, 1], up: [0, 1, 0], eye: [-1, 0, 0] },
};

