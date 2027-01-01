import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES } from './measurements';

const pick = pickFrom(EYES);

/**
 * Os olhos continuam sendo os da pintura, cortados pelas sobrancelhas e pelo focinho. Aqui entram só as
 * pálpebras e o brilho que segue o olhar. O que é olho se reconhece por não ter nada de verde.
 */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  vec3 painted = diffuseColor.rgb;
  float ink = 1. - smoothstep(.006, .022, painted.g - painted.r);
  for (int i = 0; i < 2; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .017) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    if (abs(dot(P, cross(right, up))) > .06) continue;
    vec2 D = vec2(dot(P, right), dot(P, up)), radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    float U = D.x / radii.x, V = D.y / radii.y, edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006;
    if (edge > 1.45) continue;
    float w = i == 0 ? U : -U, shut = clamp(uShut + uHappy, 0., 1.), closed = max(uHappy, uPain);
    float open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.052, .52, .046), ink * (1. - open));

    vec2 b = D - ${pick(({ shine }) => `vec2(${glsl(shine)})`)} - uLook * vec2(.0006, -.0006);
    b /= vec2(.025, .031) * (1. + .22 * uSurprised - .12 * uAngry);
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    eyeColor = vec4(mix(mix(painted, vec3(.010, .006, .004), closed), vec3(.98), light), open * ink);
  }`;

export const createDoublePeaMaterial = (painting: Texture, uniforms: EyeUniforms) =>
  livingEyes(characterToon({ map: painting }), 'double-pea', uniforms, '', EYES_GLSL);
