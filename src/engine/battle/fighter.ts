import type { Group, Vector3 } from 'three';
import type { DeathCause, ZombieInBattle } from '@/domain/battle/types';
import type { Frame } from '../frame';
import type { GardenWorld } from '../world/GardenWorld';
import { BossActor } from './boss/BossActor';
import type { BossLook } from './boss/BossRig';
import { ZombieActor } from './ZombieActor';
import type { ZombieLook } from './ZombieRig';

/** O que o palco, o almanaque e o retrato pedem de qualquer zumbi, seja ele comum ou chefão. */
export interface Fighter {
  readonly root: Group;
  /** `soft` é de quem perde vida aos poucos. */
  hurt(soft?: boolean): void;
  fall(cause?: DeathCause): void;
  /** O meio do corpo e o da cabeça, no mundo. */
  chest(): Vector3;
  faceCenter(): Vector3;
  /** Devolve `false` quando já pode sair de cena. */
  update(frame: Frame): boolean;
  dispose(): void;
}

export type FighterLook = ZombieLook | BossLook;
/** O corpo de cada tipo de zumbi da fase. */
export type LookOf = (zombieId: string) => FighterLook;

interface FighterOptions {
  /** À mostra antes da fase, balançando no lugar. */
  waiting?: boolean;
}

export function createFighter(
  world: GardenWorld,
  zombie: ZombieInBattle,
  look: FighterLook,
  options?: FighterOptions,
): Fighter {
  if ('shell' in look) return new BossActor(world, zombie, look, options);
  return new ZombieActor(world, zombie, look, options);
}
