import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES, MOUTH } from './measurements';

export interface FrostPeaUniforms extends EyeUniforms {
  /** Quanto o tiro carregado já se juntou na boca, de 0 a 1. */
  uCharge: Uniform<number>;
}

const pick = pickFrom(EYES);

/** O preto dos olhos é o da pintura. Aqui entram as pálpebras, o brilho que segue o olhar e a luz fria da boca. */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  vec3 painted = diffuseColor.rgb;
  float cold = (1. - smoothstep(.06, .30, distance(vModel, vec3(${glsl(MOUTH.center)})))) * uCharge;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .96, 1.), cold * .85);
  for (int i = 0; i < 2; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .02) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    if (abs(dot(P, cross(right, up))) > .07) continue;
    vec2 D = vec2(dot(P, right), dot(P, up)), radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    vec2 tilt = ${pick(({ tilt }) => `vec2(${glsl([Math.cos(tilt), Math.sin(tilt)])})`)};
    float U = (D.x * tilt.x - D.y * tilt.y) / radii.x, V = (D.x * tilt.y + D.y * tilt.x) / radii.y;
    float edge = length(vec2(U, V)), aa = fwidth(edge) * .8 + .006;
    if (edge > 1.25) continue;
    float w = i == 0 ? U : -U, shut = clamp(uShut + uHappy, 0., 1.), closed = max(uHappy, uPain);
    float shape = 1. - smoothstep(1.03, 1.09, edge), open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .37, .76), shape * (1. - open));

    vec2 b = D - ${pick(({ shine }) => `vec2(${glsl(shine)})`)} - uLook * vec2(.0006, -.0006);
    b /= vec2(.024, .029) * (1. + .22 * uSurprised - .12 * uAngry);
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    vec3 color = mix(mix(painted, vec3(.003, .006, .012), closed), vec3(.98), light);
    eyeColor = vec4(color, open * (1. - smoothstep(.96, 1.01, mix(edge, edge * .9, closed))));
  }`;

export const createFrostPeaMaterial = (painting: Texture, uniforms: FrostPeaUniforms) =>
  livingEyes(
    characterToon({ map: painting }),
    'frost-pea',
    uniforms,
    'uniform float uCharge;',
    EYES_GLSL,
  );
