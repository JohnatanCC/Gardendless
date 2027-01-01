import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES, LID } from './measurements';

const pick = pickFrom(EYES);

/**
 * O branco do olho e a faixa preta são os da pintura. Aqui entram a íris, que segue o olhar, e a
 * pálpebra, que desce por cima do branco.
 */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  float white = smoothstep(.3, .6, min(diffuseColor.r, diffuseColor.b));
  for (int i = 0; i < 2; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .0145 || (i == 0) != (vModel.x < -.027)) continue;
    float shut = clamp(max(uShut, max(uHappy, uPain)) + uDroopy * .35 + uAngry * .12, 0., 1.);
    float level = mix(${LID.open.toFixed(4)}, ${LID.shut.toFixed(4)}, shut), aa = fwidth(vModel.y) + .0004;
    float open = 1. - smoothstep(-aa, aa, vModel.y - level);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.434, .720, .051), white * (1. - open));

    vec2 D = vModel.xy - ${pick(({ iris }) => `vec2(${glsl(iris)})`)} - uLook * vec2(.0006, -.00035);
    float r = length(D) / (.0367 * (1. - .22 * uSurprised)), ar = fwidth(r) + .01;
    vec3 iris = mix(vec3(.80, .115, .010), vec3(.36, .020, .004), smoothstep(.55, .95, r));
    iris = mix(vec3(.010, .004, .004), iris, smoothstep(.42 - ar, .42 + ar, r));
    float glow = length(D - vec2(-.0118, .0014)) / .0072;
    iris = mix(vec3(.98), iris, smoothstep(.8, 1.1, glow));
    vec3 color = mix(iris, vec3(.95, .96, .92), smoothstep(1. - ar, 1. + ar, r));
    eyeColor = vec4(color, white * open);
  }`;

export const createCactusMaterial = (painting: Texture, uniforms: EyeUniforms) =>
  livingEyes(characterToon({ map: painting }), 'cactus', uniforms, '', EYES_GLSL);
