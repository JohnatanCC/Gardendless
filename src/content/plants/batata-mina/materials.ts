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
    if (dot(P, P) > .019) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    if (abs(dot(P, cross(right, up))) > .06) continue;
    vec2 D = vec2(dot(P, right), dot(P, up));
    vec2 tilt = ${pick(({ tilt }) => `vec2(${glsl([Math.cos(tilt), Math.sin(tilt)])})`)};
    float U = (D.x * tilt.x - D.y * tilt.y) / radii.y, V = (D.x * tilt.y + D.y * tilt.x) / radii.x;
    float edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006;
    if (edge > 1.2) continue;
    float w = i == 0 ? U : -U, shut = clamp(uShut + uHappy, 0., 1.), closed = max(uHappy, uPain);
    float shape = 1. - smoothstep(1.05, 1.09, edge), open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .55, .20), shape * (1. - open));

    vec3 ink = mix(painted, vec3(.014, .003, .002), closed);
    vec2 b = D - ${pick(({ shine }) => `vec2(${glsl(shine)})`)} - uLook * vec2(.0006, -.0006);
    b /= vec2(.027, .034) * (1. + .22 * uSurprised - .12 * uAngry);
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    vec3 color = mix(ink, vec3(.98), light);
    eyeColor = vec4(color, open * (1. - smoothstep(.97, 1.02, mix(edge, edge * .88, closed))));
  }`;

export const createPotatoMaterial = (painting: Texture, uniforms: EyeUniforms) =>
  livingEyes(characterToon({ map: painting }), 'potato', uniforms, '', EYES_GLSL);
