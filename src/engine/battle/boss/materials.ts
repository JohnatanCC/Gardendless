import type { Texture } from 'three';
import type { Uniform } from '../../frame';
import { patchMaterial } from '../../render/patchMaterial';
import { characterToon } from '../../render/toon';

/** A concha, com as rachaduras até a etapa `wear`, de 0 a 3. */
export function createShellMaterial(painting: Texture, cracks: Texture, wear: Uniform<number>) {
  return patchMaterial(characterToon({ map: painting }), 'boss-shell', (shader) => {
    Object.assign(shader.uniforms, { uWear: wear, uCracks: { value: cracks } });
    shader.fragmentShader =
      'uniform float uWear; uniform sampler2D uCracks;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec3 crack = texture2D(uCracks, vMapUv).rgb * clamp(vec3(uWear, uWear - 1., uWear - 2.), 0., 1.);
         float broken = max(crack.r, max(crack.g, crack.b));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .004, .045), smoothstep(.2, .34, broken));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .30, .10), smoothstep(.72, .86, broken));`,
      );
  });
}
