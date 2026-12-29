import { Vector3, type MeshToonMaterial, type Texture } from 'three';
import type { EyeUniforms } from '@/engine/actors/EyeController';
import type { Uniform } from '@/engine/frame';
import { patchMaterial } from '@/engine/render/patchMaterial';
import { plantToon } from '@/engine/render/toon';
import { EYES, MOUTH } from './measurements';

export interface SunUniforms extends EyeUniforms {
  /** Brilho do corpo inteiro. */
  uGlow: Uniform<number>;
  /** Luz que nasce no fundo da boca enquanto ela carrega. */
  uCharge: Uniform<number>;
  /** Direção do sol vista de dentro do tubo, para a sombra da boca acompanhar o giro. */
  uSun: Uniform<Vector3>;
}

export const createSunUniforms = (eyes: EyeUniforms): SunUniforms => ({
  ...eyes,
  uGlow: { value: 0 },
  uCharge: { value: 0 },
  uSun: { value: new Vector3(0, 0, -1) },
});

const glsl = (values: readonly number[]) => values.map((value) => value.toFixed(5)).join();
const [firstEye, secondEye] = EYES.list.map(({ center, radii, tilt, shine }) => {
  const flip = Math.sin(tilt) < 0 ? -1 : 1;
  return {
    shape: glsl([...center, ...radii]),
    up: glsl([Math.cos(tilt) * flip, Math.sin(tilt) * flip]),
    shine: glsl([shine.center[0] - center[0], shine.center[1] - center[1], ...shine.radii]),
  };
});
const { basis } = MOUTH;
const basisColumns = [0, 1, 2].map((c) => glsl([basis[0][c], basis[1][c], basis[2][c]])).join();

const DECLARATIONS = `
  uniform float uGlow, uCharge, uShut, uHappy, uPain, uAngry, uSurprised;
  uniform vec3 uSun; uniform vec2 uLook;
  varying float vDepth; varying vec3 vModel;

  // cor do lado de dentro do tubo: escurece em faixas e recebe a sombra da beirada
  vec3 mouthColor(vec3 base, float depth){
    vec3 q = transpose(mat3(${basisColumns})) * (vModel - vec3(${glsl(MOUTH.center)}));
    float aa = fwidth(depth) * .8 + .004;
    vec3 c = mix(base, base * vec3(.74, .50, .42), smoothstep(.10 - aa, .10 + aa, depth));
    c = mix(c, base * vec3(.47, .25, .22), smoothstep(.36 - aa, .36 + aa, depth));
    c = mix(c, vec3(.050, .012, .010), smoothstep(.66 - aa, .66 + aa, depth));
    float shade = 1.;
    if (uSun.z < -.06) {
      vec2 e = q.xy + uSun.xy * (q.z / -uSun.z);
      float r = length(e), ab = fwidth(r) * .8 + .0012;
      shade = smoothstep(.0985 - ab, .0985 + ab, r);
    }
    c = mix(c, c * vec3(.60, .42, .40), shade * smoothstep(.012, .03, depth));
    vec3 light = mix(vec3(1., .42, .03), vec3(1., .93, .42), smoothstep(.0, .7, depth));
    return mix(c, light, clamp(uCharge * (.35 + .9 * depth), 0., 1.));
  }`;

/** Os dois olhos, desenhados na hora por cima da pintura. */
const EYES_GLSL = `
  vec4 eyeColor = vec4(0.);
  vec2 E = (vEye - .5) * 60.;
  for (int i = 0; i < 2; i++) {
    bool first = i == 0;
    vec4 shape = first ? vec4(${firstEye.shape}) : vec4(${secondEye.shape});
    vec2 up = first ? vec2(${firstEye.up}) : vec2(${secondEye.up});
    vec4 shine = first ? vec4(${firstEye.shine}) : vec4(${secondEye.shine});
    vec2 D = E - shape.xy;
    float V = dot(D, up) / shape.z, U = dot(D, vec2(up.y, -up.x)) / shape.w, edge = length(vec2(U, V));
    if (edge > 1.16) continue;
    float w = U * (first ? 1. : -1.), arch = 1. - U * U;
    float shut = clamp(uShut + uHappy, 0., 1.), aa = fwidth(edge) * .8 + .006;

    float seam = mix(-.12 - .20 * arch, -.34 + .62 * arch, uHappy);
    float gap = mix(.062, .135 * smoothstep(-.1, .5, arch), uHappy);
    float upper = mix(1.3, seam + gap, shut) - uAngry * (1. - shut) * (.66 + .42 * w);
    float lower = mix(-1.3, seam - gap, shut) + uAngry * (1. - shut) * .34;
    float d = min((1. - edge) + .30 * uHappy, min(upper - V, V - lower));
    float g = (1. - w) * .5, stroke = abs(abs(V + .04) - g * .62);
    d = mix(d, min(.125 - stroke, min(w + .92, .98 - w)), uPain);
    float open = smoothstep(-aa, aa, d);

    // pálpebra e contorno
    vec3 skin = vec3(.965, .47, .085);
    float inside = 1. - smoothstep(1. - aa, 1. + aa, edge);
    float rim = (1. - smoothstep(1.075 - aa, 1.075 + aa, edge)) * (1. - .75 * max(shut, uPain));
    diffuseColor.rgb = mix(diffuseColor.rgb, pow(skin, vec3(2.2)), 1. - smoothstep(1.09, 1.15, edge));
    diffuseColor.rgb = mix(diffuseColor.rgb, pow(vec3(.70, .25, .06), vec3(2.2)), rim);
    diffuseColor.rgb = mix(diffuseColor.rgb, pow(skin * vec3(.955, .90, .8), vec3(2.2)), inside * (1. - open));

    // íris e brilho
    vec3 iris = mix(vec3(.36, .145, .09), vec3(.145, .037, .033), smoothstep(-.9, .75, V));
    vec2 b = (D - shine.xy - uLook * vec2(.074, -.074)) / (shine.zw * (1. + .22 * uSurprised - .10 * uAngry));
    float bb = length(b), ab = fwidth(bb) * .8 + .01;
    float light = (1. - smoothstep(1. - ab, 1. + ab, bb)) * (1. - smoothstep(.25, .6, max(shut, uPain)));
    iris = mix(iris, vec3(1., .995, .98), light);
    float alpha = open * (1. - smoothstep(1.02, 1.05, mix(edge, .5, max(uHappy, uPain))));
    eyeColor = vec4(pow(iris, vec3(2.2)), alpha);
  }`;

function createSunMaterial(
  painting: Texture,
  uniforms: SunUniforms,
  isFace: boolean,
): MeshToonMaterial {
  return patchMaterial(
    plantToon({ map: painting }),
    `sun-${isFace ? 'face' : 'body'}`,
    (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        `attribute vec4 color; varying float vDepth; varying vec3 vModel;
       ${isFace ? 'attribute vec2 uv1; varying vec2 vEye;' : ''}\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
         vDepth = 1. - color.r; vModel = position; ${isFace ? 'vEye = uv1;' : ''}`,
        );
      shader.fragmentShader =
        `${DECLARATIONS}\n${isFace ? 'varying vec2 vEye;' : ''}\n` +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
           ${isFace ? EYES_GLSL : 'if (vDepth > .004) diffuseColor.rgb = mouthColor(diffuseColor.rgb, vDepth);'}`,
          )
          .replace(
            '#include <opaque_fragment>',
            `{
             ${
               isFace
                 ? 'outgoingLight = mix(outgoingLight, eyeColor.rgb, eyeColor.a);'
                 : 'if (vDepth > .55) outgoingLight = mix(outgoingLight, diffuseColor.rgb, smoothstep(.55, .70, vDepth));'
             }
             float rimLight = 1. - abs(dot(normalize(normal), normalize(vViewPosition)));
             float glow = uGlow ${isFace ? '* (1. - .55 * eyeColor.a)' : ''};
             outgoingLight = mix(outgoingLight, outgoingLight * 1.22 + vec3(.34, .20, .025), glow);
             outgoingLight += vec3(1., .72, .16) * smoothstep(.42, .86, rimLight) * glow * .85;
           }
           #include <opaque_fragment>`,
          );
    },
  );
}

export const createSunMaterials = (painting: Texture, uniforms: SunUniforms) => ({
  body: createSunMaterial(painting, uniforms, false),
  face: createSunMaterial(painting, uniforms, true),
});
