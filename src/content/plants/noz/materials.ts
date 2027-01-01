import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES } from './measurements';

export interface NutUniforms extends EyeUniforms {
  /** Quanto a casca já apanhou, de 0 a 1. */
  uWear: Uniform<number>;
  /** Vermelho: primeiras rachaduras. Verde: as do fim. Azul: onde a casca lasca. */
  uCracks: Uniform<Texture>;
}

const pick = pickFrom(EYES);

/** A casca racha aos poucos. O branco dos olhos vem da pintura; pupilas e pálpebras são daqui. */
const SHELL_AND_EYES = `
  vec4 eyeColor = vec4(0.);
  vec3 cracks = texture2D(uCracks, vMapUv).rgb;
  float early = smoothstep(.28, .36, uWear), late = smoothstep(.60, .68, uWear);
  vec3 split = vec3(.17, .045, .004);
  float chip = smoothstep(.45, .6, cracks.b) * late, rim = smoothstep(.08, .2, cracks.b) * late;
  diffuseColor.rgb = mix(diffuseColor.rgb, split, rim);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .66, .30), chip);
  diffuseColor.rgb = mix(diffuseColor.rgb, split, smoothstep(.3, .6, max(cracks.r * early, cracks.g * late)));
  for (int i = 0; i < 2; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .026) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    if (abs(dot(P, cross(right, up))) > .06) continue;
    vec2 D = vec2(dot(P, right), dot(P, up));
    float U = D.x / radii.x, V = D.y / radii.y, edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006;
    if (edge > 1.2) continue;
    float w = i == 0 ? U : -U, shut = clamp(uShut + uHappy, 0., 1.);
    float shape = 1. - smoothstep(.99, 1.02, edge), open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .275, .02), shape * (1. - open));

    // parada, ela é vesguinha; quando segue algo, os dois olhos vão juntos
    vec2 rest = ${pick(({ pupil }) => `vec2(${glsl(pupil)})`)};
    vec2 at = rest * (1. - .7 * min(length(uLook) / 28., 1.)) + uLook * vec2(.0013, -.0013);
    at *= min(1., radii.y * .74 / max(length(at), .0001));
    float size = .0195 * (1. - .25 * uSurprised + .15 * uDroopy);
    float d = length(D - at) / size, ad = fwidth(d) * .8 + .01;
    float glint = length(D - at - size * vec2(.38, .48)) / (size * .42), ag = fwidth(glint) * .8 + .01;
    float pupil = (1. - smoothstep(1. - ad, 1. + ad, d)) * smoothstep(1. - ag, 1. + ag, glint);
    vec3 color = mix(vec3(.98, .97, .92), vec3(.012, .005, .004), pupil);
    // fechado, o que sobra do olho é só o traço
    color = mix(color, vec3(.10, .026, .003), smoothstep(.6, .92, max(shut, uPain)));
    eyeColor = vec4(color, open * (1. - smoothstep(.985, 1.01, edge)));
  }`;

export const createNutMaterial = (painting: Texture, uniforms: NutUniforms) =>
  livingEyes(
    characterToon({ map: painting }),
    'nut',
    uniforms,
    'uniform float uWear; uniform sampler2D uCracks;',
    SHELL_AND_EYES,
  );
