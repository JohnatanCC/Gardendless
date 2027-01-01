import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
  type Object3D,
} from 'three';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';

/** Uma parte do menu que se clica. A tela põe um botão de verdade por cima dela. */
export interface MenuSpot {
  id: string;
  object: Object3D;
  /** Largura e altura, em volta da origem do objeto. */
  size: readonly [width: number, height: number];
}

/** O que enfeita uma tela do menu e responde ao botão sob o mouse. */
export interface MenuScene {
  readonly object: Object3D;
  readonly spots: readonly MenuSpot[];
  hot: string | null;
  update(frame: Frame): void;
}

const corner = new Vector3();

/** Onde a parte aparece na janela, em pixels. */
export function spotOnScreen({ object, size }: MenuSpot, world: GardenWorld) {
  const [w, h] = size;
  const corners = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([x, y]) => {
    object.localToWorld(corner.set((x * w) / 2, (y * h) / 2, 0));
    return world.toScreen(corner.x, corner.y, corner.z);
  });
  const left = Math.min(...corners.map(({ x }) => x));
  const top = Math.min(...corners.map(({ y }) => y));
  return {
    left,
    top,
    width: Math.max(...corners.map(({ x }) => x)) - left,
    height: Math.max(...corners.map(({ y }) => y)) - top,
  };
}

type Pen = CanvasRenderingContext2D;
const PIXELS = 200;

/** Um desenho sobre uma placa ou uma pedra. `draw` recebe o lápis já na escala do mundo, com o zero no meio. */
export function drawing(width: number, height: number, draw: (pen: Pen) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PIXELS);
  canvas.height = Math.round(height * PIXELS);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  const redraw = (again: (pen: Pen) => void) => {
    const pen = canvas.getContext('2d')!;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(PIXELS, 0, 0, PIXELS, canvas.width / 2, canvas.height / 2);
    again(pen);
    map.needsUpdate = true;
  };
  redraw(draw);
  return { mesh, redraw };
}

interface Lettering {
  size: number;
  y?: number;
  fill?: string;
  /** Cor do traço em volta, ou `null` para letra lisa. */
  stroke?: string | null;
  maxWidth?: number;
}

/** Letras do jogo, com o mesmo contorno escuro dos botões. */
export function letter(
  pen: Pen,
  text: string,
  { size, y = 0, fill = '#fff8e2', stroke = '#2a1710', maxWidth }: Lettering,
) {
  // letras menores que um pixel não existem para o navegador: desenha grande e encolhe
  const grow = 100;
  pen.save();
  pen.translate(0, y);
  pen.scale(1 / grow, 1 / grow);
  pen.font = `400 ${size * grow}px "Lilita One", ui-rounded, sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const wide = pen.measureText(text).width;
  const fit = maxWidth ? Math.min(1, (maxWidth * grow) / wide) : 1;
  pen.scale(fit, fit);
  if (stroke) {
    pen.lineJoin = 'round';
    pen.lineWidth = size * grow * 0.2;
    pen.strokeStyle = stroke;
    pen.strokeText(text, 0, size * grow * 0.03);
  }
  pen.fillStyle = fill;
  pen.fillText(text, 0, 0);
  pen.restore();
}
