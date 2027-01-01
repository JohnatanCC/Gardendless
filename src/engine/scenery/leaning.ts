import { Group, MathUtils, Matrix4, Vector3 } from 'three';
import { BATTLE_PITCH } from '../battle/lean';
import type { SceneryBuilder } from './types';

const PITCH = MathUtils.degToRad(BATTLE_PITCH);
/** Neste ângulo a peça fica bem de frente para a câmera da batalha. */
export const FACING = PITCH;

interface LeaningOptions {
  /** Linha do chão em que a peça se apoia. */
  z: number;
  angle: number;
  /** Quanto flutua na direção da câmera, para a parte de trás não entrar no chão. */
  lift?: number;
}

/**
 * Deita peças de cenário para trás, girando em volta da linha do chão em `z`. É como o cenário da
 * batalha aparece de frente enquanto o gramado é visto de cima.
 */
export const leaning =
  ({ z, angle, lift = 0 }: LeaningOptions, ...builders: SceneryBuilder[]): SceneryBuilder =>
  (context) => {
    const pieces = builders.map((build) => build(context));
    const pivot = new Group();
    const content = new Group();
    pivot.position.set(0, lift * Math.sin(PITCH), z + lift * Math.cos(PITCH));
    pivot.rotation.x = -angle;
    content.position.z = -z;
    content.add(...pieces.map(({ object }) => object));
    pivot.add(content);
    return {
      object: pivot,
      update: (frame) => pieces.forEach((piece) => piece.update?.(frame)),
    };
  };

interface PosedOptions {
  /** Ponto do chão em que a origem da peça se apoia. */
  x: number;
  z: number;
  lift: number;
  /** Para onde aponta o "para cima" da peça na tela, com tamanho menor que 1. */
  up: readonly [right: number, up: number];
  /** Direção, na tela, do lado direito da peça. */
  along: readonly [right: number, up: number];
}

/**
 * Vira uma peça para ela aparecer na tela em uma pose escolhida. É o truque de desenho que deixa
 * ver a fachada da casa mesmo com ela virada para o gramado.
 */
export const posed =
  ({ x, z, lift, up, along }: PosedOptions, build: SceneryBuilder): SceneryBuilder =>
  (context) => {
    const piece = build(context);
    const screenUp = new Vector3(0, Math.cos(PITCH), -Math.sin(PITCH));
    const toCamera = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
    const world = (right: number, above: number, near: number) =>
      new Vector3(right, 0, 0).addScaledVector(screenUp, above).addScaledVector(toCamera, near);

    const near = Math.sqrt(1 - up[0] ** 2 - up[1] ** 2);
    const top = world(up[0], up[1], near);
    // a profundidade que deixa o lado direito em ângulo reto com o "para cima"
    const side = world(along[0], along[1], -(up[0] * along[0] + up[1] * along[1]) / near);
    side.normalize();
    const pivot = new Group();
    pivot.quaternion.setFromRotationMatrix(
      new Matrix4().makeBasis(side, top, side.clone().cross(top)),
    );
    pivot.position.set(x, 0, z).addScaledVector(toCamera, lift);
    pivot.add(piece.object);
    return { object: pivot, update: piece.update };
  };
