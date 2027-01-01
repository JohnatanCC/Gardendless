import type { ZombieInBattle, ZombieStats } from './types';

export type Ammo = 'pea' | 'thorn';
export type HitResult = 'hurt' | 'blocked' | 'missed' | 'popped' | 'died';
/** O que um zumbi tem de especial para mostrar. */
export type Trick = 'rally' | 'hat' | 'door' | 'vault' | 'balloon' | 'smash' | 'bite';

/** Com tantos tiros, qualquer zumbi do almanaque cai. */
const HITS_TO_FALL = 5;

/** Um tiro no zumbi do almanaque: as mesmas defesas da batalha, com um dano que derruba qualquer um logo. */
export function trainingHit(zombie: ZombieInBattle, ammo: Ammo): HitResult {
  const { stats } = zombie;
  if (zombie.health <= 0) return 'missed';
  if (zombie.flying) {
    if (ammo === 'pea') return 'missed';
    zombie.flying = false;
    return 'popped';
  }
  if (stats.shield && ammo === 'pea') return 'blocked';
  zombie.health -= stats.health / HITS_TO_FALL;
  return zombie.health > 1e-6 ? 'hurt' : 'died';
}

export function trickOf(stats: ZombieStats): Trick {
  if (stats.rally) return 'rally';
  if (stats.hat) return 'hat';
  if (stats.shield) return 'door';
  if (stats.vault) return 'vault';
  if (stats.balloon) return 'balloon';
  return stats.smash ? 'smash' : 'bite';
}
