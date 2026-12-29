import { ShaderChunk, type Material } from 'three';
import type { Uniform } from '../frame';
import type { PlantedMask } from '../world/PlantedMask';
import { patchMaterial } from './patchMaterial';

export const NOISE_GLSL = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

/** Escurecimento das nuvens que passam. O chão e a água usam o mesmo desenho, então combinam. */
export const CLOUD_SHADOW_GLSL = `
vec3 cloudShadow(vec2 ground, float time){
  vec2 q = ground * .16 + vec2(time * .035, time * .012);
  float n = noise(q) * .65 + noise(q * 2.3) * .35;
  return mix(vec3(1.), vec3(.80, .90, .92), smoothstep(.56, .585, n));
}`;

export const withCloudShadow = <T extends Material>(material: T, time: Uniform<number>): T =>
  patchMaterial(material, 'cloud-shadow', (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader =
      'varying vec3 vGround;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec4 groundPoint = vec4(transformed, 1.);
         #ifdef USE_INSTANCING
           groundPoint = instanceMatrix * groundPoint;
         #endif
         vGround = (modelMatrix * groundPoint).xyz;`,
      );
    shader.fragmentShader =
      `uniform float uTime; varying vec3 vGround;\n${NOISE_GLSL}${CLOUD_SHADOW_GLSL}\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         diffuseColor.rgb *= cloudShadow(vGround.xz, uTime);`,
      );
  });

/** O trecho de sombra do Three.js, com uma leitura do mapa em vez de dezessete. */
const SIMPLE_SHADOW_GLSL = ShaderChunk.shadowmap_pars_fragment.replace(
  'defined( SHADOWMAP_TYPE_PCF )',
  'defined( NEVER )',
);

/** Sombra sem borda macia. Na grama a borda some entre as folhinhas, e o custo cai bastante. */
export const withSimpleShadow = <T extends Material>(material: T): T =>
  patchMaterial(material, 'simple-shadow', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <shadowmap_pars_fragment>',
      SIMPLE_SHADOW_GLSL,
    );
  });

const windGlsl = (strength: number) => `
  vec4 root = instanceMatrix * vec4(0., 0., 0., 1.);
  float gust = .55 + .45 * sin(uTime * .7 + root.x * .45 - root.z * .3);
  float bend = position.y * position.y * ${strength.toFixed(3)};
  transformed.x += bend * (gust + .35 * sin(uTime * 2.6 + root.x * 2.1 + root.z * 1.7));
  transformed.z += bend * .4 * sin(uTime * 1.9 + root.z * 2.3);`;

/** Balanço do vento para peças instanciadas com a base em y = 0. */
export const withWind = <T extends Material>(
  material: T,
  time: Uniform<number>,
  strength: number,
): T =>
  patchMaterial(material, `wind${strength}`, (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `${windGlsl(strength)}\n#include <project_vertex>`,
      );
  });

/**
 * A grama encolhe em volta de cada planta. Cada tufo consulta só o próprio quadrado e os três
 * mais próximos, então o custo é o mesmo com 2 ou com 45 plantas.
 */
export const withPlantClearing = <T extends Material>(material: T, mask: PlantedMask): T =>
  patchMaterial(material, 'plant-clearing', (shader) => {
    shader.uniforms.uPlanted = { value: mask.texture };
    shader.uniforms.uGrid = { value: mask.gridVector };
    shader.vertexShader =
      `uniform sampler2D uPlanted; uniform vec3 uGrid;
       float plantClearing(vec2 p){
         vec2 g = p / uGrid.z + .5 * uGrid.xy, own = floor(g), side = sign(g - own - .5);
         float grow = 1.;
         for (int i = 0; i < 4; i++) {
           vec2 cell = own + side * vec2(float(i & 1), float(i >> 1));
           if (any(lessThan(cell, vec2(0.))) || any(greaterThanEqual(cell, uGrid.xy))) continue;
           float radius = texelFetch(uPlanted, ivec2(cell), 0).r;
           if (radius <= 0.) continue;
           vec2 d = (g - cell - .5) * uGrid.z / radius;
           grow *= smoothstep(.66, .80, length(d) + .04 * sin(atan(d.y, d.x) * 7.));
         }
         return grow;
       }\n` +
      shader.vertexShader
        // a grama recebe luz como se fosse o chão, senão vira um chuvisco de luz e sombra
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
        .replace(
          '#include <project_vertex>',
          `transformed *= plantClearing((instanceMatrix * vec4(0., 0., 0., 1.)).xz);
           #include <project_vertex>`,
        );
  });
