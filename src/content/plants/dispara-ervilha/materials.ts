import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES } from './measurements';

export interface PeaUniforms extends EyeUniforms {
  /** Lado do rosto que a câmera vê: -1 com ela virada para a direita, 1 para a esquerda. */
  uSide: Uniform<number>;
}

const pick = pickFrom(EYES);

/**
 * Os olhos vivos, por cima dos que já estão na pintura. São três lugares: um de cada lado e o do meio,
 * que serve para os dois. Só aparecem dois de cada vez, o do lado que a câmera vê e o do meio.
 */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  float ink = 1. - smoothstep(.03, .2, diffuseColor.g);
  for (int i = 0; i < 3; i++) {
    vec3 P = vModel - ${pick(({ center }) => `vec3(${glsl(center)})`)};
    if (dot(P, P) > .03) continue;
    vec3 right = ${pick(({ right }) => `vec3(${glsl(right)})`)}, up = ${pick(({ up }) => `vec3(${glsl(up)})`)};
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    float tilt = ${pick(({ tilt }) => tilt.toFixed(5))}, front = dot(P, cross(right, up));
    if (front > .03 || front < -.06) continue;
    vec2 D = vec2(dot(P, right), dot(P, up)), along = vec2(sin(tilt), cos(tilt));
    float edge = length(vec2(dot(D, along) / radii.x, dot(D, vec2(along.y, -along.x)) / radii.y));
    if (edge > 1.3) continue;
    float aa = fwidth(edge) * .8 + .006, ellipse = 1. - smoothstep(1. - aa, 1. + aa, edge);
    vec3 skin = pow(vec3(.59, .80, .31), vec3(2.2));
    // o olho do lado de lá some; o do lado esquerdo não está na pintura, então vale a elipse
    if (i == 0 && uSide > 0.) { diffuseColor.rgb = mix(diffuseColor.rgb, skin, ink); continue; }
    if (i == 2 && uSide < 0.) continue;
    float shape = i == 2 ? ellipse : ink;
    float side = i == 1 ? -uSide : uSide, U = D.x / radii.y, V = D.y / radii.x;
    float w = -U * side, shut = clamp(uShut + uHappy, 0., 1.), closed = max(uHappy, uPain);

    float open = eyeOpening(U, V, w, edge, aa);
    diffuseColor.rgb = mix(diffuseColor.rgb, skin * .84, shape * (1. - open));

    // escuro com um fundo marrom, e o brilho que acompanha o olhar
    vec3 iris = mix(vec3(.23, .125, .08), vec3(.065, .045, .04), smoothstep(.15, .85, length(vec2(U, V + .22))));
    vec2 b = D - vec2(i == 1 ? uSide * .052 : -uSide * .025, i == 1 ? .012 : .042) - uLook * vec2(.0007, -.0007);
    b /= (i == 1 ? vec2(.0215, .0325) : vec2(.031, .037)) * (1. + .22 * uSurprised - .10 * uAngry);
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    vec3 white = mix(vec3(.74, .73, .72), vec3(1., .995, .97), 1. - smoothstep(.86, .98, length(b - vec2(.06, .16))));
    iris = mix(iris, white, light);
    float place = mix(shape, 1. - smoothstep(1.02, 1.05, mix(edge, .5, closed)), closed);
    if (closed > .5 && front > .012) place = 0.;
    eyeColor = vec4(pow(iris, vec3(2.2)), open * place);
  }`;

export const createPeaMaterial = (painting: Texture, uniforms: PeaUniforms) =>
  livingEyes(characterToon({ map: painting }), 'pea', uniforms, `uniform float uSide;`, EYES_GLSL);
