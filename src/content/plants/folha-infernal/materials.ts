import type { Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { glsl, livingEyes, pickFrom } from '@/engine/render/livingEyes';
import { characterToon } from '@/engine/render/toon';
import { EYES } from './measurements';

export interface EmberUniforms extends EyeUniforms {
  /** O quanto o miolo ferve: 0 em repouso, 1 logo antes do tornado. */
  uHeat: Uniform<number>;
}

const pick = pickFrom(EYES);

/**
 * O contorno dos olhos é o da pintura. Aqui entram o amarelo, que não recebe sombra, o brilho, que segue o olhar, e a
 * pálpebra escura, que deixa só um risco aceso. No ataque, o miolo passa de carvão a fogo.
 */
const FACE_GLSL = `
  vec4 eyeColor = vec4(0.);
  for (int i = 0; i < 2; i++) {
    vec2 D = vModel.xy - ${pick(({ center }) => `vec2(${glsl(center)})`)};
    vec2 radii = ${pick(({ radii }) => `vec2(${glsl(radii)})`)};
    float U = D.x / radii.x, V = D.y / radii.y;
    if (vModel.z < .15 || max(abs(U), abs(V)) > 1.15) continue;
    float eye = smoothstep(.20, .36, diffuseColor.g) * smoothstep(.6, .85, diffuseColor.r);
    vec2 S = vModel.xy - ${pick(({ shine }) => `vec2(${glsl(shine)})`)} - uLook * vec2(.0007, -.0005);
    float r = length(S / vec2(.033, .034)), ar = fwidth(r) + .03;
    vec3 color = mix(vec3(1., .57, .03), vec3(1., .80, .10), smoothstep(.72, .95, length(vec2(U, V))));
    float shut = clamp(max(uShut, max(uHappy, uPain)) + uDroopy * .35, 0., 1.), aa = fwidth(V) + .02;
    color = mix(color, vec3(1., .98, .9), (1. - smoothstep(1. - ar, 1. + ar, r)) * (1. - shut));
    color += vec3(.25, .18, .05) * uHeat;
    float seam = mix(-.42 + .30 * U * U, .30 - .75 * U * U, uHappy);
    float line = (1. - smoothstep(.13 - aa, .13 + aa, abs(V - seam))) * (1. - smoothstep(.70, .78, abs(U)));
    float lid = smoothstep(-aa, aa, V - mix(1.5, seam, shut));
    float open = max(1. - max(lid, step(.99, shut)), line * step(.5, shut));
    // a beirada amarela da pintura some junto quando o olho fecha
    float rim = smoothstep(.34, .44, diffuseColor.g / max(diffuseColor.r, .01)) * smoothstep(.01, .04, diffuseColor.r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .008, .006), max(eye, rim * smoothstep(.2, .6, shut)));
    eyeColor = vec4(color, eye * open);
  }
  float core = (1. - smoothstep(.86, .98, length(vModel.xz / vec2(.40, .33)))) * step(vModel.y, .46) * step(.03, vModel.y);
  vec3 hot = mix(vec3(1., .16, .01), vec3(1., .72, .16), smoothstep(.02, .55, diffuseColor.r));
  eyeColor = mix(eyeColor, vec4(hot, 1.), core * uHeat * (.35 + .65 * smoothstep(.0, .3, diffuseColor.r)));`;

export const createEmberMaterial = (painting: Texture, uniforms: EmberUniforms) =>
  livingEyes(
    characterToon({ map: painting }),
    'hell-leaf',
    uniforms,
    'uniform float uHeat;',
    FACE_GLSL,
  );
