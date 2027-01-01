import {
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderTarget,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import type { ZombieStats } from '@/domain/battle/types';
import type { PlantActor } from '../actors/PlantActor';
import type { PortraitPose } from '../actors/species';
import type { Fighter } from '../battle/fighter';

const SIZE = 384;
const FOV = 22;
/** A câmera olha o rosto um pouco de cima, como no jardim. */
const PITCH = MathUtils.degToRad(8);

/**
 * Tira o retrato da moldura a partir do próprio modelo 3D. Assim, toda planta nova ganha o
 * dela sem precisar de imagem separada. Só funciona antes de a planta brotar.
 */
export function takePortrait(renderer: WebGLRenderer, actor: PlantActor): string {
  const { portrait } = actor.species.card;
  return photographPlant(renderer, actor, portrait, portrait.face, portrait.size);
}

/** Largura de mundo que aparece na foto de corpo inteiro. Os pés ficam a `FIGURE.feet` do topo, de 0 a 1. */
export const FIGURE = { size: 2.2, feet: 0.88 };

/** A planta inteira, na mesma pose do retrato, mas virada como no jardim. */
export function takeFigure(renderer: WebGLRenderer, actor: PlantActor): string {
  const pose = { ...actor.species.card.portrait, yaw: undefined };
  const middle = [0, (FIGURE.feet - 0.5) * FIGURE.size, 0] as const;
  return photographPlant(renderer, actor, pose, middle, FIGURE.size);
}

function photographPlant(
  renderer: WebGLRenderer,
  actor: PlantActor,
  pose: PortraitPose,
  middle: readonly [number, number, number],
  size: number,
) {
  const parent = actor.root.parent;
  const undoPose = actor.strikePose(pose);
  const image = photograph(
    renderer,
    actor.root,
    actor.root.localToWorld(new Vector3(...middle)),
    size,
  );
  undoPose();
  if (parent) parent.add(actor.root);
  else actor.root.removeFromParent();
  return image;
}

/** O retrato de um zumbi: a cabeça e o que ele leva nela. Só para quem ainda não entrou em cena. */
export function takeZombiePortrait(
  renderer: WebGLRenderer,
  actor: Fighter,
  { tooBig, hat, boss }: ZombieStats,
) {
  // virado um pouco mais para a câmera do que no gramado
  actor.root.rotation.y += 0.4;
  const face = actor.faceCenter();
  face.y += boss ? -0.12 : hat ? 0.14 : 0.02;
  return photograph(renderer, actor.root, face, boss ? 1.45 : tooBig ? 1.25 : hat ? 1 : 0.8);
}

/** Fotografa o objeto em um estúdio à parte. `size` é a largura que aparece em volta de `face`. */
function photograph(renderer: WebGLRenderer, subject: Object3D, face: Vector3, size: number) {
  const studio = new Scene();
  const key = new DirectionalLight('#fff1cf', 2.1);
  key.position.set(-3, 5, 5);
  studio.add(new HemisphereLight('#f3fbff', '#9fc07a', 1.9), key, subject);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 20);
  const distance = size / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
  camera.position.set(0, Math.sin(PITCH), Math.cos(PITCH)).multiplyScalar(distance).add(face);
  camera.lookAt(face);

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
  subject.removeFromParent();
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
