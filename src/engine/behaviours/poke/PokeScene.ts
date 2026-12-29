import { Vector3 } from 'three';
import { clamp, wrapAngle } from '@/core/math';
import type { Expression } from '../../actors/EyeController';
import type { PlantActor } from '../../actors/PlantActor';

/** Do primeiro olhar até o toque. */
export const TOUCH_AT = 2.55;
/** Do toque até as duas voltarem ao normal. */
export const AFTERMATH = 4.3;

const UP = new Vector3(0, 1, 0);

/** Planta que segura algo na ponta de um cabo. */
export interface CatapultActor extends PlantActor {
  /** Onde está, agora, o que ela segura. */
  heldPoint(out: Vector3): Vector3;
  /** Direção do cabo no mundo, com a planta em descanso. */
  readonly heldAngle: number;
}

/** A cutucada, vista pelas duas plantas ao mesmo tempo. */
export interface PokeScene {
  /** Segundos em relação ao toque: negativo antes, positivo depois. */
  time: number;
  /** O que está sendo cutucado, na posição de agora. */
  aim(): Vector3;
  /** Da catapulta para a curiosa. */
  readonly direction: Vector3;
  /** Girar em torno deste eixo inclina a catapulta na direção da curiosa. */
  readonly leanAxis: Vector3;
  /** Lado da tela em que a curiosa está, vista da catapulta: -1 esquerda, 1 direita. */
  readonly side: number;
  readonly distractedTurn: number;
  readonly angryTurn: number;
}

export function createPokeScene(curious: PlantActor, catapult: CatapultActor): PokeScene {
  const from = catapult.position;
  const to = curious.position;
  const angle = Math.atan2(to.x - from.x, to.z - from.z);
  const direction = new Vector3(Math.sin(angle), 0, Math.cos(angle));
  const rest = catapult.restFaceAngle;

  // a catapulta se distrai para o lado que deixa o cabo mais perto da curiosa,
  // sem nunca virar tanto que o rosto suma da câmera
  let distractedTurn = 0;
  let best = Infinity;
  for (let face = -1.15; face <= 1.3; face += 0.05) {
    const turn = face - rest;
    const cost = Math.abs(wrapAngle(catapult.heldAngle + turn - angle)) + 0.1 * Math.abs(turn);
    if (cost < best) {
      best = cost;
      distractedTurn = turn;
    }
  }
  const target = new Vector3();
  return {
    time: -TOUCH_AT,
    aim: () => catapult.heldPoint(target),
    direction,
    leanAxis: new Vector3().crossVectors(UP, direction),
    side: to.x < from.x ? -1 : 1,
    distractedTurn,
    angryTurn: clamp(wrapAngle(angle), -0.1, 0.8) - rest,
  };
}

/** Para onde virar e com que pressa. */
export interface TurnGoal {
  angle: number;
  speed: number;
}
interface Reaction {
  face: Expression;
  look: readonly [number, number] | null;
}

export function startledTurn({ time, distractedTurn, angryTurn }: PokeScene): TurnGoal {
  if (time < 0.62) return { angle: distractedTurn, speed: 2.6 };
  if (time < 3.6) return { angle: angryTurn, speed: 12 };
  return { angle: 0, speed: 4 };
}

export function startledFace({ time, side }: PokeScene): Reaction {
  const face = {
    surprised: time > 0.03 && time < 0.66 ? 1 : 0,
    angry: time >= 0.66 && time < 3.55 ? 1 : 0,
  };
  if (time < 0.03) return { face, look: [-side * 0.85, -0.1] };
  if (time < 0.5) return { face, look: [0, -0.25] };
  if (time < 3.55) return { face, look: [side * 0.75, -0.02] };
  return { face, look: null };
}

export function curiousTurn(scene: PokeScene, actor: PlantActor): TurnGoal {
  const { time, side } = scene;
  if (time < 0.55) {
    const { x, z } = actor.position;
    const target = scene.aim();
    const angle = Math.atan2(target.x - x, target.z - z);
    return { angle: wrapAngle(angle - actor.restFaceAngle), speed: 5 };
  }
  // depois do susto, olha para outro lado como se não fosse com ela
  if (time < 3.3) return { angle: side * 0.24 - actor.restFaceAngle, speed: 5 };
  return { angle: 0, speed: 4 };
}

export function curiousFace({ time, side }: PokeScene): Reaction {
  return {
    face: { surprised: time > 0.02 && time < 0.8 ? 1 : 0 },
    look: time >= 0.8 && time < 3.3 ? [side * 0.95, -0.5] : null,
  };
}
