import { MathUtils } from 'three';
import type { FreeSpace } from '@/state/almanacStore';

interface Fit {
  screen: { width: number; height: number };
  /** A parte da tela sem interface por cima. */
  free: FreeSpace;
  /** Tamanho do que precisa aparecer, em unidades do mundo. */
  subject: { width: number; height: number };
  /** Abertura vertical da câmera, em graus. */
  fov: number;
}

/** A que distância ficar e quantos pixels deslocar a imagem para o personagem caber no espaço livre. */
export function fitShow({ screen, free, subject, fov }: Fit) {
  const pixels = Math.min(
    Math.max(1, free.width) / subject.width,
    Math.max(1, free.height) / subject.height,
  );
  // a sobra vai quase toda para cima dele, onde estão o céu e a casa
  const spare = Math.max(0, free.height - subject.height * pixels);
  return {
    distance: screen.height / (2 * pixels * Math.tan(MathUtils.degToRad(fov / 2))),
    shift: {
      x: screen.width / 2 - (free.x + free.width / 2),
      y: screen.height / 2 - (free.y + free.height / 2 + spare * 0.32),
    },
  };
}
