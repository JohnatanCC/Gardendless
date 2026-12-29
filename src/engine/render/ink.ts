import { BackSide, MeshBasicMaterial } from 'three';
import { patchMaterial } from './patchMaterial';

export const INK_COLOR = '#12303a';
export const PLANT_INK_COLOR = '#0b1a22';

/**
 * Contorno de desenho: a mesma malha, virada do avesso e um pouco inflada. A espessura
 * acompanha a distância da câmera. Precisa do atributo `smoothNormal` (ver cartoonMesh.ts).
 */
export function createInk(width = 0.0042, color = INK_COLOR) {
  const material = new MeshBasicMaterial({ color, side: BackSide });
  return patchMaterial(material, `ink${width}`, (shader) => {
    shader.vertexShader =
      'attribute vec3 smoothNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `mat4 inkMatrix = modelViewMatrix;
         #ifdef USE_INSTANCING
           inkMatrix = inkMatrix * instanceMatrix;
         #endif
         float inkDistance = -(inkMatrix * vec4(position, 1.)).z;
         float inkScale = length(inkMatrix[0].xyz);
         vec3 transformed = position
           + smoothNormal * ${width.toFixed(5)} * clamp(inkDistance, 1.5, 9.5) / max(inkScale, .001);`,
      );
  });
}

/** Contorno das plantas animadas por ossos. Usa as normais do próprio modelo. */
export function createSkinnedInk(width = 0.0021, color = PLANT_INK_COLOR) {
  const material = new MeshBasicMaterial({
    color,
    side: BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1.5,
    polygonOffsetUnits: 2,
  });
  return patchMaterial(material, `skinned-ink${width}`, (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `float inkDistance = -(modelViewMatrix * vec4(position, 1.)).z;
       vec3 transformed = position
         + normalize(normal) * ${width.toFixed(5)} * clamp(inkDistance, 2., 5.);`,
    );
  });
}

// contornos usados pelo jogo inteiro
export const INK = createInk();
export const THIN_INK = createInk(0.0028);
export const PLANT_INK = createSkinnedInk();
/** Mesmo traço das plantas, para peças sem ossos. */
export const PLANT_PROP_INK = createInk(0.0021, PLANT_INK_COLOR);
