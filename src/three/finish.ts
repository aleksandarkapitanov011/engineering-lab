/**
 * Surface finish for the studio materials: nothing is perfectly smooth. A shader patch adds, from the
 * position on the part itself (no UVs needed, it turns with the part):
 *  - a fine grain in the surface normal (ground steel, bead-blasted zinc, orange peel under the clear coat
 *    of cast parts), faded out where it would be finer than a pixel so it never shimmers;
 *  - soft blotches in the roughness and a slight variation of the colour (oil film, handling marks).
 * Cheap on purpose: two or three value-noise lookups per pixel, no textures, no post-processing.
 */
import type * as THREE from 'three';
import { Vector3, Vector4 } from 'three';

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
  /**
   * Woven carbon fibre under the clear coat: width of one tow (mm) of a 2×2 twill. The weave is projected from
   * the three axes of the part and blended by its normal, so it needs no UVs and shows no seam on a curved shell.
   */
  weave?: number;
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
  /** 3K 2×2 twill carbon fibre in epoxy under a thick, smooth clear coat (mudguards, covers). */
  carbon: { grain: 0.5, bump: 0.004, blotch: 70, rough: 0.03, tint: 0.02, peel: 0.012, weave: 8 },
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
// One 2x2 twill at p (mm), tows w wide. x: height of the tow surface (0..1), y: 1 on a warp tow (running along
// p.y), 0 on a weft tow (along p.x), z: fibre streaks (0..1) that run along the tow.
vec3 finTwill(vec2 p, float w) {
  vec2 c = floor(p / w);
  vec2 f = fract(p / w);
  float k = mod(c.x + c.y, 4.0);
  float warp = k < 2.0 ? 1.0 : 0.0;
  // Each tow lies on top for two cells, then dives under the crossing tows: lower towards both ends of its run.
  float run = warp > 0.5 ? (k + f.y) * 0.5 : (k - 2.0 + f.x) * 0.5;
  float across = warp > 0.5 ? f.x : f.y;
  float h = sqrt(sin(3.14159 * across)) * (0.72 + 0.28 * sin(3.14159 * run));
  vec2 q = warp > 0.5 ? vec2(p.x, p.y) : vec2(p.y, p.x);
  float streak = finNoise(vec3(q.x * 3.0 / w, q.y * 0.25 / w, k));
  return vec3(h, warp, streak);
}
// The twill projected along the three axes and blended by the normal (mostly one projection at a time).
vec3 finCarbon(vec3 p, vec3 n, float w) {
  vec3 b = pow(abs(n), vec3(16.0));
  b /= b.x + b.y + b.z;
  return finTwill(p.yz, w) * b.x + finTwill(p.zx, w) * b.y + finTwill(p.xy, w) * b.z;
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
  // The numbers are uniforms, not part of the text: all the finishes of one kind share a shader, and a phone has a
  // fraction of them to compile.
  const uniforms = {
    finScale: { value: scale },
    finSize: { value: new Vector3(f.grain, f.blotch, f.weave ?? 1) },
    finAmount: { value: new Vector4(f.bump, f.rough, f.tint, f.peel ?? 0) },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float finScale;\nvarying vec3 vFinishPos;\nvarying vec3 vFinishNormal;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFinishPos = position * finScale;\nvFinishNormal = objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 finSize;\nuniform vec4 finAmount;\nvarying vec3 vFinishNormal;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float finB = finNoise(vFinishPos / finSize.y) * 0.65 + finNoise(vFinishPos / (finSize.y * 0.37)) * 0.35;
        diffuseColor.rgb *= 1.0 + (finB - 0.5) * 2.0 * finAmount.z;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (finB - 0.5) * 2.0 * finAmount.y, 0.03, 1.0);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 gp = vFinishPos / finSize.x;
          // Fade the grain out where one wavelength is smaller than about two pixels (no shimmer at a distance).
          float px = length(fwidth(gp));
          float fade = 1.0 - smoothstep(0.25, 0.6, px);
          if (fade > 0.0) {
            float g = finNoise(gp) * 0.7 + finNoise(gp * 2.3) * 0.3;
            normal = finBump(normal, g * finSize.x, finAmount.x * fade);
          }
        }`,
      );
    if (f.weave) {
      const w = 'finSize.z';
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // The weave lies flat under the clear coat: what shows is warp and weft catching the light differently
          // (the fibres run at right angles), a little darker where each tow dives under, and faint fibre streaks.
          // Faded to its average where one tow would be finer than about a pixel, so it never shimmers.
          vec3 finCF = finCarbon(vFinishPos, normalize(vFinishNormal), ${w});
          float finCFade = 1.0 - smoothstep(0.15, 0.45, length(fwidth(vFinishPos / ${w})));
          float finCLight = mix(0.62, 1.3, finCF.y) * (0.8 + 0.2 * finCF.x) * (0.94 + 0.12 * finCF.z);
          diffuseColor.rgb *= mix(0.92, finCLight, finCFade);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + finCFade * ((0.5 - finCF.y) * 0.16 + (0.5 - finCF.x) * 0.06), 0.05, 1.0);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          if (finCFade > 0.0) normal = finBump(normal, finCF.x * ${w}, 0.006 * finCFade);`,
        );
    }
    if (f.peel) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <clearcoat_normal_fragment_maps>',
        `#include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT
        {
          vec3 cp = vFinishPos / (finSize.x * 1.6);
          float cfade = 1.0 - smoothstep(0.25, 0.6, length(fwidth(cp)));
          if (cfade > 0.0) clearcoatNormal = finBump(clearcoatNormal, finNoise(cp) * finSize.x * 1.6, finAmount.w * cfade);
        }
        #endif`,
      );
    }
  };
  // (For the light look, lite.ts, and to write the material to a file, partsPack.ts.)
  mat.userData.finish = { finish: f, scale };
  const key = `finish:${f.peel ? 1 : 0}${f.weave ? 1 : 0}`;
  mat.customProgramCacheKey = () => key;
  return mat;
}
