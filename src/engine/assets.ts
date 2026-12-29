import {
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Endereço de um arquivo da pasta `public`. */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

const textures = new TextureLoader();
const models = new GLTFLoader();

export const loadModel = (path: string): Promise<GLTF> => models.loadAsync(assetUrl(path));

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
