import { MeshBasicMaterial, type Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { createSkinnedInk } from '@/engine/render/ink';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES, MAW } from './measurements';

export interface GhostUniforms extends EyeUniforms {
  /** De 0, a cara simpática, a 1, o fantasma furioso. */
  uHaunt: Uniform<number>;
}

const pick = pickFrom(EYES);

/**
 * O rosto do modelo vem só com o sorriso. Aqui entram os olhos, de borda escura e luz que segue o olhar, e, enquanto
 * ela suga, os olhos brancos, as sobrancelhas bravas e o bocão com dentes e língua.
 */
const FACE_GLSL = `
  vec4 eyeColor = vec4(0.);
  vec3 painted = diffuseColor.rgb;
  bool isSkin = painted.b > painted.g * .8;

  vec2 M = (vModel.xy - vec2(${glsl(MAW.center)})) / (vec2(${glsl(MAW.radii)}) * mix(vec2(.5, .12), vec2(1.), uHaunt));
  if (isSkin && uHaunt > .01 && vModel.z > .04 && abs(M.x) < 1.3 && abs(M.y) < 1.3) {
    M.x /= 1. + .16 * M.y;
    float m = pow(pow(abs(M.x), 2.6) + pow(abs(M.y), 2.6), 1. / 2.6), am = fwidth(m) * .8 + .006;
    float top = pow(max(0., 1. - pow(min(1., abs(M.x)), 2.6)), 1. / 2.6);
    float upper = (M.x + 1.) * 2.5, lower = (M.x + .8) * 2.5;
    float longTooth = mod(floor(upper), 2.) < .5 ? .5 : .85;
    float fangs = top - M.y - longTooth * (1. - abs(fract(upper) - .5) * 2.);
    float teeth = top + M.y - .42 * (1. - abs(fract(lower) - .5) * 2.);
    float at = fwidth(M.y) + .02;
    vec3 color = vec3(.010, .045, .17);
    float tongue = length(vec2((M.x - .12) / .62, (M.y + .55) / .42));
    color = mix(color, vec3(.20, .55, .82), 1. - smoothstep(1. - .05, 1. + .05, tongue));
    color = mix(color, vec3(.95, .99, 1.), max(1. - smoothstep(-at, at, fangs), 1. - smoothstep(-at, at, teeth)));
    color = mix(color, vec3(.06, .22, .47), smoothstep(.90 - am, .90 + am, m));
    eyeColor = vec4(color, (1. - smoothstep(1. - am, 1. + am, m)) * smoothstep(0., .25, uHaunt));
  }

  for (int i = 0; i < 2; i++) {
    if (!isSkin) break;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)} - up * .03 * uHaunt;
    if (dot(P, P) > .04 || abs(dot(P, cross(right, up))) > .07) continue;
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)} * (1. + .06 * uSurprised);
    vec2 D = vec2(dot(P, right), dot(P, up));
    vec2 tilt = ${pick(({ tilt }) => `vec2(${glsl([Math.cos(tilt), Math.sin(tilt)])})`)};
    float U = (D.x * tilt.x - D.y * tilt.y) / radii.y, V = (D.x * tilt.y + D.y * tilt.x) / radii.x;
    float edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006, w = i == 0 ? U : -U;

    float brow = abs(V - 1.12 + .42 * w) - (.06 + .12 * smoothstep(-1.1, .6, w));
    float browShape = (1. - smoothstep(-aa, aa, brow)) * (1. - smoothstep(1. - aa, 1. + aa, abs(U))) * uHaunt;

    if (edge < 1.2) {
      float closed = max(uHappy, uPain), open = eyeOpening(U, V, w, edge, aa);
      float ring = 1. - smoothstep(1., 1.1, edge);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .54, .85), ring * .8 * open);
      diffuseColor.rgb = mix(diffuseColor.rgb, painted * vec3(.72, .86, 1.), ring * (1. - open) * .7);

      vec2 inner = vec2(U + .12, V + .07) - uLook * vec2(.0032, -.0032);
      float lit = 1. - smoothstep(.90 - aa, .90 + aa, length(inner));
      vec3 calm = mix(vec3(.0195, .089, .264), vec3(.089, .604, .847), smoothstep(-.45, .85, -inner.y));
      calm = mix(vec3(.0078, .033, .113), calm, lit * (1. - closed));
      vec3 wild = mix(vec3(.95, .99, 1.), vec3(.25, .62, .90), smoothstep(.72, 1., edge));
      float shape = open * (1. - smoothstep(1. - aa, 1. + aa, mix(edge, edge * .88, closed)));
      eyeColor = mix(eyeColor, vec4(mix(calm, wild, uHaunt), 1.), shape);
    }
    eyeColor = mix(eyeColor, vec4(.010, .018, .085, 1.), browShape);
  }`;

/** O corpo já é de um material que sabe ficar transparente: trocar isso no meio da batalha daria um engasgo. */
export const createGhostMaterial = (painting: Texture, uniforms: GhostUniforms) =>
  livingEyes(
    characterToon({ map: painting, transparent: true }),
    'ghost-pepper',
    uniforms,
    'uniform float uHaunt;',
    FACE_GLSL,
  );

export const createGhostInk = () => {
  const ink = createSkinnedInk();
  ink.transparent = true;
  return ink;
};

/** Marca só a profundidade, para não se ver o avesso dela através do corpo. */
export const HOLLOW = new MeshBasicMaterial({ colorWrite: false });
