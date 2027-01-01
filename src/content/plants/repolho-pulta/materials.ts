import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES } from './measurements';

const pick = pickFrom(EYES);

/** Os olhos continuam sendo os da pintura. Aqui entram só as pálpebras e o brilho que segue o olhar. */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  vec3 painted = diffuseColor.rgb;
  for (int i = 0; i < 2; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .012) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    if (abs(dot(P, cross(right, up))) > .045) continue;
    vec2 D = vec2(dot(P, right), dot(P, up));
    float U = D.x / radii.y, V = D.y / radii.x;
    float edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006;
    if (edge > 1.2) continue;
    float w = i == 0 ? U : -U, shut = clamp(uShut + uHappy, 0., 1.), closed = max(uHappy, uPain);
    float shape = 1. - smoothstep(1.03, 1.07, edge), open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .47, .075), shape * (1. - open));

    vec3 ink = mix(painted, vec3(.003, .022, .009), closed);
    vec2 b = D - ${pick(({ shine }) => `vec2(${glsl(shine)})`)} - uLook * vec2(.0005, -.0005);
    b /= vec2(.0175, .0195) * (1. + .25 * uSurprised - .10 * uAngry);
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    vec3 color = mix(ink, vec3(.98), light);
    eyeColor = vec4(color, open * (1. - smoothstep(.97, 1.02, mix(edge, edge * .85, closed))));
  }`;

export const createCabbageMaterial = (painting: Texture, uniforms: EyeUniforms) =>
  livingEyes(characterToon({ map: painting }), 'cabbage', uniforms, '', EYES_GLSL);
