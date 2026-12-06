/**
 * Surface finish for the studio materials: nothing is perfectly smooth. A shader patch adds, from the
 * position on the part itself (no UVs needed, it turns with the part):
 *  - a fine grain in the surface normal (ground steel, bead-blasted zinc, orange peel under the clear coat
 *    of cast parts), faded out where it would be finer than a pixel so it never shimmers;
 *  - soft blotches in the roughness and a slight variation of the colour (oil film, handling marks).
 * Cheap on purpose: two or three value-noise lookups per pixel, no textures, no post-processing.
 */
import type * as THREE from 'three';

export interface Finish {
  /** Wavelength of the grain (mm) and its strength in the normal (0…1). */
  grain: number;
  bump: number;
  /** Size of the blotches (mm), roughness change (±) and colour change (± fraction). */
  blotch: number;
  rough: number;
  tint: number;
  /** Orange peel in the clear coat (enamel): strength in the clear coat normal. */
  peel?: number;
}

export const FINISHES = {
  /** Ground / turned steel: shafts, keys. */
  ground: { grain: 0.6, bump: 0.012, blotch: 22, rough: 0.1, tint: 0.05 },
  /** Zinc-plated bolts and nuts: a little duller and patchier. */
  zinc: { grain: 0.9, bump: 0.05, blotch: 9, rough: 0.12, tint: 0.07 },
  /** Bearing races and chrome: lapped, nearly mirror, but not perfect. */
  polished: { grain: 0.7, bump: 0.015, blotch: 18, rough: 0.05, tint: 0.025 },
  /** Hobbed and oiled gear steel / bronze. */
  gear: { grain: 1.2, bump: 0.04, blotch: 16, rough: 0.1, tint: 0.06 },
  /** Cast iron under enamel: casting grain under an orange-peel clear coat. */
  enamel: { grain: 2.6, bump: 0.05, blotch: 35, rough: 0.08, tint: 0.05, peel: 0.045 },
  /** Motorcycle paint: smooth base, a faint orange peel in the clear coat over the big panels. */
  carPaint: { grain: 1.4, bump: 0.008, blotch: 90, rough: 0.04, tint: 0.025, peel: 0.03 },
  /** Cast or forged aluminium (wheels, cases, swingarm): fine casting grain, satin, a little patchy. */
  cast: { grain: 1.1, bump: 0.035, blotch: 40, rough: 0.09, tint: 0.05 },
  /** Moulded plastic: fine texture, slightly uneven sheen. */
  plastic: { grain: 0.5, bump: 0.06, blotch: 45, rough: 0.08, tint: 0.035 },
  /** Rubber: grainy and dull. */
  rubber: { grain: 0.7, bump: 0.09, blotch: 30, rough: 0.06, tint: 0.04 },
} satisfies Record<string, Finish>;

const NOISE = /* glsl */ `
varying vec3 vFinishPos;
float finHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float finNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(finHash(i), finHash(i + vec3(1, 0, 0)), f.x), mix(finHash(i + vec3(0, 1, 0)), finHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(finHash(i + vec3(0, 0, 1)), finHash(i + vec3(1, 0, 1)), f.x), mix(finHash(i + vec3(0, 1, 1)), finHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
// Bump from a height field given in screen derivatives (no tangents needed).
vec3 finBump(vec3 n, float h, float k) {
  vec3 dpx = dFdx(-vViewPosition);
  vec3 dpy = dFdy(-vViewPosition);
  float hx = dFdx(h);
  float hy = dFdy(h);
  vec3 r1 = cross(dpy, n);
  vec3 r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * n - grad * k);
}
`;

/**
 * Adds the finish to a standard / physical material (in place) and returns it. `scale`: mm per unit of the
 * geometry's own coordinates (1 for parts built in mm; an imported model has its own units).
 */
export function withFinish<M extends THREE.MeshStandardMaterial>(mat: M, f: Finish, scale = 1): M {
  const num = (v: number): string => v.toFixed(4);
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFinishPos;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFinishPos = position * ${num(scale)};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float finB = finNoise(vFinishPos / ${num(f.blotch)}) * 0.65 + finNoise(vFinishPos / ${num(f.blotch * 0.37)}) * 0.35;
        diffuseColor.rgb *= 1.0 + (finB - 0.5) * ${num(2 * f.tint)};`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (finB - 0.5) * ${num(2 * f.rough)}, 0.03, 1.0);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 gp = vFinishPos / ${num(f.grain)};
          // Fade the grain out where one wavelength is smaller than about two pixels (no shimmer at a distance).
          float px = length(fwidth(gp));
          float fade = 1.0 - smoothstep(0.25, 0.6, px);
          if (fade > 0.0) {
            float g = finNoise(gp) * 0.7 + finNoise(gp * 2.3) * 0.3;
            normal = finBump(normal, g * ${num(f.grain)}, ${num(f.bump)} * fade);
          }
        }`,
      );
    if (f.peel) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <clearcoat_normal_fragment_maps>',
        `#include <clearcoat_normal_fragment_maps>
        {
          vec3 cp = vFinishPos / ${num(f.grain * 1.6)};
          float cfade = 1.0 - smoothstep(0.25, 0.6, length(fwidth(cp)));
          if (cfade > 0.0) clearcoatNormal = finBump(clearcoatNormal, finNoise(cp) * ${num(f.grain * 1.6)}, ${num(f.peel)} * cfade);
        }`,
      );
    }
  };
  mat.customProgramCacheKey = () => `finish:${num(scale)}:${f.grain}:${f.bump}:${f.blotch}:${f.rough}:${f.tint}:${f.peel ?? 0}`;
  return mat;
}
