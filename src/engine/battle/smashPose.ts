import { keyframes } from '@/core/math';
import type { ZombieRig } from './ZombieRig';

/** O tronco desce no último pedaço do preparo. */
const STRIKE = 0.14;
const HOLD = 0.3;

/**
 * Soma o golpe do gigante à pose: ergue o tronco para trás da cabeça, desce com o corpo inteiro e volta.
 * `clock` conta desde que ele começou a erguer. Devolve `false` quando o golpe terminou.
 */
export function addSmash({ bones }: ZombieRig, clock: number, windup: number, rest: number) {
  const top = windup - STRIKE;
  const end = windup + rest * 0.95;
  const lift = keyframes(clock, [0, top * 0.7, top, windup], [0, 1, 1.06, 0]);
  const slam = keyframes(clock, [top, windup, windup + HOLD, end], [0, 1, 0.94, 0]);
  bones.torso.rotation.x += -0.3 * lift + 0.4 * slam;
  bones.torso.rotation.y += -0.3 * lift + 0.1 * slam;
  bones.head.rotation.x += 0.16 * lift - 0.26 * slam;
  bones.jaw.rotation.x += 0.2 * slam;
  bones.leftArm.rotation.x += -1.5 * lift - 0.52 * slam;
  bones.leftArm.rotation.z += 0.42 * lift;
  bones.leftHand.rotation.x += -0.7 * lift + 0.36 * slam;
  bones.rightArm.rotation.x += -0.5 * lift + 0.3 * slam;
  return clock < end;
}
