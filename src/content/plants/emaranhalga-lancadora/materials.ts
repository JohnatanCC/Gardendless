import { MeshBasicMaterial, type Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { patchMaterial } from '@/engine/render/patchMaterial';
import { characterToon } from '@/engine/render/toon';

/** Pintura do corpo: desbotada quando `vivid` é 0, viva quando é 1. */
export const createBodyMaterial = (painting: Texture, vivid: Uniform<number>) =>
  patchMaterial(characterToon({ map: painting }), 'emaranhalga-body', (shader) => {
    shader.uniforms.uVivid = vivid;
    shader.fragmentShader =
      'uniform float uVivid;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         {
           vec3 paint = diffuseColor.rgb; float gray = dot(paint, vec3(.24, .66, .10));
           vec3 faded = mix(vec3(gray) * vec3(1.16, 1.06, .80) + .010, paint, .73);
           vec3 fresh = max(mix(vec3(gray), paint, 1.16) * vec3(1.02, 1.14, 1.06), 0.);
           diffuseColor.rgb = mix(faded, fresh, uVivid);
         }`,
      );
  });

/**
 * Rosto desenhado na hora. A imagem guarda a distância até o contorno do olho (vermelho) e
 * da pupila (verde), então os olhos podem piscar, olhar e mudar de expressão sem perder nitidez.
 */
export const createFaceMaterial = (outlines: Texture, eyes: EyeUniforms) =>
  patchMaterial(new MeshBasicMaterial({ map: outlines }), 'emaranhalga-face', (shader) => {
    Object.assign(shader.uniforms, eyes);
    shader.fragmentShader =
      `uniform float uShut, uHappy, uPain, uAngry, uSurprised, uDroopy; uniform vec2 uLook;
       vec3 eyeRed(float y){
         vec3 a = vec3(.73, .027, .027), b = vec3(.97, .032, .035), c = vec3(.99, .28, .27);
         return y < .55 ? mix(a, b, y / .55) : mix(b, c, (y - .55) / .45);
       }\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec2 px = vMapUv * 1100.;
        bool left = px.x < 528.;
        float side = left ? 1. : -1.;
        vec2 center = left ? vec2(300., 585.) : vec2(795., 560.);
        vec2 e = px - uLook * .32; e = center + (e - center) / (1. + .055 * uSurprised);
        float eye = (texture2D(map, e / 1100.).r - .5) * 80.;
        float pupil = (texture2D(map, (px - uLook) / 1100.).g - .5) * 80.;
        float x = (e.x - center.x) / (left ? 180. : 215.);
        float w = clamp(x * side, -1.2, 1.2), arch = 1. - x * x;

        // pálpebras: a linha em que se encontram curva para baixo ao piscar e para cima no sorriso
        float shut = clamp(uShut + uHappy, 0., 1.);
        float seam = center.y + mix(30. + 34. * arch, 72. - 150. * arch, uHappy);
        float gap = mix(7.5, 25. * smoothstep(-.25, .45, arch), uHappy);
        float upper = mix(center.y - 330., seam - gap, shut)
          + uAngry * (1. - shut) * (122. + 125. * w)
          + uDroopy * (1. - uAngry) * (1. - shut) * (118. - 72. * w);
        float lower = mix(center.y + 300., seam + gap, shut) - uAngry * (1. - shut) * 42.;
        float d = min(eye + 26. * uHappy, min(e.y - upper, lower - e.y));

        // dor: olhinhos apertados  > <
        float g = (1. - w) * .5, stroke = abs(abs(e.y - center.y - 24.) - g * 118.);
        d = mix(d, min(25. - stroke, min((w + .86) * 180., (1.02 - w) * 180.)), uPain);

        float aa = max(fwidth(e.y), fwidth(e.x)) * .75 + .35;
        float red = smoothstep(-aa, aa, d);
        red *= 1. - smoothstep(-aa, aa, pupil + 2. - uSurprised * 5. - uAngry * 4. - 60. * max(shut, uPain));
        vec3 color = eyeRed(clamp((e.y - 330.) / 470., 0., 1.));
        color = mix(color, vec3(.98, .10, .10), max(shut, uPain) * .8);
        color = mix(vec3(.047, .047, .039), color, red);
        diffuseColor.rgb = pow(color, vec3(2.2));`,
      );
  });
