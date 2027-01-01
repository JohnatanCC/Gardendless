import { Vector3 } from 'three';
import { gridDepth, gridWidth } from '@/domain/grid';
import type { Grid } from '@/domain/types';
import { BATTLE_LEAN, BATTLE_PITCH } from '@/engine/battle/lean';
import { fitCamera } from '@/engine/render/fitCamera';
import { LINEUP } from '@/engine/battle/ZombieLineup';
import type { CameraShot, ShotContext } from './types';

/** Altura das plantas da última fileira, que não podem sumir atrás das cartas. */
const PLANT_HEIGHT = 1.1;
/** Pedras em volta do gramado. */
const BORDER = 0.35;
/** Lente bem fechada: o gramado aparece quase como um retângulo, sem afunilar no fundo. */
const FOV = 8;

/** Espaço do HUD da batalha. Acompanha os tamanhos de `ui/battle/battle.css`. */
function hudMargin({ width, height }: ShotContext['screen']) {
  // celular deitado: embaixo não há nada, e o gramado cresce até lá
  if (width > 620 && height <= 500) return { top: 86, right: 8, bottom: 14, left: 8 };
  const top = width > 960 ? 134 : width > 620 ? 108 : 140;
  return { top, right: 8, bottom: 70, left: 8 };
}

/** Altura dos botões, embaixo dos zumbis, em pixels. */
const BUTTONS = 66;

/** A parte da tela que o painel de escolha ocupa. Acompanha `.chooser` em `ui/battle/battle.css`. */
export function chooserSpace({ tall, screen }: Pick<ShotContext, 'tall' | 'screen'>) {
  return tall
    ? { left: 0, bottom: screen.height * 0.62 }
    : { left: screen.width * 0.6, bottom: BUTTONS };
}

/** Folga em volta dos zumbis, para a câmera não chegar perto demais. */
const LINEUP_ROOM = { x: 0.5, z: 0.75, height: 1.5 };

/** Os zumbis da fase, no espaço que o painel de escolha deixa livre. */
export function lineupShot(context: ShotContext): CameraShot {
  const { screen } = context;
  const { left, bottom } = chooserSpace(context);
  const { x, z, height } = LINEUP_ROOM;
  const sides = [LINEUP.x[0] - x, LINEUP.x[1] + x];
  const { position, target } = fitCamera(
    sides.flatMap((side) => [
      new Vector3(side, 0, LINEUP.z[1] + z),
      BATTLE_LEAN.apply(new Vector3(side, height, LINEUP.z[0] - z)),
    ]),
    { screen, margin: { top: 40, right: 0, bottom, left }, pitch: BATTLE_PITCH, fov: FOV },
  );
  return { position: position.toArray(), target: target.toArray(), fov: FOV };
}

/** O gramado inteiro em qualquer tela, com a casa à esquerda e espaço à direita para os zumbis. */
export function battleShot(grid: Grid, { screen, tall }: ShotContext): CameraShot {
  const x = gridWidth(grid) / 2;
  const z = gridDepth(grid) / 2;
  const backRow = -z + grid.tile / 2;
  const left = -x - (tall ? BORDER : 2.9);
  const right = x + (tall ? 1.4 : 2.7);
  const { position, target } = fitCamera(
    [
      new Vector3(left, 0, z + BORDER),
      new Vector3(right, 0, z + BORDER),
      BATTLE_LEAN.apply(new Vector3(left, PLANT_HEIGHT, backRow)),
      BATTLE_LEAN.apply(new Vector3(right, PLANT_HEIGHT, backRow)),
    ],
    { screen, margin: hudMargin(screen), pitch: BATTLE_PITCH, fov: FOV },
  );
  return { position: position.toArray(), target: target.toArray(), fov: FOV };
}
