import {
  DataTexture,
  MeshToonMaterial,
  RedFormat,
  type MeshToonMaterialParameters,
  type Texture,
} from 'three';

/** Degraus de luz do cel shading, do escuro para o claro. */
function lightSteps(...steps: number[]): Texture {
  const texture = new DataTexture(new Uint8Array(steps), steps.length, 1, RedFormat);
  texture.needsUpdate = true;
  return texture;
}

export const SCENERY_LIGHT = lightSteps(105, 190, 255);
/** As plantas têm sombra mais suave, para a pintura delas aparecer. */
export const CHARACTER_LIGHT = lightSteps(178, 226, 255);

export const toon = (parameters: MeshToonMaterialParameters = {}) =>
  new MeshToonMaterial({ gradientMap: SCENERY_LIGHT, ...parameters });

export const characterToon = (parameters: MeshToonMaterialParameters = {}) =>
  new MeshToonMaterial({ gradientMap: CHARACTER_LIGHT, ...parameters });
