import type { ZombieStats } from '@/domain/battle/types';

/** Todos os zumbis do jogo. O corpo de cada um está em look.ts. */
export const ZOMBIES: readonly ZombieStats[] = [
  {
    id: 'zumbi-basico',
    name: 'Zumbi-básico',
    health: 200,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
  },
  {
    id: 'zumbi-bandeira',
    name: 'Zumbi-bandeira',
    health: 200,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
    rally: { reach: 1.5, speed: 1.15, damage: 1.25, health: 1.2 },
  },
  {
    id: 'zumbinho',
    name: 'Zumbinho',
    health: 100,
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
  {
    id: 'zumbi-de-balde',
    name: 'Cabeça de balde',
    health: 900,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
    hat: { kind: 'bucket', breaksAt: 200 },
  },
  {
    id: 'zumbi-porta',
    name: 'Zumbi-porta',
    health: 200,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
    shield: true,
  },
  {
    id: 'zumbi-saltador',
    name: 'Zumbi saltador',
    health: 340,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
    vault: { speed: 0.42, reach: 0.75, time: 1 },
  },
  {
    id: 'zumbi-do-balao',
    name: 'Zumbi do balão',
    health: 200,
    speed: 0.21,
    bite: { damage: 50, every: 0.5 },
    balloon: { speed: 0.26, health: 50 },
  },
  {
    id: 'gigante',
    name: 'Gigante',
    health: 1800,
    speed: 0.12,
    tooBig: true,
    smash: { reach: 0.75, windup: 1.3, rest: 1.4 },
    rider: { zombie: 'zumbinho', below: 0.5, ahead: 4, windup: 1.1, flight: 1.15 },
  },
];

export function getZombie(id: string): ZombieStats {
  const zombie = ZOMBIES.find((item) => item.id === id);
  if (!zombie) throw new Error(`Zumbi desconhecido: "${id}".`);
  return zombie;
}
