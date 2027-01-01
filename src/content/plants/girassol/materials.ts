import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES } from './measurements';

export interface SunflowerUniforms extends EyeUniforms {
  /** Brilho das pétalas enquanto junta o sol, de 0 a 1. */
  uGlow: Uniform<number>;
}

const pick = pickFrom(EYES);

/** Os olhos continuam sendo os da pintura. Aqui entram só as pálpebras e o brilho que segue o olhar. */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  vec3 painted = diffuseColor.rgb;
  float petal = smoothstep(.35, .7, painted.g) * smoothstep(.5, .8, painted.r);
  diffuseColor.rgb = mix(painted, vec3(1., .93, .38), uGlow * petal * .6);
  for (int i = 0; i < 2; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .012) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    float tilt = ${pick(({ tilt }) => tilt.toFixed(5))}, front = dot(P, cross(right, up));
    if (abs(front) > .04) continue;
    vec2 D = vec2(dot(P, right), dot(P, up)), along = vec2(sin(tilt), cos(tilt));
    float U = dot(D, vec2(along.y, -along.x)) / radii.y, V = dot(D, along) / radii.x;
    float edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006;
    if (edge > 1.25) continue;
    float w = i == 0 ? U : -U, shut = clamp(uShut + uHappy, 0., 1.), closed = max(uHappy, uPain);
    float shape = 1. - smoothstep(1.02, 1.06, edge), open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .235, .008), shape * (1. - open));

    vec3 ink = mix(painted, vec3(.02, .006, .003), closed);
    vec2 b = D - vec2(i == 0 ? -.004 : -.017, .028) - uLook * vec2(.00045, -.00045);
    b /= vec2(.0185, .0245) * (1. + .22 * uSurprised - .10 * uAngry);
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    vec3 color = mix(ink, vec3(.97, .96, .93), light);
    eyeColor = vec4(color, open * (1. - smoothstep(.96, 1.02, mix(edge, edge * .85, closed))));
  }`;

export const createSunflowerMaterial = (painting: Texture, uniforms: SunflowerUniforms) =>
  livingEyes(
    characterToon({ map: painting }),
    'sunflower',
    uniforms,
    'uniform float uGlow;',
    EYES_GLSL,
  );
