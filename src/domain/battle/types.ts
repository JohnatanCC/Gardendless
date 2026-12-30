import type { Cell, PlacedPlant, PlantRules } from '../types';

/*
 * Medidas da batalha: distância em quadrados e tempo em segundos. O centro da primeira coluna é
 * x = 0, o da segunda é x = 1. Os zumbis entram pela direita e andam para x menor.
 */

export type PlantAttack =
  /** Tiro reto: acerta o primeiro zumbi da fileira. `windup` é o tempo até o tiro sair. */
  | { kind: 'shot'; damage: number; every: number; windup: number; speed: number }
  /** Arremesso em arco: cai em cima do primeiro zumbi da fileira. */
  | { kind: 'lob'; damage: number; every: number; windup: number }
  /** Engole um zumbi inteiro e fica `digest` segundos mastigando, sem defesa. */
  | { kind: 'swallow'; reach: number; windup: number; digest: number; rest: number };

export interface PlantStats {
  /** Preço em sol. */
  cost: number;
  /** Segundos até poder plantar outra igual. */
  recharge: number;
  health: number;
  attack?: PlantAttack;
  /** Sol que ela produz. */
  sun?: { amount: number; every: number };
}

export type BattlePlantRules = PlantRules & { battle: PlantStats };

export interface ZombieStats {
  id: string;
  name: string;
  health: number;
  /** Quadrados por segundo. */
  speed: number;
  bite: { damage: number; every: number };
  /** O que ele usa na cabeça. Quebra quando a vida chega a `breaksAt`. */
  hat?: { kind: 'pot'; breaksAt: number };
}

export interface Wave {
  /** Segundos desde o começo da fase. */
  at: number;
  /** Ids dos zumbis que entram, cada um em uma fileira sorteada. */
  zombies: readonly string[];
  /** Onda grande, com aviso na tela. */
  huge?: boolean;
}

export interface BattleLevel {
  id: string;
  name: string;
  scenarioId: string;
  /** Plantas à disposição. São no máximo 5 por fase. */
  cards: readonly string[];
  startingSun: number;
  /** Sol que cai do céu. */
  skySun: { amount: number; every: number };
  waves: readonly Wave[];
}

export interface PlantInBattle extends PlacedPlant {
  health: number;
  readonly rules: BattlePlantRules;
  /** Segundos desde que foi plantada. */
  age: number;
  sunIn: number;
  attackIn: number;
  /** Golpe em preparo: segundos até sair. */
  windup: number | null;
  /** Segundos que faltam para terminar de mastigar. */
  digesting: number;
}

export interface ZombieInBattle {
  readonly id: string;
  readonly stats: ZombieStats;
  readonly row: number;
  x: number;
  health: number;
  /** Id da planta que ele está comendo. */
  eating: string | null;
  biteIn: number;
}

export interface SunDrop {
  readonly id: string;
  readonly amount: number;
  readonly cell: Cell;
  readonly from: 'sky' | 'plant';
}

export interface BattleEvents {
  planted: PlantInBattle;
  attack: { plantId: string };
  caught: { plantId: string; zombieId: string };
  missed: { plantId: string };
  digested: { plantId: string };
  spawned: ZombieInBattle;
  /** Um tiro reto acertou. */
  shotLanded: { plantId: string; zombieId: string };
  zombieHurt: { zombieId: string };
  zombieDied: { zombieId: string };
  bitten: { plantId: string; zombieId: string };
  plantEaten: { plantId: string };
  sunCollected: SunDrop;
  hugeWave: null;
  finished: { won: boolean };
  /** Mudou algo que a tela mostra: sol, plantas, gotas de sol ou o andamento. */
  changed: null;
}

export type BattleStatus = 'playing' | 'won' | 'lost';
export type PlantingResult =
  'ok' | 'unavailable' | 'expensive' | 'recharging' | 'outside' | 'occupied' | 'wrong-terrain';
