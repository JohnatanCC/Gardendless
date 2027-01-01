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
  {
    id: 'es-garg-ot',
    name: 'Es-Garg-Ot',
    health: 16000,
    speed: 0.06,
    tooBig: true,
    boss: {
      length: 1.6,
      every: 6,
      spit: { reach: 4, damage: 140, windup: 0.9, speed: 5.5, rest: 0.8 },
      spin: { reach: 5, hide: 0.7, windup: 0.9, speed: 9, hop: 0.85, rest: 0.7 },
      slide: { every: 20, speed: 0.3 },
      slime: { damage: 15, time: 12 },
      fury: { below: 0.2, pace: 1.8 },
      cracks: [0.75, 0.5, 0.25],
      pierced: 2,
      mowed: 2400,
    },
  },
];

export function getZombie(id: string): ZombieStats {
  const zombie = ZOMBIES.find((item) => item.id === id);
  if (!zombie) throw new Error(`Zumbi desconhecido: "${id}".`);
  return zombie;
}
