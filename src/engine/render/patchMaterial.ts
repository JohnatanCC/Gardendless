import type { Material, WebGLProgramParametersWithUniforms } from 'three';

export type Shader = WebGLProgramParametersWithUniforms;
type Patch = { key: string; apply: (shader: Shader) => void };

const patches = new WeakMap<Material, Patch[]>();

/**
 * Acrescenta um trecho de shader a um material do Three.js. Dá para empilhar vários
 * (vento + sombra de nuvem, por exemplo). A `key` precisa mudar quando o código mudar,
 * porque o Three.js reaproveita o programa de materiais com a mesma chave.
 */
export function patchMaterial<T extends Material>(
  material: T,
  key: string,
  apply: (shader: Shader) => void,
): T {
  let list = patches.get(material);
  if (!list) {
    const created: Patch[] = [];
    patches.set(material, (list = created));
    material.onBeforeCompile = (shader) => created.forEach((patch) => patch.apply(shader));
    material.customProgramCacheKey = () => created.map((patch) => patch.key).join('|');
  }
  list.push({ key, apply });
  return material;
}
