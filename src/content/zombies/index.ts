import type { ZombieStats } from '@/domain/battle/types';

/** Todos os zumbis do jogo. Por enquanto todos usam o mesmo corpo (ver look.ts). */
export const ZOMBIES: readonly ZombieStats[] = [
  {
    id: 'zumbi-comum',
    name: 'Zumbi',
    health: 200,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
  },
  {
    id: 'zumbi-de-vaso',
    name: 'Zumbi de vaso',
    health: 520,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
    hat: { kind: 'pot', breaksAt: 200 },
  },
];

export function getZombie(id: string): ZombieStats {
  const zombie = ZOMBIES.find((item) => item.id === id);
  if (!zombie) throw new Error(`Zumbi desconhecido: "${id}".`);
  return zombie;
}
