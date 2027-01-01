import type { BattlePlantRules, ZombieStats } from '@/domain/battle/types';

export interface Meter {
  label: string;
  /** De 0 a 5. */
  level: number;
}

/** Quantos dos cinco limites o número alcança. */
const grade = (value: number, limits: readonly number[]) =>
  limits.filter((limit) => value >= limit).length;

/**
 * Dano por segundo. Quem acaba com o zumbi de uma vez vai ao topo, e quem só congela não fere. De quem suga, conta o que
 * tira de um zumbi até encher e o que causa ao explodir; de quem deixa fogo no chão, também o que ele queima.
 */
function strength({ attack }: BattlePlantRules['battle']) {
  if (!attack || attack.kind === 'freeze') return 0;
  if (attack.kind === 'mine' || attack.kind === 'swallow') return Infinity;
  if (attack.kind === 'drain') {
    const { capacity, damage, every, blast } = attack;
    return (capacity + blast.damage) / ((capacity / damage) * every);
  }
  const shots = attack.kind === 'shot' ? (attack.volley?.shots ?? 1) : 1;
  const targets = attack.kind === 'shot' ? (attack.pierce?.targets ?? 1) : 1;
  const trail = attack.kind === 'shot' ? attack.trail : undefined;
  const burn = trail ? trail.damage * trail.time : 0;
  return ((attack.damage + burn) * shots * Math.min(targets, 2)) / attack.every;
}

export const plantMeters = ({ battle }: BattlePlantRules): Meter[] => [
  { label: 'Vida', level: grade(battle.health, [1, 300, 600, 1500, 4000]) },
  { label: 'Força', level: grade(strength(battle), [1, 18, 25, 35, 100]) },
  {
    label: 'Sol',
    level: battle.sun ? grade(battle.sun.amount / battle.sun.every, [0.1, 1, 1.7, 2.4, 4]) : 0,
  },
  // recarga curta é barra cheia
  { label: 'Pressa', level: 1 + grade(-battle.recharge, [-20, -10, -7.5, -5]) },
];

export const zombieMeters = (stats: ZombieStats): Meter[] => [
  { label: 'Vida', level: grade(stats.health, [1, 200, 340, 800, 1800]) },
  {
    label: 'Passo',
    level: grade(
      stats.vault?.speed ?? stats.balloon?.speed ?? stats.speed,
      [0.1, 0.2, 0.25, 0.4, 0.6],
    ),
  },
  {
    label: 'Estrago',
    level: stats.smash ? 5 : grade(stats.bite!.damage / stats.bite!.every, [1, 50, 100, 150, 200]),
  },
];
