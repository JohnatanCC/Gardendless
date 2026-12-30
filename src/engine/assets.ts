import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { setDetail } from './render/detail';

/** Endereço de um arquivo da pasta `public`. */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const textures = new TextureLoader();
const models = new GLTFLoader();

export async function loadModel(path: string): Promise<GLTF> {
  const model = await models.loadAsync(assetUrl(path));
  model.scene.traverse((object) => {
    if (object instanceof Mesh) setDetail(object.geometry, 'near');
  });
  return model;
}

/** Pintura do modelo. */
export async function loadPainting(path: string): Promise<Texture> {
  const texture = await textures.loadAsync(assetUrl(path));
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return texture;
}

/** Imagem que guarda números (distâncias, máscaras), e não cores. */
export async function loadDataImage(path: string): Promise<Texture> {
  const texture = await textures.loadAsync(assetUrl(path));
  texture.flipY = false;
  texture.colorSpace = NoColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = LinearFilter;
  return texture;
}
