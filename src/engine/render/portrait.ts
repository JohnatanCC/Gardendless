import {
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import type { PlantActor } from '../actors/PlantActor';

const SIZE = 384;

/**
 * Tira o retrato da moldura a partir do próprio modelo 3D. Assim, toda planta nova ganha o
 * dela sem precisar de imagem separada. Só funciona antes de a planta brotar.
 */
export function takePortrait(renderer: WebGLRenderer, actor: PlantActor): string {
  const { portrait } = actor.species.card;
  const parent = actor.root.parent;
  const undoPose = actor.strikePose(portrait);

  const studio = new Scene();
  const key = new DirectionalLight('#fff1cf', 2.1);
  key.position.set(-3, 5, 5);
  studio.add(new HemisphereLight('#f3fbff', '#9fc07a', 1.9), key, actor.root);
  const camera = new PerspectiveCamera(22, 1, 0.1, 20);
  camera.position.set(...portrait.camera);
  camera.lookAt(...portrait.lookAt);

  const target = new WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
  target.texture.colorSpace = SRGBColorSpace;
  const clearColor = renderer.getClearColor(new Color());
  const clearAlpha = renderer.getClearAlpha();
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0, 0);
  renderer.clear();
  renderer.render(studio, camera);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
  renderer.setRenderTarget(null);
  renderer.setClearColor(clearColor, clearAlpha);
  target.dispose();

  undoPose();
  if (parent) parent.add(actor.root);
  else actor.root.removeFromParent();
  return toImage(pixels);
}

/** Desvira a imagem (o WebGL conta de baixo para cima) e reduz à metade, para suavizar. */
function toImage(pixels: Uint8Array) {
  const full = document.createElement('canvas');
  full.width = full.height = SIZE;
  const fullPen = full.getContext('2d')!;
  const image = fullPen.createImageData(SIZE, SIZE);
  const row = SIZE * 4;
  for (let y = 0; y < SIZE; y++) {
    image.data.set(pixels.subarray((SIZE - 1 - y) * row, (SIZE - y) * row), y * row);
  }
  fullPen.putImageData(image, 0, 0);

  const small = document.createElement('canvas');
  small.width = small.height = SIZE / 2;
  const pen = small.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(full, 0, 0, SIZE / 2, SIZE / 2);
  return small.toDataURL();
}
