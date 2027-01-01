import type { Material } from 'three';
import type { EyeUniforms } from '../actors/EyeController';
import { patchMaterial } from './patchMaterial';

/** Números escritos do jeito que o shader entende. */
export const glsl = (values: readonly number[]) => values.map((value) => value.toFixed(5)).join();

/** Escolhe, dentro do shader, a medida do olho `i`. */
export const pickFrom =
  <Eye>(eyes: readonly Eye[]) =>
  (value: (eye: Eye) => string) =>
    eyes
      .slice(0, -1)
      .reduceRight(
        (rest, eye, i) => `(i == ${i} ? ${value(eye)} : ${rest})`,
        value(eyes[eyes.length - 1]),
      );

/**
 * Quanto o olho está aberto em um ponto dele: pisca, sorri, fica brava, aperta de dor ou pesa de
 * tristeza. `U` e `V` vão de -1 a 1 dentro do olho, `w` cresce para o lado do nariz e `edge` é 1 na borda.
 */
export const EYE_OPENING = `
  float eyeOpening(float U, float V, float w, float edge, float aa) {
    float arch = 1. - U * U, shut = clamp(uShut + uHappy, 0., 1.);
    float seam = mix(-.12 - .20 * arch, -.34 + .62 * arch, uHappy);
    float gap = mix(.062, .135 * smoothstep(-.1, .5, arch), uHappy);
    float upper = mix(1.4, seam + gap, shut) - (1. - shut) * (uAngry * (.76 + .42 * w) + uDroopy * (.82 - .3 * w));
    float lower = mix(-1.4, seam - gap, shut) + uAngry * (1. - shut) * .34;
    float d = min(upper - V, V - lower);
    d = mix(d, min(d, (1. - edge) + .30 * uHappy), shut);
    float g = (1. - w) * .5, stroke = abs(abs(V + .04) - g * .62);
    d = mix(d, min(.125 - stroke, min(w + .92, .98 - w)), uPain);
    return smoothstep(-aa, aa, d);
  }`;

/**
 * Olhos vivos desenhados por cima da pintura do modelo. `eyes` lê `vModel` (o ponto no modelo parado),
 * muda `diffuseColor` para a pálpebra e escreve em `eyeColor` o que não recebe sombra.
 */
export const livingEyes = <T extends Material>(
  material: T,
  key: string,
  uniforms: EyeUniforms,
  declarations: string,
  eyes: string,
): T =>
  patchMaterial(material, key, (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      'varying vec3 vModel;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vModel = position;',
      );
    shader.fragmentShader =
      `uniform float uShut, uHappy, uPain, uAngry, uSurprised, uDroopy; uniform vec2 uLook;
       varying vec3 vModel;
       ${declarations}
       ${EYE_OPENING}\n` +
      shader.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>\n${eyes}`)
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight = mix(outgoingLight, eyeColor.rgb, eyeColor.a);
           #include <opaque_fragment>`,
        );
  });
