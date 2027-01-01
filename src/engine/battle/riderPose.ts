import { Vector3 } from 'three';
import { keyframes, smoothstep, TAU } from '@/core/math';
import type { ZombieRig } from './ZombieRig';

/** Em que ponto do preparo a mão chega ao zumbinho, e em que ponto ela começa a lançar. */
const GRAB = 0.42;
const HURL = 0.84;
/** Segundos até o braço baixar depois do lançamento. */
const FOLLOW = 0.5;
/** Altura que ele ainda sobe no voo e o meio do corpo, em volta de onde gira. */
const ARC = 1;
const MIDDLE = 0.5;

/** Agarrado às costas: pernas abertas, braços por cima dos ombros, e a cabeça olhando em volta. */
export function poseRider({ bones }: ZombieRig, clock: number, fear: number) {
  const look = Math.sin(clock * 0.9) + 0.4 * Math.sin(clock * 2.3);
  const kick = Math.sin(clock * 24) * fear;
  for (const side of ['left', 'right'] as const) {
    const way = side === 'left' ? 1 : -1;
    bones[`${side}Thigh`].rotation.set(-1 + 0.5 * kick * way, 0, 0.55 * way);
    bones[`${side}Shin`].rotation.set(0.9 - 0.3 * kick * way, 0, 0);
    bones[`${side}Arm`].rotation.set(-0.25 - 0.5 * fear + 0.5 * kick * way, 0, 0.1 * way);
  }
  bones.torso.rotation.set(0.1, 0, 0);
  bones.head.rotation.set(-0.12 - 0.1 * fear, 0.22 * look, 0.05 * look);
  bones.jaw.rotation.x = 0.04 * Math.sin(clock * 1.7) + 0.1 * fear;
}

/**
 * Soma à pose do gigante o lançamento: o braço livre passa por cima do ombro, agarra quem está nas costas e o
 * joga para a frente. `clock` conta desde que ele parou. Devolve `false` quando o braço já baixou.
 */
export function addThrow({ bones }: ZombieRig, clock: number, windup: number) {
  const k = clock / windup;
  const end = 1 + FOLLOW / windup;
  const times = [0, GRAB, HURL, 1, end];
  const reach = keyframes(k, times, [0, 1, 1.06, 0, 0]);
  const hurl = keyframes(k, times, [0, 0, 0, 1, 0]);
  bones.torso.rotation.x += -0.16 * reach + 0.34 * hurl;
  bones.torso.rotation.y += -0.3 * reach + 0.3 * hurl;
  bones.head.rotation.x += 0.1 * reach - 0.2 * hurl;
  bones.jaw.rotation.x += 0.16 * hurl;
  bones.rightArm.rotation.x += -2.5 * reach - 1.35 * hurl;
  bones.rightArm.rotation.z += -0.25 * reach;
  bones.rightHand.rotation.x += -1 * reach - 0.1 * hurl;
  bones.leftArm.rotation.x += 0.18 * reach - 0.1 * hurl;
  return k < end;
}

/** Quanto ele já passou das costas para a mão, de 0 a 1. */
export const heldBy = (clock: number, windup: number) =>
  smoothstep(clock / windup, GRAB, GRAB + 0.2);

/**
 * O voo de quem foi lançado, com `k` de 0 a 1: sai de `from`, dá uma cambalhota de braços abertos e chega de pé ao
 * chão. As medidas são as do corpo, a partir dos pés dele.
 */
export function poseThrown({ root, bones }: ZombieRig, k: number, from: Vector3, clock: number) {
  const left = 1 - k;
  const angle = TAU * smoothstep(k, 0.05, 0.92);
  const flail = Math.sin(clock * 27);
  const open = Math.min(1, left * 4);
  for (const side of ['left', 'right'] as const) {
    const way = side === 'left' ? 1 : -1;
    bones[`${side}Arm`].rotation.set(-0.7 * open + 0.5 * flail * open * way, 0, 0.5 * open * way);
    bones[`${side}Hand`].rotation.set(0, 0, 0);
    bones[`${side}Thigh`].rotation.set(-0.5 * open - 0.45 * flail * open * way, 0, 0.1 * way);
    bones[`${side}Shin`].rotation.set(0.6 * open, 0, 0);
    bones[`${side}Foot`].rotation.set(0.2 * open, 0, 0);
  }
  bones.hips.rotation.set(0, 0, 0);
  bones.torso.rotation.set(0.1 * open, 0, 0);
  bones.head.rotation.set(-0.2 * open, 0, 0.1 * flail * open);
  bones.jaw.rotation.x = 0.14 * open;
  root.rotation.x = angle;
  // gira em volta do meio do corpo, e não dos pés
  root.position.set(
    from.x * left,
    from.y * (1 - k * k) + ARC * 4 * k * left + MIDDLE * (1 - Math.cos(angle)),
    from.z * left - MIDDLE * Math.sin(angle),
  );
}
